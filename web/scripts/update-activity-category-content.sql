-- อัปเดตข้อความช่วยเหลือช่อง "ประเภทของกิจกรรม" ให้ตรงกับ Dropdown แบบใหม่
-- เฉพาะแถวที่มีอยู่แล้วใน site_content (seed แบบ INSERT IGNORE จะไม่แก้แถวเดิม)
-- รันด้วยผู้ใช้ที่มีสิทธิ์ UPDATE ตาราง site_content เท่านั้น ไฟล์นี้ไม่ได้เชื่อมต่อฐานข้อมูลอัตโนมัติ

UPDATE site_content
SET content_value = 'เลือกประเภทที่ใกล้เคียงที่สุด กดไอคอน (i) เพื่อดูคำอธิบายทุกประเภท'
WHERE content_key = 'form1.help.activity_type';

-- key ใหม่ form1.activity_type.info / form1.activity_type.popover_title / form1.activity_type.popover_close
-- เพิ่มด้วย scripts/seed-site-content.mjs (INSERT IGNORE)
