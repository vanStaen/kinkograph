import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  CloseOutlined,
  LeftOutlined,
  RightOutlined,
  LinkOutlined,
} from "@ant-design/icons";

import { getSinglePicture } from "../../store/calls/getSinglePicture";
import { authStore } from "../../store/authStore";
import { getPictureUrl } from "../../helpers/picture/getPictureUrl";
import { picturePath } from "../../helpers/picture/picturePath";
import { preloadImage } from "../../helpers/picture/preloadImage";

import { DarkScope } from "../DarkScope/DarkScope";
import { ErrorState } from "../ErrorState/ErrorState";
import { getErrorKind } from "../../helpers/errors";
import { NotFound } from "../../pages/NotFound/NotFound";
import { LoaderRing } from "../Loader/Loader";

import "./GalleryOverlay.less";

const MIN_SWIPE_DISTANCE = 50;

/**
 * One picture on black: at /:key, or opened from a list (picKey).
 * Given onPrevious/onNext, the list can be browsed from the overlay (the
 * side arrows, the ← → keys, or a swipe); leave one out at the end of
 * the list.
 */
export const GalleryOverlaySimple = (props: {
  picKey?: string;
  setShowSingleGallery?: (show: boolean) => void;
  onPrevious?: () => void;
  onNext?: () => void;
}) => {
  const { t } = useTranslation();
  let { key } = useParams();
  if (props.picKey) {
    key = props.picKey;
  }
  const [pic, setPic] = useState(null);
  const [s3SignedUrl, setS3SignedUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFound, setIsFound] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [windowInnerHeight, setWindowInnerHeight] = useState(
    window.innerHeight,
  );
  const [hideClose, setHideClose] = useState(false);
  const touchStart = useRef<number | null>(null);
  const touchEnd = useRef<number | null>(null);
  const resetWindowInnerHeight = () => {
    setWindowInnerHeight(window.innerHeight);
  };

  // The latest props, for the key listener added once
  const latest = useRef(props);
  latest.current = props;
  const inList = !!props.picKey;
  useEffect(() => {
    if (!inList) return;
    const keyDownHandler = (event: KeyboardEvent) => {
      const { onPrevious, onNext, setShowSingleGallery } = latest.current;
      const key = event.key.toLowerCase();
      if ((key === "arrowright" || key === "arrowdown") && onNext) {
        event.preventDefault();
        onNext();
      } else if ((key === "arrowleft" || key === "arrowup") && onPrevious) {
        event.preventDefault();
        onPrevious();
      } else if (key === "escape") {
        setShowSingleGallery?.(false);
      }
    };
    document.addEventListener("keydown", keyDownHandler);
    return () => document.removeEventListener("keydown", keyDownHandler);
  }, [inList]);

  const onTouchStart = (e: React.TouchEvent) => {
    touchEnd.current = null;
    touchStart.current = e.targetTouches[0].clientX;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    touchEnd.current = e.targetTouches[0].clientX;
  };
  const onTouchEnd = () => {
    if (touchStart.current === null || touchEnd.current === null) return;
    const distance = touchStart.current - touchEnd.current;
    if (distance > MIN_SWIPE_DISTANCE) {
      props.onNext?.();
    } else if (distance < -MIN_SWIPE_DISTANCE) {
      props.onPrevious?.();
    }
  };

  useEffect(() => {
    window.addEventListener("resize", resetWindowInnerHeight);
    return () => {
      window.removeEventListener("resize", resetWindowInnerHeight);
    };
  }, [resetWindowInnerHeight]);

  const fetchSinglePicture = async () => {
    setIsLoading(true);
    setLoadError(null);
    let res;
    try {
      res = await getSinglePicture(key);
    } catch (err) {
      if (getErrorKind(err) === "notFound") {
        setIsFound(false);
      } else {
        console.error(err);
        setLoadError(err);
      }
      setIsLoading(false);
      return;
    }
    // Without an account, only the blurred version of an 18+ picture
    const url = await getPictureUrl(
      picturePath(
        res ?? { key },
        res?.adult_content && authStore.isGuest ? "_b" : "",
      ),
      "photos",
    );
    try {
      await preloadImage(url);
    } catch (e) {
      setIsFound(false);
      console.log(e);
    }
    setPic(res);
    setS3SignedUrl(url);
    setIsLoading(false);
  };

  const copyLinkHandler = () => {
    if (props.picKey) {
      const linkLogo = document.getElementById(`heart`);
      linkLogo.style.visibility = "visible";
      linkLogo.style.opacity = "0.25";
      linkLogo.style.fontSize = "50em";
      setTimeout(() => {
        linkLogo.style.visibility = "hidden";
        linkLogo.style.opacity = "0";
        linkLogo.style.fontSize = "1em";
      }, 500);
      const link = `http://kinkograph.com/${pic.key}`;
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

  useEffect(() => {
    fetchSinglePicture();
  }, [key]);

  // Pictures are looked at on black, whatever the theme
  if (loadError !== null) {
    return <ErrorState error={loadError} onRetry={fetchSinglePicture} />;
  }

  // Any path of one segment is read as a picture key (/:key): a key that
  // matches no picture is a page that doesn't exist
  if (!isFound && !props.picKey) {
    return <NotFound message={t("notFound.picture")} />;
  }

  return isFound ? (
    <DarkScope>
      <div
        className="overlay__overlay"
        style={{ height: windowInnerHeight }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div
          className="overlay__background"
          onClick={() => {
            if (props.picKey) {
              props.setShowSingleGallery(false);
            }
          }}
        ></div>
        {props.onPrevious && (
          <div
            className="overlay__columnLeft"
            role="button"
            aria-label={t("overlay.previous")}
            onClick={props.onPrevious}
          >
            <LeftOutlined />
          </div>
        )}
        {props.onNext && (
          <div
            className="overlay__columnRight"
            role="button"
            aria-label={t("overlay.next")}
            onMouseEnter={() => setHideClose(true)}
            onMouseLeave={() => setHideClose(false)}
            onClick={props.onNext}
          >
            <RightOutlined />
          </div>
        )}
        {props.picKey && (
          <div
            className="overlay__closeButton"
            id="closeButton"
            style={
              hideClose && props.onNext
                ? { visibility: "hidden", opacity: 0 }
                : undefined
            }
            onClick={() => {
              props.setShowSingleGallery(false);
            }}
          >
            <CloseOutlined />
          </div>
        )}
        {isLoading ? (
          <LoaderRing className="overlay__spinner" />
        ) : (
          <div
            className="overlay__pictureContainer"
            onDoubleClick={copyLinkHandler}
          >
            <div className="overlay__infoAction">
              {props.picKey ? (
                <div className="overlay__info">#{pic.id}</div>
              ) : (
                <div>
                  <span style={{ opacity: ".5" }}>kinkograph | </span>#{pic.id}
                </div>
              )}

              {props.picKey && (
                <div className="overlay__action">
                  Doubleclick to copy link <LinkOutlined />
                </div>
              )}
            </div>
            <div
              className="overlay__pictureHover"
              style={
                !props.picKey ? { cursor: "default" } : { cursor: "pointer" }
              }
            >
              <div className="overlay__pictureWatermark">KINKOGRAPH</div>
              <LinkOutlined id="heart" className="overlay__heart" />
            </div>
            <img
              className={`overlay__picture ${pic.adult_content && authStore.isGuest ? "overlay__pictureAdult" : ""}`}
              src={s3SignedUrl}
              alt={pic.id}
              key={`img__${pic.id}`}
            />
          </div>
        )}
      </div>
    </DarkScope>
  ) : (
    <div className="Uploader__noAccess">
      Picture not found!
      <br />
      <br />
      <br />
      <br />
    </div>
  );
};
