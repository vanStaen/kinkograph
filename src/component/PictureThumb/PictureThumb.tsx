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
import { settingsStore } from "../../store/settingsStore";
import { getPictureUrl } from "../../helpers/picture/getPictureUrl";
import { picturePath } from "../../helpers/picture/picturePath";
import { preloadImage } from "../../helpers/picture/preloadImage";
import { PictureContextMenu } from "../PictureContextMenu/PictureContextMenu";

import "./PictureThumb.less";

export const PictureThumb = observer((props) => {
  const [isLoading, setIsLoading] = useState(true);
  const [s3SignedUrl, setS3SignedUrl] = useState(null);
  const isFavorite =
    favoriteStore.favoritesId.findIndex((id) => id === props.picture.id) >= 0;
  const { noHalo = false } = props;
  // Guests can't open the 18+ pictures; a user who chose to blur them
  // sees them once opened
  const isAdult = Boolean(props.picture.adult_content);
  const isLockedAdult = isAdult && authStore.isGuest;
  const blurClass = isLockedAdult
    ? "picture__blur"
    : isAdult && settingsStore.value<string>("adult") === "blur"
      ? "picture__blur picture__blur--strong"
      : "";

  const loadImage = async () => {
    setIsLoading(true);
    // Without an account, only the blurred version of an 18+ picture
    const url = await getPictureUrl(
      picturePath(props.picture, isLockedAdult ? "_b" : "_t"),
      "photos",
    );
    try {
      await preloadImage(url);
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
      element.style.opacity = "1";
      picture.style.filter = "brightness(50%) grayscale(1)";
    } else {
      element.style.visibility = "hidden";
      element.style.opacity = "0";
      picture.style.filter = "brightness(100%) grayscale(0)";
    }
  };

  const clickHandler = () => {
    if (isLockedAdult) {
      console.error("Guest can't see the adult picture in the gallery!");
    } else {
      const index = pictureStore.allPictures.findIndex(
        (pic) => pic.id === props.picture.id,
      );
      if (index >= 0) {
        pictureStore.setShowOverlay(true);
        pictureStore.setSelected(index);
      } else {
        console.error("picture's index not found");
      }
    }
  };

  useEffect(() => {
    loadImage();
  }, []);

  return (
    <>
      <PictureContextMenu pictureId={props.picture.id}>
        {isLoading ? (
          // TODO idealy the place holder should have the proportion of the final image
          <div className={"picture__container"}>
            <div className="picture__Loader">
              <LoadingOutlined style={{ fontSize: 36 }} spin />
            </div>
          </div>
        ) : (
          <div
            id={`pictureContainer${props.picture.id}`}
            className={`picture__container ${isLockedAdult ? "" : "pointer"} ${blurClass ? "picture__container--veiled" : ""} `}
            onClick={clickHandler}
            onMouseEnter={() => mouseHoverHandler(true)}
            onMouseLeave={() => mouseHoverHandler(false)}
          >
            <img
              id={`pic_${props.picture.id}`}
              className={`picture ${!props.picture.tags ? "picture__gray" : ""} ${blurClass} 
          ${isFavorite && !noHalo ? "halo" : ""} `}
              src={s3SignedUrl}
              alt={props.picture.id}
              key={props.picture.id}
            />
            {blurClass && (
              // An extra blur layer on top of the 18+ picture: the blur of
              // the picture alone still lets it show through
              <div className="picture__adultVeil" aria-hidden="true" />
            )}
            <div className="picture__tagMissing">
              {!props.picture.tags && "TAGS MISSING"}
            </div>
            <div id={`tag_${props.picture.id}`} className="picture__tagShow">
              {isLockedAdult ? (
                <Tooltip
                  title={
                    <span>
                      Create an{" "}
                      <Link to="/signup" style={{ color: "var(--kg-accent)" }}>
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
      </PictureContextMenu>
    </>
  );
});
