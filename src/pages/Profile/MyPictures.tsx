import React, { useCallback, useEffect, useState } from "react";
import { Button, Modal, Space, Spin, Tooltip, notification } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { DropZone } from "../Admin/Uploader/DropZone/DropZone";
import { ErrorState } from "../../component/ErrorState/ErrorState";
import { confirmDialog } from "../../helpers/confirmAction";
import { notifyError } from "../../helpers/notifyError";
import { PictureGrid } from "./PictureGrid";
import {
  OwnPictures,
  deleteOwnPendingPicture,
  getOwnPictures,
  setOwnPendingAdult,
  uploadPicture,
} from "./profileApi";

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

  const load = useCallback(() => {
    setError(null);
    return getOwnPictures().then(setPictures).catch(setError);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const upload = useCallback(
    async (files: File[]) => {
      setIsUploading(true);
      let uploaded = 0;
      for (let i = 0; i < files.length; i++) {
        setProgress([i + 1, files.length]);
        try {
          await uploadPicture(files[i]);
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
          placement: "bottomLeft",
        });
        await load();
        onChange?.();
      }
    },
    [load, onChange, t],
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

  // 18+ or not, while it waits for moderation (moderators check it)
  const toggleAdult = async (id: number, adult: boolean) => {
    try {
      await setOwnPendingAdult(id, adult);
      await load();
    } catch (err) {
      notifyError(err, t("profile.adultFailed"));
    }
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
      <p className="profile__help">{t("profile.uploadIntro")}</p>
      <DropZone
        large={isEmpty}
        isUploading={isUploading}
        uploadProgress={progress}
        onFiles={upload}
      />
      {!pictures ? (
        <Spin className="profile__spinner" />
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
                <Space size={4}>
                  <Tooltip
                    title={
                      picture.adult_content
                        ? t("profile.unmarkAdult")
                        : t("profile.markAdult")
                    }
                  >
                    <Button
                      size="small"
                      shape="round"
                      type={picture.adult_content ? "primary" : "default"}
                      aria-pressed={Boolean(picture.adult_content)}
                      aria-label={t("profile.adultLabel")}
                      onClick={() =>
                        toggleAdult(picture.id, !picture.adult_content)
                      }
                    >
                      18+
                    </Button>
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
                </Space>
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
              <PictureGrid pictures={pictures.online} />
            </>
          )}
        </>
      )}
    </div>
  );
};
