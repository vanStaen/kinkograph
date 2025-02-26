import React, { useEffect } from "react";
import { observer } from "mobx-react";
import { Drawer } from "antd";

import { pageStore } from "../../store/pageStore";
import { favoriteStore } from "../../store/favoriteStore";

import "./CollectionsDrawer.css";

export const CollectionsDrawer = observer(() => {

  useEffect(() => {
    favoriteStore.fetchFavoriteObject();
  }, [favoriteStore.favoritesId]);

  return (
    <Drawer
      title={
        <span className="CollectionsDrawer__Title">
          Your {favoriteStore.favoritesId.length} collection
          {favoriteStore.favoritesId.length > 1 && "s"}
        </span>
      }
      placement="left"
      closable={true}
      onClose={() => pageStore.setShowCollections(false)}
      visible={pageStore.showCollections}
      width="100%"
    >
      <div> Loading... </div>
    </Drawer>
  );
});
