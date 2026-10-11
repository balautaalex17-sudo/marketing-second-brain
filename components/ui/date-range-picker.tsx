"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Check } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  addDays,
  dayKey,
  formatRange,
  parseDay,
  presetTimeframe,
  rangeError,
  shiftMonths,
  timeframeDraft,
  timeframePresets,
  type Timeframe,
  type TimeframePreset,
} from "@/lib/research-studio/protocol";

// Adapted from Elia Kuratli's Arc / 21st.dev Date Range Picker (MIT).
// Retains presets, the calendar range and roving keyboard navigation.
// Radix handles placement and focus; dates use the existing protocol strings.
const monthStart = (date: Date) => {
  const first = new Date(date);
  first.setDate(1);
  first.setHours(12, 0, 0, 0);
  return first;
};
const fullDay = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);

export function DateRangePicker({
  value,
  onChange,
}: {
  value: Timeframe;
  onChange: (value: Timeframe) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Timeframe>(() => ({
    timeframe: value.timeframe,
    startDate: value.startDate,
    endDate: value.endDate,
  }));
  const [view, setView] = useState(() => monthStart(parseDay(value.startDate) || new Date()));
  const [focusDay, setFocusDay] = useState(() => value.startDate || dayKey(new Date()));
  const [selectingEnd, setSelectingEnd] = useState(false);
  const [touched, setTouched] = useState(false);
  const [sideOffset, setSideOffset] = useState(8);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const calendar = useRef<HTMLDivElement>(null);
  // A full calendar can exceed the space on either side of its trigger.
  // Shift it upward only as far as needed, keeping the entire picker in view.
  const fitViewport = useCallback(() => {
    if (!trigger.current || !popup.current) return;
    const bottom = trigger.current.getBoundingClientRect().bottom;
    const top = Math.max(
      12,
      Math.min(bottom + 8, window.innerHeight - popup.current.offsetHeight - 12),
    );
    setSideOffset(top - bottom);
  }, []);
  useLayoutEffect(() => {
    if (open) fitViewport();
  }, [open, draft, touched, fitViewport]);
  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", fitViewport);
    window.addEventListener("scroll", fitViewport, true);
    return () => {
      window.removeEventListener("resize", fitViewport);
      window.removeEventListener("scroll", fitViewport, true);
    };
  }, [open, fitViewport]);
  const error = rangeError(draft.startDate, draft.endDate);
  const savedError =
    value.timeframe === "Custom range" || value.startDate || value.endDate
      ? rangeError(value.startDate, value.endDate)
      : "";
  const savedLabel = value.timeframe || "Choose timeframe";
  const exact = formatRange(value.startDate, value.endDate);
  const changeOpen = (next: boolean) => {
    if (next) {
      const initial = timeframeDraft(value, new Date());
      const first = parseDay(initial.startDate) || new Date();
      setDraft(initial);
      setView(monthStart(first));
      setFocusDay(dayKey(first));
      setSelectingEnd(false);
      setTouched(false);
    }
    setOpen(next);
  };
  const selectPreset = (label: TimeframePreset) => {
    const next = presetTimeframe(label, new Date());
    setDraft(next);
    setView(monthStart(parseDay(next.startDate)!));
    setFocusDay(next.startDate);
    setSelectingEnd(false);
    setTouched(true);
  };
  const pick = (date: Date) => {
    const day = dayKey(date);
    if (!selectingEnd || !parseDay(draft.startDate)) {
      setDraft({ timeframe: "Custom range", startDate: day, endDate: "" });
      setSelectingEnd(true);
    } else {
      setDraft({
        timeframe: "Custom range",
        startDate: day < draft.startDate ? day : draft.startDate,
        endDate: day < draft.startDate ? draft.startDate : day,
      });
      setSelectingEnd(false);
    }
    setFocusDay(day);
    setTouched(true);
  };
  const moveFocus = (event: KeyboardEvent<HTMLButtonElement>, date: Date) => {
    const weekday = (date.getDay() + 6) % 7;
    const next =
      event.key === "ArrowRight"
        ? addDays(date, 1)
        : event.key === "ArrowLeft"
          ? addDays(date, -1)
          : event.key === "ArrowDown"
            ? addDays(date, 7)
            : event.key === "ArrowUp"
              ? addDays(date, -7)
              : event.key === "Home"
                ? addDays(date, -weekday)
                : event.key === "End"
                  ? addDays(date, 6 - weekday)
                  : event.key === "PageUp"
                    ? shiftMonths(date, event.shiftKey ? -12 : -1)
                    : event.key === "PageDown"
                      ? shiftMonths(date, event.shiftKey ? 12 : 1)
                      : null;
    if (!next || next.getFullYear() < 1 || next.getFullYear() > 9999) return;
    event.preventDefault();
    const key = dayKey(next);
    // Put the focused month first, including the one-month phone layout.
    if (next.getMonth() !== view.getMonth() || next.getFullYear() !== view.getFullYear())
      setView(monthStart(next));
    setFocusDay(key);
    requestAnimationFrame(() =>
      calendar.current
        ?.querySelector<HTMLButtonElement>(`[data-day="${key}"]`)
        ?.focus({ preventScroll: true }),
    );
  };
  const renderMonth = (month: Date, index: number) => {
    const start = monthStart(month);
    const first = addDays(start, -((start.getDay() + 6) % 7));
    const days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
    const titleId = `${id}-month-${index}`;
    return (
      <div className={`rp-calendar-month ${index ? "rp-calendar-second" : ""}`} key={dayKey(start)}>
        <h3 id={titleId}>
          {new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(month)}
        </h3>
        <div role="grid" aria-labelledby={titleId} aria-multiselectable="true">
          <div role="row" className="rp-calendar-weekdays">
            {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map(
              (d) => (
                <span role="columnheader" aria-label={d} key={d}>
                  {d.slice(0, 2)}
                </span>
              ),
            )}
          </div>
          {Array.from({ length: 6 }, (_, row) => (
            <div role="row" className="rp-calendar-week" key={row}>
              {days.slice(row * 7, row * 7 + 7).map((date) => {
                const key = dayKey(date);
                if (date.getMonth() !== month.getMonth()) return <span role="gridcell" key={key} />;
                const inRange = !error && key >= draft.startDate && key <= draft.endDate;
                const edge = key === draft.startDate || key === draft.endDate;
                return (
                  <span
                    role="gridcell"
                    aria-selected={inRange || edge}
                    data-range={inRange || undefined}
                    data-edge={edge || undefined}
                    key={key}
                  >
                    <button
                      type="button"
                      data-day={key}
                      aria-label={fullDay(date)}
                      aria-current={key === dayKey(new Date()) ? "date" : undefined}
                      tabIndex={key === focusDay ? 0 : -1}
                      onFocus={() => setFocusDay(key)}
                      onClick={() => pick(date)}
                      onKeyDown={(e) => moveFocus(e, date)}
                    >
                      {date.getDate()}
                    </button>
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };
  return (
    <div className="rp-field">
      <span className="rp-label">Timeframe</span>
      <Popover open={open} onOpenChange={changeOpen}>
        <PopoverTrigger asChild>
          <button
            ref={trigger}
            type="button"
            className={`rp-control rp-timeframe-trigger ${savedError ? "rp-control-invalid" : ""}`}
            aria-label={`Timeframe: ${savedLabel}`}
          >
            <CalendarDays size={16} aria-hidden="true" />
            <span>
              <strong>{savedLabel}</strong>
              {exact && <small>{exact}</small>}
            </span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          ref={popup}
          align="end"
          sideOffset={sideOffset}
          onOpenAutoFocus={fitViewport}
          className="rp-popover rp-date-picker"
          aria-label="Choose research timeframe"
        >
          <div className="rp-popover-heading">
            <h2>Research timeframe</h2>
            <p>Choose the publication window for your sources.</p>
          </div>
          {!timeframePresets.includes(value.timeframe as TimeframePreset) &&
            value.timeframe !== "Custom range" &&
            value.timeframe && (
              <p className="rp-existing-timeframe">Saved timeframe: {value.timeframe}</p>
            )}
          <div className="rp-date-layout">
            <div className="rp-date-presets" aria-label="Timeframe presets">
              {timeframePresets.map((label) => (
                <button
                  type="button"
                  key={label}
                  aria-pressed={draft.timeframe === label}
                  onClick={() => selectPreset(label)}
                >
                  <span>{label}</span>
                  {draft.timeframe === label && <Check size={13} aria-hidden="true" />}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={draft.timeframe === "Custom range"}
                onClick={() => {
                  setDraft({ ...draft, timeframe: "Custom range" });
                  setSelectingEnd(false);
                }}
              >
                <span>Custom range</span>
                {draft.timeframe === "Custom range" && <Check size={13} />}
              </button>
            </div>
            <div className="rp-calendar" ref={calendar}>
              <div className="rp-calendar-navigation">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => {
                    const next = shiftMonths(view, -1);
                    setView(next);
                    setFocusDay(dayKey(next));
                  }}
                >
                  <ChevronLeft size={16} />
                </button>
                <span>{selectingEnd ? "Select an end date" : "Select a date range"}</span>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => {
                    const next = shiftMonths(view, 1);
                    setView(next);
                    setFocusDay(dayKey(next));
                  }}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="rp-calendar-months">{renderMonth(view, 0)}</div>
              <div className="rp-date-inputs">
                <label>
                  Start date
                  <input
                    type="date"
                    aria-label="Start date"
                    value={draft.startDate}
                    aria-invalid={touched && !!error}
                    aria-describedby={touched && error ? `${id}-error` : undefined}
                    onChange={(e) => {
                      setDraft({ ...draft, timeframe: "Custom range", startDate: e.target.value });
                      setTouched(true);
                      const next = parseDay(e.target.value);
                      if (next) {
                        setView(monthStart(next));
                        setFocusDay(dayKey(next));
                      }
                    }}
                  />
                </label>
                <label>
                  End date
                  <input
                    type="date"
                    aria-label="End date"
                    value={draft.endDate}
                    min={draft.startDate || undefined}
                    aria-invalid={touched && !!error}
                    aria-describedby={touched && error ? `${id}-error` : undefined}
                    onChange={(e) => {
                      setDraft({ ...draft, timeframe: "Custom range", endDate: e.target.value });
                      setTouched(true);
                    }}
                  />
                </label>
              </div>
              <p
                className={`rp-range-summary ${touched && error ? "rp-error" : ""}`}
                id={`${id}-error`}
                role={touched && error ? "alert" : "status"}
              >
                {touched && error
                  ? error
                  : formatRange(draft.startDate, draft.endDate) ||
                    "Select both dates to apply a custom range."}
              </p>
            </div>
          </div>
          <div className="rp-popover-footer">
            <button type="button" className="rp-small-button" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="rp-small-button rp-primary-button"
              disabled={!!error}
              onClick={() => {
                if (!error) {
                  onChange(draft);
                  setOpen(false);
                }
              }}
            >
              Apply timeframe
            </button>
          </div>
        </PopoverContent>
      </Popover>
      {savedError && <span className="rp-error">{savedError}</span>}
    </div>
  );
}
