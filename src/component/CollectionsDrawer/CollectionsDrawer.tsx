import React, { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { Drawer } from "antd";
import { useTranslation } from "react-i18next";
import {
  AppstoreOutlined,
  CloseOutlined,
  LoadingOutlined,
} from "@ant-design/icons";

import { pageStore } from "../../store/pageStore";
import { collectionStore } from "../../store/collectionStore";
import { ErrorState } from "../ErrorState/ErrorState";
import { CollectionCard, COVER_SIZE } from "./CollectionCard";
import { CollectionDetail } from "./CollectionDetail";
import { NewCollection } from "./NewCollection";
import { useCollectionPictures } from "./useCollectionPictures";

import "./CollectionsDrawer.less";

/** The collections of the user: all of them as cards, or one opened */
export const CollectionsDrawer = observer(() => {
  const { t } = useTranslation();
  const [openedId, setOpenedId] = useState<number | null>(null);
  const { pictures, load, loading, error } = useCollectionPictures();
  const { collections } = collectionStore;
  const opened =
    openedId === null ? undefined : collectionStore.getCollection(openedId);

  // The covers: the first pictures of every collection, in one request
  const coverIds = collections
    .flatMap((collection) => collection.pictures.slice(0, COVER_SIZE))
    .join(",");
  useEffect(() => {
    if (coverIds) load(coverIds.split(",").map(Number));
  }, [coverIds, load]);

  // Back to the list when the opened collection is gone (deleted)
  useEffect(() => {
    if (openedId !== null && !opened) setOpenedId(null);
  }, [openedId, opened]);

  const close = () => pageStore.setShowCollections(false);

  const renderList = () => {
    if (collectionStore.loading) {
      return (
        <div className="collectionsDrawer__loading">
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
        {collections.length === 0 && (
          <div className="collectionsDrawer__empty">
            <AppstoreOutlined className="collectionsDrawer__emptyIcon" />
            <div className="collectionsDrawer__emptyTitle">
              {t("collections.empty")}
            </div>
            <div className="collectionsDrawer__emptyText">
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
    <Drawer
      placement="left"
      closable={false}
      title={null}
      onClose={close}
      open={pageStore.showCollections}
      width="100%"
      rootClassName="collectionsDrawer"
    >
      <div className="collectionsDrawer__page">
        <header className="collectionsDrawer__header">
          <div />
          <div className="collectionsDrawer__heading">
            <div className="collectionsDrawer__wordmark">
              {t("collections.title")}
            </div>
            {!collectionStore.loading && !collectionStore.error && (
              <div className="collectionsDrawer__count">
                {t("collections.count", { count: collections.length })}
              </div>
            )}
          </div>
          <button
            type="button"
            className="collectionsDrawer__iconButton"
            onClick={close}
            aria-label={t("collections.close")}
            title={t("collections.close")}
          >
            <CloseOutlined />
          </button>
        </header>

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
    </Drawer>
  );
});
