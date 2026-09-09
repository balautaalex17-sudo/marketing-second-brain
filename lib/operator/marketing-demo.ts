// Screenshot sample data only. These values are not connected to business measurements.
export const marketingMetrics = [
  { label: "Total Spend", value: "$128,400", change: "14.6%", direction: "up", tone: "negative" },
  { label: "Conversions", value: "9,842", change: "8.3%", direction: "up", tone: "positive" },
  {
    label: "Avg. Cost per Acquisition",
    value: "$13.05",
    change: "5.8%",
    direction: "down",
    tone: "positive",
  },
  { label: "CPC", value: "$8.205", change: "4.2%", direction: "down", tone: "negative" },
  { label: "ROAS", value: "4.27x", change: "11.2%", direction: "up", tone: "positive" },
] as const;

export const funnelStages = [
  { label: "Impressions", value: "185,256", height: 100 },
  { label: "Clicks", value: "112,125", height: 78, drop: "16.9%" },
  { label: "View", value: "85,256", height: 60, drop: "23.4%" },
  { label: "Signup", value: "41,527", height: 24, drop: "59.8%" },
] as const;

export type Channel = "Meta Ads" | "Google Ads" | "TikTok" | "LinkedIn" | "Email";

// Bar lengths and traffic/sparkline shapes are visual approximations from the image,
// which supplies no underlying time series or exact channel spend values.
export const channelSpending: { channel: Channel; width: number; highlight?: string }[] = [
  { channel: "Meta Ads", width: 46 },
  { channel: "Google Ads", width: 55 },
  { channel: "TikTok", width: 85, highlight: "+24.3%" },
  { channel: "LinkedIn", width: 65 },
  { channel: "Email", width: 30 },
];

export const campaigns = [
  {
    id: "retargeting",
    name: "Retargeting Q1",
    channel: "Google Ads" as Channel,
    spend: 12460,
    conversions: 1280,
    cac: 9.72,
    roas: 5.1,
    tone: "positive",
    insight: "Retargeting Q1 records 1,280 conversions at a $9.72 acquisition cost in this sample.",
  },
  {
    id: "summer",
    name: "Summer Launch",
    channel: "Meta Ads" as Channel,
    spend: 8960,
    conversions: 420,
    cac: 21.34,
    roas: 2.9,
    tone: "negative",
    insight:
      "Possible driver to investigate: higher CPM. This campaign sample supplies no CPM time series or comparison window. Audience mix and creative fatigue are competing explanations; no causal driver is established.",
  },
  {
    id: "creators",
    name: "UGC Creator Push",
    channel: "TikTok" as Channel,
    spend: 6540,
    conversions: 285,
    cac: 23.36,
    roas: 3.4,
    tone: "positive",
    insight:
      "UGC Creator Push records 285 conversions and a 3.4x return on ad spend in this sample.",
  },
  {
    id: "newsletter",
    name: "Promo Newsletter",
    channel: "Email" as Channel,
    spend: 1120,
    conversions: 742,
    cac: 1.5,
    roas: 7.8,
    tone: "positive",
    insight: "Promo Newsletter records 742 conversions at a $1.50 acquisition cost in this sample.",
  },
];

export const trafficPaths = {
  paid: "M0 91H23V66H46V66H68V60H91V104H114V104H137V111H160V122H183V114H206V114H229V68H252V68H275V81H300V81H320",
  organic:
    "M0 165H23V169H46V154H69V154H92V162H115V134H138V149H161V166H184V166H207V141H230V161H253V172H276V166H299V180H320",
};

export const performanceBars = [
  8, 13, 9, 20, 12, 6, 17, 10, 15, 22, 9, 16, 12, 7, 20, 15, 24, 10, 18, 12, 16, 21, 10, 17, 8, 14,
  19, 11, 16, 9, 20, 13, 18, 8,
];
