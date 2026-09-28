export const channelIds = [
  "tiktok",
  "instagram",
  "youtube",
  "facebook",
  "linkedin",
  "meta-ads",
  "google-ads",
  "tiktok-ads",
] as const;
export type ChannelId = (typeof channelIds)[number];
export type ChannelPortal = {
  id: ChannelId;
  name: string;
  lane: "organic" | "paid";
  focus: string;
  rationale: string;
  accountLabel: string;
  hosts: string[];
  tools: { name: string; purpose: string; url: string }[];
  steps: { id: string; title: string; detail: string }[];
  connectionRequirement: string;
  source: { title: string; url: string };
};
export const platformGuidesCheckedAt = "2026-09-17";

export const channelPortals: ChannelPortal[] = [
  {
    id: "tiktok",
    name: "TikTok",
    lane: "organic",
    focus: "Short product demonstrations",
    rationale:
      "Test short language-learning demonstrations. Reach and learner demand are unvalidated.",
    accountLabel: "TikTok handle",
    hosts: ["tiktok.com"],
    tools: [
      {
        name: "TikTok Studio",
        purpose: "Manage content and inspect account results.",
        url: "https://www.tiktok.com/tiktokstudio",
      },
      {
        name: "TikTok for Developers",
        purpose: "Register an app and request Content Posting access.",
        url: "https://developers.tiktok.com/",
      },
    ],
    steps: [
      {
        id: "account",
        title: "Create or choose the business account",
        detail: "Confirm the handle, recovery access, profile and website destination.",
      },
      {
        id: "content",
        title: "Prepare a real product demonstration",
        detail:
          "Use your own product screen and licensed audio. Review the claim, captions and CTA.",
      },
      {
        id: "app",
        title: "Prepare the developer app",
        detail:
          "Content Posting requires a registered app, the appropriate product and user consent.",
      },
      {
        id: "access",
        title: "Check public posting eligibility",
        detail:
          "Direct Post needs video.publish approval and an audit for public visibility. Unaudited clients post privately.",
      },
    ],
    connectionRequirement:
      "A live connector, approved video.publish permission and account authorization are needed. Studio can be used manually while access is prepared.",
    source: {
      title: "TikTok Content Posting requirements",
      url: "https://developers.tiktok.com/docs/en/content-posting-api-get-started",
    },
  },
  {
    id: "instagram",
    name: "Instagram",
    lane: "organic",
    focus: "Reels and learning carousels",
    rationale:
      "Test visual writing tips and short product walkthroughs. Treat engagement as an observation, not paid demand.",
    accountLabel: "Instagram handle",
    hosts: ["instagram.com"],
    tools: [
      {
        name: "Instagram",
        purpose: "Create or manage the professional profile.",
        url: "https://www.instagram.com/",
      },
      {
        name: "Meta Business Suite",
        purpose: "Manage eligible connected content and account insights.",
        url: "https://business.facebook.com/",
      },
      {
        name: "Meta for Developers",
        purpose: "Set up the app and choose the Instagram login route.",
        url: "https://developers.facebook.com/apps/",
      },
    ],
    steps: [
      {
        id: "account",
        title: "Choose a professional account",
        detail:
          "API publishing supports Business or Creator accounts. Confirm ownership and recovery access.",
      },
      {
        id: "content",
        title: "Review the first Reel or carousel",
        detail:
          "Show an actual learning feature. Check music, image rights and any student information.",
      },
      {
        id: "app",
        title: "Choose the app login route",
        detail:
          "Instagram Login and Facebook Login have different setup requirements. Do not assume every route needs a linked Facebook Page.",
      },
      {
        id: "access",
        title: "Confirm publishing permissions",
        detail:
          "Review the required account permissions and app access for the selected route before connecting.",
      },
    ],
    connectionRequirement:
      "Professional account authorization and a live publishing connector are required. A profile link alone grants no access.",
    source: {
      title: "Meta's official Instagram API guide",
      url: "https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api",
    },
  },
  {
    id: "youtube",
    name: "YouTube",
    lane: "organic",
    focus: "Shorts and useful walkthroughs",
    rationale:
      "Test searchable learning explanations and Shorts showing the product. No audience size is assumed.",
    accountLabel: "YouTube channel name or handle",
    hosts: ["youtube.com", "youtu.be"],
    tools: [
      {
        name: "YouTube Studio",
        purpose: "Upload, schedule and inspect videos in your own channel.",
        url: "https://studio.youtube.com/",
      },
      {
        name: "Google Cloud Console",
        purpose: "Prepare OAuth consent and YouTube Data API access.",
        url: "https://console.cloud.google.com/",
      },
    ],
    steps: [
      {
        id: "account",
        title: "Create or choose the channel",
        detail: "Confirm channel ownership, branding and the intended audience.",
      },
      {
        id: "content",
        title: "Prepare a reviewed video",
        detail:
          "Use real product footage, accurate captions, a clear title and a checked destination.",
      },
      {
        id: "app",
        title: "Set up YouTube Data API access",
        detail:
          "Uploading requires user authorization through OAuth. An API key alone cannot authorize uploads.",
      },
      {
        id: "access",
        title: "Check upload visibility restrictions",
        detail:
          "Uploads from unverified API projects can be restricted to private visibility until an audit is completed.",
      },
    ],
    connectionRequirement:
      "User-authorized upload access, an eligible API project and a live connector are needed for publishing from this app.",
    source: {
      title: "YouTube video upload documentation",
      url: "https://developers.google.com/youtube/v3/docs/videos/insert",
    },
  },
  {
    id: "facebook",
    name: "Facebook",
    lane: "organic",
    focus: "Teacher-facing Page content",
    rationale:
      "Explore whether classroom demonstrations help teachers understand the product. This is a channel hypothesis.",
    accountLabel: "Facebook Page name",
    hosts: ["facebook.com"],
    tools: [
      {
        name: "Meta Business Suite",
        purpose: "Create or manage a Page and its content.",
        url: "https://business.facebook.com/",
      },
      {
        name: "Meta for Developers",
        purpose: "Prepare Page permissions and app review.",
        url: "https://developers.facebook.com/apps/",
      },
    ],
    steps: [
      {
        id: "account",
        title: "Create or choose a Facebook Page",
        detail:
          "This workflow is for a Page you manage, not automated posting to a personal profile.",
      },
      {
        id: "content",
        title: "Prepare a classroom demonstration",
        detail:
          "Use test material without student data. Separate observed features from promised learning outcomes.",
      },
      {
        id: "app",
        title: "Prepare a Meta app",
        detail:
          "Identify the Page, its administrator and the Page publishing permissions your integration needs.",
      },
      {
        id: "access",
        title: "Review Page access",
        detail:
          "Confirm app review requirements and the account's permission to manage the selected Page.",
      },
    ],
    connectionRequirement:
      "A Page authorization and live Pages API connector are required. Page ownership recorded here is operator reported.",
    source: {
      title: "Facebook Pages publishing documentation",
      url: "https://developers.facebook.com/docs/pages-api/posts/",
    },
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    lane: "organic",
    focus: "Teacher and school exploration",
    rationale:
      "Test professional explanations of classroom workflows. School interest and purchase intent remain unknown.",
    accountLabel: "LinkedIn member or Page name",
    hosts: ["linkedin.com"],
    tools: [
      {
        name: "LinkedIn",
        purpose: "Manage the intended member profile or company Page.",
        url: "https://www.linkedin.com/",
      },
      {
        name: "LinkedIn Developers",
        purpose: "Register an app and request the relevant API product.",
        url: "https://www.linkedin.com/developers/apps",
      },
    ],
    steps: [
      {
        id: "account",
        title: "Choose member or organization posting",
        detail:
          "Record which identity will publish. Organization posting requires appropriate Page access.",
      },
      {
        id: "content",
        title: "Prepare a teacher-facing explanation",
        detail:
          "Describe a real classroom workflow. Do not invent adoption figures, endorsements or student outcomes.",
      },
      {
        id: "app",
        title: "Request the relevant API product",
        detail:
          "Member sharing and organization management require different permissions and product access.",
      },
      {
        id: "access",
        title: "Review Community Management access",
        detail:
          "Where Community Management is needed, apply for its access tier and review requirements before scheduling API work.",
      },
    ],
    connectionRequirement:
      "The appropriate API product, member authorization or Page role, and a live connector must be configured first.",
    source: {
      title: "LinkedIn Community Management access",
      url: "https://learn.microsoft.com/en-us/linkedin/marketing/increasing-access?view=li-lms-2026-01",
    },
  },
  {
    id: "meta-ads",
    name: "Meta Ads",
    lane: "paid",
    focus: "Campaign and measurement setup",
    rationale:
      "Prepare a measurable campaign hypothesis. Nexas Work has no confirmed paywall or approved advertising budget.",
    accountLabel: "Meta ad account name or ID",
    hosts: ["facebook.com", "meta.com"],
    tools: [
      {
        name: "Meta Business Suite",
        purpose: "Manage the business portfolio, Page and ad account.",
        url: "https://business.facebook.com/",
      },
      {
        name: "Ads Manager",
        purpose: "Build and review campaigns in Meta's own tools.",
        url: "https://adsmanager.facebook.com/",
      },
      {
        name: "Meta for Developers",
        purpose: "Prepare Marketing API permissions.",
        url: "https://developers.facebook.com/apps/",
      },
    ],
    steps: [
      {
        id: "account",
        title: "Confirm the business and ad account",
        detail:
          "Record the intended account and who can manage it. Account creation may require separate platform terms.",
      },
      {
        id: "measurement",
        title: "Define a real conversion",
        detail:
          "Choose a verified signup or other product event. Do not label a signup as a purchase.",
      },
      {
        id: "app",
        title: "Prepare Marketing API access",
        detail:
          "Request only the permissions needed. Read-only reporting and campaign management are different capabilities.",
      },
      {
        id: "budget",
        title: "Review the campaign and spending limit",
        detail:
          "A launch needs an explicit budget, destination check, approved creative, stopping rule and account permission.",
      },
    ],
    connectionRequirement:
      "Reporting and ad management are unconnected. Paid runtime remains disabled; saving setup does not authorize a launch.",
    source: {
      title: "Meta Marketing API overview",
      url: "https://developers.facebook.com/docs/marketing-apis/",
    },
  },
  {
    id: "google-ads",
    name: "Google Ads",
    lane: "paid",
    focus: "Search intent and conversion setup",
    rationale:
      "Prepare a small search-intent hypothesis once the offer and conversion are verified. No spending is authorized.",
    accountLabel: "Google Ads account name or customer ID",
    hosts: ["google.com"],
    tools: [
      {
        name: "Google Ads",
        purpose: "Create or manage the advertiser account and campaign drafts.",
        url: "https://ads.google.com/",
      },
      {
        name: "Google Cloud Console",
        purpose: "Prepare the project, OAuth consent and Google Ads API access.",
        url: "https://console.cloud.google.com/",
      },
      {
        name: "Google Analytics",
        purpose: "Inspect verified website events and attribution.",
        url: "https://analytics.google.com/",
      },
    ],
    steps: [
      {
        id: "account",
        title: "Confirm the advertiser account",
        detail: "Record the customer ID and the user who has access to the intended account.",
      },
      {
        id: "measurement",
        title: "Verify the destination and conversion",
        detail:
          "Confirm the exact product event and attribution window before using it to judge campaign performance.",
      },
      {
        id: "app",
        title: "Prepare Cloud project API access",
        detail:
          "Google's September 2026 guidance moves API access from developer tokens to the Cloud project owning the OAuth credentials. Follow the current official signup guide.",
      },
      {
        id: "budget",
        title: "Review keywords, creative and budget",
        detail:
          "Check search intent, exclusions, landing page, account permissions and a human-approved spending cap.",
      },
    ],
    connectionRequirement:
      "Cloud project API approval, user authorization and a live connector are needed. This portal does not launch campaigns.",
    source: {
      title: "Google Ads API access and developer-token transition",
      url: "https://developers.google.com/google-ads/api/docs/api-policy/developer-token",
    },
  },
  {
    id: "tiktok-ads",
    name: "TikTok Ads",
    lane: "paid",
    focus: "Short-form campaign preparation",
    rationale:
      "Prepare paid creative separately from organic posts. There is no verified paid performance or approved budget.",
    accountLabel: "TikTok advertiser account name or ID",
    hosts: ["tiktok.com"],
    tools: [
      {
        name: "TikTok Ads Manager",
        purpose: "Create or manage an advertiser account and campaign drafts.",
        url: "https://ads.tiktok.com/",
      },
      {
        name: "TikTok API for Business",
        purpose: "Register a business developer app and request advertiser access.",
        url: "https://business-api.tiktok.com/portal",
      },
    ],
    steps: [
      {
        id: "account",
        title: "Choose the advertiser account",
        detail: "Confirm the business, account owner and platform verification requirements.",
      },
      {
        id: "measurement",
        title: "Verify the target event",
        detail:
          "Use a real conversion and check measurement before spending. Product activity is not automatically revenue.",
      },
      {
        id: "app",
        title: "Prepare API for Business access",
        detail:
          "Advertising API access is separate from organic Content Posting access. Request the required advertiser permissions.",
      },
      {
        id: "budget",
        title: "Review paid creative and the cap",
        detail:
          "Confirm rights, claims, destination, account authorization and a bounded approved budget.",
      },
    ],
    connectionRequirement:
      "Advertiser authorization, business API access and a live connector are required. Advertising remains disabled.",
    source: { title: "TikTok API for Business", url: "https://business-api.tiktok.com/portal" },
  },
];

export function findChannel(id: string) {
  return channelPortals.find((channel) => channel.id === id);
}

export const recipeIds = ["content", "campaign", "measurement"] as const;
export type RecipeId = (typeof recipeIds)[number];
export function recipesFor(channel: ChannelPortal) {
  return [
    channel.lane === "organic"
      ? {
          id: "content" as const,
          name: "Prepare a content workflow",
          detail: "Product evidence → brief → creative → human review → manual publishing handoff",
          output: "A content preparation draft with rights, claim and review checks.",
        }
      : {
          id: "campaign" as const,
          name: "Prepare a campaign workflow",
          detail: "Offer → conversion → audience → creative → budget review → launch handoff",
          output: "A campaign preparation draft with no launch or spending authority.",
        },
    {
      id: "measurement" as const,
      name: "Prepare a results check",
      detail: "Verified account export → source check → observation → next decision",
      output: "A measurement checklist. No metrics are imported or invented.",
    },
  ];
}
