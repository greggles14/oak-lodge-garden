#!/usr/bin/env python3
"""Run with python3 tests/photo-privacy.py. No camera files or Git writes."""

from contextlib import contextmanager
import io
import os
from pathlib import Path
import runpy
import struct
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch


GUARD = runpy.run_path(str(Path(__file__).resolve().parents[1] / "check-photo-privacy.py"))
check = GUARD["check_file"]
# Header fixtures exercise container parsing only. No real GPS values are used.
ORIENTATION = bytes.fromhex("45786966000049492a0008000000010012010300010000000600000000000000")
GPS = bytes.fromhex("45786966000049492a0008000000010025880400010000001a00000000000000")
XMP = b'<rdf:Description exif:GPSLatitude="redacted"/>'


def jpeg(payload=b"", marker=0xe1):
    segment = struct.pack(">BBH", 255, marker, len(payload) + 2) + payload if payload else b""
    return b"\xff\xd8" + segment + b"\xff\xda\0\x02\xff\0\xe1\xff\xd9"


def webp(chunk, payload):
    body = b"WEBP" + chunk + struct.pack("<I", len(payload)) + payload + b"\0" * (len(payload) % 2)
    return b"RIFF" + struct.pack("<I", len(body)) + body


def png(chunk, payload):
    return (b"\x89PNG\r\n\x1a\n" + struct.pack(">I", len(payload)) + chunk + payload +
            b"\0" * 8 + b"IEND" + b"\0" * 4)


@contextmanager
def scratch():
    cwd = os.getcwd()
    with TemporaryDirectory() as directory:
        try:
            os.chdir(directory)
            yield
        finally:
            os.chdir(cwd)


class Privacy(unittest.TestCase):
    def test_clean(self):
        self.assertFalse(check("data.js", b"GPSLatitude"))
        self.assertTrue(check("one.jpg", jpeg()))
        self.assertTrue(check("two.jpeg", jpeg(ORIENTATION)))
        self.assertTrue(check("three.jpeg", jpeg(b"ICC_PROFILE\0", 0xe2)))
        self.assertTrue(check("four.png", png(b"IDAT", b"pixels")))
        self.assertTrue(check("five.webp", webp(b"VP8 ", b"pixels")))

    def test_reject(self):
        fixtures = [
            ("phone.jpeg", jpeg(GPS)), ("renamed.txt", jpeg(XMP)),
            ("trailer.jpg", jpeg() + jpeg(GPS)), ("embedded.jpeg", jpeg(ORIENTATION + GPS)),
            ("source.HeIc", jpeg()), ("source.tIf", b"raw"),
            ("hidden.bin", b"\0\0\0\x18ftypheic"), ("empty.jpg", b""),
            ("exif.webp", webp(b"EXIF", GPS)), ("xmp.webp", webp(b"XMP ", XMP)),
            ("exif.png", png(b"eXIf", GPS)), ("text.png", png(b"iTXt", XMP)),
            ("broken.png", png(b"IDAT", b"pixels")[:-1]), ("broken.webp", webp(b"VP8 ", b"p")[:-1]),
        ]
        for path, data in fixtures:
            with self.subTest(path=path), self.assertRaises(ValueError):
                check(path, data)

    def test_index_is_authoritative(self):
        # A clean file on disk must not let a previously staged, tagged photo pass.
        name = "Plant 1\ncopy.JPEG"
        content = jpeg(GPS)
        obj = b"1" * 40
        index = b"100644 " + obj + b" 0\t" + os.fsencode(name) + b"\0"
        batch = obj + b" blob " + str(len(content)).encode() + b"\n" + content + b"\n"
        with scratch(), patch.object(subprocess, "check_output", side_effect=[os.fsencode(name)+b"\0", index]) as git, \
                patch.object(subprocess, "Popen") as process:
            Path(name).write_bytes(b"working file")
            blobs = process.return_value.__enter__.return_value
            blobs.stdout = io.BytesIO(batch)
            blobs.returncode = 0
            self.assertEqual(list(GUARD["staged_photos"](False)), [(name, content)])
            blobs.stdin.write.assert_called_once_with(obj + b"\n")
            self.assertIn("--no-renames", git.call_args_list[0].args[0])
            self.assertIn("--cached", git.call_args_list[0].args[0])
            self.assertEqual(Path(name).read_bytes(), b"working file")


if __name__ == "__main__":
    unittest.main()
