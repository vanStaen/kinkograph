import React, { useState, useCallback } from "react";

import { DropZone } from "./DropZone/DropZone";
import { ModerationQueue } from "./ModerationQueue/ModerationQueue";
import { postPicture } from "../../../store/calls/postPicture";
import { getDuplicate } from "../../../store/calls/getDuplicate";
import {
  getFileNameWithoutExtension,
  showUploadNotification,
  showDuplicateWarning,
} from "../../../helpers/upload/index";

import "./Uploader.less";

/**
 * Upload page: a drop zone on top, and under it the moderation queue: the
 * pictures not tagged yet, loaded page by page while scrolling.
 */
export const Uploader = () => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<[number, number]>([
    0, 0,
  ]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [missingCount, setMissingCount] = useState<number | null>(null);

  const uploadFiles = useCallback(async (files: File[]) => {
    setIsUploading(true);
    let uploaded = 0;
    for (let i = 0; i < files.length; i++) {
      setUploadProgress([i + 1, files.length]);
      const file = files[i];
      try {
        const existingFiles = await getDuplicate(
          getFileNameWithoutExtension(file.name),
        );
        if (existingFiles.length > 0) {
          showDuplicateWarning(file.name);
          continue;
        }
        const result = await postPicture(file);
        showUploadNotification(result, file.name);
        if (result === "success") {
          uploaded += 1;
        }
      } catch (err) {
        console.error(err);
        showUploadNotification("error", file.name);
      }
    }
    setUploadProgress([0, 0]);
    setIsUploading(false);
    if (uploaded > 0) {
      // The new pictures are waiting for moderation, at the top of the queue
      setRefreshKey((key) => key + 1);
    }
  }, []);

  return (
    <div className="Uploader__container">
      <DropZone
        large={missingCount === 0}
        isUploading={isUploading}
        uploadProgress={uploadProgress}
        onFiles={uploadFiles}
      />
      <ModerationQueue
        refreshKey={refreshKey}
        onTotalChange={setMissingCount}
      />
    </div>
  );
};
