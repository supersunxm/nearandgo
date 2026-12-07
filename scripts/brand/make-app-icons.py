"""
สร้างไอคอนแอปและหน้าเปิดแอปจากตัวโลโก้ scripts/brand/mark.png (พื้นโปร่งใส ตัดชิดตัวโลโก้)
เปลี่ยนโลโก้: แทนที่ mark.png (และ public/brand/logo.png, apple-touch-icon.png, assets/favicon.png) แล้วรัน
  python3 scripts/brand/make-app-icons.py
(สคริปต์นี้สร้างเฉพาะไอคอนแอปใน assets/ ไม่แตะ favicon ของเว็บ)

ไฟล์ต้นฉบับโลโก้: NearandGO logo (G + หมุด + ลูกศรนำทาง) พื้น Obsidian Ink #18181B
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
INK = (0x18, 0x18, 0x1B)
glyph = Image.open(ROOT / 'scripts/brand/mark.png').convert('RGBA')


def place(size, frac, bg=None, g=None):
    """วางตัวโลโก้กลางภาพ ให้ด้านยาวเท่ากับ frac ของขนาดภาพ"""
    canvas = Image.new('RGBA', (size, size), bg + (255,) if bg else (0, 0, 0, 0))
    g = (g or glyph).copy()
    s = frac * size / max(g.size)
    g = g.resize((round(g.width * s), round(g.height * s)), Image.LANCZOS)
    canvas.alpha_composite(g, ((size - g.width) // 2, (size - g.height) // 2))
    return canvas


out = ROOT / 'assets'
place(1024, 0.66, INK).convert('RGB').save(out / 'icon.png')            # iOS / ทั่วไป (ห้ามโปร่งใส)
place(1024, 0.56).save(out / 'android-icon-foreground.png')               # Android: อยู่ในพื้นที่ปลอดภัยของไอคอนวงกลม
Image.new('RGB', (1024, 1024), INK).save(out / 'android-icon-background.png')

# Android 13+ ไอคอนสีเดียวตามธีม: ใช้ความสว่างของโลโก้เป็นความทึบ (ส่วนมืดเช่นรูหมุดและขอบลูกศรโปร่งใส)
on_black = Image.new('RGBA', glyph.size, (0, 0, 0, 255))
on_black.alpha_composite(glyph)
lum = on_black.convert('L').point(lambda v: 0 if v < 40 else 255)
mono_src = Image.new('RGBA', glyph.size, (255, 255, 255, 255))
mono_src.putalpha(lum)
place(1024, 0.56, g=mono_src).save(out / 'android-icon-monochrome.png')

place(1024, 0.80).save(out / 'splash-icon.png')                            # หน้าเปิดแอป (พื้นสีตั้งใน app.json)
print('ok')
