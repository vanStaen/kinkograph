import React, { useEffect, useState } from "react";
import { Modal, Switch } from "antd";
import { useTranslation } from "react-i18next";

import { PictureTagsField } from "../Admin/Uploader/ModerationQueue/TagInput";
import { hasOneParticipant } from "../../helpers/participants";
import { getTags } from "../../store/calls/getTags";
import { notifyError } from "../../helpers/notifyError";
import { ProfilePicture, updateOwnPendingPicture } from "./profileApi";

interface PictureTagsModalProps {
  /** The picture whose tags are edited; the modal is closed when null */
  picture: ProfilePicture | null;
  onClose: () => void;
  /** Called with the tags and the 18+ flag of the picture once saved */
  onSaved: (id: number, tags: string[], isAdult: boolean) => void;
}

// The known tags (the only ones a user can pick), loaded once
let knownTags: Promise<string[]> | null = null;
const loadKnownTags = () => {
  knownTags ??= getTags()
    .then((tags) =>
      ((tags as { tag: string }[] | null) ?? [])
        .map(({ tag }) => tag)
        .sort((a, b) => a.localeCompare(b)),
    )
    .catch(() => {
      knownTags = null;
      return [];
    });
  return knownTags;
};

/**
 * What a user suggests for one of their pictures waiting for moderation:
 * its tags, picked among the known tags, and whether it is 18+. The
 * moderator sees them filled in when reviewing it.
 */
export const PictureTagsModal: React.FC<PictureTagsModalProps> = ({
  picture,
  onClose,
  onSaved,
}) => {
  const { t } = useTranslation();
  const [options, setOptions] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [isAdult, setIsAdult] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!picture) return;
    setTags(picture.tags ?? []);
    setIsAdult(picture.adult_content === true);
    loadKnownTags().then(setOptions);
  }, [picture]);

  const save = async () => {
    if (!picture || isSaving || !hasOneParticipant(tags)) return;
    setIsSaving(true);
    try {
      const saved = await updateOwnPendingPicture(picture.id, {
        tags,
        isAdult,
      });
      onSaved(picture.id, saved.tags, saved.adult_content ?? isAdult);
      onClose();
    } catch (err) {
      notifyError(err, t("profile.tagsFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open={picture !== null}
      title={t("profile.tagsTitle")}
      okText={t("profile.tagsSave")}
      cancelText={t("confirm.cancel")}
      onOk={save}
      onCancel={onClose}
      confirmLoading={isSaving}
      okButtonProps={{ disabled: !hasOneParticipant(tags) }}
      destroyOnHidden
    >
      {picture?.thumbUrl && (
        <img className="profile__tagsThumb" src={picture.thumbUrl} alt="" />
      )}
      <p className="profile__help">{t("profile.tagsPendingHelp")}</p>
      <PictureTagsField
        participantsLabel={t("profile.participants")}
        value={tags}
        onChange={setTags}
        tagOptions={options}
        onSubmit={save}
        disabled={isSaving}
        allowNew={false}
        placeholder={t("profile.tagsPlaceholder")}
        ariaLabel={t("profile.tagsTitle")}
      />
      <label className="profile__adultSwitch">
        <Switch
          size="small"
          checked={isAdult}
          disabled={isSaving}
          onChange={setIsAdult}
        />
        {t("profile.adultFlag")}
      </label>
    </Modal>
  );
};
