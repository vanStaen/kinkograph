import React, { useState, useEffect, useCallback, Fragment } from "react";
import {
  PictureOutlined,
  LoadingOutlined,
  FileAddOutlined,
} from "@ant-design/icons";
import { observer } from "mobx-react";

import { EditPictures } from "./EditPictures/EditPictures";
import { ErrorState } from "../../../component/ErrorState/ErrorState";
import { postPicture } from "@api/postPicture";
import { getDuplicate } from "@api/getDuplicate";
import { getTagsMissing, getTagsMissingCountAll } from "@api/getTagsMissing";
import {
  getSizePictureMissingTag,
  getFileNameWithoutExtension,
  calculatePictureGridLimit,
  showUploadNotification,
  showDuplicateWarning,
} from "@helpers/upload/index";

import "./Uploader.less";

const REFRESH_DELAY_SINGLE_FILE = 500;
const REFRESH_DELAY_MULTIPLE_FILES = 1000;

export const Uploader = observer(() => {
  const [isUploading, setIsUploading] = useState(false);
  const [isDragDroping, setIsDragDroping] = useState(false);
  const [picsTagsMissing, setPicsTagsMissing] = useState([]);
  const [uploadProgress, setUploadProgress] = useState([0, 0]);
  const [limit, setLimit] = useState(null);
  const [missingCountAll, setMissingCountAll] = useState(null);
  const [missingError, setMissingError] = useState<unknown>(null);

  const uploadFile = useCallback(async (file) => {
    const result = await postPicture(file);
    showUploadNotification(result, file.name);
  }, []);

  const refreshMissingTagsCount = useCallback(async () => {
    try {
      const totalCount = await getTagsMissingCountAll();
      const countBeyondLimit = totalCount - limit;
      setMissingCountAll(countBeyondLimit);
    } catch (err) {
      console.error("Failed to fetch missing tags count:", err);
    }
  }, [limit]);

  const calculateAndSetLimit = useCallback(() => {
    const newLimit = calculatePictureGridLimit();
    setLimit(newLimit);
    return newLimit;
  }, []);

  const loadPicturesWithMissingTags = useCallback(async () => {
    try {
      const newLimit = calculateAndSetLimit();
      const pictures = await getTagsMissing(newLimit);
      await refreshMissingTagsCount();
      setPicsTagsMissing(pictures);
      setMissingError(null);
    } catch (err) {
      console.error("Failed to load pictures with missing tags:", err);
      setMissingError(err);
    }
  }, [calculateAndSetLimit, refreshMissingTagsCount]);

  const handleSingleFileSelect = useCallback(
    async (event) => {
      setIsUploading(true);
      const file = event.target.files?.[0];

      if (file) {
        const fileName = getFileNameWithoutExtension(file.name);
        const existingFiles = await getDuplicate(fileName);

        if (existingFiles.length === 0) {
          await uploadFile(file);
        } else {
          showDuplicateWarning(file.name);
        }
      }

      setIsUploading(false);
      setTimeout(() => {
        loadPicturesWithMissingTags();
      }, REFRESH_DELAY_SINGLE_FILE);
    },
    [uploadFile, loadPicturesWithMissingTags],
  );

  const handleDragEnter = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragDroping(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragDroping(false);
  }, []);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDropFiles = useCallback(
    async (e) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragDroping(false);

      const files = Array.from(e.dataTransfer.files) as File[];
      const totalFiles = files.length;

      setUploadProgress([0, totalFiles]);
      setIsUploading(true);

      for (let i = 0; i < totalFiles; i++) {
        setUploadProgress([i + 1, totalFiles]);
        const file = files[i];
        const fileName = getFileNameWithoutExtension(file.name);
        const existingFiles = await getDuplicate(fileName);

        if (existingFiles.length === 0) {
          await uploadFile(file);
        } else {
          showDuplicateWarning(file.name);
        }
      }

      setUploadProgress([0, 0]);
      setIsUploading(false);

      setTimeout(() => {
        loadPicturesWithMissingTags();
      }, REFRESH_DELAY_MULTIPLE_FILES);
    },
    [uploadFile, loadPicturesWithMissingTags],
  );

  useEffect(() => {
    loadPicturesWithMissingTags();

    const handleWindowResize = () => {
      calculateAndSetLimit();
    };

    window.addEventListener("resize", handleWindowResize);
    return () => {
      window.removeEventListener("resize", handleWindowResize);
    };
  }, [loadPicturesWithMissingTags, calculateAndSetLimit]);

  const labelClassName = `label ${
    picsTagsMissing.length === 0 ? "fullScreen" : "small"
  }`;
  const pictureSizeForDisplay = getSizePictureMissingTag();

  return (
    <div className="Uploader__container">
      <div className="Uploader__missingContent">
        <div className="Uploader__formContent">
          <form onSubmit={(e) => e.preventDefault()}>
            <input
              type="file"
              className="inputfile"
              name="inputfile"
              id="file"
              onChange={handleSingleFileSelect}
            />

            {isUploading ? (
              <UploadingLabel
                className={labelClassName}
                uploadProgress={uploadProgress}
              />
            ) : (
              <DropZoneLabel
                className={labelClassName}
                isDragging={isDragDroping}
                onDrop={handleDropFiles}
                onDragOver={handleDragOver}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
              />
            )}
          </form>
        </div>

        {missingError !== null && (
          <ErrorState
            error={missingError}
            onRetry={loadPicturesWithMissingTags}
            fullPage={false}
          />
        )}
        {picsTagsMissing.map((picture, index) => (
          <EditPictures
            key={picture.id}
            picture={picture}
            size={pictureSizeForDisplay}
            reload={loadPicturesWithMissingTags}
            totalMissingTag={index + 1 === limit ? missingCountAll : null}
          />
        ))}
      </div>
    </div>
  );
});

const UploadingLabel = ({ className, uploadProgress }) => (
  <label htmlFor="file" className={className}>
    <LoadingOutlined className="Uploader__spinner" />
    <p className="form-upload-text">
      {uploadProgress[1] > 0 ? (
        <>
          {uploadProgress[0]} of {uploadProgress[1]}
        </>
      ) : (
        "Loading"
      )}
    </p>
  </label>
);

const DropZoneLabel = ({
  className,
  isDragging,
  onDrop,
  onDragOver,
  onDragEnter,
  onDragLeave,
}) => (
  <label
    htmlFor="file"
    className={className}
    onDrop={onDrop}
    onDragOver={onDragOver}
    onDragEnter={onDragEnter}
    onDragLeave={onDragLeave}
  >
    {!isDragging ? (
      <Fragment>
        <p className="form-upload-drag-icon">
          <PictureOutlined />
        </p>
        <p className="form-upload-hint">
          Click, or drag here a file <br />
          <i>jpg and png file only</i>
        </p>
      </Fragment>
    ) : (
      <Fragment>
        <p className="form-upload-drag-icon">
          <FileAddOutlined />
        </p>
        <p className="form-upload-hint">
          Drop your files here <br />
          <i>Multiple files supported</i>
        </p>
      </Fragment>
    )}
  </label>
);
