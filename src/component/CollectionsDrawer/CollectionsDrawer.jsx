import React, { useEffect } from "react";
import { observer } from "mobx-react";
import { Drawer, Popconfirm, Tooltip } from "antd";
import { DeleteOutlined, LinkOutlined } from "@ant-design/icons";

import { pageStore } from "../../store/pageStore";
import { collectionStore } from "../../store/collectionStore";
import { PictureThumb } from "../PictureThumb/PictureThumb";

import "./CollectionsDrawer.css";

export const CollectionsDrawer = observer(() => {
  useEffect(() => {
    collectionStore.fetchCollections();
  }, []);

  const deleteCollectionHandler = (id) => {
    console.log(id);
  };

  return (
    <Drawer
      title={
        <span className="collectionsDrawer__Title">
          Your {collectionStore.collections.length} collection
          {collectionStore.collections.length > 1 && "s"}
        </span>
      }
      placement="left"
      closable={true}
      onClose={() => pageStore.setShowCollections(false)}
      open={pageStore.showCollections}
      width="100%"
    >
      {collectionStore.loading ? (
        <div> Loading... </div>
      ) : (
        collectionStore.collections.map((collection) => (
          <div
            className={"collectionsDrawer__collectionContainer"}
            key={`collection${collection.id}`}
          >
            <div className={"collectionsDrawer__collectionTitle"}>
              <div className={"collectionsDrawer__collectionTitleLeft"}>
                {collection.title}
              </div>
              <div className={"collectionsDrawer__collectionTitleRight"}>
                <Tooltip
                  title={"Direct link to this collection"}
                  placement="left"
                >
                  <LinkOutlined
                    className={"collectionsDrawer__collectionTitleIcon"}
                  />
                </Tooltip>
                <Popconfirm
                  title="Sure to delete?"
                  placement="left"
                  onConfirm={() => deleteCollectionHandler(collection.id)}
                >
                  <DeleteOutlined
                    className={"collectionsDrawer__collectionTitleIcon"}
                  />
                </Popconfirm>
              </div>
            </div>
            <div className="collectionsDrawer__main">
              {collection.pictures.map((pictureId, index) => {
                // TODO : get picture from pictureId (maybe as Bulk?)
                return (
                  <div key={`coll${collection.id}pic${index}`} className="collectionsDrawer__picture">
                    <PictureThumb picture={null} />
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </Drawer>
  );
});
