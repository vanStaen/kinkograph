import React from "react";
import { Button, Segmented, Select, Switch, Tag } from "antd";
import { useTranslation } from "react-i18next";
import { observer } from "mobx-react";

import { authStore } from "../../store/authStore";

import { PlaceholderSection, PlaceholderSetting } from "./placeholderSettings";

const SettingControl = ({
  section,
  setting,
  label,
}: {
  section: string;
  setting: PlaceholderSetting;
  label: string;
}) => {
  const { t } = useTranslation();
  const optionLabel = (option: string) =>
    t(`settings.${section}.${setting.key}_${option}`);

  switch (setting.type) {
    case "switch":
      return (
        <Switch aria-label={label} checked={setting.defaultValue} disabled />
      );
    case "segmented":
      return (
        <Segmented
          aria-label={label}
          value={setting.defaultValue}
          disabled
          options={setting.options.map((option) => ({
            value: option,
            label: optionLabel(option),
          }))}
        />
      );
    case "select":
      return (
        <Select
          aria-label={label}
          className="settings__select"
          value={setting.defaultValue}
          disabled
          options={setting.options.map((option) => ({
            value: option,
            label: optionLabel(option),
          }))}
        />
      );
    case "tags":
      return (
        <Select
          aria-label={label}
          className="settings__select settings__select--wide"
          mode="multiple"
          placeholder={t(`settings.${section}.${setting.key}Placeholder`)}
          disabled
        />
      );
    case "action":
      return (
        <Button danger={setting.danger} disabled>
          {label}
        </Button>
      );
  }
};

/** A section of settings that don't work yet: shown disabled, as a preview */
export const PlaceholderSettingsSection = observer(
  ({ section }: { section: PlaceholderSection }) => {
    const { t } = useTranslation();
    const titleId = `settings-${section.key}`;
    const hasAccount = authStore.hasAccess && !authStore.isGuest;

    return (
      <section
        className="settings__section settings__section--soon"
        aria-labelledby={titleId}
      >
        <div className="settings__sectionHeader">
          <h2 className="settings__sectionTitle" id={titleId}>
            {t(`settings.${section.key}.title`)}
          </h2>
          <Tag className="settings__soon">{t("settings.soon")}</Tag>
        </div>
        <p className="settings__intro">
          {t(`settings.${section.key}.intro`)}
          {section.needsAccount && !hasAccount && (
            <span className="settings__needsAccount">
              {t("settings.needsAccount")}
            </span>
          )}
        </p>
        {section.settings.map((setting) => {
          const label = t(`settings.${section.key}.${setting.key}`);
          return (
            <div className="settings__item" key={setting.key}>
              <div className="settings__row">
                {setting.type !== "action" && (
                  <span className="settings__label">{label}</span>
                )}
                <SettingControl
                  section={section.key}
                  setting={setting}
                  label={label}
                />
              </div>
              {setting.help && (
                <p className="settings__help">
                  {t(`settings.${section.key}.${setting.key}Help`)}
                </p>
              )}
            </div>
          );
        })}
      </section>
    );
  },
);
