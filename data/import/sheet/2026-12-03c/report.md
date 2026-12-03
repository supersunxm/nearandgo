# รายงานตรวจข้อมูลก่อนนำเข้า

ตรวจเมื่อ 2026-12-03 (เวลาไทย) จากไฟล์: `data/import/venues.csv` (สถานที่ 111 แถว), `data/import/artists.csv` (ศิลปิน 66 แถว), `data/import/sheet/2026-12-03c/venues.csv` (สถานที่ 112 แถว), `data/import/sheet/2026-12-03c/artists.csv` (ศิลปิน 136 แถว), `data/import/sheet/2026-12-03c/events.csv` (งาน 129 แถว)

## สรุป

- งานที่ผ่าน พร้อมนำเข้า: **127** งาน (0 งานขึ้น "แสดง", 126 งาน "รอตรวจ", 1 งาน "ซ่อน")
- งานที่ข้าม: **2** งาน
- สถานที่: 112 แห่ง · ศิลปิน: 136 ราย
- ข้อสังเกต (ไม่ข้าม แต่ควรดู): 75 ข้อ

## งานที่ข้าม (ไม่นำเข้า)

| ไฟล์:แถว | ชื่องาน | เหตุผล |
|---|---|---|
| data/import/sheet/2026-12-03c/events.csv:62 | THE GIFT PORTAL UNLOCK YOUR MOMENT WITH LINGLING | งานจบไปแล้ว (2026-12-02) |
| data/import/sheet/2026-12-03c/events.csv:64 | THE MALL LIFESTORE GOODIES FEST | งานจบไปแล้ว (2026-12-01) |

สาเหตุที่พบบ่อย: งานจบไปแล้ว … (2 งาน)

## ศิลปินที่ยังไม่มีในตารางศิลปิน

งานยังนำเข้าได้ และเก็บรายชื่อเดิมไว้ แต่จะยังไม่ผูกกับหน้าศิลปิน ถ้าเป็นศิลปินที่อยากให้คนติดตามได้ ให้เพิ่มใน `data/import/artists.csv`

Vayupad Ruttanapet (4 งาน) · BUTTERBEAR & BIANCABEAR (3 งาน) · Tap To Smile (2 งาน) · Nobuyoshi Araki (2 งาน) · Emi Kusano (2 งาน) · Pierre et Gilles (2 งาน) · OPEL · VICKY · SOLUTION KISS · TAN & FRIENDS · DALE · PHUKAN · @antonepong และ 10 ดีไซเนอร์ไทย · SOMDEE · Jeff Aphisit · JAYOTO · DuMunDI Mascots · Sesame Street Characters · 38 ศิลปินนานาชาติ อาทิ Bill Viola · มานิต ศรีวานิชภูมิ · เพลินจันทร์ วิญญรัตน์ · Nic Dunlop · นักเรียนโรงเรียนนานาชาติ Ramkhamhaeng Advent International School (RAIS) · ศุภมาส ทวีโชติภัทร์ (Supamas Taveechotipart) · มาโนช กิตติชีวัน (Manoth Kitticheewan) · ไกรสิทธิ์ โภคสวัสดิ์ (Kraisit Bhokasawat) · นักเรียนประถมและมัธยม RBIS International School · Dr Adam Kaasa · Lychee Chin · วสันต์ สิทธิเขตต์ · วรรณพร ฉิมบรรจง และศิลปินไทย-นานาชาติ · ELLA · DMD Trainee · DMD Mascot · Kang Ziqi · Bitter Brothers · Sararn Ensemble · Frank Rovillstone · Nurse and Her Jazz Cats · Weiwei Han · Tony Ardawan · Tabitha King · Johnnifer · ไข่มุก-มู่หลาน · นิต้า-ยูวเฟิร์น · นก สินจัย · กบ ทรงสิทธิ์ · เอมี่ ทสร · ป๋อมแป๋ม นิติ · ดวงดาว จารุจินดา · LEMON SOUP · MORVASU · MILLIESNOW (2 ธ.ค. DUCK 01) / LANDOKMAI · TITAYAH · ROYPIM · TEYATAYE (9 ธ.ค. DUCK 02) / SAUCE BKK · MUTE. · ELEVEN (23 ธ.ค. DUCK 03) · AES+F · Ong Kian Peng · Marie Lloyd Paspe · Sin Wai Kin · Song Kun · Apulu Pati Tyrell · Yeoh Choo Kuan · Chen Yanran · Breda Lynch · Ralf Tooten · Wasinburee Supanichvoraparch · Max Hooper Schneider · Leiko Ikemura · Renato Leotta · Chatchai Puipia · Parada Wiratsawee · Margret Eicher · Liu Jianhua · Teerapon Sisung · Sun Yuan & Peng Yu · Pathompol Tesprateep · Htein Lin · Kornkarn Rungsawang · Udom Taephanich · Channatip Chanvipava · Mel Chin · Amanda Coogan · Sonia Hamza · Sakarin Krue-on · Ri · Soe Yu Nwe · Mariam Suhail · Sudaporn Teja · Un Cheng · Woo Hannah

