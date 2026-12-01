-- เพิ่มข้อมูลภาพกิจกรรมที่เกิดขึ้นแล้ว
ALTER TABLE past_activity_images
  ADD COLUMN image_data MEDIUMBLOB NULL;

-- เพิ่มชนิดข้อมูลภาพกิจกรรมที่เกิดขึ้นแล้ว
ALTER TABLE past_activity_images
  ADD COLUMN mime_type VARCHAR(50) NULL;

-- เพิ่มข้อมูลภาพแบนเนอร์กิจกรรมที่วางแผนไว้
ALTER TABLE planned_activities
  ADD COLUMN banner_data MEDIUMBLOB NULL;

-- เพิ่มชนิดข้อมูลภาพแบนเนอร์กิจกรรมที่วางแผนไว้
ALTER TABLE planned_activities
  ADD COLUMN banner_mime VARCHAR(50) NULL;

-- เพิ่มข้อมูลภาพของเว็บไซต์
ALTER TABLE site_assets
  ADD COLUMN file_data MEDIUMBLOB NULL;

-- เพิ่มชนิดข้อมูลภาพของเว็บไซต์
ALTER TABLE site_assets
  ADD COLUMN mime_type VARCHAR(50) NULL;
