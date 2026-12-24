#!/usr/bin/env python3
"""Generate lightweight display copies for every image referenced by data.js.

Keep the originals intact. Cards use small thumbnails. Enlargements and
thumbnail fallbacks for every JPEG use larger metadata-free WebP copies.
After changing photo paths in data.js, run python3 generate-thumbnails.py
from the project folder. Deploy images/thumbs/ and images/display/ with the
site. Use --display-only for large derivatives and the social preview.

This changes what the browser loads. It does not remove publicly tracked
originals or any previous copies of them from source control.
"""

from __future__ import annotations

import argparse
import io
import os
import sys
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    bundled = Path.home() / ".cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3"
    if bundled.is_file() and Path(sys.executable) != bundled:
        os.execv(str(bundled), [str(bundled), *sys.argv])
    raise SystemExit("Pillow is needed for photo conversion. Use a Python environment with Pillow installed.")


ROOT = Path(__file__).resolve().parent
DATA_FILE = ROOT / "data.js"
THUMB_ROOT = ROOT / "images" / "thumbs"
MAX_SIZE = (360, 540)
WEBP_QUALITY = 45
DISPLAY_ROOT = ROOT / "images" / "display"
DISPLAY_MAX_SIZE = (1920, 1920)
DISPLAY_QUALITY = 84


def referenced_images() -> list[Path]:
    paths = re.findall(
        r'images/[^\"]+?\.(?:webp|jpe?g)',
        DATA_FILE.read_text(encoding="utf-8"),
        flags=re.IGNORECASE,
    )
    return sorted({ROOT / path for path in paths})


def thumbnail_path(source: Path) -> Path:
    relative = source.relative_to(ROOT / "images").with_suffix(".webp")
    return THUMB_ROOT / relative


def generate(source: Path, destination: Path) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(source) as opened:
        image = ImageOps.exif_transpose(opened)
        image.thumbnail(MAX_SIZE, Image.Resampling.LANCZOS)
        if image.mode not in ("RGB", "RGBA"):
            image = image.convert("RGB")
        image.save(
            destination,
            "WEBP",
            quality=WEBP_QUALITY,
            method=6,
            exif=b"",
            icc_profile=None,
        )


def display_copy(source: Path) -> Path:
    """Process the primary image only. Phone JPEGs often include extra frames."""
    with Image.open(source) as opened:
        destination = DISPLAY_ROOT / source.relative_to(ROOT / "images").with_suffix(".webp")
        destination.parent.mkdir(parents=True, exist_ok=True)
        image = ImageOps.exif_transpose(opened)
        image.thumbnail(DISPLAY_MAX_SIZE, Image.Resampling.LANCZOS)
        # Convert phone Display P3 colours before dropping the embedded profile.
        if opened.info.get("icc_profile"):
            from PIL import ImageCms

            profile = ImageCms.ImageCmsProfile(io.BytesIO(opened.info["icc_profile"]))
            image = ImageCms.profileToProfile(image, profile, ImageCms.createProfile("sRGB"), outputMode="RGB")
        image.save(destination, "WEBP", quality=DISPLAY_QUALITY, method=4,
                   exif=b"", xmp=b"", icc_profile=None)
    with Image.open(destination) as check:
        if check.getexif() or check.info.get("xmp") or max(check.size) > max(DISPLAY_MAX_SIZE):
            raise ValueError(f"Check the display derivative for {source.name}")
    return destination


def generate_displays(sources: list[Path]) -> None:
    camera_files = sorted({source for source in sources if source.suffix.lower() in {".jpeg", ".jpg"}}
                          | {ROOT / "images" / "garden-plan.jpg"})
    with ThreadPoolExecutor(max_workers=3) as executor:
        displays = list(executor.map(display_copy, camera_files))
    size = sum(dest.stat().st_size for dest in displays)
    print(f"Display copies ready: {len(displays)} WebPs, {size / 1024 / 1024:.1f} MiB.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--display-only", action="store_true", help="Skip the small thumbnails.")
    args = parser.parse_args()
    sources = referenced_images()
    if len({thumbnail_path(src) for src in sources}) != len(sources):
        raise ValueError("Some images would share a thumbnail path. Rename the colliding files first.")
    missing = [source for source in sources if not source.exists()]
    if missing:
        joined = "\n".join(str(path.relative_to(ROOT)) for path in missing)
        raise SystemExit(f"Missing referenced images:\n{joined}")

    generate_displays(sources)
    if args.display_only:
        return

    written = 0
    source_bytes = 0
    thumb_bytes = 0
    for source in sources:
        destination = thumbnail_path(source)
        source_bytes += source.stat().st_size
        # Always rewrite: the size/quality recipe may have changed even when
        # the source photograph has not.
        generate(source, destination)
        written += 1
        thumb_bytes += destination.stat().st_size

    saving = 100 * (1 - thumb_bytes / source_bytes) if source_bytes else 0
    print(
        f"Thumbnail set ready: {len(sources)} files, {written} written, "
        f"{thumb_bytes / 1024 / 1024:.1f} MiB ({saving:.0f}% smaller than originals)."
    )


if __name__ == "__main__":
    main()
