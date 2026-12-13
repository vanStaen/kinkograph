import React, { useCallback, useEffect, useState } from "react";
import { Button, Modal, Tooltip } from "antd";
import { DeleteOutlined, TagsOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { ErrorState } from "../../component/ErrorState/ErrorState";
import { Loader } from "../../component/Loader/Loader";
import { confirmDialog } from "../../helpers/confirmAction";
import { notifyError } from "../../helpers/notifyError";
import { PictureGrid } from "./PictureGrid";
import { PictureTagsModal } from "./PictureTagsModal";
import {
  ProfilePicture,
  deleteOwnPendingPicture,
  getOwnPictures,
} from "./profileApi";

interface PendingPicturesProps {
  /** Changes when pictures were uploaded or changed elsewhere: reloads */
  refresh?: number;
  /** Called once a picture was withdrawn */
  onChange?: () => unknown;
  /** Calls the number of pictures waiting, once loaded */
  onCount?: (count: number) => void;
}

/**
 * The pictures of the logged in user waiting for moderation: to tag (and
 * flag 18+) or to withdraw. In the sidebar of the profile, and on a page of
 * their own (/pending) on narrower screens.
 */
export const PendingPictures: React.FC<PendingPicturesProps> = ({
  refresh = 0,
  onChange,
  onCount,
}) => {
  const { t } = useTranslation();
  const [modal, contextHolder] = Modal.useModal();
  const [pending, setPending] = useState<ProfilePicture[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [tagging, setTagging] = useState<ProfilePicture | null>(null);

  const load = useCallback(() => {
    setError(null);
    return Promise.resolve(getOwnPictures())
      .then((pictures) => setPending(pictures?.pending ?? []))
      .catch(setError);
  }, []);

  useEffect(() => {
    load();
  }, [load, refresh]);

  useEffect(() => {
    if (pending) onCount?.(pending.length);
  }, [pending, onCount]);

  const withdraw = (id: number) =>
    confirmDialog(modal.confirm, {
      title: t("profile.deletePending"),
      content: t("profile.deletePendingText"),
      okText: t("profile.withdraw"),
      cancelText: t("confirm.cancel"),
      onOk: async () => {
        try {
          await deleteOwnPendingPicture(id);
          await load();
          await onChange?.();
        } catch (err) {
          notifyError(err, t("profile.withdrawFailed"));
        }
      },
    });

  // What was saved in the modal, put on the picture without reloading
  const onTagsSaved = (id: number, tags: string[], isAdult: boolean) =>
    setPending((current) =>
      current
        ? current.map((picture) =>
            picture.id === id
              ? { ...picture, tags, adult_content: isAdult }
              : picture,
          )
        : current,
    );

  if (error)
    return <ErrorState error={error} onRetry={load} fullPage={false} />;
  if (!pending) return <Loader />;

  return (
    <div className="pendingPictures">
      {contextHolder}
      <PictureTagsModal
        picture={tagging}
        onClose={() => setTagging(null)}
        onSaved={onTagsSaved}
      />
      {pending.length === 0 ? (
        <p className="profile__empty pendingPictures__empty">
          {t("profile.noPending")}
        </p>
      ) : (
        <PictureGrid
          pictures={pending}
          linkToPicture={false}
          action={(picture) => {
            const tags = picture.tags ?? [];
            return (
              <>
                <Tooltip
                  title={
                    tags.length > 0 ? tags.join(", ") : t("profile.tagsAdd")
                  }
                >
                  <Button
                    size="small"
                    shape="circle"
                    type={tags.length > 0 ? "primary" : "default"}
                    icon={<TagsOutlined />}
                    aria-label={t("profile.tagsAdd")}
                    onClick={() => setTagging(picture)}
                  />
                </Tooltip>
                <Tooltip title={t("profile.withdraw")}>
                  <Button
                    size="small"
                    shape="circle"
                    icon={<DeleteOutlined />}
                    aria-label={t("profile.withdraw")}
                    onClick={() => withdraw(picture.id)}
                  />
                </Tooltip>
              </>
            );
          }}
        />
      )}
    </div>
  );
};
