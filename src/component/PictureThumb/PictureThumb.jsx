import React, { useEffect, useState } from "react";
import {
  FullscreenOutlined,
  EyeInvisibleOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import { observer } from "mobx-react";
import { Tooltip } from "antd";
import { Link } from "react-router-dom";

import { pictureStore } from "../../store/pictureStore";
import { authStore } from "../../store/authStore";
import { favoriteStore } from "../../store/favoriteStore";
import { getPictureUrl } from "../../helpers/picture/getPictureUrl.js";

import "./PictureThumb.css";

export const PictureThumb = observer((props) => {
  const [isLoading, setIsLoading] = useState(true);
  const [s3SignedUrl, setS3SignedUrl] = useState(null);
  const isFavorite = favoriteStore.favoritesId.findIndex(
    (id) => id === props.picture.id,
  );

  const loadImage = async () => {
    setIsLoading(true);
    // TODO: use createdBy as folder
    const url = await getPictureUrl(`1/${props.picture.key}_t`, "photos");
    try {
      await new Promise((resolve, reject) => {
        const loadImg = new Image();
        loadImg.src = url;
        loadImg.onload = () => resolve(url);
        loadImg.onerror = (err) => reject(err);
      });
    } catch (e) {
      console.log(e);
    }
    setS3SignedUrl(url);
    setIsLoading(false);
  };

  const mouseHoverHandler = (hover) => {
    const element = document.getElementById(`tag_${props.picture.id}`);
    const picture = document.getElementById(`pic_${props.picture.id}`);
    if (hover) {
      element.style.visibility = "visible";
      element.style.opacity = 1;
      picture.style.filter = "brightness(50%) grayscale(1)";
    } else {
      element.style.visibility = "hidden";
      element.style.opacity = 0;
      picture.style.filter = "brightness(100%) grayscale(0)";
    }
  };

  const clickHandler = () => {
    if (props.picture.adult_content && authStore.isGuest) {
      console.log("Guest can't see the adult picture in the gallery!");
      // Nothing
    } else {
      const index = pictureStore.allPictures.findIndex(
        (pic) => pic.id === props.picture.id,
      );
      if (index >= 0) {
        pictureStore.setShowOverlay(true);
        pictureStore.setSelected(index);
      } else {
        console.log("picture's index not found");
      }
    }
  };

  const rightClickHandler = (e) => {
    // TODO menu on right click -> Favorite & collection
    e.preventDefault();
    console.log('Right click: picture.id', props.picture.id)
  }

  useEffect(() => {
    loadImage();
  }, []);

  return (
    <>
      {isLoading ? (
        // TODO idealy the place holder should have the proportion of the final image
        <div className={"picture__container"}>
          <div className="picture__Loader">
            <LoadingOutlined style={{ fontSize: 36 }} spin />
          </div>
        </div>
      ) : (
        <div
          className={`picture__container ${!!props.picture.adult_content && authStore.isGuest ? "" : "pointer"
            } `}
          onClick={clickHandler}
          onMouseEnter={() => mouseHoverHandler(true)}
          onMouseLeave={() => mouseHoverHandler(false)}
          onContextMenu={(e) => rightClickHandler(e)}
        >
          <img
            id={`pic_${props.picture.id}`}
            className={`picture 
          ${!props.picture.tags ? "picture__gray" : ""} 
          ${props.picture.adult_content && authStore.isGuest
                ? "picture__blur"
                : ""
              } 
          ${isFavorite >= 0 ? "halo" : ""} `}
            src={s3SignedUrl}
            alt={props.picture.id}
            key={props.picture.id}
          />
          <div className="picture__tagMissing">
            {!props.picture.tags && "TAGS MISSING"}
          </div>
          <div id={`tag_${props.picture.id}`} className="picture__tagShow">
            {props.picture.adult_content && authStore.isGuest ? (
              <Tooltip
                title={
                  <span>
                    Create an{" "}
                    <Link to="/signup" style={{ color: "Goldenrod" }}>
                      account
                    </Link>{" "}
                    to see those
                  </span>
                }
              >
                <EyeInvisibleOutlined />
                <div className="picture__adult">Adult content!</div>
              </Tooltip>
            ) : (
              <>
                <FullscreenOutlined />
                <div className="picture__id">#{props.picture.id}</div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
});
