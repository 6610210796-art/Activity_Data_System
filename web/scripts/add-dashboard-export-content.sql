-- เพิ่มข้อความสำหรับปุ่มส่งออกแดชบอร์ด (Excel / PDF / JPG)
-- รันสคริปต์นี้เองด้วยผู้ใช้ที่มีสิทธิ์เขียนตาราง site_content
-- ระบบจะใช้ค่า fallback ใน web/src/lib/content.ts จนกว่าจะรันสคริปต์นี้

INSERT IGNORE INTO site_content (content_key, page_group, label_th, content_value) VALUES
('dashboard.export', 'dashboard', 'ปุ่มส่งออกแดชบอร์ด', 'ส่งออก'),
('dashboard.export.excel', 'dashboard', 'เมนูส่งออก Excel', 'ส่งออก Excel (.xlsx)'),
('dashboard.export.pdf', 'dashboard', 'เมนูส่งออก PDF', 'ส่งออก PDF (.pdf)'),
('dashboard.export.jpg', 'dashboard', 'เมนูส่งออก JPG', 'ส่งออก JPG (.jpg)'),
('dashboard.export.open', 'dashboard', 'คำอธิบายการเข้าถึงเมนูส่งออก', 'เปิดเมนูส่งออก'),
('dashboard.exporting', 'dashboard', 'ข้อความขณะกำลังส่งออก', 'กำลังส่งออก...'),
('dashboard.export.error', 'dashboard', 'ข้อความส่งออกไม่สำเร็จ', 'ส่งออกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'),
('dashboard.export.sheet.kpi', 'dashboard', 'ชื่อชีตสรุปภาพรวม KPI', 'สรุปภาพรวม KPI'),
('dashboard.export.sheet.department', 'dashboard', 'ชื่อชีตจำนวนกิจกรรมแยกตามหน่วยงาน', 'จำนวนกิจกรรมแยกตามหน่วยงาน'),
('dashboard.export.sheet.activity_type', 'dashboard', 'ชื่อชีตสัดส่วนตามประเภทกิจกรรม', 'สัดส่วนตามประเภทกิจกรรม'),
('dashboard.export.sheet.activities', 'dashboard', 'ชื่อชีตรายชื่อกิจกรรมและแผน', 'รายชื่อกิจกรรมและแผน'),
('dashboard.export.header.metric', 'dashboard', 'หัวตารางรายการ KPI', 'รายการ'),
('dashboard.export.header.value', 'dashboard', 'หัวตารางค่า KPI', 'ค่า'),
('dashboard.export.header.period', 'dashboard', 'หัวตารางช่วงข้อมูล', 'ช่วงข้อมูล'),
('dashboard.export.header.name', 'dashboard', 'หัวตารางชื่อ', 'ชื่อ'),
('dashboard.export.header.count', 'dashboard', 'หัวตารางจำนวน', 'จำนวน'),
('dashboard.export.header.ratio', 'dashboard', 'หัวตารางสัดส่วน', 'สัดส่วน (%)'),
('dashboard.export.header.category', 'dashboard', 'หัวตารางประเภทรายการ', 'ประเภทรายการ'),
('dashboard.export.header.title', 'dashboard', 'หัวตารางชื่อกิจกรรม', 'ชื่อกิจกรรม'),
('dashboard.export.header.department', 'dashboard', 'หัวตารางหน่วยงาน', 'หน่วยงาน'),
('dashboard.export.header.type', 'dashboard', 'หัวตารางประเภท', 'ประเภท'),
('dashboard.export.header.date', 'dashboard', 'หัวตารางวันที่', 'วันที่เริ่ม–สิ้นสุด'),
('dashboard.export.header.participants', 'dashboard', 'หัวตารางผู้เข้าร่วม', 'ผู้เข้าร่วม'),
('dashboard.export.header.satisfaction', 'dashboard', 'หัวตารางความพึงพอใจ', 'ความพึงพอใจ (%)'),
('dashboard.export.header.status', 'dashboard', 'หัวตารางสถานะ', 'สถานะ'),
('dashboard.export.past', 'dashboard', 'ประเภทรายการกิจกรรมที่เกิดขึ้นแล้ว', 'กิจกรรมที่เกิดขึ้นแล้ว'),
('dashboard.export.planned', 'dashboard', 'ประเภทรายการแผนกิจกรรม', 'แผนกิจกรรมไตรมาสถัดไป'),
('dashboard.export.planned_summary', 'dashboard', 'ป้ายสรุปแผนในไฟล์ส่งออก', 'สรุปแผน');
