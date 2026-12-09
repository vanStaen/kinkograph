import React from "react";
import { ConfigProvider } from "antd";
import type { ThemeConfig } from "antd";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { DarkScope } from "../DarkScope/DarkScope";
import { LanguageDropDown } from "../LanguageDropDown/LanguageDropDown";
import backgroundImage from "../../img/preview.png";

import "./AuthLayout.less";
import "./AuthForm.less";

// The brand gold of theme.less (--kg-gold): antd needs the value itself to
// derive its hover and active shades
const GOLD = "#c6a75e";
const GOLD_RING = "rgba(198, 167, 94, 0.28)";
const ON_GOLD = "#0c0c0c";

/** antd inside the authentication pages: dark, with a gold primary colour */
export const AUTH_THEME: ThemeConfig = {
  token: {
    colorPrimary: GOLD,
    colorLink: GOLD,
    colorInfo: GOLD,
    borderRadius: 10,
    controlHeightLG: 48,
    fontSizeLG: 15,
    colorBgContainer: "rgba(255, 255, 255, 0.04)",
    colorBorder: "rgba(255, 255, 255, 0.16)",
    colorTextPlaceholder: "rgba(255, 255, 255, 0.35)",
  },
  components: {
    Button: {
      primaryColor: ON_GOLD,
      primaryShadow: "none",
    },
    Input: {
      activeShadow: `0 0 0 3px ${GOLD_RING}`,
      errorActiveShadow: "0 0 0 3px rgba(255, 77, 79, 0.25)",
    },
    Checkbox: {
      colorWhite: ON_GOLD,
    },
  },
};

export interface AuthLayoutProps {
  children: React.ReactNode;
  /** Shown under the card: the switch between login, sign up and code */
  switcher?: React.ReactNode;
  /** The links to the about, terms and privacy pages (shown by default) */
  footer?: boolean;
}

/**
 * Layout of the pages of visitors who are not logged in (welcome page, new
 * password, email verification): the photo with the brand on one side, the
 * form in a card on the other. Under 800px the photo fills the page and the
 * card floats on it, frosted. Dark in both themes.
 */
export const AuthLayout: React.FC<AuthLayoutProps> = ({
  children,
  switcher,
  footer = true,
}) => {
  const { t } = useTranslation();

  const style = {
    "--auth-image": `url(${backgroundImage})`,
  } as React.CSSProperties;

  return (
    <DarkScope>
      <ConfigProvider theme={AUTH_THEME}>
        <div className="authLayout" style={style}>
          <aside className="authLayout__brand">
            <LanguageDropDown />
            <div className="authLayout__brandContent">
              <div className="authLayout__logo">kinkograph</div>
              <span className="authLayout__rule" aria-hidden="true" />
              <p className="authLayout__tagline">{t("welcome.tagline")}</p>
            </div>
          </aside>

          <main className="authLayout__main">
            <div className="authLayout__card">
              {children}
              {switcher && <div className="authLayout__switch">{switcher}</div>}
            </div>
            {footer && (
              <footer className="authLayout__footer">
                <Link to="/info">{t("login.about")}</Link>
                <Link to="/service">{t("login.termsService")}</Link>
                <Link to="/privacy">{t("login.privacyPolicy")}</Link>
              </footer>
            )}
          </main>
        </div>
      </ConfigProvider>
    </DarkScope>
  );
};
