"use client";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  autoUpdate,
  computePosition,
  offset,
  shift,
  flip,
  size,
} from "@floating-ui/dom";
import { CalendarDays, Check, ChevronDown } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { vi } from "react-day-picker/locale";
import "react-day-picker/style.css";
import styles from "./picker.module.css";

type Option = { value: string; title: string; icon?: ReactNode };

function Popup({
  label,
  selected,
  children,
  calendar = false,
  wide = false,
}: {
  label: string;
  selected: Option;
  children: (close: () => void) => ReactNode;
  calendar?: boolean;
  wide?: boolean;
}) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  function close() {
    const popup = document.getElementById(id);
    popup?.hidePopover();
    if (popup?.previousElementSibling instanceof HTMLButtonElement)
      popup.previousElementSibling.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    const button = anchor.current,
      box = panel.current;
    if (!open || !button || !box) return;
    let active = true;
    let first = true;
    const cleanup = autoUpdate(button, box, () => {
      void computePosition(button, box, {
        placement: "bottom-start",
        strategy: "fixed",
        middleware: [
          offset(6),
          flip({ padding: 10 }),
          shift({ padding: 10 }),
          size({
            padding: 10,
            apply({ availableHeight, rects }) {
              box.style.maxHeight =
                Math.max(100, Math.min(availableHeight, calendar ? 480 : 320)) +
                "px";
              box.style.minWidth = rects.reference.width + "px";
            },
          }),
        ],
      }).then(({ x, y }) => {
        if (!active) return;
        Object.assign(box.style, {
          left: x + "px",
          top: y + "px",
          visibility: "visible",
        });
        if (first) {
          first = false;
          const item =
            box.querySelector<HTMLElement>(
              '[aria-selected=true][role=option],.rdp-day_button[tabindex="0"]',
            ) ?? box.querySelector<HTMLElement>("button");
          item?.focus({ preventScroll: true });
          item?.scrollIntoView({ block: "nearest" });
        }
      });
    });
    return () => {
      active = false;
      cleanup();
      box.style.visibility = "hidden";
    };
  }, [calendar, open]);
  return (
    <div
      className={styles.root}
      data-wide={wide || undefined}
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          panel.current?.hidePopover();
      }}
    >
      <button
        ref={anchor}
        type="button"
        aria-label={label}
        aria-describedby={id + "-value"}
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup={calendar ? "dialog" : "listbox"}
        popoverTarget={id}
        className={styles.trigger}
        onKeyDown={(e) => {
          if (["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            panel.current?.showPopover();
          }
        }}
      >
        {selected.icon}
        <span id={id + "-value"} className={styles.text}>
          {selected.title}
        </span>
        <ChevronDown className={styles.chevron} aria-hidden="true" />
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role={calendar ? "dialog" : "listbox"}
        aria-label={label}
        className={styles.panel}
        onToggle={(e) => setOpen(e.currentTarget.matches(":popover-open"))}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            close();
            return;
          }
          if (calendar) return;
          const nodes = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>(
              "[role=option]",
            ),
          );
          const i = nodes.indexOf(document.activeElement as HTMLButtonElement);
          const next = (
            {
              ArrowDown: i + 1,
              ArrowUp: i - 1,
              Home: 0,
              End: nodes.length - 1,
            } as Record<string, number>
          )[e.key];
          if (typeof next === "number") {
            e.preventDefault();
            nodes[(next + nodes.length) % nodes.length]?.focus();
          } else if (
            e.key.length === 1 &&
            e.key !== " " &&
            !e.ctrlKey &&
            !e.metaKey
          ) {
            const match = [
              ...nodes.slice(i + 1),
              ...nodes.slice(0, i + 1),
            ].find((el) =>
              el.textContent?.toLowerCase().startsWith(e.key.toLowerCase()),
            );
            match?.focus();
          }
        }}
      >
        {open && children(close)}
      </div>
    </div>
  );
}

export function Picker({
  label,
  value,
  options,
  onChange,
  wide,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (key: string) => void;
  wide?: boolean;
}) {
  const selected = options.find((o) => o.value === value) ?? options[0];
  return (
    <Popup label={label} selected={selected} wide={wide}>
      {(close) =>
        options.map((option) => (
          <button
            key={option.value}
            role="option"
            type="button"
            tabIndex={-1}
            aria-selected={option === selected}
            onClick={() => {
              onChange(option.value);
              close();
            }}
          >
            {option.icon}
            {option.title}
            {option === selected && <Check aria-hidden="true" />}
          </button>
        ))
      }
    </Popup>
  );
}
function localDay(date: string) {
  return new Date(date + "T12:00:00");
}
export function DatePicker({
  value,
  today,
  period,
  onChange,
  optional = false,
}: {
  value: string;
  today: string;
  period?: string;
  onChange: (date: string) => void;
  optional?: boolean;
}) {
  const selected = value ? localDay(value) : undefined;
  return (
    <Popup
      label="Ngày giao dịch"
      calendar
      selected={{
        value,
        title: value ? value.split("-").reverse().join("/") : "Chọn ngày",
        icon: <CalendarDays />,
      }}
    >
      {(close) => {
        function choose(date: string) {
          onChange(date);
          close();
        }
        return (
          <div className={styles.calendar}>
            <DayPicker
              locale={vi}
              mode="single"
              required
              selected={selected}
              today={localDay(today)}
              defaultMonth={
                selected ?? localDay(period ? period + "-01" : today)
              }
              captionLayout="dropdown"
              formatters={{
                formatMonthDropdown: (month) =>
                  "Tháng " + (month.getMonth() + 1),
              }}
              startMonth={new Date(1900, 0)}
              endMonth={new Date(2100, 11)}
              onSelect={(day) =>
                choose(new Intl.DateTimeFormat("sv-SE").format(day))
              }
            />
            <div className={styles.actions}>
              {optional && (
                <button type="button" onClick={() => choose("")}>
                  Bỏ lọc
                </button>
              )}
              <button type="button" onClick={() => choose(today)}>
                Hôm nay
              </button>
            </div>
          </div>
        );
      }}
    </Popup>
  );
}
