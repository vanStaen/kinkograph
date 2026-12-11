import React, { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import { AppstoreOutlined, LoadingOutlined } from "@ant-design/icons";

import { useNavigate } from "react-router-dom";
import { collectionStore } from "../../store/collectionStore";
import { ErrorState } from "../ErrorState/ErrorState";
import { PersonalHeader } from "../PersonalSpace/PersonalHeader";
import { CollectionCard, COVER_SIZE } from "./CollectionCard";
import { CollectionDetail } from "./CollectionDetail";
import { CollectionInvitations } from "./CollectionInvitations";
import { NewCollection } from "./NewCollection";
import { useCollectionPictures } from "./useCollectionPictures";

import "./CollectionsDrawer.less";

/** /my-collections: all the collections of the user as cards, or one opened */
export const CollectionsPanel = observer(() => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [openedId, setOpenedId] = useState<number | null>(null);
  const { pictures, load, loading, error } = useCollectionPictures();
  // The invitations, not accepted yet, are listed apart and can't be opened
  const collections = collectionStore.joinedCollections;
  const opened =
    openedId === null
      ? undefined
      : collections.find((collection) => collection.id === openedId);

  // The covers: the first pictures of every collection (and invitation),
  // in one request
  const coverIds = collectionStore.collections
    .flatMap((collection) => collection.pictures.slice(0, COVER_SIZE))
    .join(",");
  useEffect(() => {
    if (coverIds) load(coverIds.split(",").map(Number));
  }, [coverIds, load]);

  // Back to the list when the opened collection is gone (deleted)
  useEffect(() => {
    if (openedId !== null && !opened) setOpenedId(null);
  }, [openedId, opened]);

  const close = () => navigate("/");

  const renderList = () => {
    if (collectionStore.loading) {
      return (
        <div className="personal__loading">
          <LoadingOutlined spin />
        </div>
      );
    }
    if (collectionStore.error) {
      return (
        <ErrorState
          error={collectionStore.error}
          onRetry={collectionStore.fetchCollections}
          fullPage={false}
        />
      );
    }
    return (
      <>
        <CollectionInvitations pictures={pictures} onAccepted={setOpenedId} />
        {collections.length === 0 && (
          <div className="personal__empty">
            <AppstoreOutlined className="personal__emptyIcon" />
            <div className="personal__emptyTitle">{t("collections.empty")}</div>
            <div className="personal__emptyText">
              {t("collections.emptyText")}
            </div>
          </div>
        )}
        <div className="collectionsDrawer__grid">
          <NewCollection onCreated={setOpenedId} />
          {collections.map((collection) => (
            <CollectionCard
              key={collection.id}
              collection={collection}
              pictures={pictures}
              onOpen={() => setOpenedId(collection.id)}
            />
          ))}
        </div>
      </>
    );
  };

  return (
    <div className="personalPage">
      <PersonalHeader
        section="collections"
        title={t("collections.title")}
        subtitle={
          !collectionStore.loading &&
          !collectionStore.error &&
          t("collections.count", { count: collections.length })
        }
        onClose={close}
      />

      {opened ? (
        <CollectionDetail
          collection={opened}
          pictures={pictures}
          picturesLoading={loading}
          picturesError={error}
          loadPictures={load}
          onBack={() => setOpenedId(null)}
        />
      ) : (
        renderList()
      )}
    </div>
  );
});
