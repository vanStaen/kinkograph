import React, { useEffect, useState } from "react";
import { Modal, Tag } from "antd";
import { useTranslation } from "react-i18next";

import { TagInput } from "../Admin/Uploader/ModerationQueue/TagInput";
import { getTags } from "../../store/calls/getTags";
import { normalizeTags } from "../../helpers/upload/saveTags";
import { notifyError } from "../../helpers/notifyError";
import { ProfilePicture, setOwnPictureTags } from "./profileApi";

interface PictureTagsModalProps {
  /** The picture whose tags are edited; the modal is closed when null */
  picture: ProfilePicture | null;
  /** Online pictures keep their tags: new ones can only be added */
  online: boolean;
  onClose: () => void;
  /** Called with the tags of the picture once saved */
  onSaved: (id: number, tags: string[]) => void;
}

// The known tags, loaded once for every modal
let knownTags: Promise<string[]> | null = null;
const loadKnownTags = () => {
  knownTags ??= getTags()
    .then((tags) =>
      normalizeTags(
        ((tags as { tag: string }[] | null) ?? []).map(({ tag }) => tag),
      ),
    )
    .catch(() => {
      knownTags = null;
      return [];
    });
  return knownTags;
};

/**
 * Tags of one of one's pictures. While it waits for moderation, the tags
 * are a suggestion to the moderator and can be changed freely; once online,
 * new tags can be added to the ones of the moderator.
 */
export const PictureTagsModal: React.FC<PictureTagsModalProps> = ({
  picture,
  online,
  onClose,
  onSaved,
}) => {
  const { t } = useTranslation();
  const [options, setOptions] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const current = picture?.tags ?? [];

  useEffect(() => {
    if (!picture) return;
    setTags(online ? [] : (picture.tags ?? []));
    loadKnownTags().then(setOptions);
  }, [picture, online]);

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

  const lowerCurrent = current.map((tag) => tag.toLowerCase());
  const nothingToAdd =
    online && tags.every((tag) => lowerCurrent.includes(tag.toLowerCase()));

  return (
    <Modal
      open={picture !== null}
      title={t("profile.tagsTitle")}
      okText={t("profile.tagsSave")}
      cancelText={t("confirm.cancel")}
      onOk={save}
      onCancel={onClose}
      confirmLoading={isSaving}
      okButtonProps={{ disabled: nothingToAdd }}
      destroyOnHidden
    >
      {picture?.thumbUrl && (
        <img className="profile__tagsThumb" src={picture.thumbUrl} alt="" />
      )}
      <p className="profile__help">
        {online ? t("profile.tagsOnlineHelp") : t("profile.tagsPendingHelp")}
      </p>
      {online && current.length > 0 && (
        <div className="profile__tagsCurrent">
          {current.map((tag) => (
            <Tag key={tag}>{tag}</Tag>
          ))}
        </div>
      )}
      <TagInput
        value={tags}
        onChange={setTags}
        tagOptions={options}
        onSubmit={save}
        disabled={isSaving}
        placeholder={t("profile.tagsPlaceholder")}
        ariaLabel={t("profile.tagsTitle")}
      />
    </Modal>
  );
};
