export const businessSections = [
  {
    id: "summary",
    label: "Business overview",
    description: "All of your saved business information.",
  },
  {
    id: "offers",
    label: "Products & offers",
    description: "What the product does and what customers could buy.",
  },
  { id: "customers", label: "Customers", description: "Who you can serve, reach, and learn from." },
  {
    id: "market",
    label: "Market & positioning",
    description: "The alternatives and reasons someone might choose you.",
  },
  {
    id: "economics",
    label: "Economics",
    description: "Payment readiness, revenue, and the cost of delivery.",
  },
  {
    id: "goals",
    label: "Goals & boundaries",
    description: "Your objectives, instructions, and operating limits.",
  },
  {
    id: "operations",
    label: "Operations",
    description: "The people, capacity, and systems behind the business.",
  },
  {
    id: "brand",
    label: "Brand & assets",
    description: "Your voice and the assets available to support it.",
  },
  {
    id: "journey",
    label: "Customer journey",
    description: "The path from first use to returning customer.",
  },
] as const;

export type BusinessSection = (typeof businessSections)[number]["id"];

export function businessSection(value: string): BusinessSection {
  return businessSections.find((section) => section.id === value.toLowerCase())?.id ?? "summary";
}

export type SavedBusinessRecord = {
  id: string;
  section: BusinessSection;
  title: string;
  statement: string;
  kind: "fact" | "hypothesis" | "unknown" | "directive";
  detail?: string;
  nextEvidence?: string;
};
