"""
สร้างไอคอนแอปและหน้าเปิดแอปจากโลโก้ไฟล์เดียว public/brand/logo.png
เปลี่ยนโลโก้: แทนที่ไฟล์นั้น แล้วรัน  python3 scripts/brand/make-app-icons.py
(ไม่แตะ assets/favicon.png ของเว็บ)

วิธีทำ: ตัดเฉพาะตัวโลโก้ (ส่วนที่สว่าง) ออกจากกรอบสี่เหลี่ยมดำ แล้ววางบนพื้น Obsidian Ink
"""
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
INK = (0x18, 0x18, 0x1B)
src = Image.open(ROOT / 'public/brand/logo.png').convert('RGBA')

# ตัวโลโก้ = พิกเซลที่สว่างกว่าพื้นดำ (ขอบนุ่มตามความสว่าง)
lum = src.convert('L')
alpha = lum.point(lambda v: 0 if v < 60 else 255 if v > 110 else int((v - 60) * 255 / 50))
# ตัดขอบกรอบสี่เหลี่ยม (เส้นขอบบางๆ และเงาสะท้อน) ออก: ใช้เฉพาะด้านในกรอบ ห่างขอบ ~8%
inner = src.getchannel('A').point(lambda v: 255 if v > 250 else 0)
for _ in range(3):
    inner = inner.filter(ImageFilter.MinFilter(15))
alpha = Image.composite(alpha, Image.new('L', src.size, 0), inner)
glyph = src.copy()
glyph.putalpha(alpha)
glyph = glyph.crop(alpha.point(lambda v: 255 if v > 8 else 0).getbbox())


def place(size, frac, bg=None):
    """วางตัวโลโก้กลางภาพ ให้ด้านยาวเท่ากับ frac ของขนาดภาพ"""
    canvas = Image.new('RGBA', (size, size), bg + (255,) if bg else (0, 0, 0, 0))
    g = glyph.copy()
    s = frac * size / max(g.size)
    g = g.resize((round(g.width * s), round(g.height * s)), Image.LANCZOS)
    canvas.alpha_composite(g, ((size - g.width) // 2, (size - g.height) // 2))
    return canvas


out = ROOT / 'assets'
place(1024, 0.62, INK).convert('RGB').save(out / 'icon.png')            # iOS / ทั่วไป (ห้ามโปร่งใส)
place(1024, 0.50).save(out / 'android-icon-foreground.png')               # Android: อยู่ในพื้นที่ปลอดภัยของไอคอนวงกลม
Image.new('RGB', (1024, 1024), INK).save(out / 'android-icon-background.png')
mono = place(1024, 0.50)
white = Image.new('RGBA', mono.size, (255, 255, 255, 255))
white.putalpha(mono.getchannel('A'))
white.save(out / 'android-icon-monochrome.png')                           # Android 13+ ไอคอนสีเดียวตามธีม
place(1024, 0.80).save(out / 'splash-icon.png')                            # หน้าเปิดแอป (พื้นสีตั้งใน app.json)
print('ok')
