import React, { useEffect } from "react";
import { observer } from "mobx-react";
import { Drawer } from "antd";

import { pageStore } from "../../store/pageStore";
import { favoriteStore } from "../../store/favoriteStore";
import { PictureThumb } from "../PictureThumb/PictureThumb";
import { ErrorState } from "../ErrorState/ErrorState";

import "./FavoritesDrawer.less";

export const FavoritesDrawer = observer(() => {
  useEffect(() => {
    favoriteStore.fetchFavoriteObject();
  }, [favoriteStore.favoritesId]);

  return (
    <Drawer
      title={
        <span className="FavoritesDrawer__Title">
          Your {favoriteStore.favoritesId.length} favorite
          {favoriteStore.favoritesId.length > 1 && "s"}
        </span>
      }
      placement="left"
      closable={true}
      onClose={() => pageStore.setShowFavorite(false)}
      open={pageStore.showFavorite}
      width="100%"
    >
      {favoriteStore.favoriteObjectLoading ? (
        <div> Loading... </div>
      ) : favoriteStore.favoriteObjectError ? (
        <ErrorState
          error={favoriteStore.favoriteObjectError}
          onRetry={favoriteStore.fetchFavoriteObject}
          fullPage={false}
        />
      ) : (
        <div className="FavoritesDrawer__main">
          {favoriteStore.favoriteObject.map((picture, index) => {
            return (
              <div key={`favPic${index}`} className="FavoritesDrawer__picture">
                <PictureThumb picture={picture} noHalo={true} />
              </div>
            );
          })}
        </div>
      )}
    </Drawer>
  );
});
