-- อัปเดตข้อความช่วงไตรมาสและบันทึกประวัติสำหรับ TiDB

START TRANSACTION;

SELECT id, content_value, updated_by
FROM site_content
WHERE content_key = 'form.date.quarter_range'
FOR UPDATE;

INSERT INTO content_history (content_id, old_value, new_value, changed_by)
SELECT id, content_value, 'ไตรมาสนี้คือ {beRange}', updated_by
FROM site_content
WHERE content_key = 'form.date.quarter_range'
  AND NOT (content_value <=> 'ไตรมาสนี้คือ {beRange}');

UPDATE site_content
SET content_value = 'ไตรมาสนี้คือ {beRange}'
WHERE content_key = 'form.date.quarter_range';

COMMIT;

-- หมายเหตุ: key ใหม่ของปฏิทินภาษาไทย (date.*) เพิ่มด้วย scripts/seed-site-content.mjs
-- และ key form.date.year_hint / form.date.selected_be ไม่ได้ใช้ใน UI แล้ว แต่ยังเก็บไว้ในตารางเพื่อไม่กระทบประวัติเดิม
