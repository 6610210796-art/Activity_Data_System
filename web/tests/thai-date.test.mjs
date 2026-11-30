import assert from "node:assert/strict";
import test from "node:test";
import {
  THAI_MONTH_NAMES,
  THAI_WEEKDAY_SHORT_NAMES,
  buildMonthGrid,
  clampMonthNavigation,
  formatThaiFullDate,
  formatTypingMask,
  getFiscalQuarterRange,
  getThaiMonthName,
  getThaiWeekdayShort,
  isoToThaiText,
  parseThaiText,
  pickInitialMonth,
} from "../src/lib/thai-date.ts";

test("isoToThaiText แสดงวันที่เป็น วว/ดด/ปปปป แบบ พ.ศ.", () => {
  assert.equal(isoToThaiText("2026-12-04"), "04/12/2569");
  assert.equal(isoToThaiText("2024-02-29"), "29/02/2567");
  assert.equal(isoToThaiText(""), "");
  assert.equal(isoToThaiText("04/12/2569"), "");
  assert.equal(isoToThaiText("2026-02-30"), "");
});

test("parseThaiText ยอมรับรูปแบบที่พิมพ์/วางได้และแปลงปี ค.ศ. ที่น้อยกว่า 2400", () => {
  const inputs = ["04/12/2569", "4/12/2569", "04122569", "04-12-2569", "04/12/2026"];
  for (const input of inputs) {
    assert.deepEqual(parseThaiText(input), { iso: "2026-12-04" }, input);
  }
  assert.deepEqual(parseThaiText("29/02/2567"), { iso: "2024-02-29" });
  assert.equal(parseThaiText("29/02/2569").error, "วันที่ไม่มีอยู่จริง");
  assert.equal(parseThaiText("31/02/2569").error, "วันที่ไม่มีอยู่จริง");
  assert.equal(parseThaiText("00/12/2569").error, "วันที่ไม่มีอยู่จริง");
  assert.equal(parseThaiText("15/13/2569").error, "วันที่ไม่มีอยู่จริง");
  assert.equal(parseThaiText("").error, "กรุณากรอกวันที่");
  assert.equal(parseThaiText("04/12").error, "รูปแบบวันที่ไม่ถูกต้อง");
  assert.equal(parseThaiText("04/12/256").error, "รูปแบบวันที่ไม่ถูกต้อง");
});

test("formatTypingMask เติม / อัตโนมัติและจำกัดความยาว", () => {
  assert.equal(formatTypingMask("0412"), "04/12");
  assert.equal(formatTypingMask("04122569"), "04/12/2569");
  assert.equal(formatTypingMask("0"), "0");
  assert.equal(formatTypingMask("04"), "04");
  assert.equal(formatTypingMask("041"), "04/1");
  assert.equal(formatTypingMask("04/12/2569"), "04/12/2569");
  assert.equal(formatTypingMask("041225699999"), "04/12/2569");
  assert.equal(formatTypingMask("04-12"), "04/12");
});

const quarterCases = [
  { fiscalYear: 2570, quarter: 1, start: "2026-10-01", end: "2026-12-31" },
  { fiscalYear: 2570, quarter: 2, start: "2027-01-01", end: "2027-03-31" },
  { fiscalYear: 2570, quarter: 3, start: "2027-04-01", end: "2027-06-30" },
  { fiscalYear: 2570, quarter: 4, start: "2027-07-01", end: "2027-09-30" },
  { fiscalYear: 2569, quarter: 1, start: "2025-10-01", end: "2025-12-31" },
];

for (const quarterCase of quarterCases) {
  test(`getFiscalQuarterRange ${quarterCase.fiscalYear}/${quarterCase.quarter} ตรงตามช่วงไตรมาส`, () => {
    assert.deepEqual(getFiscalQuarterRange(quarterCase.fiscalYear, quarterCase.quarter), {
      start: quarterCase.start,
      end: quarterCase.end,
    });
  });
}

test("getFiscalQuarterRange ปฏิเสธค่าที่ไม่ถูกต้อง", () => {
  assert.equal(getFiscalQuarterRange(2570, 0), null);
  assert.equal(getFiscalQuarterRange(2570, 5), null);
  assert.equal(getFiscalQuarterRange(0, 1), null);
});

