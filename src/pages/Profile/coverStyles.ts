import type React from "react";

/** The background of the header of a profile, as the API answers it */
export type ProfileCover =
  | { type: "image"; url: string; tone?: CoverTone }
  | { type: "preset"; preset: CoverPreset }
  | { type: "color"; color: string }
  | { type: "gradient"; colors: [string, string] };

/**
 * Whether a background is dark (light text on it) or light (dark text on
 * it). The header of a profile takes the theme of its background, not the
 * one of the app: a dark velvet stays dark on a light page.
 */
export type CoverTone = "dark" | "light";

/** A background chosen without uploading a picture */
export type CoverStyle = Exclude<ProfileCover, { type: "image" }>;

/**
 * The backgrounds offered to pick from, drawn in CSS (no file to load).
 * The ids are the ones the server accepts (server/helpers/cover.js); the
 * names are translated as profile.coverPresets.<id>.
 */
export const COVER_PRESETS = {
  // Dark ones
  // Deep red velvet, lit from the top left
  velvet:
    "radial-gradient(ellipse at 25% 15%, #8a1426 0%, #45081a 40%, #14030a 100%)",
  // Black, with thin gold lines of the accent colour
  noir: "repeating-linear-gradient(135deg, rgba(212, 160, 23, 0.12) 0 1px, transparent 1px 16px), linear-gradient(160deg, #1d1d1d, #050505)",
  // Dark brown leather, with a fine grain
  leather:
    "radial-gradient(circle at 30% 30%, rgba(255, 255, 255, 0.05) 0 1px, transparent 1.5px) 0 0 / 5px 5px, radial-gradient(ellipse at 70% 40%, #5a3620 0%, #2a170c 55%, #120904 100%)",
  // Crossed hemp ropes
  rope: "repeating-linear-gradient(45deg, rgba(201, 160, 98, 0.22) 0 3px, transparent 3px 20px), repeating-linear-gradient(-45deg, rgba(201, 160, 98, 0.22) 0 3px, transparent 3px 20px), linear-gradient(135deg, #2c1f13, #110a05)",
  // Glossy black latex, with a light reflection
  latex:
    "linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.14) 44%, rgba(255, 255, 255, 0.03) 52%, transparent 60%), radial-gradient(ellipse at 70% 110%, #2e2e3a 0%, #08080c 70%)",
  // Pink and violet lights of a club at night
  neon: "radial-gradient(circle at 15% 85%, rgba(255, 0, 128, 0.55), transparent 45%), radial-gradient(circle at 85% 10%, rgba(130, 50, 255, 0.55), transparent 50%), #0c0616",
  // The warm light of candles
  ember:
    "radial-gradient(circle at 80% 65%, rgba(255, 140, 40, 0.5), transparent 50%), radial-gradient(circle at 20% 20%, rgba(180, 40, 20, 0.35), transparent 45%), linear-gradient(135deg, #2a0f05, #0b0402)",
  // Old gold
  gilded:
    "linear-gradient(120deg, #18120a 0%, #5a4210 40%, #a8842a 58%, #5a4210 72%, #18120a 100%)",
  // Black lace
  lace: "radial-gradient(circle, rgba(255, 255, 255, 0.12) 1.5px, transparent 2px) 0 0 / 14px 14px, radial-gradient(circle, transparent 4px, rgba(255, 255, 255, 0.07) 4.5px, transparent 5.5px) 7px 7px / 14px 14px, linear-gradient(160deg, #241820, #0d070b)",
  // A deep night blue
  midnight:
    "radial-gradient(ellipse at 80% 0%, #24306b 0%, transparent 60%), linear-gradient(160deg, #0d1433, #03040c)",
  // Light ones
  // A pearly white sheen
  pearl:
    "radial-gradient(ellipse at 75% 20%, #ffffff 0%, transparent 55%), linear-gradient(120deg, #f4f1ec 0%, #e6e1da 55%, #efe9f0 100%)",
  // Pale pink silk
  blush:
    "linear-gradient(115deg, transparent 35%, rgba(255, 255, 255, 0.45) 50%, transparent 65%), linear-gradient(135deg, #f8e1e4 0%, #eebfc6 100%)",
  // Pale gold, the colour of the accent
  champagne:
    "radial-gradient(ellipse at 80% 30%, rgba(255, 255, 255, 0.6) 0%, transparent 55%), linear-gradient(135deg, #f5ead2 0%, #e2cc96 100%)",
} as const;

export type CoverPreset = keyof typeof COVER_PRESETS;

export const COVER_PRESET_IDS = Object.keys(COVER_PRESETS) as CoverPreset[];

const LIGHT_PRESETS: CoverPreset[] = ["pearl", "blush", "champagne"];

// Above it, dark text reads better than white text (the luminance where
// both have the same contrast). The same as the server, for the pictures.
export const LIGHT_LUMINANCE = 0.179;

/** The relative luminance of a colour #rrggbb: 0 black, 1 white */
export const luminanceOf = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const toneOfLuminance = (luminance: number): CoverTone =>
  luminance > LIGHT_LUMINANCE ? "light" : "dark";

/** The tone of a background: the colours the header shows on it */
export const coverTone = (cover: ProfileCover): CoverTone => {
  switch (cover.type) {
    case "image":
      return cover.tone ?? "dark";
    case "preset":
      return LIGHT_PRESETS.includes(cover.preset) ? "light" : "dark";
    case "color":
      return toneOfLuminance(luminanceOf(cover.color));
    case "gradient":
      // The names are on the side of the first colour
      return toneOfLuminance(luminanceOf(cover.colors[0]));
  }
};

// The angle of a colour grading
export const GRADIENT_ANGLE = 135;

/** The CSS background that draws a cover */
export const coverBackground = (
  cover: ProfileCover | null | undefined,
): React.CSSProperties => {
  switch (cover?.type) {
    case "image":
      return { backgroundImage: `url("${cover.url}")` };
    case "preset":
      return { background: COVER_PRESETS[cover.preset] };
    case "color":
      return { background: cover.color };
    case "gradient":
      return {
        background: `linear-gradient(${GRADIENT_ANGLE}deg, ${cover.colors[0]}, ${cover.colors[1]})`,
      };
    default:
      return {};
  }
};

/** Colours suggested for a plain background */
export const SUGGESTED_COLORS = [
  "#14030a",
  "#45081a",
  "#8a1426",
  "#2a170c",
  "#6e5014",
  "#0d1433",
  "#2b0f3a",
  "#0f2a24",
  "#1d1d1d",
  "#3a3a3a",
  "#f4f1ec",
  "#f8e1e4",
  "#f5ead2",
  "#dfe7f2",
];

/** Colour gradings suggested, from one colour to the other */
export const SUGGESTED_GRADIENTS: [string, string][] = [
  ["#8a1426", "#0c0616"],
  ["#c9a23a", "#18120a"],
  ["#ff0080", "#2a0a4a"],
  ["#24306b", "#03040c"],
  ["#5a3620", "#120904"],
  ["#0f5a4a", "#050d0b"],
  ["#fdfbf7", "#e2cc96"],
  ["#fbeff1", "#d9a3ad"],
];