## ข้อสังเกต

| ไฟล์:แถว | ชื่อ | เรื่อง |
|---|---|---|
| data/import/sheet/2026-12-03c/venues.csv:54 | ตลาดนัดจตุจักร | ไม่รู้จักประเภทสถานที่ "ตลาด" ใส่เป็น "อื่นๆ" |
| data/import/sheet/2026-12-03c/venues.csv:55 | ตลาด อ.ต.ก. | ไม่รู้จักประเภทสถานที่ "ตลาด" ใส่เป็น "อื่นๆ" |
| data/import/sheet/2026-12-03c/venues.csv:56 | ปากคลองตลาด | ไม่รู้จักประเภทสถานที่ "ตลาด" ใส่เป็น "อื่นๆ" |
| data/import/sheet/2026-12-03c/venues.csv:57 | ตลาดน้ำคลองลัดมะยม | ไม่รู้จักประเภทสถานที่ "ตลาด" ใส่เป็น "อื่นๆ" |
| data/import/sheet/2026-12-03c/venues.csv:73 | จ๊อดแฟร์ รัชดา | ไม่รู้จักประเภทสถานที่ "ตลาด" ใส่เป็น "อื่นๆ" |
| data/import/sheet/2026-12-03c/venues.csv:74 | ตลาดนัดเลียบด่วนแดนเนรมิต | ไม่รู้จักประเภทสถานที่ "ตลาด" ใส่เป็น "อื่นๆ" |
| data/import/sheet/2026-12-03c/venues.csv:75 | ตลาดนัดรถไฟ ศรีนครินทร์ | ไม่รู้จักประเภทสถานที่ "ตลาด" ใส่เป็น "อื่นๆ" |
| data/import/sheet/2026-12-03c/venues.csv:93 | ตลาดน้ำตลิ่งชัน | ไม่รู้จักประเภทสถานที่ "ตลาด" ใส่เป็น "อื่นๆ" |
| data/import/sheet/2026-12-03c/venues.csv:94 | ตลาดน้ำบางน้ำผึ้ง | ไม่รู้จักประเภทสถานที่ "ตลาด" ใส่เป็น "อื่นๆ" |
| data/import/sheet/2026-12-03c/artists.csv:2 | Bodyslam | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:3 | Potato | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:4 | Three Man Down | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:5 | TaitosmitH | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:6 | Tilly Birds | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:7 | Palmy | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:8 | Jeff Satur | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:9 | BOWKYLION | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:10 | The Toys | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:11 | Ink Waruntorn | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:12 | Nont Tanont | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:13 | Billkin | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:14 | PP Krit | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:15 | 4EVE | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:16 | PROXIE | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:17 | MILLI | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:18 | F.HERO | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:19 | Polycat | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:20 | Violette Wautier | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:21 | Slot Machine | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:22 | PiXXiE | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:23 | DEXX | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:24 | ATLAS | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:25 | PERSES | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:26 | TEN | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:27 | TREASURE | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:28 | LYKN | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:29 | BIG ASS | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:30 | LIPTA | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:31 | WANYAi | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:32 | No One Else | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:33 | Pop Pongkool | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:34 | VVV | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:35 | SCRUBB | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:36 | SERIOUS BACON | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:37 | PURPEECH | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:38 | Malcolm Todd | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:39 | Tomohisa Yamashita | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:40 | BOYNEXTDOOR | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:41 | Boyd Kosiyabong | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:42 | BTS | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:43 | BUS | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:44 | MAHIRU | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:45 | JASP.ER | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:46 | Jackie Jackrin | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:47 | TIMETHAI | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:48 | Oat Pramote | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:49 | FOURTH | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:50 | PSYCHIC FEVER | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:51 | GALCHANIE | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:52 | JAYLERR | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:53 | TATTOO COLOUR | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:54 | MODERNDOG | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:55 | Groove Riders | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:56 | The Parkinson | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:57 | Triumphs Kingdom | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:58 | FLURE | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:59 | William Jakrapatr | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:60 | Est Supha | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:61 | Mile Phakphum | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:62 | Apo Nattawin | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:63 | Tata Young | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:64 | Christina Aguilar | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:65 | Mos Patiparn | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:66 | Baitoey R-Siam | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
| data/import/sheet/2026-12-03c/artists.csv:67 | Joey Phuwasit | ศิลปินซ้ำ ใช้ข้อมูลแถวล่าสุดแทน |
