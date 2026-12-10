# SEO ของเว็บ Near & GO

ทุกอย่างสร้างตอน build (`npm run build:web` → `scripts/snapshot.mjs` ดึงข้อมูลจาก Supabase แล้วทำ `sitemap.xml` + `robots.txt`)

- **ที่อยู่เว็บ**: ตั้ง `EXPO_PUBLIC_SITE_URL` (เช่น `https://nearandgo.com`) ใน Vercel → canonical, sitemap, robots, og:url, JSON-LD ใช้ค่านี้ทั้งหมด (ค่าเริ่มต้น `https://nearandgo.vercel.app`)
- **หน้าที่มี metadata**: หน้าแรก, ค้นหา, แผนที่, รายการสถานที่/ศิลปิน, และหน้างาน/สถานที่/ศิลปินทุกหน้า (`src/lib/seo.ts` → `pageMeta()`)
- **รูปแชร์**: ใช้รูปปกของหน้านั้น ถ้าไม่มีใช้ `public/brand/og.png` (1200×630)
- **JSON-LD**: งาน = `Event`, สถานที่ = `Place` (ShoppingCenter/ArtGallery/…), ศิลปิน = `PerformingGroup`, หน้าแรก = `WebSite` + `Organization`
- **admin** (`/desk-7k4m2q`): `noindex` + `Disallow` ใน robots.txt
- เมื่อเปลี่ยนโดเมน: ตั้ง env แล้ว redeploy, เพิ่ม redirect จากโดเมนเก่า, ส่ง sitemap ใหม่ใน Search Console

## Google Search Console
1. เข้า search.google.com/search-console → Add property → เลือก "Domain" ใส่ `nearandgo.com`
2. เอา TXT record ที่ Google ให้ ไปเพิ่มใน Cloudflare DNS แล้วกด Verify
3. เมนู Sitemaps → ใส่ `sitemap.xml` → Submit
4. เมนู URL inspection → ลองตรวจหน้าแรกและหน้างาน 1 หน้า → Request indexing
