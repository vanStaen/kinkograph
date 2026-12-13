import React, { useRef, useState } from "react";
import {
  Button,
  ColorPicker,
  Modal,
  Segmented,
  Tooltip,
  notification,
} from "antd";
import type { Color } from "antd/es/color-picker";
import { BgColorsOutlined, UploadOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { notifyError } from "../../helpers/notifyError";
import { NOTIFICATION_PLACEMENT } from "../../helpers/toast";
import {
  ProfileData,
  removeCover,
  setCoverStyle,
  uploadCover,
} from "./profileApi";
import {
  COVER_PRESET_IDS,
  CoverPreset,
  CoverStyle,
  ProfileCover,
  SUGGESTED_COLORS,
  SUGGESTED_GRADIENTS,
  coverBackground,
  coverTone,
} from "./coverStyles";

type Mode = "preset" | "color" | "gradient" | "image";

const DEFAULT_COLOR = SUGGESTED_COLORS[1];
const DEFAULT_GRADIENT = SUGGESTED_GRADIENTS[0];

const hexOf = (color: Color) => color.toHexString().slice(0, 7).toLowerCase();

interface CoverEditorProps {
  profile: ProfileData;
  /** Reloads the profile, once something changed */
  onChange: () => Promise<unknown> | void;
}

/**
 * Changes the background of the header of one's profile: one of the
 * backgrounds offered, a colour, a colour grading or a picture to upload.
 */
export const CoverEditor: React.FC<CoverEditorProps> = ({
  profile,
  onChange,
}) => {
  const { t } = useTranslation();
  const current = profile.user.cover ?? null;
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [mode, setMode] = useState<Mode>("preset");
  const [preset, setPreset] = useState<CoverPreset | null>(null);
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [gradient, setGradient] = useState<[string, string]>(DEFAULT_GRADIENT);

  // Opens on what the profile has now
  const openEditor = () => {
    setMode(current?.type ?? "preset");
    setPreset(current?.type === "preset" ? current.preset : null);
    setColor(current?.type === "color" ? current.color : DEFAULT_COLOR);
    setGradient(
      current?.type === "gradient" ? current.colors : DEFAULT_GRADIENT,
    );
    setOpen(true);
  };

  // What the chosen tab would save (null: nothing chosen yet)
  const draft: CoverStyle | null =
    mode === "preset"
      ? preset && { type: "preset", preset }
      : mode === "color"
        ? { type: "color", color }
        : mode === "gradient"
          ? { type: "gradient", colors: gradient }
          : null;
  const preview: ProfileCover | null =
    mode === "image" ? (current?.type === "image" ? current : null) : draft;

  const save = async (action: () => Promise<unknown>) => {
    setIsSaving(true);
    try {
      await action();
      notification.success({
        title: t("profile.coverSaved"),
        placement: NOTIFICATION_PLACEMENT,
      });
      setOpen(false);
      await onChange();
    } catch (err) {
      notifyError(err, t("profile.coverFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Allows choosing the same file again later
    event.target.value = "";
    if (file) save(() => uploadCover(file));
  };

  const swatch = (
    key: string,
    background: React.CSSProperties,
    label: string,
    selected: boolean,
    onClick: () => void,
  ) => (
    <Tooltip key={key} title={label}>
      <button
        type="button"
        className={
          selected
            ? "profile__coverSwatch profile__coverSwatch--selected"
            : "profile__coverSwatch"
        }
        style={background}
        aria-label={label}
        aria-pressed={selected}
        onClick={onClick}
      />
    </Tooltip>
  );

  return (
    <div className="profile__coverEditor">
      <Tooltip title={t("profile.changeCover")}>
        <Button
          shape="circle"
          size="small"
          icon={<BgColorsOutlined />}
          aria-label={t("profile.changeCover")}
          onClick={openEditor}
        />
      </Tooltip>
      <Modal
        open={open}
        title={t("profile.coverTitle")}
        onCancel={() => setOpen(false)}
        width={560}
        destroyOnHidden
        footer={[
          current && (
            <Button
              key="remove"
              danger
              disabled={isSaving}
              onClick={() => save(removeCover)}
            >
              {t("profile.removeCover")}
            </Button>
          ),
          <Button key="cancel" onClick={() => setOpen(false)}>
            {t("confirm.cancel")}
          </Button>,
          mode !== "image" && (
            <Button
              key="save"
              type="primary"
              loading={isSaving}
              disabled={!draft}
              onClick={() => draft && save(() => setCoverStyle(draft))}
            >
              {t("profile.saveCover")}
            </Button>
          ),
        ]}
      >
        {/* Drawn as the header will be: in the tone of the background */}
        <div
          className="profile__coverPreview"
          data-testid="cover-preview"
          data-theme={preview ? coverTone(preview) : undefined}
        >
          {preview && (
            <div
              className={`profile__cover profile__cover--${preview.type}`}
              style={coverBackground(preview)}
            />
          )}
          <span>{t("profile.coverPreview")}</span>
        </div>
        <Segmented<Mode>
          block
          value={mode}
          onChange={setMode}
          options={[
            { value: "preset", label: t("profile.coverModePreset") },
            { value: "color", label: t("profile.coverModeColor") },
            { value: "gradient", label: t("profile.coverModeGradient") },
            { value: "image", label: t("profile.coverModeImage") },
          ]}
        />
        <div className="profile__coverChoices">
          {mode === "preset" && (
            <div className="profile__coverSwatches profile__coverSwatches--presets">
              {COVER_PRESET_IDS.map((id) =>
                swatch(
                  id,
                  coverBackground({ type: "preset", preset: id }),
                  t(`profile.coverPresets.${id}`),
                  preset === id,
                  () => setPreset(id),
                ),
              )}
            </div>
          )}
          {mode === "color" && (
            <>
              <div className="profile__coverSwatches">
                {SUGGESTED_COLORS.map((suggested) =>
                  swatch(
                    suggested,
                    { background: suggested },
                    suggested,
                    color === suggested,
                    () => setColor(suggested),
                  ),
                )}
              </div>
              <label className="profile__coverPicker">
                <span>{t("profile.coverCustomColor")}</span>
                <ColorPicker
                  value={color}
                  disabledAlpha
                  showText
                  onChange={(value) => setColor(hexOf(value))}
                />
              </label>
            </>
          )}
          {mode === "gradient" && (
            <>
              <div className="profile__coverSwatches">
                {SUGGESTED_GRADIENTS.map((colors) =>
                  swatch(
                    colors.join(","),
                    coverBackground({ type: "gradient", colors }),
                    colors.join(" → "),
                    gradient.join() === colors.join(),
                    () => setGradient(colors),
                  ),
                )}
              </div>
              <div className="profile__coverPicker">
                <span>{t("profile.coverGradientFrom")}</span>
                <ColorPicker
                  value={gradient[0]}
                  disabledAlpha
                  showText
                  onChange={(value) => setGradient([hexOf(value), gradient[1]])}
                />
                <span>{t("profile.coverGradientTo")}</span>
                <ColorPicker
                  value={gradient[1]}
                  disabledAlpha
                  showText
                  onChange={(value) => setGradient([gradient[0], hexOf(value)])}
                />
              </div>
            </>
          )}
          {mode === "image" && (
            <div className="profile__coverUpload">
              <p className="profile__help">{t("profile.coverImageHelp")}</p>
              <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="profile__avatarInput"
                data-testid="cover-input"
                onChange={handleFile}
              />
              <Button
                icon={<UploadOutlined />}
                loading={isSaving}
                onClick={() => input.current?.click()}
              >
                {t("profile.coverUpload")}
              </Button>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
