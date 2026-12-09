import React from "react";
import { useTranslation } from "react-i18next";

/** The forms of the welcome page */
export type AuthMode = "login" | "signup" | "code";

export interface AuthSwitchProps {
  mode: AuthMode;
  setMode: (mode: AuthMode) => void;
}

/**
 * Switch between the forms of the welcome page, shown under the form:
 * log in with an account, log in with an access code, or sign up.
 */
export const AuthSwitch: React.FC<AuthSwitchProps> = ({ mode, setMode }) => {
  const { t } = useTranslation();

  const switchTo = (target: AuthMode, label: string) => (
    <button
      type="button"
      className="authForm__link"
      onClick={() => setMode(target)}
    >
      {label}
    </button>
  );

  if (mode === "signup") {
    return (
      <p>
        {t("login.member")}? {switchTo("login", t("login.login"))}
      </p>
    );
  }

  return (
    <>
      <p>
        {t("login.newHere")}? {switchTo("signup", t("login.signUp"))}
      </p>
      <p>
        {mode === "code"
          ? switchTo("login", t("login.useAccount"))
          : switchTo("code", t("login.useCode"))}
      </p>
    </>
  );
};
