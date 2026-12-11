import React, { useState } from "react";
import { Form, Input, Button, notification } from "antd";
import { MailOutlined, ArrowLeftOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { postEmailExist } from "../../store/calls/postEmailExist";
import { postSendRecoverLink } from "./postSendRecoverLink";
import { notifyError } from "../../helpers/notifyError";
import { NOTIFICATION_PLACEMENT } from "../../helpers/toast";

import "../AuthForm/AuthForm.less";

export interface PasswordRecoverProps {
  /** Prefills the field: the email typed in the login form */
  email?: string;
  /** Back to the login form, with the email typed here */
  onBack: (email?: string) => void;
}

interface PasswordRecoverValues {
  email: string;
}

export const PasswordRecover: React.FC<PasswordRecoverProps> = ({
  email,
  onBack,
}) => {
  const [form] = Form.useForm<PasswordRecoverValues>();
  const [isLoading, setIsLoading] = useState(false);
  const [emailDoesNotExist, setEmailDoesNotExist] = useState(false);
  const { t, i18n } = useTranslation();
  const language = i18n.language?.slice(0, 2) || "en";

  const typedEmail = (): string | undefined =>
    form.getFieldValue("email")?.trim().toLowerCase() || undefined;

  const submitHandler = async (values: PasswordRecoverValues) => {
    const address = values.email.trim().toLowerCase();
    setIsLoading(true);
    try {
      const emailExist = await postEmailExist(address);
      if (emailExist === false) {
        setEmailDoesNotExist(true);
        return;
      }
      await postSendRecoverLink(address, language);
      notification.success({
        title: t("login.recoverEmailSent"),
        placement: NOTIFICATION_PLACEMENT,
        className: "app__blackNotification",
      });
      onBack(address);
    } catch (error) {
      notifyError(error, t("login.recoverEmailNotSent"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="authForm">
      <header className="authForm__header">
        <h1 className="authForm__title">{t("login.recoverYourPassword")}</h1>
        <p className="authForm__subtitle">{t("login.recoverSubtitle")}</p>
      </header>

      <Form<PasswordRecoverValues>
        form={form}
        name="form_recover"
        size="large"
        initialValues={{ email }}
        onFinish={submitHandler}
        onValuesChange={() => setEmailDoesNotExist(false)}
        requiredMark={false}
      >
        <Form.Item
          name="email"
          validateStatus={emailDoesNotExist ? "error" : undefined}
          help={emailDoesNotExist ? t("login.emailDoesNotExist") : undefined}
          rules={[
            {
              type: "email",
              required: true,
              message: t("login.pleaseInputEmail"),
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
            autoFocus
          />
        </Form.Item>

        <Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            className="authForm__submit"
            loading={isLoading}
            disabled={emailDoesNotExist}
          >
            {t("login.sendPasswortResetEmail")}
          </Button>
        </Form.Item>

        <button
          type="button"
          className="authForm__link authForm__back"
          onClick={() => onBack(typedEmail())}
        >
          <ArrowLeftOutlined /> {t("login.iRememberNow")}
        </button>
      </Form>
    </div>
  );
};
