import React, { useState } from "react";
import { observer } from "mobx-react";
import { Button, Form, Input, Modal, Select, Space, notification } from "antd";
import { useTranslation } from "react-i18next";

import { settingsStore } from "../../store/settingsStore";
import { userStore } from "../../store/userStore";
import { notifyError } from "../../helpers/notifyError";
import {
  USERNAME_MAX_CHANGES,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from "../../../server/helpers/usernameRules.js";

import {
  changePassword,
  downloadMyData,
  requestEmailChange,
  saveNames,
} from "./accountApi";
import { NOTIFICATION_PLACEMENT } from "../../helpers/toast";

export const LANGUAGES = ["en", "de", "fr"];
export const PASSWORD_MIN_LENGTH = 8;
const NAME_MAX_LENGTH = 50;

const success = (title: string) =>
  notification.success({ title, placement: NOTIFICATION_PLACEMENT });

/** Names, username and email of the account */
const EditProfileModal = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation();
  const [namesForm] = Form.useForm();
  const [emailForm] = Form.useForm();
  const [isSaving, setIsSaving] = useState(false);
  // An admin may change their username any number of times, to any username
  const isAdmin = userStore.isAdmin;
  const changesLeft = Math.max(
    0,
    USERNAME_MAX_CHANGES - userStore.usernameChanges,
  );
  const canChangeUsername = isAdmin || changesLeft > 0;

  const saveProfile = async (values: {
    firstname?: string;
    lastname?: string;
    username: string;
  }) => {
    setIsSaving(true);
    try {
      const input = {
        firstname: values.firstname?.trim() ?? "",
        lastname: values.lastname?.trim() ?? "",
        username: values.username.trim(),
      };
      const usernameChanged = input.username !== userStore.username;
      await saveNames(input);
      userStore.setFirstname(input.firstname || null);
      userStore.setLastname(input.lastname || null);
      if (usernameChanged) {
        userStore.setUsername(input.username);
        userStore.setUsernameChanges(userStore.usernameChanges + 1);
      }
      success(t("settings.account.profileSaved"));
      onClose();
    } catch (err) {
      notifyError(err, t("settings.account.profileFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const changeEmail = async (values: { email: string; password: string }) => {
    setIsSaving(true);
    try {
      await requestEmailChange(values.email.trim(), values.password);
      success(t("settings.account.emailSent", { email: values.email.trim() }));
      emailForm.resetFields();
    } catch (err) {
      notifyError(err, t("settings.account.emailFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open
      title={t("settings.account.editProfile")}
      footer={null}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form
        form={namesForm}
        layout="vertical"
        initialValues={{
          firstname: userStore.firstname ?? "",
          lastname: userStore.lastname ?? "",
          username: userStore.username ?? "",
        }}
        onFinish={saveProfile}
      >
        <Form.Item
          name="firstname"
          label={t("settings.account.firstname")}
          rules={[{ max: NAME_MAX_LENGTH }]}
        >
          <Input autoComplete="given-name" />
        </Form.Item>
        <Form.Item
          name="lastname"
          label={t("settings.account.lastname")}
          rules={[{ max: NAME_MAX_LENGTH }]}
        >
          <Input autoComplete="family-name" />
        </Form.Item>
        <Form.Item
          name="username"
          label={t("settings.account.username")}
          extra={
            isAdmin
              ? undefined
              : changesLeft > 0
                ? t("settings.account.usernameChangesLeft", {
                    count: changesLeft,
                  })
                : t("settings.account.usernameNoChangesLeft", {
                    count: USERNAME_MAX_CHANGES,
                  })
          }
          rules={[
            { required: true, whitespace: true },
            ...(isAdmin
              ? []
              : [{ min: USERNAME_MIN_LENGTH, max: USERNAME_MAX_LENGTH }]),
          ]}
        >
          <Input autoComplete="username" disabled={!canChangeUsername} />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={isSaving}>
          {t("settings.account.save")}
        </Button>
      </Form>

      <h3 className="settings__subTitle">{t("settings.account.email")}</h3>
      <p className="settings__help">
        {t("settings.account.currentEmail", { email: userStore.email ?? "" })}
      </p>
      <Form form={emailForm} layout="vertical" onFinish={changeEmail}>
        <Form.Item
          name="email"
          label={t("settings.account.newEmail")}
          rules={[{ required: true, type: "email" }]}
        >
          <Input type="email" autoComplete="email" />
        </Form.Item>
        <Form.Item
          name="password"
          label={t("settings.account.password")}
          rules={[{ required: true }]}
        >
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <p className="settings__help">{t("settings.account.emailHelp")}</p>
        <Button htmlType="submit" loading={isSaving}>
          {t("settings.account.sendLink")}
        </Button>
      </Form>
    </Modal>
  );
};

const ChangePasswordModal = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation();
  const [isSaving, setIsSaving] = useState(false);

  const save = async (values: { current: string; password: string }) => {
    setIsSaving(true);
    try {
      await changePassword(values.current, values.password);
      success(t("settings.account.passwordChanged"));
      onClose();
    } catch (err) {
      notifyError(err, t("settings.account.passwordFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open
      title={t("settings.account.changePassword")}
      footer={null}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form layout="vertical" onFinish={save}>
        <Form.Item
          name="current"
          label={t("settings.account.currentPassword")}
          rules={[{ required: true }]}
        >
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Form.Item
          name="password"
          label={t("settings.account.newPassword")}
          rules={[{ required: true }, { min: PASSWORD_MIN_LENGTH }]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirm"
          label={t("settings.account.confirmPassword")}
          dependencies={["password"]}
          rules={[
            { required: true },
            ({ getFieldValue }) => ({
              validator: (_, value) =>
                !value || getFieldValue("password") === value
                  ? Promise.resolve()
                  : Promise.reject(new Error(t("login.passwordsDoNotMatch"))),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={isSaving}>
          {t("settings.account.changePassword")}
        </Button>
      </Form>
    </Modal>
  );
};

/** The language, the names and email, the password and one's data */
export const AccountSection = observer(() => {
  const { t } = useTranslation();
  const [modal, setModal] = useState<"profile" | "password" | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const disabled = !settingsStore.hasAccount;
  const language = LANGUAGES.includes(userStore.language)
    ? userStore.language
    : "en";

  const changeLanguage = (value: string) =>
    userStore
      .updateLanguage(value)
      .catch((err) => notifyError(err, t("settings.saveFailed")));

  const exportData = async () => {
    setIsExporting(true);
    try {
      await downloadMyData();
    } catch (err) {
      notifyError(err, t("settings.account.exportFailed"));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <section className="settings__section" aria-labelledby="settings-account">
      <h2 className="settings__sectionTitle" id="settings-account">
        {t("settings.account.title")}
      </h2>
      <p className="settings__intro">
        {t("settings.account.intro")}
        {disabled && (
          <span className="settings__needsAccount">
            {t("settings.needsAccount")}
          </span>
        )}
      </p>
      <div className="settings__item">
        <div className="settings__row">
          <span className="settings__label">
            {t("settings.account.language")}
          </span>
          <Select
            aria-label={t("settings.account.language")}
            className="settings__select"
            value={language}
            disabled={disabled}
            onChange={changeLanguage}
            options={LANGUAGES.map((code) => ({
              value: code,
              label: t(`settings.account.language_${code}`),
            }))}
          />
        </div>
        <p className="settings__help">{t("settings.account.languageHelp")}</p>
      </div>
      <div className="settings__item">
        <Space wrap>
          <Button disabled={disabled} onClick={() => setModal("profile")}>
            {t("settings.account.editProfile")}
          </Button>
          <Button disabled={disabled} onClick={() => setModal("password")}>
            {t("settings.account.changePassword")}
          </Button>
        </Space>
      </div>
      <div className="settings__item">
        <Button disabled={disabled} loading={isExporting} onClick={exportData}>
          {t("settings.account.exportData")}
        </Button>
        <p className="settings__help">{t("settings.account.exportDataHelp")}</p>
      </div>
      {modal === "profile" && (
        <EditProfileModal onClose={() => setModal(null)} />
      )}
      {modal === "password" && (
        <ChangePasswordModal onClose={() => setModal(null)} />
      )}
    </section>
  );
});
