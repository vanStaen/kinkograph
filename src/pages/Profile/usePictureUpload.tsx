import React, { useCallback, useState } from "react";
import { Modal, notification } from "antd";
import { useTranslation } from "react-i18next";

import { confirmDialog } from "../../helpers/confirmAction";
import { notifyError } from "../../helpers/notifyError";
import { toApiError } from "../../helpers/errors";
import { NOTIFICATION_PLACEMENT } from "../../helpers/toast";
import { uploadPicture } from "./profileApi";

interface PictureUpload {
  /** Uploads the files one after the other */
  upload: (files: File[]) => Promise<void>;
  isUploading: boolean;
  /** [current file, number of files] while uploading */
  progress: [number, number];
  /** To render: where the duplicate question opens */
  contextHolder: React.ReactNode;
}

/**
 * Uploads pictures of the logged in user: they wait for moderation. A
 * picture already in kinkograph asks whether to upload it anyway (see the
 * setting "warnDuplicates"). `onUploaded` runs once some were uploaded.
 */
export const usePictureUpload = (onUploaded?: () => unknown): PictureUpload => {
  const { t } = useTranslation();
  const [modal, contextHolder] = Modal.useModal();
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState<[number, number]>([0, 0]);

  // Resolves whether to upload the duplicate anyway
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
        await onUploaded?.();
      }
    },
    [askDuplicate, onUploaded, t],
  );

  return { upload, isUploading, progress, contextHolder };
};
