/**
 * ข้อมูลกลางสำหรับช่องเลือกประเภทของกิจกรรม
 *
 * ชื่อและคำอธิบายที่แสดงจริงอ่านจากตาราง master `activity_types` (ผ่าน props)
 * ส่วนค่าสำรองด้านล่างใช้เฉพาะกรณีที่ฐานข้อมูลยังไม่มี description
 * ข้อความทั้งหมดคัดลอกจาก design/schema_mariadb.sql เพื่อไม่ให้ผิดเพี้ยนจากเดิม
 */
export interface ActivityCategoryOption {
  id: number;
  name_th: string;
  description: string | null;
  inactive: boolean;
}

export const ACTIVITY_CATEGORY_DESCRIPTION_FALLBACKS: Readonly<Record<number, string>> = {
  1: "จัดให้ผู้ประกอบการ นักวิจัย นักศึกษา และบุคคลทั่วไป เพื่อสร้างความรู้และทักษะ",
  2: "งานที่ทำตามภารกิจของแต่ละฝ่าย ได้แก่ บ่มเพาะ ทรัพย์สินทางปัญญา ออกแบบ ห้องปฏิบัติการ ที่ปรึกษา การประกวดแข่งขัน และการจับคู่ธุรกิจ",
  3: "การทำงานร่วมกับพันธมิตร เช่น MOU การลงพื้นที่ร่วมกัน และการประชุมติดตามความร่วมมือ",
  4: "หน่วยงานหรือกลุ่มภายนอกมาเยี่ยมชม แบ่งย่อยเป็นภาครัฐ เอกชน นักเรียนนักศึกษา และต่างประเทศ",
  5: "กิจกรรมเพื่อบุคลากร อพวช. เท่านั้น เช่น อบรมภายใน ไปดูงานหน่วยงานอื่น และแลกเปลี่ยนเรียนรู้",
  6: "กิจกรรมนอกเหนือจาก 5 ประเภทข้างต้น",
};

export function getActivityCategoryDescription(
  option: Pick<ActivityCategoryOption, "id" | "description"> | undefined,
): string {
  if (!option) return "";
  const fromDatabase = option.description?.trim();
  if (fromDatabase) return fromDatabase;
  return ACTIVITY_CATEGORY_DESCRIPTION_FALLBACKS[option.id] ?? "";
}
