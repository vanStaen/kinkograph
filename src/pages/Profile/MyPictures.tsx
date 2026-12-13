import React, { useCallback, useEffect, useState } from "react";
import { Button, Modal, Tooltip, notification } from "antd";
import {
  DeleteOutlined,
  EyeInvisibleOutlined,
  TagsOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { DropZone } from "../Admin/Uploader/DropZone/DropZone";
import { ErrorState } from "../../component/ErrorState/ErrorState";
import { confirmDialog } from "../../helpers/confirmAction";
import { notifyError } from "../../helpers/notifyError";
import { toApiError } from "../../helpers/errors";
import { PictureGrid } from "./PictureGrid";
import { PictureTagsModal } from "./PictureTagsModal";
import {
  OwnPictures,
  ProfilePicture,
  deleteOwnPendingPicture,
  getOwnPictures,
  putPictureOffline,
  uploadPicture,
} from "./profileApi";
import { NOTIFICATION_PLACEMENT } from "../../helpers/toast";
import { Loader } from "../../component/Loader/Loader";

interface MyPicturesProps {
  /** Called once pictures were uploaded or withdrawn */
  onChange?: () => void;
}

/**
 * The pictures of the logged in user: upload new ones, see the ones
 * waiting for moderation (and withdraw them), and the ones online.
 */
export const MyPictures: React.FC<MyPicturesProps> = ({ onChange }) => {
  const { t } = useTranslation();
  const [modal, contextHolder] = Modal.useModal();
  const [pictures, setPictures] = useState<OwnPictures | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  const [tagging, setTagging] = useState<ProfilePicture | null>(null);

  const load = useCallback(() => {
    setError(null);
    return getOwnPictures().then(setPictures).catch(setError);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // A picture already in kinkograph (see the setting "warnDuplicates"):
  // resolves whether to upload it anyway
  const askDuplicate = useCallback(
    (name: string) =>
      new Promise<boolean>((resolve) =>
        confirmDialog(modal.confirm, {
          title: t("profile.duplicateTitle", { name }),
          content: t("profile.duplicateText"),
          okText: t("profile.duplicateUpload"),
          cancelText: t("profile.duplicateSkip"),
          danger: false,
          onOk: () => resolve(true),
          onCancel: () => resolve(false),
        }),
      ),
    [modal, t],
  );

  const upload = useCallback(
    async (files: File[]) => {
      setIsUploading(true);
      let uploaded = 0;
      for (let i = 0; i < files.length; i++) {
        setProgress([i + 1, files.length]);
        try {
          try {
            await uploadPicture(files[i]);
          } catch (err) {
            if (toApiError(err).status !== 409) throw err;
            if (!(await askDuplicate(files[i].name))) continue;
            await uploadPicture(files[i], { allowDuplicate: true });
          }
          uploaded += 1;
        } catch (err) {
          notifyError(err, t("profile.uploadFailed", { name: files[i].name }));
        }
      }
      setProgress([0, 0]);
      setIsUploading(false);
      if (uploaded > 0) {
        notification.success({
          title: t("profile.uploadDone", { count: uploaded }),
          placement: NOTIFICATION_PLACEMENT,
        });
        await load();
        onChange?.();
      }
    },
    [askDuplicate, load, onChange, t],
  );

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
          onChange?.();
        } catch (err) {
          notifyError(err, t("profile.withdrawFailed"));
        }
      },
    });

  const putOffline = (id: number) =>
    confirmDialog(modal.confirm, {
      title: t("profile.putOffline"),
      content: t("profile.putOfflineText"),
      okText: t("profile.putOfflineOk"),
      cancelText: t("confirm.cancel"),
      onOk: async () => {
        try {
          await putPictureOffline(id);
          await load();
          onChange?.();
        } catch (err) {
          notifyError(err, t("profile.putOfflineFailed"));
        }
      },
    });

  // What was saved in the modal, put on the picture without reloading
  const onTagsSaved = (id: number, tags: string[], isAdult: boolean) =>
    setPictures((current) =>
      current
        ? {
            ...current,
            pending: current.pending.map((picture) =>
              picture.id === id
                ? { ...picture, tags, adult_content: isAdult }
                : picture,
            ),
          }
        : current,
    );

  const tagButton = (picture: ProfilePicture) => {
    const tags = picture.tags ?? [];
    return (
      <Tooltip title={tags.length > 0 ? tags.join(", ") : t("profile.tagsAdd")}>
        <Button
          size="small"
          shape="circle"
          type={tags.length > 0 ? "primary" : "default"}
          icon={<TagsOutlined />}
          aria-label={t("profile.tagsAdd")}
          onClick={() => setTagging(picture)}
        />
      </Tooltip>
    );
  };

  if (error)
    return <ErrorState error={error} onRetry={load} fullPage={false} />;

  const isEmpty =
    pictures !== null &&
    pictures.pending.length === 0 &&
    pictures.online.length === 0;

  return (
    <div className="profile__myPictures">
      {contextHolder}
      <PictureTagsModal
        picture={tagging}
        onClose={() => setTagging(null)}
        onSaved={onTagsSaved}
      />
      <p className="profile__help">{t("profile.uploadIntro")}</p>
      <DropZone
        large={isEmpty}
        isUploading={isUploading}
        uploadProgress={progress}
        onFiles={upload}
      />
      {!pictures ? (
        <Loader fullscreen />
      ) : (
        <>
          <h2 className="profile__sectionTitle">
            {t("profile.pending")}
            <span className="profile__count">{pictures.pending.length}</span>
          </h2>
          {pictures.pending.length === 0 ? (
            <p className="profile__empty">{t("profile.noPending")}</p>
          ) : (
            <PictureGrid
              pictures={pictures.pending}
              linkToPicture={false}
              action={(picture) => (
                <>
                  {tagButton(picture)}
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
              )}
            />
          )}

          <h2 className="profile__sectionTitle">
            {t("profile.online")}
            <span className="profile__count">{pictures.onlineTotal}</span>
          </h2>
          {pictures.online.length === 0 ? (
            <p className="profile__empty">{t("profile.noOnline")}</p>
          ) : (
            <>
              {pictures.onlineTotal > pictures.online.length && (
                <p className="profile__help">
                  {t("profile.onlineMore", {
                    shown: pictures.online.length,
                    total: pictures.onlineTotal,
                  })}
                </p>
              )}
              <PictureGrid
                pictures={pictures.online}
                action={(picture) => (
                  <Tooltip title={t("profile.putOffline")}>
                    <Button
                      size="small"
                      shape="circle"
                      icon={<EyeInvisibleOutlined />}
                      aria-label={t("profile.putOffline")}
                      onClick={() => putOffline(picture.id)}
                    />
                  </Tooltip>
                )}
              />
            </>
          )}

          {(pictures.offline ?? []).length > 0 && (
            <>
              <h2 className="profile__sectionTitle">
                {t("profile.offline")}
                <span className="profile__count">
                  {pictures.offline.length}
                </span>
              </h2>
              <p className="profile__help">{t("profile.offlineHelp")}</p>
              <PictureGrid pictures={pictures.offline} linkToPicture={false} />
            </>
          )}
        </>
      )}
    </div>
  );
};
