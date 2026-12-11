import React, { useEffect, useState } from "react";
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

  // Not the collections the user is only invited to
  collectionStore.joinedCollections.forEach((collection, index) => {
    const inCollection = collection.pictures.includes(pictureId);
    items.push({
      key: String(index),
      label: collection.title,
      // On the item, not its label: the whole row is clickable
      onClick: () => toggleCollection(inCollection, collection.id),
      icon: inCollection ? <MinusOutlined /> : <PlusOutlined />,
    });
  });

  return items;
};

interface PictureContextMenuProps {
  pictureId: number;
  children: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
}

/**
 * Opens the context menu of a picture on a right click on its children:
 * under the picture, aligned to the left, the other pictures blurred
 * behind. A click anywhere closes it.
 */
export const PictureContextMenu = observer(
  ({ pictureId, children }: PictureContextMenuProps) => {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);
    const items = usePictureMenuItems(pictureId, close);

    useEffect(() => {
      if (!open) return undefined;
      const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && close();
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }, [open]);

    if (authStore.isGuest) return children;

    const { className = "", onClick, onContextMenu } = children.props;
    const target = React.cloneElement(children, {
      className: `${className} ${open ? "pictureContextMenu__open" : ""}`,
      onContextMenu: (e: React.MouseEvent<HTMLElement>) => {
        e.preventDefault();
        setOpen(!open);
        onContextMenu?.(e);
      },
      onClick: (e: React.MouseEvent<HTMLElement>) => {
        close();
        onClick?.(e);
      },
    });

    return (
      <>
        {open && (
          <div
            className="pictureContextMenu__backdrop"
            onClick={close}
            onContextMenu={(e) => {
              e.preventDefault();
              close();
            }}
          />
        )}
        <Dropdown
          menu={{ items }}
          open={open}
          trigger={[]}
          placement="bottomLeft"
        >
          {target}
        </Dropdown>
      </>
    );
  },
);
