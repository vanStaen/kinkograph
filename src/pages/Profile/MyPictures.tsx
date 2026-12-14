import React, { useCallback, useEffect, useState } from "react";
import { Button, Modal, Tooltip } from "antd";
import { EyeInvisibleOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { ErrorState } from "../../component/ErrorState/ErrorState";
import { confirmDialog } from "../../helpers/confirmAction";
import { notifyError } from "../../helpers/notifyError";
import { PictureGrid } from "./PictureGrid";
import { OwnPictures, getOwnPictures, putPictureOffline } from "./profileApi";
import { Loader } from "../../component/Loader/Loader";

interface MyPicturesProps {
  /** Called once pictures were put offline */
  onChange?: () => void;
  /** Changes when pictures were uploaded (from the sidebar): reloads */
  uploads?: number;
}

/**
 * The pictures of the logged in user online and offline. New ones are
 * uploaded, and the ones waiting for moderation shown, in the sidebar of
 * the profile.
 */
export const MyPictures: React.FC<MyPicturesProps> = ({
  onChange,
  uploads = 0,
}) => {
  const { t } = useTranslation();
  const [modal, contextHolder] = Modal.useModal();
  const [pictures, setPictures] = useState<OwnPictures | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    return getOwnPictures().then(setPictures).catch(setError);
  }, []);

  // Again once pictures were uploaded from the sidebar
  useEffect(() => {
    load();
  }, [load, uploads]);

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

  if (error)
    return <ErrorState error={error} onRetry={load} fullPage={false} />;

  return (
    <div className="profile__myPictures">
      {contextHolder}
      {!pictures ? (
        <Loader className="profile__tabLoader" />
      ) : (
        <>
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
