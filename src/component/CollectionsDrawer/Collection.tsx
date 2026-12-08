import React, { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { Tooltip } from "antd";
import { DeleteOutlined, LinkOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { PictureThumb } from "../PictureThumb/PictureThumb";
import { getPicturesFromId } from "../../store/calls/getPicturesFromId";
import { Confirm } from "../Confirm/Confirm";
import { ErrorState } from "../ErrorState/ErrorState";

import "./CollectionsDrawer.less";

// TODO Loading state
// TODO Delete collection

export const Collection = observer(({ collection }) => {
  const { t } = useTranslation();
  const [picturesLoading, setPicturesLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pictures, setPictures] = useState([]);

  const deleteCollectionHandler = (id) => {
    console.log(id);
  };

  const fetchPicturesFromIds = async () => {
    setPicturesLoading(true);
    setError(null);
    try {
      if (collection.pictures.length > 0) {
        const fetchedPictures = await getPicturesFromId(collection.pictures);
        setPictures(fetchedPictures);
      }
    } catch (err) {
      console.error(err);
      setError(err);
    }
    setPicturesLoading(false);
  };

  useEffect(() => {
    fetchPicturesFromIds();
  }, []);

  const copyCollectionLinkHandler = () => {
    if (collection.uuid) {
      const link = `http://kinkograph.com/collection/${collection.uuid}`;
      navigator.clipboard.writeText(link).then(
        function () {
          console.log("Copying to clipboard was successful!");
        },
        function (err) {
          console.error("Async: Could not copy text: ", err);
        },
      );
    }
  };

  // TODO replace getLink feat modal to set accessiblibity
  // Like in google doc: Set to private, shared with, public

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
              onClick={copyCollectionLinkHandler}
            />
          </Tooltip>
          <Confirm
            icon={<DeleteOutlined />}
            title={t("confirm.deleteCollection", { title: collection.title })}
            description={t("confirm.deleteCollectionText")}
            okText={t("confirm.delete")}
            cancelText={t("confirm.cancel")}
            onConfirm={() => deleteCollectionHandler(collection.id)}
          >
            <DeleteOutlined
              className={"collectionsDrawer__collectionTitleIcon"}
            />
          </Confirm>
        </div>
      </div>
      {picturesLoading ? (
        "loading"
      ) : error ? (
        <ErrorState
          error={error}
          onRetry={fetchPicturesFromIds}
          fullPage={false}
        />
      ) : (
        <div className="collectionsDrawer__main">
          {collection.pictures.map((pictureId, index) => {
            const picture = pictures.filter(
              (picture) => picture.id === pictureId,
            )[0];
            return (
              <div
                key={`coll${collection.id}pic${index}`}
                className="collectionsDrawer__picture"
              >
                <PictureThumb picture={picture} noHalo={true} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
