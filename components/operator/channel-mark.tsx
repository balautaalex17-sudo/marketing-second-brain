import type { Channel } from "@/lib/operator/marketing-demo";

export function ChannelIcon({ channel }: { channel: Channel }) {
  return (
    <svg className="mk-channel-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      {channel === "Meta Ads" ? (
        <path
          d="M3 16c-3-2 0-11 3-11 3 0 7 11 10 12 4 2 5-2 4-6-1-6-4-9-7-4L7 16c-2 3-3 2-4 0Z"
          fill="none"
          stroke="#087af6"
          strokeWidth="2.1"
        />
      ) : null}
      {channel === "Google Ads" ? (
        <>
          <path d="m13 4 7 12" stroke="#4285f4" strokeWidth="7" strokeLinecap="round" />
          <path d="m13 4-7 12" stroke="#fbbc04" strokeWidth="7" strokeLinecap="round" />
          <circle cx="6" cy="16" r="3.5" fill="#34a853" />
        </>
      ) : null}
      {channel === "TikTok" ? (
        <>
          <path
            d="M13 4h3c0 3 2 5 5 5v3a9 9 0 0 1-5-2v7c0 6-9 7-10 1-1-4 2-7 6-6v3c-4-1-4 5 0 4 1 0 1-1 1-2Z"
            fill="#25f4ee"
            transform="translate(-1 .5)"
          />
          <path
            d="M13 4h3c0 3 2 5 5 5v3a9 9 0 0 1-5-2v7c0 6-9 7-10 1-1-4 2-7 6-6v3c-4-1-4 5 0 4 1 0 1-1 1-2Z"
            fill="#111"
          />
        </>
      ) : null}
      {channel === "LinkedIn" ? (
        <>
          <rect x="3" y="3" width="18" height="18" rx="2" fill="#0a66c2" />
          <circle cx="7.5" cy="7.5" r="1.3" fill="white" />
          <path
            d="M7.5 10v7M11 10v7m0-4c0-4 6-4 6 0v4"
            fill="none"
            stroke="white"
            strokeWidth="2"
          />
        </>
      ) : null}
      {channel === "Email" ? (
        <>
          <rect x="2" y="5" width="20" height="14" rx="2" fill="#dce5e7" />
          <path
            d="m2 7 10 7L22 7M2 19l7-7m13 7-7-7"
            fill="none"
            stroke="#8b9da1"
            strokeWidth="1.2"
          />
        </>
      ) : null}
    </svg>
  );
}

export function ChannelMark({ id }: { id: string }) {
  const existing: Record<string, Channel> = {
    "google-ads": "Google Ads",
    "meta-ads": "Meta Ads",
    "tiktok-ads": "TikTok",
    tiktok: "TikTok",
    "linkedin-ads": "LinkedIn",
    linkedin: "LinkedIn",
    email: "Email",
  };
  if (existing[id]) return <ChannelIcon channel={existing[id]} />;
  const common = {
    className: "mk-channel-icon",
    viewBox: "0 0 24 24",
    width: 20,
    height: 20,
    "aria-hidden": true as const,
  };
  if (id === "youtube" || id === "youtube-ads")
    return (
      <svg {...common}>
        <rect x="1" y="5" width="22" height="15" rx="5" fill="#ff0033" />
        <path d="m10 9 6 3.5-6 3.5Z" fill="white" />
      </svg>
    );
  if (id === "facebook")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="11" fill="#1877f2" />
        <path
          d="M13 23v-9h3l.5-4H13V8.5c0-1.5.7-2 2-2h2V3h-3c-3 0-5 2-5 5v2H6v4h3v9"
          fill="white"
        />
      </svg>
    );
  if (id === "instagram")
    return (
      <svg {...common}>
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="5"
          fill="none"
          stroke="#c13584"
          strokeWidth="2"
        />
        <circle cx="12" cy="12" r="4.2" fill="none" stroke="#c13584" strokeWidth="2" />
        <circle cx="17.5" cy="6.5" r="1.2" fill="#c13584" />
      </svg>
    );
  if (id === "microsoft-ads")
    return (
      <svg {...common}>
        <path fill="#f25022" d="M2 2h9v9H2z" />
        <path fill="#7fba00" d="M13 2h9v9h-9z" />
        <path fill="#00a4ef" d="M2 13h9v9H2z" />
        <path fill="#ffb900" d="M13 13h9v9h-9z" />
      </svg>
    );
  if (id === "pinterest-ads")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="11" fill="#e60023" />
        <path
          d="m8 22 3-14m-1 7c5 5 10-3 6-7-4-4-10 1-8 5"
          fill="none"
          stroke="white"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </svg>
    );
  if (id === "reddit-ads")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="11" fill="#ff4500" />
        <path d="m12 10 1-5 4 1" fill="none" stroke="white" strokeWidth="1.3" />
        <circle cx="18" cy="6" r="1.7" fill="white" />
        <ellipse cx="12" cy="14" rx="7.5" ry="5" fill="white" />
        <circle cx="5" cy="11" r="2" fill="white" />
        <circle cx="19" cy="11" r="2" fill="white" />
        <circle cx="9" cy="13" r="1" fill="#ff4500" />
        <circle cx="15" cy="13" r="1" fill="#ff4500" />
        <path
          d="M9 16q3 2 6 0"
          fill="none"
          stroke="#ff4500"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    );
  return null;
}
