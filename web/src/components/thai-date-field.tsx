"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { CalendarDays } from "lucide-react";
import { getBangkokToday } from "@/lib/activity-date-validation";
import type { ContentKey, SiteContent } from "@/lib/content";
import {
  buildMonthGrid,
  clampMonthNavigation,
  formatTypingMask,
  getIsoWeekday,
  isoToThaiText,
  parseThaiText,
  pickInitialMonth,
  type MonthCursor,
} from "@/lib/thai-date";

interface Props {
  id: string;
  name?: string;
  label?: string;
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  describedBy?: string;
  invalid?: boolean;
  content: SiteContent;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function isoOf(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${pad(month)}-${pad(day)}`;
}

function addDays(iso: string, delta: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + delta))
    .toISOString()
    .slice(0, 10);
}

function replaceTemplate(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{(\w+)\}/g, (token, key: string) => values[key] ?? token);
}

export function ThaiDateField({
  id,
  name,
  label,
  value,
  onChange,
  min,
  max,
  disabled = false,
  required = false,
  describedBy,
  invalid = false,
  content,
}: Props) {
  const lower = min || "0001-01-01";
  const upper = max || "9999-12-31";
  const today = getBangkokToday();
  const [draft, setDraft] = useState<{ text: string; error: string } | null>(null);
  const [lastValue, setLastValue] = useState(value);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  if (value !== lastValue) {
    setLastValue(value);
    setDraft(null);
  }
  const text = draft?.text ?? isoToThaiText(value);
  const localError = draft?.error ?? "";

  const initialMonth = useMemo(
    () => pickInitialMonth({ value, min: min ?? "", max: max ?? "", today }),
    [value, min, max, today],
  );
  const [cursor, setCursor] = useState<MonthCursor>(() => initialMonth ?? { year: 2026, month: 1 });
  const [focusDate, setFocusDate] = useState("");

  const isSelectable = useCallback(
    (iso: string) => iso >= lower && iso <= upper,
    [lower, upper],
  );

  const firstSelectableInMonth = useCallback(
    (month: MonthCursor): string => {
      for (const week of buildMonthGrid(month.year, month.month)) {
        for (const day of week) {
          if (day === null) continue;
          const iso = isoOf(month.year, month.month, day);
          if (isSelectable(iso)) return iso;
        }
      }
      return "";
    },
    [isSelectable],
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open || !focusDate) return;
    const frame = requestAnimationFrame(() => {
      dialogRef.current
        ?.querySelector<HTMLButtonElement>(`[data-date="${focusDate}"]`)
        ?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, focusDate, cursor]);

  function closeCalendar() {
    setOpen(false);
    inputRef.current?.focus();
  }

  function openCalendar() {
    if (disabled || !initialMonth) return;
    setCursor(initialMonth);
    const current = isoToThaiText(value) ? value : "";
    const inCursorMonth =
      current &&
      Number(current.slice(0, 4)) === initialMonth.year &&
      Number(current.slice(5, 7)) === initialMonth.month &&
      isSelectable(current);
    setFocusDate(inCursorMonth ? current : firstSelectableInMonth(initialMonth));
    setOpen(true);
  }

  function selectDate(iso: string) {
    if (iso && !isSelectable(iso)) return;
    setDraft(null);
    onChange(iso);
    closeCalendar();
  }

  function handleInputChange(raw: string) {
    const masked = formatTypingMask(raw);
    setDraft({ text: masked, error: "" });
    if (!masked) {
      onChange("");
      return;
    }
    const parsed = parseThaiText(masked);
    if ("iso" in parsed && typeof parsed.iso === "string") {
      setDraft(null);
      onChange(parsed.iso);
    }
  }

  function handleInputBlur() {
    if (text && "error" in parseThaiText(text)) {
      setDraft({ text, error: content["date.input.error"] });
    }
  }

  function moveFocus(raw: string) {
    const clamped = raw < lower ? lower : raw > upper ? upper : raw;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clamped)) return;
    setFocusDate(clamped);
    setCursor({ year: Number(clamped.slice(0, 4)), month: Number(clamped.slice(5, 7)) });
  }

  function changeMonth(delta: number) {
    const allowed = clampMonthNavigation({
      year: cursor.year,
      month: cursor.month,
      min: min ?? "",
      max: max ?? "",
    });
    if ((delta < 0 && !allowed.previous) || (delta > 0 && !allowed.next)) return;
    const total = cursor.year * 12 + cursor.month - 1 + delta;
    const target = { year: Math.floor(total / 12), month: (total % 12) + 1 };
    target.month = ((target.month - 1 + 12) % 12) + 1;
    setCursor(target);
    setFocusDate(firstSelectableInMonth(target));
  }

  function handleDialogKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!focusDate) return;
    switch (event.key) {
      case "ArrowLeft":
        event.preventDefault();
        moveFocus(addDays(focusDate, -1));
        break;
      case "ArrowRight":
        event.preventDefault();
        moveFocus(addDays(focusDate, 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        moveFocus(addDays(focusDate, -7));
        break;
      case "ArrowDown":
        event.preventDefault();
        moveFocus(addDays(focusDate, 7));
        break;
      case "PageUp":
        event.preventDefault();
        changeMonth(-1);
        break;
      case "PageDown":
        event.preventDefault();
        changeMonth(1);
        break;
      case "Home": {
        event.preventDefault();
        const weekday = getIsoWeekday(focusDate) ?? 0;
        moveFocus(addDays(focusDate, -weekday));
        break;
      }
      case "End": {
        event.preventDefault();
        const weekday = getIsoWeekday(focusDate) ?? 0;
        moveFocus(addDays(focusDate, 6 - weekday));
        break;
      }
      case "Enter":
        event.preventDefault();
        selectDate(focusDate);
        break;
      case "Escape":
        event.preventDefault();
        closeCalendar();
        break;
      default:
        break;
    }
  }

  const monthName = content[`date.month.${cursor.month}` as ContentKey];
  const navigation = clampMonthNavigation({
    year: cursor.year,
    month: cursor.month,
    min: min ?? "",
    max: max ?? "",
  });
  const describedByIds = [
    describedBy,
    localError ? `${id}-thai-date-error` : "",
    initialMonth ? "" : `${id}-thai-date-no-range`,
  ].filter(Boolean);
  const errorId = localError ? `${id}-thai-date-error` : undefined;

  return (
    <div className={`thai-date-field${invalid || localError ? " thai-date-invalid" : ""}`} ref={rootRef}>
      {name ? <input name={name} type="hidden" value={value} /> : null}
      {label ? (
        <label className="past-field-label" htmlFor={id}>
          {label}
          {required ? <span aria-hidden="true" className="required-mark">*</span> : null}
        </label>
      ) : null}
      <div className="thai-date-control">
        <input
          aria-describedby={describedByIds.length ? describedByIds.join(" ") : undefined}
          aria-invalid={invalid || Boolean(localError)}
          autoComplete="off"
          className="past-input thai-date-input"
          disabled={disabled}
          id={id}
          inputMode="numeric"
          maxLength={10}
          onChange={(event) => handleInputChange(event.currentTarget.value)}
          onBlur={handleInputBlur}
          placeholder={content["date.input.placeholder"]}
          ref={inputRef}
          required={required}
          type="text"
          value={text}
        />
        <button
          aria-label={content["date.calendar.open"]}
          className="thai-date-trigger"
          disabled={disabled || !initialMonth}
          onClick={openCalendar}
          title={content["date.calendar.open"]}
          type="button"
        >
          <CalendarDays aria-hidden="true" size={18} />
        </button>
      </div>
      {localError ? (
        <p className="past-field-error" id={errorId} role="alert">{localError}</p>
      ) : null}
      {!initialMonth ? (
        <p className="past-field-help" id={`${id}-thai-date-no-range`}>
          {content["date.calendar.no_range"]}
        </p>
      ) : null}
      {open && initialMonth ? (
        <>
          <div className="thai-date-backdrop" onClick={closeCalendar} role="presentation" />
          <div
            aria-label={content["date.calendar.dialog"]}
            className="thai-date-popover"
            onKeyDown={handleDialogKeyDown}
            ref={dialogRef}
            role="dialog"
          >
            <div className="thai-date-popover-header">
              <button
                aria-label={content["date.calendar.previous"]}
                disabled={!navigation.previous}
                onClick={() => changeMonth(-1)}
                type="button"
              >
                ‹
              </button>
              <strong>
                {replaceTemplate(content["date.calendar.title"], {
                  month: monthName,
                  year: String(cursor.year + 543),
                })}
              </strong>
              <button
                aria-label={content["date.calendar.next"]}
                disabled={!navigation.next}
                onClick={() => changeMonth(1)}
                type="button"
              >
                ›
              </button>
            </div>
            <div aria-label={content["date.calendar.grid"]} className="thai-date-grid" role="grid">
              <div className="thai-date-weekdays" role="row">
                {[0, 1, 2, 3, 4, 5, 6].map((weekday) => (
                  <span key={weekday} role="columnheader">
                    {content[`date.weekday.short.${weekday}` as ContentKey]}
                  </span>
                ))}
              </div>
              {buildMonthGrid(cursor.year, cursor.month).map((week, weekIndex) => (
                <div className="thai-date-week" key={weekIndex} role="row">
                  {week.map((day, dayIndex) => {
                    if (day === null) return <span key={dayIndex} role="gridcell" />;
                    const iso = isoOf(cursor.year, cursor.month, day);
                    const selectable = isSelectable(iso);
                    const weekday = getIsoWeekday(iso) ?? 0;
                    const ariaLabel = replaceTemplate(content["date.calendar.aria"], {
                      weekday: content[`date.weekday.full.${weekday}` as ContentKey],
                      day: String(day),
                      month: monthName,
                      year: String(cursor.year + 543),
                    });
                    return (
                      <button
                        aria-disabled={!selectable}
                        aria-label={ariaLabel}
                        aria-selected={value === iso}
                        className={[
                          "thai-date-day",
                          value === iso ? "thai-date-day-selected" : "",
                          today === iso ? "thai-date-day-today" : "",
                        ].filter(Boolean).join(" ")}
                        data-date={iso}
                        disabled={!selectable}
                        key={iso}
                        onClick={() => selectDate(iso)}
                        role="gridcell"
                        tabIndex={focusDate === iso ? 0 : -1}
                        type="button"
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="thai-date-popover-actions">
              <button
                disabled={!isSelectable(today)}
                onClick={() => selectDate(today)}
                type="button"
              >
                {content["date.calendar.today"]}
              </button>
              <button onClick={() => selectDate("")} type="button">
                {content["date.calendar.clear"]}
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
