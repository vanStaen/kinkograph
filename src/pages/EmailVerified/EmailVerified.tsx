import React, { useEffect, useState } from "react";
import { Button } from "antd";
import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";

import { AuthLayout } from "../../component/AuthForm/AuthLayout";
import { postEmailVerified } from "./postEmailVerified";
import { LoaderRing } from "../../component/Loader/Loader";

// Time to read the message before going to the login page
export const REDIRECT_DELAY_MS = 10000;

type Status = "verifying" | "verified" | "failed";

/** The page of the link sent to verify the email of a new account */
export const EmailVerified: React.FC = () => {
  const [status, setStatus] = useState<Status>("verifying");
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { verifyCode } = useParams();

  useEffect(() => {
    let cancelled = false;
    postEmailVerified(verifyCode)
      .then(
        (verified) => !cancelled && setStatus(verified ? "verified" : "failed"),
      )
      .catch(() => !cancelled && setStatus("failed"));
    return () => {
      cancelled = true;
    };
  }, [verifyCode]);

  useEffect(() => {
    if (status !== "verified") return;
    const timer = setTimeout(() => navigate("/"), REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [status, navigate]);

  const goToLogin = (
    <Button
      type="primary"
      size="large"
      className="authForm__submit"
      onClick={() => navigate("/")}
    >
      {t("login.goToLogin")}
    </Button>
  );

  return (
    <AuthLayout>
      <div className="authForm" aria-live="polite">
        {status === "verifying" && (
          <>
            <div className="authForm__status">
              <LoaderRing />
            </div>
            <header className="authForm__header">
              <h1 className="authForm__title">{t("login.verifyingEmail")}</h1>
            </header>
          </>
        )}

        {status === "verified" && (
          <>
            <div className="authForm__status">
              <CheckOutlined />
            </div>
            <header className="authForm__header">
              <h1 className="authForm__title">{t("login.emailVerified")}</h1>
              <p className="authForm__subtitle">
                {t("login.welcomeInOurCommunity")}! {t("login.goAheadAndLogin")}
                .
              </p>
            </header>
            {goToLogin}
            <p className="authForm__note">{t("login.redirectedSoon")}</p>
          </>
        )}

        {status === "failed" && (
          <>
            <div className="authForm__status authForm__status--error">
              <CloseOutlined />
            </div>
            <header className="authForm__header">
              <h1 className="authForm__title">{t("login.emailNotVerified")}</h1>
              <p className="authForm__subtitle">
                {t("login.somethingWrongEmail")}.
              </p>
            </header>
            {goToLogin}
            <p className="authForm__note">{t("login.requestNewLinkHint")}</p>
          </>
        )}
      </div>
    </AuthLayout>
  );
};
