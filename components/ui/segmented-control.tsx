"use client";

import { useId, useRef, type KeyboardEvent } from "react";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";

// Adapted from Elia Kuratli's 21st.dev / Arc Segmented Control (MIT).
// Fixed, equal segments fit the inspector; the installed motion library supplies the glide.
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onValueChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onValueChange: (value: T) => void;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const selected = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const onKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    const target =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? (selected + 1) % options.length
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? (selected + last) % options.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : -1;
    if (target < 0) return;
    event.preventDefault();
    onValueChange(options[target].value);
    root.current
      ?.querySelectorAll<HTMLButtonElement>("button")
      [target]?.focus({ preventScroll: true });
  };
  return (
    <div ref={root} className="rp-segment" role="radiogroup" aria-label={label}>
      <LayoutGroup id={id}>
        {options.map((option, index) => (
          <button
            type="button"
            role="radio"
            aria-checked={option.value === value}
            tabIndex={index === selected ? 0 : -1}
            key={option.value}
            onClick={() => onValueChange(option.value)}
            onKeyDown={onKey}
          >
            {value === option.value && (
              <motion.span
                className="rp-segment-indicator"
                layoutId="selection"
                initial={false}
                transition={reduced ? { duration: 0 } : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                aria-hidden="true"
              />
            )}
            <span className="rp-segment-label">{option.label}</span>
          </button>
        ))}
      </LayoutGroup>
    </div>
  );
}
