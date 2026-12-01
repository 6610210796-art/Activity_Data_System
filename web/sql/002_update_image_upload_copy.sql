-- Update only the original default copy; custom admin edits are preserved.
UPDATE site_content
SET content_value = 'JPG หรือ PNG ได้สูงสุด 5 ภาพ ระบบจะย่อเป็น JPEG อัตโนมัติ ภาพละไม่เกิน 800 KB และขนาดรวมไม่เกิน 3.5 MB'
WHERE content_key = 'form1.help.images'
  AND content_value IN (
    'อย่างน้อย 1 ภาพ สูงสุด 5 ภาพ JPG/PNG ไม่เกิน 5 MB ต่อภาพ',
    'JPG หรือ PNG ขนาดไม่เกิน 5 MB ต่อภาพ (อย่างน้อย 1 ภาพ สูงสุด 5 ภาพ)'
  );

UPDATE site_content
SET content_value = 'JPG หรือ PNG ได้สูงสุด 5 ภาพ ระบบจะย่อเป็น JPEG อัตโนมัติ ภาพละไม่เกิน 800 KB และขนาดรวมไม่เกิน 3.5 MB'
WHERE content_key = 'form1.upload.requirements'
  AND content_value = 'JPG หรือ PNG ขนาดไม่เกิน 5 MB ต่อภาพ (อย่างน้อย 1 ภาพ สูงสุด 5 ภาพ)';

UPDATE site_content
SET content_value = '1 ภาพ JPG/PNG สัดส่วนภาพ 16:9 ระบบจะย่อเป็น JPEG อัตโนมัติไม่เกิน 800 KB'
WHERE content_key = 'form2.help.banner'
  AND content_value = '1 ภาพ JPG/PNG ไม่เกิน 5 MB สัดส่วนภาพ 16:9';

UPDATE site_content
SET content_value = 'ระบบย่อภาพแล้วแต่ยังมีขนาดเกินกำหนด กรุณาเลือกภาพที่มีขนาดเล็กลง'
WHERE content_key = 'err.image.size'
  AND content_value = 'ภาพแต่ละไฟล์ต้องมีขนาดไม่เกิน 5 MB';
