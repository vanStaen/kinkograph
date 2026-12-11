import React, { useEffect, useState } from "react";
import { Form, Input, Button, notification } from "antd";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeftOutlined,
  DisconnectOutlined,
  LockOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { AuthLayout } from "../../component/AuthForm/AuthLayout";
import { notifyError } from "../../helpers/notifyError";
import { postTokenVerify } from "./postTokenVerify";
import { postChangePassword } from "./postChangePassword";
import { NOTIFICATION_PLACEMENT } from "../../helpers/toast";

interface NewPasswordValues {
  password: string;
  confirm: string;
}

// Time to read the confirmation before going back to the login page
export const REDIRECT_DELAY_MS = 3000;

/** The page of the link sent to recover a password: choose a new one */
export const NewPassword: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false);
  // null while the link is checked
  const [isValid, setIsValid] = useState<boolean | null>(null);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { key: token } = useParams();

  useEffect(() => {
    let cancelled = false;
    postTokenVerify(token)
      .then((valid) => !cancelled && setIsValid(valid === true))
      .catch((error) => {
        if (cancelled) return;
        // The server could not answer: let the user try, the change of
        // password checks the link again
        setIsValid(true);
        notifyError(error);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const submitHandler = async ({ password }: NewPasswordValues) => {
    setIsLoading(true);
    try {
      const changed = await postChangePassword(token, password);
      if (changed === true) {
        notification.success({
          title: t("login.passwordReseted"),
          placement: NOTIFICATION_PLACEMENT,
          className: "app__blackNotification",
        });
        setTimeout(() => navigate("/"), REDIRECT_DELAY_MS);
      } else {
        notification.warning({
          title: t("login.passwordNotChanged"),
          placement: NOTIFICATION_PLACEMENT,
          className: "app__blackNotification",
        });
        setIsLoading(false);
      }
    } catch (error) {
      notifyError(error, t("login.passwordNotChanged"));
      setIsLoading(false);
    }
  };

  const backToLogin = (
    <button
      type="button"
      className="authForm__link authForm__back"
      onClick={() => navigate("/")}
    >
      <ArrowLeftOutlined /> {t("login.backToLogin")}
    </button>
  );

  return (
    <AuthLayout>
      {isValid === false ? (
        <div className="authForm">
          <div className="authForm__status authForm__status--error">
            <DisconnectOutlined />
          </div>
          <header className="authForm__header">
            <h1 className="authForm__title">
              {t("login.linkNotValidAnymore")}
            </h1>
            <p className="authForm__subtitle">{t("login.linkNotValid")}</p>
          </header>
          {backToLogin}
        </div>
      ) : (
        <div className="authForm">
          <header className="authForm__header">
            <h1 className="authForm__title">{t("login.setNewPassword")}</h1>
            <p className="authForm__subtitle">
              {t("login.newPasswordSubtitle")}
            </p>
          </header>

          <Form<NewPasswordValues>
            name="form_new_password"
            size="large"
            onFinish={submitHandler}
            requiredMark={false}
          >
            {/* For the password managers: the account the password is for */}
            <input
              type="text"
              name="username"
              autoComplete="username"
              hidden
              readOnly
            />
            <Form.Item
              name="password"
              rules={[
                { required: true, message: t("login.pleaseInputNewPassword") },
              ]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder={t("login.chooseNewPassword")}
                aria-label={t("login.chooseNewPassword")}
                autoComplete="new-password"
                autoFocus
              />
            </Form.Item>

            <Form.Item
              name="confirm"
              dependencies={["password"]}
              hasFeedback
              rules={[
                {
                  required: true,
                  message: t("login.pleaseConfirmNewPassword"),
                },
                ({ getFieldValue }) => ({
                  validator(_, value?: string) {
                    if (!value || getFieldValue("password") === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(
                      new Error(t("login.passwordDoNotMatch")),
                    );
                  },
                }),
              ]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder={t("login.confirmYourPassword")}
                aria-label={t("login.confirmYourPassword")}
                autoComplete="new-password"
              />
            </Form.Item>

            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                className="authForm__submit"
                loading={isLoading}
                disabled={isValid === null}
              >
                {t("login.updatePassword")}
              </Button>
            </Form.Item>
          </Form>
          {backToLogin}
        </div>
      )}
    </AuthLayout>
  );
};