test("buildMonthGrid เริ่มวันอาทิตย์และเว้นช่องวันนอกเดือน", () => {
  const weeks = buildMonthGrid(2026, 12);
  assert.deepEqual(weeks[0], [null, null, 1, 2, 3, 4, 5]);
  assert.equal(weeks.length, 5);
  assert.ok(weeks.every((week) => week.length === 7));
  assert.deepEqual(weeks[4], [27, 28, 29, 30, 31, null, null]);
  assert.deepEqual(buildMonthGrid(2024, 2)[3], [18, 19, 20, 21, 22, 23, 24]);
  assert.deepEqual(buildMonthGrid(2024, 2)[4], [25, 26, 27, 28, 29, null, null]);
  assert.deepEqual(buildMonthGrid(2026, 13), []);
  assert.deepEqual(buildMonthGrid(0, 1), []);
});

test("pickInitialMonth เปิดเดือนของค่าที่มีอยู่ก่อน", () => {
  assert.deepEqual(
    pickInitialMonth({
      value: "2026-12-04",
      min: "2026-10-01",
      max: "2026-12-31",
      today: "2026-11-26",
    }),
    { year: 2026, month: 12 },
  );
});

test("pickInitialMonth ใช้วันแรกที่เลือกได้เมื่อยังไม่มีค่า", () => {
  assert.deepEqual(
    pickInitialMonth({
      value: "",
      min: "2026-10-01",
      max: "2026-12-31",
      today: "2026-11-26",
    }),
    { year: 2026, month: 11 },
  );
  assert.deepEqual(
    pickInitialMonth({
      value: "",
      min: "2026-10-01",
      max: "2026-12-31",
      today: "2026-09-30",
    }),
    { year: 2026, month: 10 },
  );
  assert.deepEqual(
    pickInitialMonth({
      value: "",
      min: "2026-10-01",
      max: "2026-12-31",
      today: "2027-01-05",
    }),
    { year: 2026, month: 10 },
  );
  assert.deepEqual(
    pickInitialMonth({ value: "", min: "2026-12-31", max: "2026-10-01", today: "2026-11-26" }),
    null,
  );
  assert.deepEqual(
    pickInitialMonth({ value: "", min: "", max: "", today: "2026-11-26" }),
    { year: 2026, month: 11 },
  );
});

test("clampMonthNavigation กันเลื่อนไปเดือนที่ไม่มีวันอยู่ในช่วง", () => {
  assert.deepEqual(
    clampMonthNavigation({ year: 2026, month: 10, min: "2026-10-01", max: "2026-12-31" }),
    { previous: false, next: true },
  );
  assert.deepEqual(
    clampMonthNavigation({ year: 2026, month: 12, min: "2026-10-01", max: "2026-12-31" }),
    { previous: true, next: false },
  );
  assert.deepEqual(
    clampMonthNavigation({ year: 2027, month: 1, min: "2026-10-01", max: "2026-12-31" }),
    { previous: true, next: false },
  );
  assert.deepEqual(
    clampMonthNavigation({ year: 2026, month: 11, min: "", max: "" }),
    { previous: true, next: true },
  );
  assert.deepEqual(
    clampMonthNavigation({ year: 2026, month: 11, min: "2026-12-31", max: "2026-10-01" }),
    { previous: false, next: false },
  );
  assert.deepEqual(
    clampMonthNavigation({ year: 1, month: 1, min: "", max: "" }),
    { previous: false, next: true },
  );
});

test("ชื่อเดือน/วันภาษาไทยและข้อความอ่านเต็มใช้วันจริงตาม Date.UTC", () => {
  assert.equal(THAI_MONTH_NAMES.length, 12);
  assert.equal(getThaiMonthName(12), "ธันวาคม");
  assert.equal(getThaiMonthName(0), "");
  assert.equal(THAI_WEEKDAY_SHORT_NAMES.join(" "), "อา. จ. อ. พ. พฤ. ศ. ส.");
  assert.equal(getThaiWeekdayShort(2), "อ.");
  assert.equal(getThaiWeekdayShort(7), "");
  assert.equal(formatThaiFullDate("2026-12-04"), "ศุกร์ที่ 4 ธันวาคม 2569");
  assert.equal(formatThaiFullDate("2026-12-01"), "อังคารที่ 1 ธันวาคม 2569");
  assert.equal(formatThaiFullDate(""), "");
});
