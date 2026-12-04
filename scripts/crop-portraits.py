#!/usr/bin/env python3
"""Crop the Owner's character sheets into web-size portraits (brief 07).

Each source is a 1024x1024 jpeg with two pictures side by side: the normal face
on the left, the sinister face on the right, split by a black line near x 506-516.
This script splits each sheet at the divider, crops each half to a square
head-and-shoulders box (face centred, name badges and labels cut out), and saves
384x384 webp files to public/portraits/<id>-normal.webp and <id>-sinister.webp.

The source jpegs are read, never committed. Re-run after changing a box:

    python3 scripts/crop-portraits.py [SOURCE_DIR] [--sheet OUT.png]

SOURCE_DIR defaults to assets/Kiroween/characters (relative to the repo root).
--sheet also writes a contact sheet of all 12 crops. Needs Pillow.
"""

import os
import sys

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'public', 'portraits')
SIZE = 384
MAX_BYTES = 40 * 1024

# The two halves of every sheet, either side of the black divider (x 506-516).
HALVES = {'normal': (0, 506), 'sinister': (516, 1024)}

# Cast id -> source file name (the janitor's sheet is called "custodian").
SOURCES = {
    'teacher': 'final teacher.jpeg',
    'principal': 'final principal.jpeg',
    'janitor': 'final custodian.jpeg',
    'classmate': 'final classmate.jpeg',
    'auntie': 'final auntie.jpeg',
    'nurse': 'final nurse.jpeg',
}

# Square crop per character and side, in coordinates INSIDE that half:
# (centre x, top y, side length). Each box keeps the face centred and stops
# above every badge, lanyard card and text label on the sheet.
BOXES = {
    'teacher': {'normal': (253, 60, 500), 'sinister': (252, 60, 500)},
    'principal': {'normal': (253, 70, 500), 'sinister': (252, 140, 500)},
    'janitor': {'normal': (253, 70, 500), 'sinister': (252, 70, 500)},
    'classmate': {'normal': (258, 181, 270), 'sinister': (250, 204, 270)},
    'auntie': {'normal': (256, 55, 375), 'sinister': (254, 160, 330)},
    'nurse': {'normal': (245, 70, 387), 'sinister': (235, 121, 387)},
}


def crop(sheet: Image.Image, side: str, box: tuple[int, int, int]) -> Image.Image:
    x0, x1 = HALVES[side]
    half = sheet.crop((x0, 0, x1, sheet.height))
    cx, top, side_len = box
    left = max(0, min(half.width - side_len, cx - side_len // 2))
    top = max(0, min(half.height - side_len, top))
    return half.crop((left, top, left + side_len, top + side_len)).resize((SIZE, SIZE), Image.LANCZOS)


def save_webp(img: Image.Image, path: str) -> int:
    """Save at the highest quality that stays under MAX_BYTES."""
    for quality in range(82, 30, -4):
        img.save(path, 'WEBP', quality=quality, method=6)
        size = os.path.getsize(path)
        if size <= MAX_BYTES:
            return size
    raise SystemExit(f'{path}: over {MAX_BYTES} bytes even at low quality')


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    sheet_out = None
    if '--sheet' in sys.argv:
        sheet_out = sys.argv[sys.argv.index('--sheet') + 1]
        args = [a for a in args if a != sheet_out]
    src_dir = args[0] if args else os.path.join(ROOT, 'assets', 'Kiroween', 'characters')
    os.makedirs(OUT_DIR, exist_ok=True)

    crops = []
    total = 0
    for cid, name in SOURCES.items():
        sheet = Image.open(os.path.join(src_dir, name)).convert('RGB')
        for side in ('normal', 'sinister'):
            img = crop(sheet, side, BOXES[cid][side])
            path = os.path.join(OUT_DIR, f'{cid}-{side}.webp')
            size = save_webp(img, path)
            total += size
            crops.append((cid, side, img))
            print(f'{cid}-{side}.webp  {size / 1024:.1f} KB')
    print(f'total {total / 1024:.1f} KB')

    if sheet_out:
        pad, label = 12, 28
        cols = 4  # normal | sinister | normal | sinister
        rows = (len(crops) + cols - 1) // cols
        contact = Image.new('RGB', (cols * (SIZE + pad) + pad, rows * (SIZE + label + pad) + pad), (24, 20, 18))
        draw = ImageDraw.Draw(contact)
        for i, (cid, side, img) in enumerate(crops):
            x = pad + (i % cols) * (SIZE + pad)
            y = pad + (i // cols) * (SIZE + label + pad)
            contact.paste(img, (x, y + label))
            draw.text((x, y + 6), f'{cid} - {side}', fill=(240, 225, 200))
        contact.save(sheet_out)
        print(f'contact sheet: {sheet_out}')


if __name__ == '__main__':
    main()
