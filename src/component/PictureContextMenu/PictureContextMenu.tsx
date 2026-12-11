import React, { useState } from "react";
import {
  PlusOutlined,
  MinusOutlined,
  HeartOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import { observer } from "mobx-react";
import { Dropdown, message } from "antd";
import type { MenuProps } from "antd";

import { authStore } from "../../store/authStore";
import { favoriteStore } from "../../store/favoriteStore";
import { collectionStore } from "../../store/collectionStore";

import "./PictureContextMenu.less";

/**
 * The items of a picture's context menu: its id, a heart to add it to (or
 * remove it from) the favorites, and the user's collections to add it to
 * (or remove it from). `onAction` is called once something was clicked.
 */
export const usePictureMenuItems = (
  pictureId: number,
  onAction: () => void,
): NonNullable<MenuProps["items"]> => {
  const isFavorite = favoriteStore.favoritesId.includes(pictureId);

  const toggleCollection = (inCollection: boolean, collectionId: number) => {
    onAction();
    if (inCollection) {
      collectionStore.deleteFromCollection(collectionId, pictureId);
      message.success({
        content: "Photo removed from collection",
        icon: <MinusOutlined />,
      });
    } else {
      collectionStore.addToCollection(collectionId, pictureId);
      message.success({
        content: "Photo added to collection",
        icon: <PlusOutlined />,
      });
    }
  };

  const toggleFavorite = () => {
    onAction();
    if (isFavorite) {
      favoriteStore.deleteFromFavoritesId(pictureId);
      message.error({
        content: "Photo removed from favorites",
        icon: <DeleteOutlined />,
      });
    } else {
      favoriteStore.addToFavoritesId(pictureId);
      message.success({
        content: "Photo added to favorites",
        icon: <HeartOutlined />,
      });
    }
  };

  const items: NonNullable<MenuProps["items"]> = [
    {
      key: "header",
      disabled: true,
      label: (
        <div className={"picture__contextMenuTitle"}>
          <span className={"picture__contextMenuPicId"}>#{pictureId}</span>
          Add to a collection
          <span
            className={
              isFavorite
                ? "picture__contextMenuFavorited"
                : "picture__contextMenuNotFavorited"
            }
            onClick={toggleFavorite}
          >
            ❤️
          </span>
        </div>
      ),
    },
  ];

  collectionStore.collections?.forEach((collection, index) => {
    const inCollection = collection.pictures.includes(pictureId);
    items.push({
      key: String(index),
      label: (
        <div onClick={() => toggleCollection(inCollection, collection.id)}>
          {collection.title}
        </div>
      ),
      icon: inCollection ? <MinusOutlined /> : <PlusOutlined />,
    });
  });

  return items;
};

interface PictureContextMenuProps {
  pictureId: number;
  children: React.ReactElement;
}

/** Opens the context menu of a picture on a right click on its children */
export const PictureContextMenu = observer(
  ({ pictureId, children }: PictureContextMenuProps) => {
    const [open, setOpen] = useState(false);
    const items = usePictureMenuItems(pictureId, () => setOpen(false));

    if (authStore.isGuest) return children;

    return (
      <Dropdown
        menu={{ items }}
        trigger={["contextMenu"]}
        open={open}
        onOpenChange={setOpen}
      >
        {children}
      </Dropdown>
    );
  },
);
