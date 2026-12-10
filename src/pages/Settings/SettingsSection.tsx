import React, { useEffect, useState } from "react";
import { Segmented, Select, Switch } from "antd";
import { useTranslation } from "react-i18next";
import { observer } from "mobx-react";

import { settingsStore } from "../../store/settingsStore";
import { pictureStore } from "../../store/pictureStore";
import { discretionStore } from "../../store/discretionStore";
import { getTags } from "../../store/calls/getTags";
import { notifyError } from "../../helpers/notifyError";

import {
  Setting,
  SettingValue,
  SettingsSectionDefinition,
} from "./settingsDefinitions";
import { PinModal } from "./PinModal";

// Changing these changes the pictures of the gallery
const GALLERY_CONTENT_SETTINGS = ["adult", "mutedTags"];

/** Saves a setting, and says so when it could not be saved */
export const useSaveSetting = () => {
  const { t } = useTranslation();
  return async (key: string, value: SettingValue) => {
    try {
      await settingsStore.set(key, value);
      if (GALLERY_CONTENT_SETTINGS.includes(key)) {
        pictureStore.setGalleryNeedsRefresh(true);
      }
    } catch (err) {
      notifyError(err, t("settings.saveFailed"));
    }
  };
};

/** The tags of the gallery, to pick the ones to mute */
const useTagOptions = (enabled: boolean) => {
  const [options, setOptions] = useState<{ value: string; label: string }[]>(
    [],
  );
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getTags()
      .then((tags: { tag: string }[]) => {
        if (cancelled || !Array.isArray(tags)) return;
        const names = [...new Set(tags.map((tag) => tag.tag))].sort((a, b) =>
          a.localeCompare(b),
        );
        setOptions(names.map((name) => ({ value: name, label: name })));
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return options;
};

interface SettingControlProps {
  section: string;
  setting: Setting;
  label: string;
  disabled: boolean;
  onChange: (value: SettingValue) => void;
}

const SettingControl = observer(
  ({ section, setting, label, disabled, onChange }: SettingControlProps) => {
    const { t } = useTranslation();
    const tagOptions = useTagOptions(setting.type === "tags" && !disabled);
    const value = settingsStore.value(setting.key);
    const optionLabel = (option: string) =>
      t(`settings.${section}.${setting.key}_${option}`);

    switch (setting.type) {
      case "switch":
        return (
          <Switch
            aria-label={label}
            checked={value as boolean}
            disabled={disabled}
            onChange={onChange}
          />
        );
      case "segmented":
        return (
          <Segmented
            aria-label={label}
            value={value as string}
            disabled={disabled}
            onChange={(option) => onChange(option as string)}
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
            value={value as string}
            disabled={disabled}
            onChange={(option) => onChange(option)}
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
            allowClear
            value={value as string[]}
            options={tagOptions}
            placeholder={t(`settings.${section}.${setting.key}Placeholder`)}
            disabled={disabled}
            onChange={(tags) => onChange(tags)}
          />
        );
    }
  },
);

/** A section of the settings page */
export const SettingsSection = observer(
  ({ section }: { section: SettingsSectionDefinition }) => {
    const { t } = useTranslation();
    const save = useSaveSetting();
    const [pinFor, setPinFor] = useState<string | null>(null);
    const titleId = `settings-${section.key}`;
    const disabled = section.needsAccount && !settingsStore.hasAccount;

    const change = (setting: Setting, value: SettingValue) => {
      // A lock needs a PIN: it is chosen first
      if (setting.key === "autoLock") {
        if (value === "never") {
          discretionStore.removePin();
        } else if (!discretionStore.hasPin) {
          setPinFor(value as string);
          return;
        }
      }
      save(setting.key, value);
    };

    return (
      <section className="settings__section" aria-labelledby={titleId}>
        <h2 className="settings__sectionTitle" id={titleId}>
          {t(`settings.${section.key}.title`)}
        </h2>
        <p className="settings__intro">
          {t(`settings.${section.key}.intro`)}
          {disabled && (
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
                <span className="settings__label">{label}</span>
                <SettingControl
                  section={section.key}
                  setting={setting}
                  label={label}
                  disabled={disabled}
                  onChange={(value) => change(setting, value)}
                />
              </div>
              {setting.help && (
                <p className="settings__help">
                  {t(`settings.${section.key}.${setting.key}Help`)}
                </p>
              )}
              {setting.key === "autoLock" &&
                discretionStore.hasPin &&
                settingsStore.value("autoLock") !== "never" && (
                  <button
                    type="button"
                    className="settings__linkButton"
                    onClick={() => setPinFor("change")}
                  >
                    {t("settings.lock.changePin")}
                  </button>
                )}
            </div>
          );
        })}
        {pinFor && (
          <PinModal
            onCancel={() => setPinFor(null)}
            onSaved={() => {
              if (pinFor !== "change") save("autoLock", pinFor);
              setPinFor(null);
            }}
          />
        )}
      </section>
    );
  },
);
