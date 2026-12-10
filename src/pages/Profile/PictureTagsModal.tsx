import React, { useEffect, useState } from "react";
import { Modal } from "antd";
import { useTranslation } from "react-i18next";

import { TagInput } from "../Admin/Uploader/ModerationQueue/TagInput";
import { getTags } from "../../store/calls/getTags";
import { notifyError } from "../../helpers/notifyError";
import { ProfilePicture, setOwnPictureTags } from "./profileApi";

interface PictureTagsModalProps {
  /** The picture whose tags are edited; the modal is closed when null */
  picture: ProfilePicture | null;
  onClose: () => void;
  /** Called with the tags of the picture once saved */
  onSaved: (id: number, tags: string[]) => void;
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
 * The tags a user suggests for one of their pictures waiting for
 * moderation, picked among the known tags: the moderator sees them filled
 * in when reviewing it.
 */
export const PictureTagsModal: React.FC<PictureTagsModalProps> = ({
  picture,
  onClose,
  onSaved,
}) => {
  const { t } = useTranslation();
  const [options, setOptions] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!picture) return;
    setTags(picture.tags ?? []);
    loadKnownTags().then(setOptions);
  }, [picture]);

  const save = async () => {
    if (!picture || isSaving) return;
    setIsSaving(true);
    try {
      const saved = await setOwnPictureTags(picture.id, tags);
      onSaved(picture.id, saved.tags);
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
      destroyOnHidden
    >
      {picture?.thumbUrl && (
        <img className="profile__tagsThumb" src={picture.thumbUrl} alt="" />
      )}
      <p className="profile__help">{t("profile.tagsPendingHelp")}</p>
      <TagInput
        value={tags}
        onChange={setTags}
        tagOptions={options}
        onSubmit={save}
        disabled={isSaving}
        allowNew={false}
        placeholder={t("profile.tagsPlaceholder")}
        ariaLabel={t("profile.tagsTitle")}
      />
    </Modal>
  );
};
