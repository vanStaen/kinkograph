import React, { useState } from "react";
import { Form, Input, Button, Checkbox, notification } from "antd";
import { UserOutlined, LockOutlined, MailOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { PasswordRecover } from "../PasswordRecover/PasswordRecover";
import { authStore } from "../../store/authStore";
import { postVerifyEmailLink } from "./postVerifyEmailLink";
import { validateEmail } from "../../helpers/validateEmail";
import { notifyError } from "../../helpers/notifyError";
import { NOTIFICATION_PLACEMENT } from "../../helpers/toast";

import "../AuthForm/AuthForm.less";

interface LoginFormValues {
  emailOrUsername: string;
  password: string;
  remember?: boolean;
}

// The errors the server answers a refused login with (authService.login)
export const ERROR_EMAIL_NOT_VERIFIED = "Error: Email is not verified!";
export const ERROR_PASSWORD_INCORRECT = "Error: Password is incorrect!";
export const ERROR_USER_NOT_FOUND = "Error: User does not exist!";

// One login message at a time: each one replaces the previous one
export const LOGIN_NOTIFICATION_KEY = "login-message";

const NOTIFICATION = {
  key: LOGIN_NOTIFICATION_KEY,
  placement: NOTIFICATION_PLACEMENT,
  className: "app__blackNotification",
} as const;

export const LoginForm: React.FC = () => {
  const [form] = Form.useForm<LoginFormValues>();
  const [isLoading, setIsLoading] = useState(false);
  const [isRecovery, setIsRecovery] = useState(false);
  // The email or username typed last: prefills the recovery form (when it
  // is an email), and the login form again when coming back from it.
  const [identifier, setIdentifier] = useState<string | undefined>(undefined);
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const language = i18n.language?.slice(0, 2) || "en";

  const openRecovery = () => {
    const typed = form.getFieldValue("emailOrUsername");
    if (typed) {
      setIdentifier(typed.trim());
    }
    notification.destroy(LOGIN_NOTIFICATION_KEY);
    setIsRecovery(true);
  };

  const closeRecovery = (email?: string) => {
    const next = email || identifier;
    setIdentifier(next);
    // The form keeps its values while hidden: set the email typed in the
    // recovery form, and never bring a password back
    form.setFieldsValue({ emailOrUsername: next, password: undefined });
    setIsRecovery(false);
  };

  const showEmailNotVerified = (email: string | undefined) => {
    notification.error({
      ...NOTIFICATION,
      placement: NOTIFICATION_PLACEMENT,
      duration: 0,
      title: t("login.emailNotVerifyYet"),
      description: (
        <>
          {t("login.checkPostBoxForVerificationLink")}.
          {email && (
            <div>
              <button
                type="button"
                className="authForm__link authForm__notificationAction"
                onClick={async () => {
                  try {
                    await postVerifyEmailLink(email, language);
                    notification.success({
                      ...NOTIFICATION,
                      duration: 0,
                      title: t("login.checkPostBoxForVerificationLink"),
                    });
                  } catch (error) {
                    notifyError(error, t("login.verificationLinkNotSent"));
                  }
                }}
              >
                <MailOutlined /> {t("login.sendNewVerificationLink")}
              </button>
            </div>
          )}
        </>
      ),
    });
  };

  const showPasswordIncorrect = () => {
    notification.error({
      ...NOTIFICATION,
      placement: NOTIFICATION_PLACEMENT,
      title: t("login.passwordIsIncorrect"),
      description: (
        <>
          {t("login.pleaseCheckPasswordOrUse")}{" "}
          <button
            type="button"
            className="authForm__link"
            onClick={openRecovery}
          >
            {t("login.recoverPassword")}
          </button>{" "}
          {t("login.feature")}.
        </>
      ),
    });
  };

  const showUserNotFound = () => {
    notification.error({
      ...NOTIFICATION,
      placement: NOTIFICATION_PLACEMENT,
      title: t("login.userDoesNotExist"),
      description: t("login.checkSpellingOrSignUp"),
    });
  };

  const showRefused = (error: string) => {
    notification.error({
      ...NOTIFICATION,
      placement: NOTIFICATION_PLACEMENT,
      title: t("errors.actions.login"),
      description: error.replace(/^Error:\s*/, ""),
    });
  };

  const submitHandler = async ({
    emailOrUsername,
    password,
    remember,
  }: LoginFormValues) => {
    const typed = emailOrUsername.trim();
    const isEmail = Boolean(validateEmail(typed));
    const email = isEmail ? typed.toLowerCase() : undefined;
    setIdentifier(email ?? typed);

    setIsLoading(true);
    try {
      const error = isEmail
        ? await authStore.login(email, null, password, remember === true)
        : await authStore.login(null, typed, password, remember === true);

      if (!error) {
        notification.destroy(LOGIN_NOTIFICATION_KEY);
        if (authStore.reactivated) {
          notification.success({
            title: t("login.accountReactivated"),
            description: t("login.gladToHaveYouBack"),
            placement: NOTIFICATION_PLACEMENT,
          });
        }
        navigate("/");
      } else if (error === ERROR_EMAIL_NOT_VERIFIED) {
        showEmailNotVerified(email);
      } else if (error === ERROR_PASSWORD_INCORRECT) {
        showPasswordIncorrect();
      } else if (error === ERROR_USER_NOT_FOUND) {
        showUserNotFound();
      } else {
        showRefused(error);
      }
    } catch (error) {
      // The server could not answer: offline, server error, ...
      notifyError(error, t("errors.actions.login"));
    } finally {
      setIsLoading(false);
    }
  };

  if (isRecovery) {
    return (
      <PasswordRecover
        email={identifier && validateEmail(identifier) ? identifier : undefined}
        onBack={closeRecovery}
      />
    );
  }

  return (
    <div className="authForm">
      <header className="authForm__header">
        <h1 className="authForm__title">{t("login.welcomeBack")}</h1>
        <p className="authForm__subtitle">{t("login.loginSubtitle")}</p>
      </header>

      <Form<LoginFormValues>
        form={form}
        name="form_login"
        size="large"
        initialValues={{ emailOrUsername: identifier, remember: true }}
        onFinish={submitHandler}
        requiredMark={false}
      >
        <Form.Item
          name="emailOrUsername"
          rules={[
            {
              required: true,
              whitespace: true,
              message: t("login.pleaseInputEmailOrUsername"),
            },
          ]}
        >
          <Input
            prefix={<UserOutlined />}
            placeholder={t("login.emailOrUsername")}
            aria-label={t("login.emailOrUsername")}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
          />
        </Form.Item>

        <Form.Item
          name="password"
          rules={[{ required: true, message: t("login.pleaseInputPassword") }]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder={t("login.password")}
            aria-label={t("login.password")}
            autoComplete="current-password"
          />
        </Form.Item>

        <div className="authForm__options">
          {/* The "remind" flag of the login: a 30-day session when checked,
              a browser session otherwise */}
          <Form.Item name="remember" valuePropName="checked" noStyle>
            <Checkbox>{t("login.rememberMe")}</Checkbox>
          </Form.Item>
          <button
            type="button"
            className="authForm__link"
            onClick={openRecovery}
          >
            {t("login.forgotPassword")}
          </button>
        </div>

        <Button
          type="primary"
          htmlType="submit"
          className="authForm__submit"
          loading={isLoading}
        >
          {t("login.logMeIn")}
        </Button>
      </Form>
    </div>
  );
};
