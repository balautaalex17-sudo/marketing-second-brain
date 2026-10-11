import type { ResearchProtocol } from "./model";

export const approachOptions = [
  { value: "Exploratory", description: "Discover patterns and emerging questions." },
  {
    value: "Comparative",
    description: "Systematically compare markets, populations or alternatives.",
  },
  {
    value: "Explanatory",
    description: "Investigate causes, relationships and competing explanations.",
  },
  { value: "Validation", description: "Test claims against independent evidence." },
  { value: "Systematic", description: "Follow a predefined, reproducible research protocol." },
] as const;
export const legacyApproaches: Partial<Record<ResearchProtocol["approach"], string>> = {
  Qualitative: "Understand experiences, perspectives and motivations.",
  Quantitative: "Measure patterns using numerical evidence.",
  "Mixed methods": "Combine qualitative and quantitative evidence.",
  "Hypothesis testing": "Evaluate a stated hypothesis against evidence.",
};
export const depthDescriptions: Record<ResearchProtocol["depth"], string> = {
  Quick: "A focused first pass through the research questions.",
  Standard: "Balanced coverage of the research questions.",
  Deep: "Detailed analysis of competing explanations and gaps.",
};
export const timeframePresets = [
  "Last 30 days",
  "Last 90 days",
  "Last 6 months",
  "Last 12 months",
] as const;
export type TimeframePreset = (typeof timeframePresets)[number];
export type Timeframe = Pick<ResearchProtocol, "timeframe" | "startDate" | "endDate">;

// Date-only strings are local calendar days. UTC serialization can shift them a day.
export const dayKey = (date: Date) =>
  `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export function parseDay(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || year > 9999) return null;
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  return dayKey(date) === value ? date : null;
}
export const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};
export function shiftMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setDate(1);
  next.setMonth(next.getMonth() + months);
  next.setDate(
    Math.min(date.getDate(), new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()),
  );
  return next;
}
export function presetTimeframe(label: TimeframePreset, today: Date): Timeframe {
  const end = parseDay(dayKey(today))!;
  const start =
    label === "Last 30 days"
      ? addDays(end, -29)
      : label === "Last 90 days"
        ? addDays(end, -89)
        : addDays(shiftMonths(end, label === "Last 6 months" ? -6 : -12), 1);
  return { timeframe: label, startDate: dayKey(start), endDate: dayKey(end) };
}
export function timeframeDraft(value: Timeframe, today: Date): Timeframe {
  // Explicit saved dates and unrecognized labels are never normalized on opening.
  if (
    value.startDate ||
    value.endDate ||
    !timeframePresets.includes(value.timeframe as TimeframePreset)
  )
    return { timeframe: value.timeframe, startDate: value.startDate, endDate: value.endDate };
  return presetTimeframe(value.timeframe as TimeframePreset, today);
}
export function rangeError(start: string, end: string) {
  if (!start || !end) return "Choose a start and an end date.";
  if (!parseDay(start) || !parseDay(end)) return "Enter valid calendar dates.";
  if (start > end) return "End date must be on or after the start date.";
  return "";
}
export function formatRange(start: string, end: string) {
  const a = parseDay(start),
    b = parseDay(end);
  if (!a || !b) return "";
  const format = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `${format.format(a)} – ${format.format(b)}`;
}
export function sameProtocol(a: ResearchProtocol, b: ResearchProtocol) {
  return (Object.keys(a) as (keyof ResearchProtocol)[]).every(
    (key) => JSON.stringify(a[key]) === JSON.stringify(b[key]),
  );
}
export function protocolConflicts(p: ResearchProtocol) {
  const conflicts: string[] = [];
  if (!p.geography.trim()) conflicts.push("Choose a geography or add a custom market.");
  if (
    (p.timeframe === "Custom range" || p.startDate || p.endDate) &&
    rangeError(p.startDate, p.endDate)
  )
    conflicts.push(rangeError(p.startDate, p.endDate));
  const domains = p.includedDomains.filter((v) =>
    p.excludedDomains.some((x) => x.trim().toLowerCase() === v.trim().toLowerCase()),
  );
  if (domains.length)
    conflicts.push(`Included and excluded domains overlap: ${domains.join(", ")}.`);
  if (!p.sourceTypes.length) conflicts.push("Choose at least one source type in Sources.");
  if (!p.outputs.length) conflicts.push("Choose at least one deliverable in Outputs.");
  return conflicts;
}
