import React from "react";
import { observer } from "mobx-react";
import { Popconfirm, Tooltip } from "antd";
import { DeleteOutlined, LinkOutlined } from "@ant-design/icons";

import { PictureThumb } from "../PictureThumb/PictureThumb";
import { getFavoritesPictures } from "../../store/calls/getFavoritesPictures.js";

import "./CollectionsDrawer.css";

export const Collection = observer(({collection}) => {

  console.log(collection);

  const deleteCollectionHandler = (id) => {
    console.log(id);
  };

  const fetchPicturesFromIds = async (pictureIds) => {
    try {
      if (this.pictureIds.length > 0) {
        const fetchedPictures = await getFavoritesPictures(pictureIds);
        console.log("favoritesId", pictureIds);
        console.log("fetchedFavoriteObject", fetchedPictures);
        this.setFavoriteObject(fetchedFavoriteObject);
      }
    } catch (err) {
      console.log(err);
    }
  };

  return (
    <div
      className={"collectionsDrawer__collectionContainer"}
      key={`collection${collection.id}`}
    >
      <div className={"collectionsDrawer__collectionTitle"}>
        <div className={"collectionsDrawer__collectionTitleLeft"}>
          {collection.title}
        </div>
        <div className={"collectionsDrawer__collectionTitleRight"}>
          <Tooltip title={"Direct link to this collection"} placement="left">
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
  );
});
