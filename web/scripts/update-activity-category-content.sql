-- อัปเดตข้อความช่วยเหลือประเภทกิจกรรมและบันทึกประวัติสำหรับ TiDB

START TRANSACTION;

SELECT id, content_value, updated_by
FROM site_content
WHERE content_key = 'form1.help.activity_type'
FOR UPDATE;

INSERT INTO content_history (content_id, old_value, new_value, changed_by)
SELECT id, content_value,
       'เลือกประเภทที่ใกล้เคียงที่สุด กดไอคอน (i) เพื่อดูคำอธิบายทุกประเภท',
       updated_by
FROM site_content
WHERE content_key = 'form1.help.activity_type'
  AND NOT (
    content_value <=> 'เลือกประเภทที่ใกล้เคียงที่สุด กดไอคอน (i) เพื่อดูคำอธิบายทุกประเภท'
  );

UPDATE site_content
SET content_value = 'เลือกประเภทที่ใกล้เคียงที่สุด กดไอคอน (i) เพื่อดูคำอธิบายทุกประเภท'
WHERE content_key = 'form1.help.activity_type';

COMMIT;

-- key ใหม่ form1.activity_type.info / form1.activity_type.popover_title / form1.activity_type.popover_close
-- เพิ่มด้วย scripts/seed-site-content.mjs (INSERT IGNORE)
