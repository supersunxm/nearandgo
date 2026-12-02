# Near & GO

แอปดูว่า **ตอนนี้มีงานอะไรใกล้ฉัน** — งานในห้าง หอศิลป์ คอนเสิร์ต ป๊อปอัป ฯลฯ
เขียนโค้ดชุดเดียว ได้ทั้งเว็บ, iOS และ Android (ใช้ [Expo](https://expo.dev))

ตอนนี้ทำแล้ว: หน้าแรก **"ใกล้ฉัน"** (งานวันนี้ในระยะ 500 ม. / 1 กม. / 3 กม., กรองตามหมวด, ใช้ตำแหน่งจริงได้)
หน้าอื่น (แผนที่ ศิลปิน สถานที่ ค้นหา) ยังเป็นหน้า "กำลังทำ"

## ข้อมูลงานมาจากไหน

ตอนนี้ยังไม่มีฐานข้อมูล ข้อมูลงานอยู่ในไฟล์ `data/events.csv` (export มาจาก Google Sheet ตั้งต้น)
แสดงเฉพาะแถวที่ `publish_status` = `แสดง`

อัปเดตข้อมูล:
1. ใน Google Sheet กด File → Download → CSV
2. เอาไฟล์มาวางทับ `data/events.csv`
3. รัน `npm run data` (แปลงเป็น `src/data/events.json`) แล้ว commit ทั้งสองไฟล์

กำลังย้ายไป Supabase: โครงฐานข้อมูลและสคริปต์ตรวจ/นำเข้า CSV จาก Gemini อยู่ใน [docs/database.md](docs/database.md)

## รันบนเครื่องตัวเอง

ต้องมี [Node.js](https://nodejs.org) 20 ขึ้นไป

```bash
npm install
npm run web        # เปิดในเบราว์เซอร์
npm start          # สแกน QR ด้วยแอป Expo Go เพื่อเปิดบนมือถือ
```

ทดสอบเวลาอื่นได้โดยเติมท้ายลิงก์ เช่น `/?at=2026-12-05T15:30` (เวลาไทย)

## Deploy เว็บ (Vercel)

repo นี้ผูกกับ Vercel แล้ว: **push ขึ้น `main` = เว็บอัปเดตเอง** ภายใน 1–2 นาที
ตั้งค่าอยู่ใน `vercel.json` (build ด้วย `expo export --platform web` ได้ไฟล์ใน `dist/`)

build เองบนเครื่อง: `npm run build:web` แล้วดูไฟล์ใน `dist/`

## โครงโปรเจกต์

```
data/events.csv          ข้อมูลงานจากชีต
scripts/csv-to-json.mjs  แปลง CSV → JSON
src/app/                 แต่ละไฟล์ = 1 หน้า (Expo Router)
  index.tsx              หน้า "ใกล้ฉัน"
src/components/          ชิ้นส่วน UI (การ์ดกระจก, แถบเมนู, แถวงาน)
src/lib/                 คำนวณเวลาไทย, ระยะทาง, หมวด, ราคา
supabase/migrations/     โครงตารางฐานข้อมูล
scripts/db/              ตรวจและนำเข้า CSV เข้าฐานข้อมูล
data/import/             รายชื่อสถานที่/ศิลปินหลัก และไฟล์งานที่รอนำเข้า
```
