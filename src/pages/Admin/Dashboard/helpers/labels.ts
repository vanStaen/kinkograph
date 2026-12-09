const LANGUAGES: Record<string, string> = {
  en: "English",
  de: "German",
  fr: "French",
};

export const languageLabel = (code: string | null): string =>
  code ? (LANGUAGES[code] ?? code) : "Not set";

const RECENCY: Record<string, string> = {
  today: "Last 24 hours",
  week: "1–7 days",
  month: "7–30 days",
  quarter: "1–3 months",
  year: "3–12 months",
  older: "Over a year",
};

export const recencyLabel = (key: string): string => RECENCY[key] ?? key;

const FUNNEL: Record<string, string> = {
  signedUp: "Signed up",
  verified: "Verified their email",
  loggedIn: "Logged in",
  favorited: "Has a favorite",
  collected: "Has a collection",
};

export const funnelLabel = (key: string): string => FUNNEL[key] ?? key;

export const fullName = (user: {
  firstname: string | null;
  lastname: string | null;
}): string => [user.firstname, user.lastname].filter(Boolean).join(" ");
