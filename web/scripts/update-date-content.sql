-- อัปเดตข้อความช่วงไตรมาสให้แสดงเฉพาะปี พ.ศ.
-- ใช้กับฐานข้อมูลที่มี key นี้จากเวอร์ชันก่อนหน้าแล้ว (seed แบบ INSERT IGNORE จะไม่แก้แถวเดิม)
-- รันด้วยผู้ใช้ที่มีสิทธิ์ UPDATE ตาราง site_content เท่านั้น ไฟล์นี้ไม่ได้เชื่อมต่อฐานข้อมูลอัตโนมัติ

UPDATE site_content
SET content_value = 'ไตรมาสนี้คือ {beRange}'
WHERE content_key = 'form.date.quarter_range';

-- หมายเหตุ: key ใหม่ของปฏิทินภาษาไทย (date.*) เพิ่มด้วย scripts/seed-site-content.mjs
-- และ key form.date.year_hint / form.date.selected_be ไม่ได้ใช้ใน UI แล้ว แต่ยังเก็บไว้ในตารางเพื่อไม่กระทบประวัติเดิม
