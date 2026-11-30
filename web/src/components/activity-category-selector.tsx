"use client";

import { Check, ChevronDown, Info } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  getActivityCategoryDescription,
  type ActivityCategoryOption,
} from "@/lib/activity-category";

export interface ActivityCategorySelectorProps {
  /** รหัสของช่อง ใช้เชื่อมกับ <label> และข้อความแจ้งเตือนจาก FormField */
  id?: string;
  /** ชื่อของ field กรณีต้องการส่งค่า through FormData */
  name?: string;
  options: readonly ActivityCategoryOption[];
  value: string;
  onChange: (value: string) => void;
  /** ข้อความจาก site_content */
  placeholder: string;
  label: string;
  infoLabel: string;
  popoverTitle: string;
  popoverCloseLabel: string;
  describedBy?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
}

export function ActivityCategorySelector({
  id = "activity_type_id",
  name,
  options,
  value,
  onChange,
  placeholder,
  label,
  infoLabel,
  popoverTitle,
  popoverCloseLabel,
  describedBy,
  disabled = false,
  required = false,
  invalid = false,
}: ActivityCategorySelectorProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  const selected = options.find((option) => String(option.id) === value);
  const selectedDescription = getActivityCategoryDescription(selected);

  useEffect(() => {
    if (!isOpen && !isInfoOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsInfoOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setIsInfoOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isInfoOpen]);

  const descriptionId = `${id}-description`;
  const listboxId = `${id}-listbox`;
  const ariaDescribedBy =
    [describedBy, selected && selectedDescription ? descriptionId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className="relative w-full min-w-0" ref={rootRef}>
      {name ? (
        <input name={name} type="hidden" value={value} />
      ) : null}

      <div className="flex w-full min-w-0 items-start gap-2">
        <div className="relative min-w-0 flex-1">
          <button
            aria-controls={isOpen ? listboxId : undefined}
            aria-describedby={ariaDescribedBy}
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            aria-invalid={invalid || undefined}
            aria-required={required || undefined}
            role="combobox"
            className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-sm shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#1473E6]/30 disabled:cursor-not-allowed disabled:opacity-60 ${
              isOpen ? "border-[#1473E6]" : "border-[#CBE4FA] hover:border-[#1473E6]"
            }`}
            disabled={disabled}
            id={id}
            onClick={() => {
              setIsInfoOpen(false);
              setIsOpen((isCurrentlyOpen) => !isCurrentlyOpen);
            }}
            type="button"
          >
            <span
              className={`min-w-0 break-words ${
                selected ? "text-[#0A2667]" : "text-slate-400"
              }`}
            >
              {selected ? selected.name_th : placeholder}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={`h-4 w-4 shrink-0 text-[#1473E6] transition-transform ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {isOpen ? (
            <div
              aria-label={label}
              className="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto overscroll-contain rounded-xl border border-[#CBE4FA] bg-white p-1.5 shadow-lg"
              id={listboxId}
              role="listbox"
            >
              {options.map((option) => {
                const isSelected = String(option.id) === value;
                const isDisabledOption =
                  option.inactive && String(option.id) !== value;
                const description = getActivityCategoryDescription(option);
                return (
                  <button
                    aria-selected={isSelected}
                    className={`flex w-full items-start gap-2 rounded-lg px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? "bg-[#EDF6FE]"
                        : "hover:bg-[#EDF6FE] focus-visible:bg-[#EDF6FE]"
                    } ${isDisabledOption ? "cursor-not-allowed opacity-50" : ""}`}
                    disabled={isDisabledOption}
                    key={option.id}
                    onClick={() => {
                      onChange(String(option.id));
                      setIsOpen(false);
                    }}
                    role="option"
                    type="button"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-[#0A2667]">
                        {option.name_th}
                      </span>
                      {description ? (
                        <span className="mt-0.5 block whitespace-normal break-words text-sm leading-relaxed text-[#475569]">
                          {description}
                        </span>
                      ) : null}
                    </span>
                    {isSelected ? (
                      <Check
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#1473E6]"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <button
          aria-expanded={isInfoOpen}
          aria-label={infoLabel}
          className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#CBE4FA] bg-white text-[#1473E6] transition-colors hover:border-[#1473E6] hover:bg-[#EDF6FE] focus:outline-none focus:ring-2 focus:ring-[#1473E6]/30 disabled:cursor-not-allowed disabled:opacity-60 ${
            isInfoOpen ? "border-[#1473E6] bg-[#EDF6FE]" : ""
          }`}
          disabled={disabled}
          onClick={() => {
            setIsOpen(false);
            setIsInfoOpen((isCurrentlyOpen) => !isCurrentlyOpen);
          }}
          type="button"
        >
          <Info aria-hidden="true" size={18} />
        </button>
      </div>

      {isInfoOpen ? (
        <div
          aria-label={popoverTitle}
          className="absolute right-0 top-full z-50 mt-2 max-h-80 w-full overflow-y-auto overscroll-contain rounded-xl border border-[#CBE4FA] bg-white p-4 shadow-lg"
          role="dialog"
        >
          <div className="mb-2 flex items-start justify-between gap-3">
            <p className="text-base font-semibold text-[#0A2667]">
              {popoverTitle}
            </p>
            <button
              className="shrink-0 rounded-lg px-2 py-1 text-sm font-medium text-[#1473E6] hover:bg-[#EDF6FE] focus:outline-none focus:ring-2 focus:ring-[#1473E6]/30"
              onClick={() => setIsInfoOpen(false)}
              type="button"
            >
              {popoverCloseLabel}
            </button>
          </div>
          <ul className="space-y-2">
            {options.map((option) => {
              const description = getActivityCategoryDescription(option);
              return (
                <li className="border-b border-[#E8F1FB] pb-2 last:border-b-0 last:pb-0" key={option.id}>
                  <p className="text-base font-semibold text-[#0A2667]">
                    {option.name_th}
                  </p>
                  {description ? (
                    <p className="mt-0.5 whitespace-normal break-words text-sm leading-relaxed text-[#475569]">
                      {description}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {selected && selectedDescription ? (
        <div
          className="mt-2 flex gap-2.5 rounded-xl border border-[#BCE0FD] border-l-4 border-l-[#1473E6] bg-gradient-to-r from-[#F0F7FF] to-[#E1F1FD] p-3.5"
          id={descriptionId}
        >
          <Info
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-[#1473E6]"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0A2667]">
              {selected.name_th}
            </p>
            <p className="mt-1 whitespace-normal break-words text-sm leading-relaxed text-[#1E293B]">
              {selectedDescription}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
