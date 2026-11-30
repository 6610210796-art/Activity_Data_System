import { getQuarterDateRange } from "./activity-date-validation.ts";
import type { QuarterDateRange } from "./activity-date-validation.ts";

export const THAI_MONTH_NAMES: readonly string[] = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

export const THAI_WEEKDAY_SHORT_NAMES: readonly string[] = [
  "อา.",
  "จ.",
  "อ.",
  "พ.",
  "พฤ.",
  "ศ.",
  "ส.",
];

export const THAI_WEEKDAY_FULL_NAMES: readonly string[] = [
  "อาทิตย์",
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัสบดี",
  "ศุกร์",
  "เสาร์",
];

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return (
    year >= 1 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
}

function monthBounds(year: number, month: number): { start: string; end: string } {
  return {
    start: `${pad(year, 4)}-${pad(month, 2)}-01`,
    end: `${pad(year, 4)}-${pad(month, 2)}-${pad(daysInMonth(year, month), 2)}`,
  };
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

function weekdayOfIso(value: string): number {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date.getUTCDay();
}

export function getIsoWeekday(value: string): number | null {
  return isIsoDate(value) ? weekdayOfIso(value) : null;
}

function monthOfIso(value: string): { year: number; month: number } {
  return { year: Number(value.slice(0, 4)), month: Number(value.slice(5, 7)) };
}

export function isoToThaiText(value: string): string {
  if (!value || !isIsoDate(value)) return "";
  const [year, month, day] = value.split("-").map(Number);
  return `${pad(day, 2)}/${pad(month, 2)}/${pad(year + 543, 4)}`;
}

export type ThaiDateParseResult =
  | { iso: string; error?: never }
  | { error: string; iso?: never };

export function parseThaiText(rawText: string): ThaiDateParseResult {
  const text = String(rawText ?? "").trim();
  if (!text) return { error: "กรุณากรอกวันที่" };

  let day: number;
  let month: number;
  let inputYear: number;
  const compact = /^(\d{2})(\d{2})(\d{4})$/.exec(text);
  const separated = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
  if (compact) {
    day = Number(compact[1]);
    month = Number(compact[2]);
    inputYear = Number(compact[3]);
  } else if (separated) {
    day = Number(separated[1]);
    month = Number(separated[2]);
    inputYear = Number(separated[3]);
  } else {
    return { error: "รูปแบบวันที่ไม่ถูกต้อง" };
  }

  const year = inputYear < 2400 ? inputYear : inputYear - 543;
  if (year < 1 || year > 9999) return { error: "ปีไม่ถูกต้อง" };
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    return { error: "วันที่ไม่มีอยู่จริง" };
  }

  return { iso: `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}` };
}

export function formatTypingMask(rawText: string): string {
  const digits = String(rawText ?? "").replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function getFiscalQuarterRange(
  fiscalYearBE: number,
  quarter: number,
): QuarterDateRange | null {
  return getQuarterDateRange(fiscalYearBE, quarter);
}

export function buildMonthGrid(year: number, month: number): (number | null)[][] {
  if (!Number.isInteger(year) || year < 1 || !Number.isInteger(month) || month < 1 || month > 12) {
    return [];
  }
  const start = monthBounds(year, month).start;
  const leading = weekdayOfIso(start);
  const cells: (number | null)[] = Array.from({ length: leading }, () => null);
  for (let day = 1; day <= daysInMonth(year, month); day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }
  return weeks;
}

export interface InitialMonthInput {
  value: string;
  min: string;
  max: string;
  today: string;
}

export interface MonthCursor {
  year: number;
  month: number;
}

export function pickInitialMonth(input: InitialMonthInput): MonthCursor | null {
  const lower = isIsoDate(input.min) ? input.min : "0001-01-01";
  const upper = isIsoDate(input.max) ? input.max : "9999-12-31";
  if (lower > upper) return null;
  if (isIsoDate(input.value)) return monthOfIso(input.value);

  const today = isIsoDate(input.today) ? input.today : "";
  const todaySelectable = today && today >= lower && today <= upper;
  const candidate = todaySelectable
    ? today
    : isIsoDate(input.min)
      ? input.min
      : isIsoDate(input.max)
        ? input.max
        : today;
  return candidate && isIsoDate(candidate) ? monthOfIso(candidate) : null;
}

export interface MonthNavigationInput {
  year: number;
  month: number;
  min: string;
  max: string;
}

export function clampMonthNavigation(input: MonthNavigationInput): {
  previous: boolean;
  next: boolean;
} {
  if (!Number.isInteger(input.year) || input.year < 1 || !Number.isInteger(input.month) || input.month < 1 || input.month > 12) {
    return { previous: false, next: false };
  }
  const lower = isIsoDate(input.min) ? input.min : "0001-01-01";
  const upper = isIsoDate(input.max) ? input.max : "9999-12-31";
  if (lower > upper) return { previous: false, next: false };

  function canMove(delta: number): boolean {
    const target = shiftMonth(input.year, input.month, delta);
    if (target.year < 1) return false;
    const bounds = monthBounds(target.year, target.month);
    return bounds.end >= lower && bounds.start <= upper;
  }

  return { previous: canMove(-1), next: canMove(1) };
}

export function formatThaiFullDate(value: string): string {
  if (!isIsoDate(value)) return "";
  const [year, month, day] = value.split("-").map(Number);
  return `${THAI_WEEKDAY_FULL_NAMES[weekdayOfIso(value)]}ที่ ${day} ${THAI_MONTH_NAMES[month - 1]} ${pad(year + 543, 4)}`;
}

export function getThaiMonthName(month: number): string {
  return THAI_MONTH_NAMES[month - 1] ?? "";
}

export function getThaiWeekdayShort(weekday: number): string {
  return THAI_WEEKDAY_SHORT_NAMES[weekday] ?? "";
}
