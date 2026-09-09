import type { KeyboardEvent } from "react";

export function keepDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (
    event.key !== "Tab" ||
    (event.target as HTMLElement).closest("dialog") !== event.currentTarget
  )
    return;
  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => !element.matches(":disabled") && element.getClientRects().length > 0);
  const first = controls[0],
    last = controls.at(-1);
  if (event.shiftKey && event.target === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && event.target === last) {
    event.preventDefault();
    first?.focus();
  }
}
