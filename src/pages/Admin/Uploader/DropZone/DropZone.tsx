import React, { useState, useCallback } from "react";
import { PictureOutlined, FileAddOutlined } from "@ant-design/icons";
import { LoaderRing } from "../../../../component/Loader/Loader";

import "./DropZone.less";

interface DropZoneProps {
  /** Big drop zone (nothing to moderate), or a compact bar on top */
  large: boolean;
  isUploading: boolean;
  /** [current file, number of files] while uploading */
  uploadProgress: [number, number];
  onFiles: (files: File[]) => void;
  /**
   * A short label shown instead of the text where the page's styles ask
   * for it (see .dropZone__short), e.g. in a narrow bar
   */
  shortLabel?: string;
}

export const DropZone = ({
  large,
  isUploading,
  uploadProgress,
  onFiles,
  shortLabel,
}: DropZoneProps) => {
  const [isDragging, setIsDragging] = useState(false);

  const stop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      stop(e);
      setIsDragging(false);
      if (!isUploading) {
        onFiles(Array.from(e.dataTransfer.files));
      }
    },
    [isUploading, onFiles],
  );

  const handleSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []);
      // Allows selecting the same file again later
      e.target.value = "";
      if (files.length > 0) {
        onFiles(files);
      }
    },
    [onFiles],
  );

  const className = [
    "dropZone",
    large ? "dropZone--large" : "dropZone--compact",
    isDragging ? "dropZone--dragging" : "",
    isUploading ? "dropZone--uploading" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <form className="dropZone__form" onSubmit={(e) => e.preventDefault()}>
      <input
        type="file"
        className="dropZone__input"
        id="dropZoneFile"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={isUploading}
        onChange={handleSelect}
      />
      <label
        htmlFor="dropZoneFile"
        className={className}
        onDrop={handleDrop}
        onDragOver={stop}
        onDragEnter={(e) => {
          stop(e);
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          stop(e);
          setIsDragging(false);
        }}
      >
        <span className="dropZone__icon">
          {isUploading ? (
            <LoaderRing />
          ) : isDragging ? (
            <FileAddOutlined />
          ) : (
            <PictureOutlined />
          )}
        </span>
        {shortLabel && !isUploading && !isDragging && (
          <span className="dropZone__short">{shortLabel}</span>
        )}
        <span className="dropZone__text">
          {isUploading ? (
            uploadProgress[1] > 0 ? (
              `Uploading ${uploadProgress[0]} of ${uploadProgress[1]}`
            ) : (
              "Uploading"
            )
          ) : isDragging ? (
            "Drop your files here"
          ) : (
            <>
              Click, or drag pictures here
              <i className="dropZone__hint">
                jpg, png and webp · multiple files supported
              </i>
            </>
          )}
        </span>
      </label>
    </form>
  );
};
