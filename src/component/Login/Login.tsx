import React, { useState } from "react";
import { Button, notification } from "antd";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { postLoginCode } from "../../store/calls/postLoginCode";
import { getGiveGuestAccess } from "../../store/calls/getGiveGuestAccess";
import { userStore } from "../../store/userStore";
import { authStore } from "../../store/authStore";
import { ApiError } from "../../helpers/errors";
import { notifyError } from "../../helpers/notifyError";
import { PinInput } from "../PinInput/PinInput";
import { LoginForm, LOGIN_NOTIFICATION_KEY } from "./LoginForm";
import { SignUpForm } from "../SignUpForm/SignUpForm";
import type { AuthMode } from "./AuthSwitch";
import { NOTIFICATION_PLACEMENT } from "../../helpers/toast";

import "../AuthForm/AuthForm.less";

export interface LoginProps {
  mode: AuthMode;
  setMode: (mode: AuthMode) => void;
}

/**
 * The form of the welcome page matching the mode (log in with an account,
 * with an access code, or sign up), and the guest access under the login
 * forms.
 */
export const Login: React.FC<LoginProps> = ({ mode, setMode }) => {
  const [isCheckingCode, setIsCheckingCode] = useState(false);
  const [isEnteringAsGuest, setIsEnteringAsGuest] = useState(false);
  const { t } = useTranslation();
  const navigate = useNavigate();

  const checkCode = async (code: string): Promise<boolean> => {
    setIsCheckingCode(true);
    try {
      const result = await postLoginCode(code);
      if (!result?.access) {
        throw new ApiError("unknown", "Wrong access code!", 400);
      }
      if (result.id === "guest") {
        authStore.setIsGuest(true);
      } else {
        authStore.setIsGuest(false);
        userStore.fetchUserData();
      }
      authStore.setHasAccess(true);
      // The gallery is on "/": the welcome page may be shown on /signup
      navigate("/");
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) {
        notification.error({
          title: t("login.wrongCode"),
          description: t("login.wrongCodeHint"),
          key: LOGIN_NOTIFICATION_KEY,
          placement: NOTIFICATION_PLACEMENT,
          className: "app__blackNotification",
        });
      } else {
        notifyError(error, t("errors.actions.login"));
      }
      return false;
    } finally {
      setIsCheckingCode(false);
    }
  };

  const enterAsGuest = async () => {
    setIsEnteringAsGuest(true);
    try {
      await getGiveGuestAccess();
      authStore.setIsGuest(true);
      authStore.setHasAccess(true);
      navigate("/");
    } catch (error) {
      notifyError(error, t("login.guestAccessFailed"));
      setIsEnteringAsGuest(false);
    }
  };

  if (mode === "signup") {
    return <SignUpForm onSignedUp={() => setMode("login")} />;
  }

  return (
    <>
      {mode === "code" ? (
        <div className="authForm">
          <header className="authForm__header">
            <span className="authForm__eyebrow">{t("login.codeEyebrow")}</span>
            <h1 className="authForm__title">{t("login.codeTitle")}</h1>
            <p className="authForm__subtitle">{t("login.codeSubtitle")}</p>
          </header>
          <PinInput
            onComplete={checkCode}
            disabled={isCheckingCode}
            label={t("login.codeTitle")}
          />
        </div>
      ) : (
        <LoginForm />
      )}

      <div className="authForm">
        <div className="authForm__or">{t("login.or")}</div>
        <Button
          className="authForm__secondary"
          size="large"
          onClick={enterAsGuest}
          loading={isEnteringAsGuest}
        >
          {t("login.accessAsGuest")}
        </Button>
      </div>
    </>
  );
};
