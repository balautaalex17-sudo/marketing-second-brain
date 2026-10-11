"use client";

import { RadioGroup } from "radix-ui";
import { Check } from "lucide-react";
import type { ComponentProps } from "react";

// Adapted from Kibo UI Choicebox (MIT). A descriptive radio row is the whole target.
export function Choicebox({
  onKeyDownCapture,
  onValueChange,
  ...props
}: ComponentProps<typeof RadioGroup.Root>) {
  return (
    <RadioGroup.Root
      className="rp-choicebox"
      {...props}
      onValueChange={onValueChange}
      onKeyDownCapture={(event) => {
        onKeyDownCapture?.(event);
        if (event.defaultPrevented) return;
        const options = [
          ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
            'button[role="radio"]:not(:disabled)',
          ),
        ];
        const current = Math.max(0, options.indexOf(document.activeElement as HTMLButtonElement));
        const target =
          event.key === "ArrowDown" || event.key === "ArrowRight"
            ? (current + 1) % options.length
            : event.key === "ArrowUp" || event.key === "ArrowLeft"
              ? (current + options.length - 1) % options.length
              : event.key === "Home"
                ? 0
                : event.key === "End"
                  ? options.length - 1
                  : -1;
        if (!options[target]) return;
        event.preventDefault();
        event.stopPropagation();
        onValueChange?.(options[target].value);
        options[target].focus({ preventScroll: true });
      }}
    />
  );
}
export function ChoiceboxItem({
  title,
  description,
  ...props
}: ComponentProps<typeof RadioGroup.Item> & { title: string; description: string }) {
  return (
    <RadioGroup.Item className="rp-choicebox-option" {...props}>
      <span className="rp-choicebox-copy">
        <strong>{title}</strong>
        <span>{description}</span>
      </span>
      <span className="rp-choicebox-indicator" aria-hidden="true">
        <RadioGroup.Indicator>
          <Check size={12} strokeWidth={2.5} />
        </RadioGroup.Indicator>
      </span>
    </RadioGroup.Item>
  );
}
