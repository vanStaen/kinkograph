import type { ThemeConfig } from "antd";

// The brand gold of theme.less (--kg-gold): antd needs the value itself to
// derive its hover and active shades
export const GOLD = "#c6a75e";
export const GOLD_RING = "rgba(198, 167, 94, 0.28)";
/** Text on gold */
export const ON_GOLD = "#0c0c0c";

/**
 * antd with a gold primary colour instead of its blue (buttons, focus,
 * switches, links...), on top of the theme around it.
 */
export const GOLD_THEME: ThemeConfig = {
  token: {
    colorPrimary: GOLD,
    colorLink: GOLD,
    colorInfo: GOLD,
  },
  components: {
    Button: {
      primaryColor: ON_GOLD,
      primaryShadow: "none",
    },
  },
};
