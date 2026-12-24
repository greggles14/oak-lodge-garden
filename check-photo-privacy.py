#!/usr/bin/env python3
"""Check staged photos before deployment, using only the Python standard library.

With --all, inspect the whole index. Otherwise inspect additions, copies, renames
and modifications. Read the exact Git objects being published, never a potentially
different working copy. No metadata values are printed and no files are changed.
"""

import argparse
import os
from pathlib import Path
import re
import struct
import subprocess
import sys


RAW = set(".heic .heif .avif .hif .dng .cr2 .cr3 .nef .nrw .arw .orf .rw2 .raf .raw .psd .tif .tiff .jpg_original .jpeg_original".split())
MAX_NEW_FILE_BYTES = 12 * 1024 * 1024
PHOTOS = {".jpg", ".jpeg", ".jpe", ".webp", ".png"}
# A minimal TIFF directory with only Orientation. A GPS pointer, thumbnail,
# maker note, XMP or second embedded image can never match this allowlist.
ORIENTATIONS = {
    b"Exif\0\0" + struct.pack(order + "2sHIHHHIHHI", endian, 42, 8, 1, 274, 3, 1, value, 0, 0)
    for order, endian in (("<", b"II"), (">", b"MM")) for value in range(1, 9)
}
MARKER = re.compile(rb"\xff+([^\xff\0])")
PNG_CHUNKS = set(b"IHDR PLTE IDAT IEND tRNS cHRM gAMA iCCP sRGB sBIT bKGD pHYs hIST tIME cICP".split())
WEBP_CHUNKS = {b"VP8 ", b"VP8L", b"VP8X", b"ICCP", b"ALPH"}


def check_jpeg(data):
    # Skip length-prefixed segments and scan past the escaped FF 00 bytes
    # of compressed pixels. Check subsequent scans in progressive JPEGs too.
    pos = 2
    while pos < len(data):
        match = MARKER.search(data, pos)
        if not match:
            break
        marker = match[1][0]
        pos = match.end()
        if marker == 0xD9:
            if pos != len(data):
                raise ValueError("JPEG has trailing data or another image")
            return
        if marker == 1 or 0xD0 <= marker <= 0xD7:
            continue
        length = int.from_bytes(data[pos:pos+2], "big")
        if length < 2 or pos + length > len(data):
            break
        payload = data[pos+2:pos+length]
        pos += length
        if marker == 0xFE or 0xE0 <= marker <= 0xEF:
            if marker == 0xE0 and payload.startswith(b"JFIF\0") and len(payload) == 14:
                continue
            if marker == 0xE1 and payload in ORIENTATIONS:
                continue
            if marker == 0xE2 and payload.startswith(b"ICC_PROFILE\0"):
                continue
            if marker == 0xEE and payload.startswith(b"Adobe") and len(payload) == 12:
                continue
            raise ValueError("JPEG contains camera, text or other private metadata")
    raise ValueError("incomplete JPEG")


def check_chunks(data, png):
    pos = 8 if png else 12
    if not png and int.from_bytes(data[4:8], "little") + 8 != len(data):
        raise ValueError("invalid WebP length or trailing data")
    while pos + 8 <= len(data):
        if png:
            size, chunk = struct.unpack_from(">I4s", data, pos)
            pos += size + 12
            if chunk == b"IEND" and pos == len(data) and size == 0:
                return
        else:
            chunk, size = struct.unpack_from("<4sI", data, pos)
            pos += size + 8 + size % 2
        if chunk not in (PNG_CHUNKS if png else WEBP_CHUNKS):
            raise ValueError("unsupported metadata or image chunk " + repr(chunk))
    if png or pos != len(data):
        raise ValueError("incomplete image")


def check_file(path, data):
    extension = Path(path).suffix.lower()
    if (extension in RAW or data.startswith((b"II*\0", b"MM\0*", b"8BPS", b"FUJIFILMCCD-RAW"))
            or data[4:8] == b"ftyp"):
        raise ValueError("raw camera file or unsupported media container")
    if data.startswith(b"\xff\xd8"):
        check_jpeg(data)
    elif data.startswith(b"\x89PNG\r\n\x1a\n"):
        check_chunks(data, True)
    elif data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        check_chunks(data, False)
    elif extension in PHOTOS or path.startswith("images/"):
        raise ValueError("unrecognised photo format")
    else:
        return False
    return True


def staged_photos(all_files):
    changed = None
    if not all_files:
        # --no-renames exposes a move as a deletion plus an addition.
        names = subprocess.check_output(["git", "diff", "--cached", "--no-renames",
                                         "--name-only", "--diff-filter=AMT", "-z"])
        changed = set(names.split(b"\0"))
    files = subprocess.check_output(["git", "ls-files", "--stage", "-z"])
    with subprocess.Popen(["git", "cat-file", "--batch"], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE) as blobs:
        for row in files.split(b"\0"):
            if not row:
                continue
            description, name = row.split(b"\t", 1)
            if changed is not None and name not in changed:
                continue
            mode, oid, stage = description.split()
            if stage != b"0" or not mode.startswith(b"100"):
                raise ValueError("unresolved entry or non-file " + repr(os.fsdecode(name)))
            blobs.stdin.write(oid + b"\n")
            blobs.stdin.flush()
            header = blobs.stdout.readline().split()
            if len(header) != 3 or header[:2] != [oid, b"blob"]:
                raise ValueError("unable to read staged blob")
            size = int(header[2])
            if not all_files and size > MAX_NEW_FILE_BYTES:
                raise ValueError(f"{os.fsdecode(name)!r} exceeds the 12 MiB safety limit. Compress or review it first.")
            data = blobs.stdout.read(size)
            if blobs.stdout.read(1) != b"\n":
                raise ValueError("incomplete staged file")
            yield os.fsdecode(name), data
    if blobs.returncode:
        raise ValueError("Git could not read the index")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--all", action="store_true", help="check every file in the Git index")
    args = parser.parse_args()
    os.chdir(Path(__file__).resolve().parent)
    blocked = checked = 0
    for path, data in staged_photos(args.all):
        try:
            checked += check_file(path, data)
        except ValueError as error:
            blocked += 1
            print(f"Blocked {path!r} ({error})", file=sys.stderr)
    if blocked:
        print("Keep originals outside Git. Export clean static WebP, JPEG or PNG copies and run the check again.", file=sys.stderr)
        return 1
    print(f"Photo privacy check passed for {checked} staged images.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(f"Photo privacy check could not finish ({error})")
