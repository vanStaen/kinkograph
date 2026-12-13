import React, {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  LeftOutlined,
  RightOutlined,
  CloseOutlined,
  HeartFilled,
  LinkOutlined,
  EyeInvisibleOutlined,
} from "@ant-design/icons";
import { observer } from "mobx-react";
import { Tooltip } from "antd";
import { Link } from "react-router-dom";

import { pictureStore } from "../../store/pictureStore";
import { authStore } from "../../store/authStore";
import { favoriteStore } from "../../store/favoriteStore";
import { getPictureUrl } from "../../helpers/picture/getPictureUrl";
import { picturePath } from "../../helpers/picture/picturePath";
import { preloadImage } from "../../helpers/picture/preloadImage";

const MIN_SWIPE_DISTANCE = 50;

import { DarkScope } from "../DarkScope/DarkScope";
import { PictureCredit } from "./PictureCredit";
import { LoaderRing } from "../Loader/Loader";

import "./GalleryOverlay.less";

export const GalleryOverlay = observer(() => {
  const [isLoading, setIsLoading] = useState(true);
  const [s3SignedUrl, setS3SignedUrl] = useState(null);
  const [windowInnerHeight, setWindowInnerHeight] = useState(
    window.innerHeight,
  );
  const [touchStart, setTouchStart] = useState(null);
  const [touchEnd, setTouchEnd] = useState(null);
  const throttling = useRef(false);
  const selected = pictureStore.allPictures[pictureStore.selected];
  const indexInSelected = selected
    ? favoriteStore.favoritesId.findIndex(
        (pictureId) => pictureId === selected.id,
      )
    : -1;
  const isFavorite = indexInSelected >= 0;
  const isFirstPicFirstPage =
    pictureStore.pageNumber === 1 && pictureStore.selected === 0;
  const isLastPicLastPage =
    pictureStore.lastPageReached &&
    pictureStore.allPictures.length === pictureStore.selected + 1;
  const isSmallPicture =
    selected.maxHeight && selected.maxHeight < window.innerHeight * 0.8;

  const loadImage = async () => {
    setIsLoading(true);
    // Without an account, only the blurred version of an 18+ picture
    const url = await getPictureUrl(
      picturePath(
        selected,
        selected.adult_content && authStore.isGuest ? "_b" : "",
      ),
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

  const onTouchStart = (e) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e) => setTouchEnd(e.targetTouches[0].clientX);

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > MIN_SWIPE_DISTANCE;
    const isRightSwipe = distance < -MIN_SWIPE_DISTANCE;
    if (throttling.current === false) {
      throttling.current = true;
      if (isRightSwipe) {
        !isFirstPicFirstPage && pictureStore.changeSelected(false);
      } else if (isLeftSwipe) {
        !isLastPicLastPage && pictureStore.changeSelected(true);
      }
      setTimeout(() => {
        throttling.current = false;
      }, 500);
    }
  };

  useEffect(() => {
    selected && loadImage();
    // sroll to selected
    try {
      const clientTop =
        document.getElementById(`pic_${selected.id}`).getBoundingClientRect()
          .top + window.scrollY;
      window.scroll({
        top: clientTop,
        left: 0,
        behavior: "smooth",
      });
    } catch (e) {
      console.error(e);
    }
  }, [selected]);

  const mouseHoverHandler = (hover) => {
    const closeButton = document.getElementById(`closeButton`);
    if (hover) {
      closeButton.style.visibility = "hidden";
      closeButton.style.opacity = "0";
    } else {
      closeButton.style.visibility = "visible";
      closeButton.style.opacity = "1";
    }
  };

  const doubleClickHandler = useCallback(
    (id) => {
      if (!authStore.isGuest) {
        const heart = document.getElementById(`heart`);
        const unheart = document.getElementById(`unheart`);
        if (!isFavorite) {
          heart.style.visibility = "visible";
          heart.style.opacity = "0.5";
          heart.style.fontSize = "50em";
          setTimeout(() => {
            heart.style.visibility = "hidden";
            heart.style.opacity = "0";
            heart.style.fontSize = "1em";
          }, 500);
          favoriteStore.addToFavoritesId(id);
        } else {
          unheart.style.visibility = "visible";
          unheart.style.opacity = "0.5";
          unheart.style.fontSize = "30em";
          setTimeout(() => {
            unheart.style.visibility = "hidden";
            unheart.style.opacity = "0";
            unheart.style.fontSize = "1em";
          }, 500);
          favoriteStore.deleteFromFavoritesId(id);
        }
      }
    },
    [isFavorite],
  );

  const keyDownHandler = useCallback(
    (event) => {
      event.preventDefault();
      const keyPressed = event.key.toLowerCase();
      const nextButton = document.getElementById(`nextButton`);
      const previousButton = document.getElementById(`previousButton`);
      if (throttling.current === false) {
        throttling.current = true;
        if (
          (keyPressed === "arrowdown" || keyPressed === "arrowright") &&
          !isLastPicLastPage
        ) {
          nextButton.style.backgroundColor = "rgba(255,255,255,.15)";
          pictureStore.changeSelected(true);
          setTimeout(() => {
            nextButton.style.backgroundColor = "rgba(255,255,255, 0)";
          }, 100);
        } else if (
          (keyPressed === "arrowup" || keyPressed === "arrowleft") &&
          !isFirstPicFirstPage
        ) {
          previousButton.style.backgroundColor = "rgba(255,255,255,.15)";
          pictureStore.changeSelected(false);
          setTimeout(() => {
            previousButton.style.backgroundColor = "rgba(255,255,255, 0)";
          }, 100);
        } else if (keyPressed === "enter") {
          doubleClickHandler(selected.id);
        } else if (keyPressed === "escape") {
          pictureStore.setShowOverlay(false);
        }
        setTimeout(() => {
          throttling.current = false;
        }, 100);
      }
    },
    [selected, doubleClickHandler, isFirstPicFirstPage, isLastPicLastPage],
  );

  const tagClickHander = (tag) => {
    pictureStore.setShowOverlay(false);
    pictureStore.addFilter(tag);
  };

  const resetWindowInnerHeight = () => {
    setWindowInnerHeight(window.innerHeight);
  };

  useEffect(() => {
    document.addEventListener("keydown", keyDownHandler);
    window.addEventListener("resize", resetWindowInnerHeight);
    return () => {
      document.removeEventListener("keydown", keyDownHandler);
      window.removeEventListener("resize", resetWindowInnerHeight);
    };
  }, [keyDownHandler, resetWindowInnerHeight]);

  const copyLinkHandler = () => {
    if (selected.key) {
      const linkLogo = document.getElementById(`link`);
      linkLogo.style.visibility = "visible";
      linkLogo.style.opacity = "0.25";
      linkLogo.style.fontSize = "50em";
      setTimeout(() => {
        linkLogo.style.visibility = "hidden";
        linkLogo.style.opacity = "0";
        linkLogo.style.fontSize = "1em";
      }, 500);
      const link = `http://kinkograph.com/${selected.key}`;
      navigator.clipboard.writeText(link).then(
        function () {
          console.log("Async: Copying to clipboard was successful!");
        },
        function (err) {
          console.error("Async: Could not copy text: ", err);
        },
      );
    }
  };

  // Pictures are looked at on black, whatever the theme
  return (
    <DarkScope>
      <div
        className="overlay__overlay"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{ height: windowInnerHeight }}
      >
        <div
          className="overlay__background"
          onClick={() => {
            pictureStore.setShowOverlay(false);
          }}
        ></div>
        {!isFirstPicFirstPage && (
          <div
            className="overlay__columnLeft"
            id="previousButton"
            onClick={() => {
              pictureStore.changeSelected(false);
            }}
          >
            <LeftOutlined />
          </div>
        )}
        {!isLastPicLastPage && (
          <div
            className="overlay__columnRight"
            id="nextButton"
            onMouseEnter={() => mouseHoverHandler(true)}
            onMouseLeave={() => mouseHoverHandler(false)}
            onClick={() => {
              pictureStore.changeSelected(true);
            }}
          >
            <RightOutlined />
          </div>
        )}
        <Tooltip
          placement="bottomLeft"
          title={
            <span>
              <b>TIP: </b> The keys ← and → will let you navigate through the
              pictures. You can use the <i>esc</i> key, or click outside the
              picture to go back to the gallery.
            </span>
          }
        >
          <div
            className="overlay__closeButton"
            id="closeButton"
            onClick={() => {
              pictureStore.setShowOverlay(false);
            }}
          >
            <CloseOutlined />
          </div>
        </Tooltip>
        {isLoading ? (
          <LoaderRing className="overlay__spinner" />
        ) : (
          <div
            className="overlay__pictureContainer"
            onDoubleClick={() => {
              doubleClickHandler(selected.id);
            }}
          >
            <div className="overlay__infoAction">
              {selected && (
                <div className="overlay__info">
                  <Tooltip
                    placement="bottomLeft"
                    title={
                      <span>
                        <b>TIP: </b> copy a direct link to this picture
                      </span>
                    }
                  >
                    {selected.key && <LinkOutlined onClick={copyLinkHandler} />}
                  </Tooltip>{" "}
                  {selected.id}
                </div>
              )}

              <div className="overlay__action">
                {!authStore.isGuest &&
                  (isFavorite ? (
                    <Fragment>
                      <span
                        role="img"
                        aria-label="heart"
                        style={{ fontSize: ".75em" }}
                      >
                        ❤️
                      </span>{" "}
                      Marked as favorite!
                    </Fragment>
                  ) : (
                    "Doubleclick/Enter to mark as favorite."
                  ))}
              </div>
            </div>

            <div className="overlay__pictureHover">
              <HeartFilled id="heart" className="overlay__heart" />
              <LinkOutlined id="link" className="overlay__heart" />
              <CloseOutlined id="unheart" className="overlay__heart" />

              {selected.adult_content && authStore.isGuest ? (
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
                  <EyeInvisibleOutlined
                    style={{ fontSize: "90px", opacity: ".75" }}
                  />
                  <div className="picture__adult">Adult content!</div>
                </Tooltip>
              ) : (
                <div className="overlay__pictureWatermark">KINKOGRAPH</div>
              )}
            </div>

            {selected && (
              <img
                className={`${selected.adult_content && authStore.isGuest && "overlay__pictureAdult"} 
              ${isSmallPicture && "overlay__smallPicture"}    
              overlay__picture`}
                src={s3SignedUrl}
                alt={selected.id}
                key={`img__${selected.id}`}
              />
            )}
            {selected && (
              <div className="overlay__tags">
                {JSON.parse(selected.tags).map((tag) => (
                  <>
                    <span
                      key={`${tag?.id}`}
                      onClick={() => tagClickHander(tag)}
                    >
                      #{tag}
                    </span>
                    &nbsp;
                  </>
                ))}
                {selected.adult_content && authStore.isGuest && (
                  <span className="overlay__tagAdult">+18</span>
                )}
              </div>
            )}
            {selected && <PictureCredit pictureId={selected.id} />}
          </div>
        )}
      </div>
    </DarkScope>
  );
});
