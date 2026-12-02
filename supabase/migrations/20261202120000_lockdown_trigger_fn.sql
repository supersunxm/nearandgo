-- log_change() ใช้เป็น trigger เท่านั้น ไม่ให้ผู้ใช้ทั่วไปเรียกผ่าน API
revoke execute on function log_change() from public, anon, authenticated;
