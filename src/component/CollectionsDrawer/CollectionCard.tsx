import React from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import {
  AppstoreOutlined,
  LockOutlined,
  LinkOutlined,
  TeamOutlined,
} from "@ant-design/icons";

import type { CollectionData } from "../../store/collectionStore";
import { ownsCollection } from "../../store/collectionStore";
import { displayName } from "../../pages/Profile/profileApi";
import { CollectionThumb } from "./CollectionThumb";
import type { CollectionPicture } from "./useCollectionPictures";

// The cover shows the first pictures of the collection
export const COVER_SIZE = 4;

interface CollectionCardProps {
  collection: CollectionData;
  pictures: Map<number, CollectionPicture>;
  onOpen: () => void;
}

/** A collection in the list: a cover of its first pictures, its name */
export const CollectionCard = observer(
  ({ collection, pictures, onOpen }: CollectionCardProps) => {
    const { t } = useTranslation();
    const coverIds = collection.pictures.slice(0, COVER_SIZE);
    const count = collection.pictures.length;
    const isOwner = ownsCollection(collection);
    const collaborators = collection.collaborators?.length ?? 0;

    return (
      <button
        type="button"
        className="collectionCard"
        onClick={onOpen}
        aria-label={collection.title}
      >
        <div
          className={`collectionCard__cover collectionCard__cover--${coverIds.length}`}
        >
          {coverIds.length === 0 ? (
            <AppstoreOutlined className="collectionCard__coverEmpty" />
          ) : (
            coverIds.map((id) => (
              <CollectionThumb key={id} picture={pictures.get(id)} />
            ))
          )}
        </div>
        <div className="collectionCard__info">
          <div className="collectionCard__title">{collection.title}</div>
          {!isOwner && collection.owner && (
            <div className="collectionCard__owner">
              {t("collections.sharedBy", {
                name: displayName(collection.owner),
              })}
            </div>
          )}
          <div className="collectionCard__meta">
            <span>
              {t("collections.pictures", { count })}
              {collaborators > 0 && (
                <span
                  className="collectionCard__team"
                  title={t("collections.collaboratorsCount", {
                    count: collaborators,
                  })}
                >
                  <TeamOutlined /> {collaborators}
                </span>
              )}
            </span>
            <span
              className={`collectionCard__visibility ${
                collection.private ? "" : "collectionCard__visibility--shared"
              }`}
            >
              {collection.private ? <LockOutlined /> : <LinkOutlined />}
              {collection.private
                ? t("collections.private")
                : t("collections.shared")}
            </span>
          </div>
        </div>
      </button>
    );
  },
);
