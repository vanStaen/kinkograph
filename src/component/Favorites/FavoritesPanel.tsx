import React, { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import {
  CloseOutlined,
  HeartOutlined,
  LoadingOutlined,
} from "@ant-design/icons";

import { useNavigate } from "react-router-dom";
import { favoriteStore } from "../../store/favoriteStore";
import { ErrorState } from "../ErrorState/ErrorState";
import { PersonalHeader } from "../PersonalSpace/PersonalHeader";
import { CollectionThumb } from "../CollectionsDrawer/CollectionThumb";
import { PictureContextMenu } from "../PictureContextMenu/PictureContextMenu";
import type { CollectionPicture } from "../CollectionsDrawer/useCollectionPictures";
import { GalleryOverlaySimple } from "../GalleryOverlay/GalleryOverlaySimple";

/** /favorites: the favorite pictures of the user, the latest first */
export const FavoritesPanel = observer(() => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // The id of the picture open in the overlay
  const [fullscreen, setFullscreen] = useState<number | null>(null);
  const ids: number[] = favoriteStore.favoritesId;
  const count = ids.length;

  // Fetched when opened, and again when a favorite is added (not when one
  // is removed: the pictures already fetched are enough)
  const requested = useRef<Set<number> | null>(null);
  const idsKey = ids.join(",");
  useEffect(() => {
    const added = ids.some((id) => !requested.current?.has(id));
    if (requested.current && !added) return;
    requested.current = new Set(ids);
    favoriteStore.fetchFavoriteObject();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  // The pictures fetched, in the order they were added, the latest first.
  // A picture removed from the favorites (or deleted) is left out.
  const byId = new Map<number, CollectionPicture>(
    (favoriteStore.favoriteObject as CollectionPicture[]).map((picture) => [
      picture.id,
      picture,
    ]),
  );
  const shown = [...ids]
    .reverse()
    .map((id) => byId.get(id))
    .filter((picture): picture is CollectionPicture => !!picture);

  // The picture open, and its neighbours in the grid: browsed from the
  // overlay. Removed from the favorites meanwhile, the overlay closes.
  const openIndex = shown.findIndex((picture) => picture.id === fullscreen);
  const opened = openIndex >= 0 ? shown[openIndex] : null;
  const previous = openIndex > 0 ? shown[openIndex - 1] : null;
  const next = openIndex >= 0 ? shown[openIndex + 1] : null;

  const renderContent = () => {
    if (count === 0) {
      return (
        <div className="personal__empty">
          <HeartOutlined className="personal__emptyIcon" />
          <div className="personal__emptyTitle">{t("favorites.empty")}</div>
          <div className="personal__emptyText">{t("favorites.emptyText")}</div>
        </div>
      );
    }
    if (favoriteStore.favoriteObjectError && shown.length === 0) {
      return (
        <ErrorState
          error={favoriteStore.favoriteObjectError}
          onRetry={favoriteStore.fetchFavoriteObject}
          fullPage={false}
        />
      );
    }
    if (favoriteStore.favoriteObjectLoading && shown.length === 0) {
      return (
        <div className="personal__loading">
          <LoadingOutlined spin />
        </div>
      );
    }
    return (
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
                aria-label={t("favorites.remove")}
                title={t("favorites.remove")}
                onClick={() => favoriteStore.deleteFromFavoritesId(picture.id)}
              >
                <CloseOutlined />
              </button>
            </div>
          </PictureContextMenu>
        ))}
      </div>
    );
  };

  return (
    <div className="personalPage">
      <PersonalHeader
        section="favorites"
        title={t("favorites.title")}
        subtitle={t("collections.pictures", { count })}
        onClose={() => navigate("/")}
      />
      {renderContent()}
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
});
