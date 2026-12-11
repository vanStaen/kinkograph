import React, { useRef, useState } from "react";
import { Form, Input, Button, Checkbox, notification } from "antd";
import {
  UserOutlined,
  MailOutlined,
  LockOutlined,
  IdcardOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { postUsernameTaken } from "./postUsernameTaken";
import { postEmailExist } from "../../store/calls/postEmailExist";
import { postVerifyEmailLink } from "../Login/postVerifyEmailLink";
import { postAddUser } from "./postAddUser";
import { validateEmail } from "../../helpers/validateEmail";
import { notifyError } from "../../helpers/notifyError";
import { ApiError } from "../../helpers/errors";
import {
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  usernameProblem,
} from "../../../server/helpers/usernameRules.js";
import { NOTIFICATION_PLACEMENT } from "../../helpers/toast";

import "../AuthForm/AuthForm.less";

export interface SignUpFormProps {
  /** Called once the account is created: back to the login form */
  onSignedUp: () => void;
}

interface SignUpFormValues {
  firstname: string;
  lastname: string;
  username: string;
  email: string;
  password: string;
  confirm: string;
  adult: boolean;
  agreement: boolean;
}

// Wait for the user to stop typing before asking the server
export const VALIDATE_DEBOUNCE_MS = 400;

const NOTIFICATION = {
  placement: NOTIFICATION_PLACEMENT,
  className: "app__blackNotification",
} as const;

export const SignUpForm: React.FC<SignUpFormProps> = ({ onSignedUp }) => {
  const [form] = Form.useForm<SignUpFormValues>();
  const [isLoading, setIsLoading] = useState(false);
  // Answers of the server, so a value typed again is not asked twice
  const takenUsernames = useRef(new Map<string, boolean>());
  const takenEmails = useRef(new Map<string, boolean>());
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const language = i18n.language?.slice(0, 2) || "en";

  const isStale = (field: keyof SignUpFormValues, value: string) =>
    form.getFieldValue(field) !== value;

  // Why a username can't be used, or null. The rules of the server
  // (helpers/usernameRules.js) are checked first, so the server is only
  // asked about usernames that could be valid.
  const usernameError = async (username: string): Promise<string | null> => {
    switch (usernameProblem(username)) {
      case "length":
        return t("login.usernameLength", {
          min: USERNAME_MIN_LENGTH,
          max: USERNAME_MAX_LENGTH,
        });
      case "spaces":
        return t("login.spacesinUsername");
      case "email":
        return t("login.usernameShouldNotBeAnEmail");
      case "characters":
        return t("login.usernameCharacters");
      case "forbidden":
        return t("login.forbiddenUsername");
    }
    const key = username.toLowerCase();
    let taken = takenUsernames.current.get(key);
    if (taken === undefined) {
      try {
        taken = await postUsernameTaken(username);
      } catch {
        // Can't tell now: the server checks it again when the form is sent
        return null;
      }
      takenUsernames.current.set(key, taken);
    }
    // A late answer about a value that was changed since: a newer check is
    // running, its answer is the one that counts
    if (isStale("username", username)) {
      return null;
    }
    return taken ? t("login.usernameIsAlreadyTaken") : null;
  };

  const emailError = async (email: string): Promise<string | null> => {
    const key = email.trim().toLowerCase();
    if (!validateEmail(key)) {
      return null; // the "type: email" rule says it
    }
    let taken = takenEmails.current.get(key);
    if (taken === undefined) {
      try {
        taken = await postEmailExist(key);
      } catch {
        return null;
      }
      takenEmails.current.set(key, taken);
    }
    if (isStale("email", email)) {
      return null;
    }
    return taken ? t("login.emailAlreadyInUse") : null;
  };

  const submitHandler = async (values: SignUpFormValues) => {
    const email = values.email.trim().toLowerCase();
    setIsLoading(true);
    try {
      await postAddUser(
        values.firstname.trim(),
        values.lastname.trim(),
        values.username,
        email,
        values.password,
        null,
        language,
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) {
        // Refused by the server (username or email taken, ...)
        notification.error({
          ...NOTIFICATION,
          placement: NOTIFICATION_PLACEMENT,
          title: t("errors.actions.signup"),
          description: error.message.replace(/^Error:\s*/, ""),
        });
      } else {
        notifyError(error, t("errors.actions.signup"));
      }
      setIsLoading(false);
      return;
    }

    // The account exists: the verification link can still be asked for
    // from the login form if it can't be sent now
    try {
      await postVerifyEmailLink(email, language);
      notification.success({
        ...NOTIFICATION,
        title: t("login.accountCreated"),
        description: t("login.pleaseConfirmEmail"),
        duration: 0,
      });
    } catch (error) {
      notifyError(error, t("login.verificationLinkNotSent"));
    }
    setIsLoading(false);
    onSignedUp();
    navigate("/");
  };

  const requiredCheck =
    (message: string) =>
    (_: unknown, value?: boolean): Promise<void> =>
      value ? Promise.resolve() : Promise.reject(new Error(message));

  return (
    <div className="authForm">
      <header className="authForm__header">
        <h1 className="authForm__title">{t("login.signupTitle")}</h1>
        <p className="authForm__subtitle">{t("login.signupSubtitle")}</p>
      </header>

      <Form<SignUpFormValues>
        form={form}
        name="form_signup"
        size="large"
        onFinish={submitHandler}
        requiredMark={false}
      >
        <div className="authForm__row">
          <Form.Item
            name="firstname"
            rules={[
              {
                required: true,
                whitespace: true,
                message: t("login.firstNameMissing"),
              },
            ]}
          >
            <Input
              prefix={<IdcardOutlined />}
              placeholder={t("login.firstName")}
              aria-label={t("login.firstName")}
              autoComplete="given-name"
              autoFocus
            />
          </Form.Item>
          <Form.Item
            name="lastname"
            rules={[
              {
                required: true,
                whitespace: true,
                message: t("login.lastNameMissing"),
              },
            ]}
          >
            <Input
              prefix={<IdcardOutlined />}
              placeholder={t("login.lastName")}
              aria-label={t("login.lastName")}
              autoComplete="family-name"
            />
          </Form.Item>
        </div>

        <Form.Item
          name="username"
          hasFeedback
          validateDebounce={VALIDATE_DEBOUNCE_MS}
          rules={[
            { required: true, message: t("login.howShouldWeCallYou") },
            {
              async validator(_, value?: string) {
                if (!value) {
                  return;
                }
                const error = await usernameError(value);
                if (error) {
                  throw new Error(error);
                }
              },
            },
          ]}
        >
          <Input
            prefix={<UserOutlined />}
            placeholder={t("login.pickUsername")}
            aria-label={t("login.pickUsername")}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={USERNAME_MAX_LENGTH}
          />
        </Form.Item>

        <Form.Item
          name="email"
          validateDebounce={VALIDATE_DEBOUNCE_MS}
          rules={[
            {
              type: "email",
              required: true,
              message: t("login.pleaseInputEmail"),
            },
            {
              async validator(_, value?: string) {
                if (!value) {
                  return;
                }
                const error = await emailError(value);
                if (error) {
                  throw new Error(error);
                }
              },
            },
          ]}
        >
          <Input
            prefix={<MailOutlined />}
            placeholder="Email"
            aria-label="Email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
          />
        </Form.Item>

        <Form.Item
          name="password"
          rules={[
            { required: true, message: t("login.pleaseInputYourPassword") },
          ]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder={t("login.choosePassword")}
            aria-label={t("login.choosePassword")}
            autoComplete="new-password"
          />
        </Form.Item>

        <Form.Item
          name="confirm"
          dependencies={["password"]}
          hasFeedback
          rules={[
            { required: true, message: t("login.pleaseConfirmYourPassword") },
            ({ getFieldValue }) => ({
              validator(_, value?: string) {
                if (!value || getFieldValue("password") === value) {
                  return Promise.resolve();
                }
                return Promise.reject(
                  new Error(t("login.passwordsDoNotMatch")),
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

        <div className="authForm__checks">
          {/* A validator, not `required: true`: an unchecked box is
              `false`, which `required` lets through */}
          <Form.Item
            name="adult"
            valuePropName="checked"
            rules={[{ validator: requiredCheck(t("login.pleaseConfirm18")) }]}
          >
            <Checkbox className="authForm__check">{t("login.over18")}</Checkbox>
          </Form.Item>

          <Form.Item
            name="agreement"
            valuePropName="checked"
            rules={[{ validator: requiredCheck(t("login.pleaseAcceptTerms")) }]}
          >
            <Checkbox className="authForm__check">
              {t("login.creatingAccountMeans")}{" "}
              {/* In a new tab, so the form is not lost */}
              <a href="/service" target="_blank" rel="noopener noreferrer">
                {t("login.termsService")}
              </a>{" "}
              {t("login.and")}{" "}
              <a href="/privacy" target="_blank" rel="noopener noreferrer">
                {t("login.privacyPolicy")}
              </a>
              {t("login.creatingAccountMeansAfter")}
            </Checkbox>
          </Form.Item>
        </div>

        <Button
          type="primary"
          htmlType="submit"
          className="authForm__submit"
          loading={isLoading}
        >
          {t("login.createAccount")}
        </Button>
      </Form>
    </div>
  );
};
