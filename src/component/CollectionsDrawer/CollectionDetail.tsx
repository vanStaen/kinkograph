import React, { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Badge, Tooltip } from "antd";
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
  LogoutOutlined,
  UserAddOutlined,
} from "@ant-design/icons";

import { collectionStore, ownsCollection } from "../../store/collectionStore";
import type { CollectionData } from "../../store/collectionStore";
import { Confirm } from "../Confirm/Confirm";
import { ErrorState } from "../ErrorState/ErrorState";
import { GalleryOverlaySimple } from "../GalleryOverlay/GalleryOverlaySimple";
import { CollectionThumb } from "./CollectionThumb";
import { ShareCollectionModal } from "./ShareCollectionModal";
import { PictureContextMenu } from "../PictureContextMenu/PictureContextMenu";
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

/**
 * One collection, opened: its pictures, and what its owner can do. Someone
 * it is shared with can add and remove pictures, and leave it.
 */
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
    // The id of the picture open in the overlay
    const [fullscreen, setFullscreen] = useState<number | null>(null);
    const titleInput = useRef<HTMLInputElement>(null);
    const isOwner = ownsCollection(collection);
    const [sharing, setSharing] = useState(false);
    // Who it is shared with, and who is invited
    const sharedCount =
      (collection.collaborators?.length ?? 0) +
      (collection.pending?.length ?? 0);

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

    const leaveCollection = async () => {
      if (await collectionStore.leaveCollection(collection.id)) {
        onBack();
      }
    };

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

    // The picture open, and its neighbours in the collection: browsed from
    // the overlay. Removed from the collection meanwhile, the overlay closes.
    const openIndex = shown.findIndex((picture) => picture.id === fullscreen);
    const opened = openIndex >= 0 ? shown[openIndex] : null;
    const previous = openIndex > 0 ? shown[openIndex - 1] : null;
    const next = openIndex >= 0 ? shown[openIndex + 1] : null;

    return (
      <div className="collectionDetail">
        <div className="collectionDetail__top">
          <button
            type="button"
            className="personal__iconButton"
            onClick={onBack}
            aria-label={t("collections.back")}
            title={t("collections.back")}
          >
            <ArrowLeftOutlined />
          </button>
          <div className="collectionDetail__heading">
            {!isOwner ? (
              <h2 className="collectionDetail__title">{collection.title}</h2>
            ) : renaming ? (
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
          {isOwner ? (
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
          ) : (
            <span />
          )}

          <div className="collectionDetail__actions">
            {!collection.private && collection.uuid && (
              <Tooltip title={t("collections.copyLink")}>
                <button
                  type="button"
                  className="personal__iconButton"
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
                  className="personal__iconButton"
                  aria-label={t("collections.openInGallery")}
                >
                  <ExpandOutlined />
                </Link>
              </Tooltip>
            )}
            {isOwner && (
              <Tooltip
                title={
                  sharedCount > 0
                    ? t("collections.collaboratorsCount", {
                        count: sharedCount,
                      })
                    : t("collections.share")
                }
              >
                <Badge
                  count={sharedCount}
                  size="small"
                  offset={[-4, 4]}
                  className="collectionDetail__shareBadge"
                >
                  <button
                    type="button"
                    className="personal__iconButton"
                    aria-label={t("collections.share")}
                    onClick={() => setSharing(true)}
                  >
                    <UserAddOutlined />
                  </button>
                </Badge>
              </Tooltip>
            )}
            {!isOwner && (
              <Confirm
                icon={<LogoutOutlined />}
                title={t("confirm.leaveCollection", {
                  title: collection.title,
                })}
                description={t("confirm.leaveCollectionText")}
                okText={t("confirm.leave")}
                cancelText={t("confirm.cancel")}
                onConfirm={leaveCollection}
              >
                <button
                  type="button"
                  className="personal__iconButton personal__iconButton--danger"
                  aria-label={t("collections.leave")}
                  title={t("collections.leave")}
                >
                  <LogoutOutlined />
                </button>
              </Confirm>
            )}
            {isOwner && (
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
                  className="personal__iconButton personal__iconButton--danger"
                  aria-label={t("collections.delete")}
                  title={t("collections.delete")}
                >
                  <DeleteOutlined />
                </button>
              </Confirm>
            )}
          </div>
        </div>

        {isOwner && (
          <ShareCollectionModal
            collection={collection}
            open={sharing}
            onClose={() => setSharing(false)}
          />
        )}

        {count === 0 ? (
          <div className="personal__empty">
            <AppstoreOutlined className="personal__emptyIcon" />
            <div className="personal__emptyTitle">
              {t("collections.emptyCollection")}
            </div>
            <div className="personal__emptyText">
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
            <div className="personalGrid">
              {shown.map((picture) => (
                <PictureContextMenu pictureId={picture.id} key={picture.id}>
                  <div className="personalGrid__item">
                    <button
                      type="button"
                      className="personalGrid__open"
                      onClick={() => setFullscreen(picture.id)}
                      aria-label={`#${picture.id}`}
                    >
                      <CollectionThumb picture={picture} />
                      <span className="personalGrid__id">#{picture.id}</span>
                    </button>
                    <button
                      type="button"
                      className="personalGrid__remove"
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
                </PictureContextMenu>
              ))}
            </div>
            {waiting && (
              <div className="personal__loading">
                <LoadingOutlined spin />
              </div>
            )}
          </>
        )}

        {opened && (
          <GalleryOverlaySimple
            picKey={opened.key}
            setShowSingleGallery={() => setFullscreen(null)}
            onPrevious={previous ? () => setFullscreen(previous.id) : undefined}
            onNext={next ? () => setFullscreen(next.id) : undefined}
          />
        )}
      </div>
    );
  },
);
