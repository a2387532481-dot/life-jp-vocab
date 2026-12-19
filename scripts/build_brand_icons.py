"""Render the editable pixel wordmark into Expo's platform icon assets.

Requires Pillow (python -m pip install Pillow). No font files or API keys needed.
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets/images'
BACKGROUND = '#E3483D'
INK = '#FFF3D6'
SHADOW = '#892C2A'

# One character per row of square pixels, with two-pixel strokes on the 日.
WO = (
    '.....###.#.#....',
    '.#####...#..#...',
    '....##...#...#..',
    '....##...#......',
    '.##############.',
    '....##...#......',
    '....##...#...#..',
    '....####.#..##..',
    '.#####...####...',
    '....##....##....',
    '....##...###....',
    '....##..##.##.#.',
    '...##..#....###.',
    '...#............',
)
RI = (
    '############',
    '############',
    '##........##',
    '##........##',
    '##........##',
    '##........##',
    '############',
    '############',
    '##........##',
    '##........##',
    '##........##',
    '##........##',
    '############',
    '############',
)


def wordmark_mask():
    mask = Image.new('L', (32, 14))
    for offset, glyph in ((0, WO), (20, RI)):
        for y, row in enumerate(glyph):
            for x, value in enumerate(row):
                if value == '#':
                    mask.putpixel((offset + x, y), 255)
    return mask.crop(mask.getbbox())


def foreground(size, shadow=True):
    mask = wordmark_mask()
    layer = Image.new('RGBA', (size, size))
    x, y = (size - mask.width) // 2, (size - mask.height) // 2
    if shadow:
        layer.paste(SHADOW, (x + 1, y + 2), mask)
    layer.paste(INK if shadow else '#FFFFFF', (x, y), mask)
    return layer


def decorated_icon(size):
    icon = Image.new('RGBA', (size, size), BACKGROUND)
    draw = ImageDraw.Draw(icon)
    draw.line((6, 12, 6, 6, 16, 6), fill='#FF8F68', width=1)
    draw.line((size - 17, size - 7, size - 7, size - 7, size - 7, size - 13), fill='#B8322F', width=1)
    return Image.alpha_composite(icon, foreground(size)).convert('RGB')


def write_svg(icon):
    # Editable master uses only solid pixel rectangles, with no embedded fonts.
    shapes = []
    for y in range(icon.height):
        for x in range(icon.width):
            r, g, b = icon.getpixel((x, y))
            color = f'#{r:02X}{g:02X}{b:02X}'
            if color != BACKGROUND:
                shapes.append(f'  <rect x="{x}" y="{y}" width="1" height="1" fill="{color}"/>')
    svg = '\n'.join([
        '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 48 48" shape-rendering="crispEdges" role="img" aria-label="我日像素图标">',
        f'  <rect width="48" height="48" fill="{BACKGROUND}"/>',
        *shapes,
        '</svg>',
        '',
    ])
    (ASSETS / 'wori-icon.svg').write_text(svg, encoding='utf-8')


def main():
    icon = decorated_icon(48)
    write_svg(icon)
    icon.resize((1024, 1024), Image.Resampling.NEAREST).save(ASSETS / 'icon.png')
    # Android's 64-pixel canvas keeps the 32x16-pixel mark in its circular safe zone.
    foreground(64).resize((1024, 1024), Image.Resampling.NEAREST).save(ASSETS / 'android-icon-foreground.png')
    Image.new('RGB', (1024, 1024), BACKGROUND).save(ASSETS / 'android-icon-background.png')
    foreground(64, shadow=False).resize((1024, 1024), Image.Resampling.NEAREST).save(ASSETS / 'android-icon-monochrome.png')
    # Keep the wordmark large on the splash screen, which supplies its own backdrop.
    foreground(40).resize((1024, 1024), Image.Resampling.NEAREST).save(ASSETS / 'splash-icon.png')
    icon.resize((48, 48), Image.Resampling.NEAREST).save(ASSETS / 'favicon.png')
    print('Rendered 我日 pixel icons (opaque iOS PNG, adaptive Android layers, splash and favicon).')


if __name__ == '__main__':
    main()
