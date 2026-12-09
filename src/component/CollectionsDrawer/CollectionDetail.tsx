import React, { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Tooltip } from "antd";
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  ExpandOutlined,
  LinkOutlined,
  LoadingOutlined,
  LockOutlined,
} from "@ant-design/icons";

import { collectionStore } from "../../store/collectionStore";
import type { CollectionData } from "../../store/collectionStore";
import { pageStore } from "../../store/pageStore";
import { Confirm } from "../Confirm/Confirm";
import { ErrorState } from "../ErrorState/ErrorState";
import { FullscreenPicture } from "../../pages/Admin/Uploader/ModerationQueue/FullscreenPicture";
import { CollectionThumb } from "./CollectionThumb";
import { copyCollectionLink } from "./copyCollectionLink";
import { TITLE_MAX_LENGTH } from "./NewCollection";
import type { CollectionPicture } from "./useCollectionPictures";

interface CollectionDetailProps {
  collection: CollectionData;
  pictures: Map<number, CollectionPicture>;
  picturesLoading: boolean;
  picturesError: unknown;
  loadPictures: (ids: number[]) => void;
  onBack: () => void;
}

/** One collection, opened: its pictures, and what its owner can do */
export const CollectionDetail = observer(
  ({
    collection,
    pictures,
    picturesLoading,
    picturesError,
    loadPictures,
    onBack,
  }: CollectionDetailProps) => {
    const { t } = useTranslation();
    const [renaming, setRenaming] = useState(false);
    const [title, setTitle] = useState(collection.title);
    const [fullscreen, setFullscreen] = useState<CollectionPicture | null>(
      null,
    );
    const titleInput = useRef<HTMLInputElement>(null);

    // Only the pictures not fetched yet are asked for
    const pictureIds = collection.pictures.join(",");
    useEffect(() => {
      if (pictureIds) loadPictures(pictureIds.split(",").map(Number));
    }, [pictureIds, loadPictures]);

    useEffect(() => {
      if (renaming) titleInput.current?.select();
    }, [renaming]);

    const startRenaming = () => {
      setTitle(collection.title);
      setRenaming(true);
    };

    const saveTitle = () => {
      const trimmed = title.trim();
      setRenaming(false);
      if (trimmed && trimmed !== collection.title) {
        collectionStore.updateCollection(collection.id, { title: trimmed });
      }
    };

    const togglePrivate = () =>
      collectionStore.updateCollection(collection.id, {
        private: !collection.private,
      });

    const deleteCollection = async () => {
      if (await collectionStore.deleteCollection(collection.id)) {
        onBack();
      }
    };

    // Deleted pictures are left out; the others keep the collection's order
    const shown = collection.pictures
      .map((id) => pictures.get(id))
      .filter((picture): picture is CollectionPicture => !!picture);
    const waiting =
      picturesLoading && shown.length < collection.pictures.length;
    const count = collection.pictures.length;

    return (
      <div className="collectionDetail">
        <div className="collectionDetail__top">
          <button
            type="button"
            className="collectionsDrawer__iconButton"
            onClick={onBack}
            aria-label={t("collections.back")}
            title={t("collections.back")}
          >
            <ArrowLeftOutlined />
          </button>
          <div className="collectionDetail__heading">
            {renaming ? (
              <input
                ref={titleInput}
                className="collectionsDrawer__input collectionDetail__titleInput"
                value={title}
                maxLength={TITLE_MAX_LENGTH}
                aria-label={t("collections.rename")}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={saveTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveTitle();
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    setRenaming(false);
                  }
                }}
              />
            ) : (
              <h2 className="collectionDetail__title">
                <button
                  type="button"
                  className="collectionDetail__titleButton"
                  onClick={startRenaming}
                  title={t("collections.rename")}
                >
                  {collection.title}
                  <EditOutlined className="collectionDetail__titleEdit" />
                </button>
              </h2>
            )}
            <div className="collectionDetail__meta">
              {t("collections.pictures", { count })}
            </div>
          </div>
        </div>

        <div className="collectionDetail__toolbar">
          <div
            className="collectionDetail__visibility"
            role="radiogroup"
            aria-label={t("collections.visibility")}
          >
            <button
              type="button"
              role="radio"
              aria-checked={collection.private}
              className={`collectionDetail__visibilityOption ${
                collection.private
                  ? "collectionDetail__visibilityOption--active"
                  : ""
              }`}
              onClick={() => !collection.private && togglePrivate()}
              title={t("collections.privateHint")}
            >
              <LockOutlined /> {t("collections.private")}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={!collection.private}
              className={`collectionDetail__visibilityOption ${
                collection.private
                  ? ""
                  : "collectionDetail__visibilityOption--active"
              }`}
              onClick={() => collection.private && togglePrivate()}
              title={t("collections.sharedHint")}
            >
              <LinkOutlined /> {t("collections.shared")}
            </button>
          </div>

          <div className="collectionDetail__actions">
            {!collection.private && collection.uuid && (
              <Tooltip title={t("collections.copyLink")}>
                <button
                  type="button"
                  className="collectionsDrawer__iconButton"
                  aria-label={t("collections.copyLink")}
                  onClick={() => copyCollectionLink(collection.uuid)}
                >
                  <LinkOutlined />
                </button>
              </Tooltip>
            )}
            {collection.uuid && count > 0 && (
              <Tooltip title={t("collections.openInGallery")}>
                <Link
                  to={`/collection/${collection.uuid}`}
                  className="collectionsDrawer__iconButton"
                  aria-label={t("collections.openInGallery")}
                  onClick={() => pageStore.setShowCollections(false)}
                >
                  <ExpandOutlined />
                </Link>
              </Tooltip>
            )}
            <Confirm
              icon={<DeleteOutlined />}
              title={t("confirm.deleteCollection", {
                title: collection.title,
              })}
              description={t("confirm.deleteCollectionText")}
              okText={t("confirm.delete")}
              cancelText={t("confirm.cancel")}
              onConfirm={deleteCollection}
            >
              <button
                type="button"
                className="collectionsDrawer__iconButton collectionsDrawer__iconButton--danger"
                aria-label={t("collections.delete")}
                title={t("collections.delete")}
              >
                <DeleteOutlined />
              </button>
            </Confirm>
          </div>
        </div>

        {count === 0 ? (
          <div className="collectionsDrawer__empty">
            <AppstoreOutlined className="collectionsDrawer__emptyIcon" />
            <div className="collectionsDrawer__emptyTitle">
              {t("collections.emptyCollection")}
            </div>
            <div className="collectionsDrawer__emptyText">
              {t("collections.emptyCollectionText")}
            </div>
          </div>
        ) : picturesError && shown.length === 0 ? (
          <ErrorState
            error={picturesError}
            onRetry={() => loadPictures(collection.pictures)}
            fullPage={false}
          />
        ) : (
          <>
            <div className="collectionDetail__grid">
              {shown.map((picture) => (
                <div className="collectionDetail__item" key={picture.id}>
                  <button
                    type="button"
                    className="collectionDetail__open"
                    onClick={() => setFullscreen(picture)}
                    aria-label={`#${picture.id}`}
                  >
                    <CollectionThumb picture={picture} />
                    <span className="collectionDetail__id">#{picture.id}</span>
                  </button>
                  <button
                    type="button"
                    className="collectionDetail__remove"
                    aria-label={t("collections.removePicture")}
                    title={t("collections.removePicture")}
                    onClick={() =>
                      collectionStore.deleteFromCollection(
                        collection.id,
                        picture.id,
                      )
                    }
                  >
                    <CloseOutlined />
                  </button>
                </div>
              ))}
            </div>
            {waiting && (
              <div className="collectionsDrawer__loading">
                <LoadingOutlined spin />
              </div>
            )}
          </>
        )}

        {fullscreen && (
          <FullscreenPicture
            picture={fullscreen}
            onClose={() => setFullscreen(null)}
          />
        )}
      </div>
    );
  },
);
