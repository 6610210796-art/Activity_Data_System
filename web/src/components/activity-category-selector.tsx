"use client";

import { Check, ChevronDown, Info } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  getActivityCategoryDescription,
  type ActivityCategoryOption,
} from "@/lib/activity-category";

export interface ActivityCategorySelectorProps {
  id?: string;
  name?: string;
  options: readonly ActivityCategoryOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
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
  describedBy,
  disabled = false,
  required = false,
  invalid = false,
}: ActivityCategorySelectorProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const selected = options.find((option) => String(option.id) === value);
  const listboxId = `${id}-listbox`;

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div className="activity-category-selector" ref={rootRef}>
      {name ? <input name={name} type="hidden" value={value} /> : null}
      <button
        aria-controls={isOpen ? listboxId : undefined}
        aria-describedby={describedBy}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        className="activity-category-trigger"
        disabled={disabled}
        id={id}
        onClick={() => setIsOpen((currentlyOpen) => !currentlyOpen)}
        ref={triggerRef}
        role="combobox"
        type="button"
      >
        <span className={selected ? "activity-category-value" : "activity-category-placeholder"}>
          {selected ? selected.name_th : placeholder}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="activity-category-chevron"
          data-open={isOpen}
        />
      </button>
      {isOpen ? (
        <div
          aria-label={label}
          className="activity-category-menu"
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
                className={`activity-category-option${isSelected ? " activity-category-option-selected" : ""}`}
                disabled={isDisabledOption}
                key={option.id}
                onClick={() => {
                  onChange(String(option.id));
                  setIsOpen(false);
                }}
                role="option"
                type="button"
              >
                <span className="activity-category-option-copy">
                  <span className="activity-category-option-name">
                    {option.name_th}
                  </span>
                  {description ? (
                    <span className="activity-category-option-description">
                      {description}
                    </span>
                  ) : null}
                </span>
                {isSelected ? (
                  <Check
                    aria-hidden="true"
                    className="activity-category-option-check"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export interface ActivityCategoryInfoProps {
  options: readonly ActivityCategoryOption[];
  infoLabel: string;
  popoverTitle: string;
  popoverCloseLabel: string;
}

export function ActivityCategoryInfo({
  options,
  infoLabel,
  popoverTitle,
  popoverCloseLabel,
}: ActivityCategoryInfoProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialogId = useId();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div
      className="activity-category-info"
      onBlur={(event) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
          setIsOpen(false);
        }
      }}
      onMouseEnter={() => {
        if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
        setIsOpen(true);
      }}
      onMouseLeave={() => {
        closeTimerRef.current = setTimeout(() => {
          setIsOpen(false);
          closeTimerRef.current = null;
        }, 150);
      }}
      ref={rootRef}
    >
      <button
        aria-controls={isOpen ? dialogId : undefined}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={infoLabel}
        className="activity-category-info-trigger"
        onClick={() => setIsOpen(true)}
        ref={buttonRef}
        type="button"
      >
        <Info aria-hidden="true" size={16} />
      </button>
      {isOpen ? (
        <div
          aria-label={popoverTitle}
          className="activity-category-info-popover"
          id={dialogId}
          role="dialog"
        >
          <div className="activity-category-info-heading">
            <span>{popoverTitle}</span>
            <button
              className="activity-category-info-close"
              onClick={() => {
                if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
                setIsOpen(false);
                buttonRef.current?.focus();
              }}
              type="button"
            >
              {popoverCloseLabel}
            </button>
          </div>
          <ul className="activity-category-info-list">
            {options.map((option) => {
              const description = getActivityCategoryDescription(option);
              return (
                <li className="activity-category-info-item" key={option.id}>
                  <span className="activity-category-info-name">
                    {option.name_th}
                  </span>
                  {description ? (
                    <span className="activity-category-info-description">
                      {description}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
