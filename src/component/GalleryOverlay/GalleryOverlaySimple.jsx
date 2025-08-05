import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import {
  CloseOutlined,
  LoadingOutlined,
  LinkOutlined,
} from "@ant-design/icons";

import { getSinglePicture } from "../../store/calls/getSinglePicture";
import { getPictureUrl } from "../../helpers/picture/getPictureUrl.js";

import "./GalleryOverlay.css";

export const GalleryOverlaySimple = (props) => {
  let { key } = useParams();
  if (props.picKey) {
    key = props.picKey;
  }
  const [pic, setPic] = useState(null);
  const [s3SignedUrl, setS3SignedUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFound, setIsFound] = useState(true);
  const [windowInnerHeight, setWindowInnerHeight] = useState(
    window.innerHeight,
  );
  const resetWindowInnerHeight = () => {
    setWindowInnerHeight(window.innerHeight);
  };

  useEffect(() => {
    window.addEventListener("resize", resetWindowInnerHeight);
    return () => {
      window.removeEventListener("resize", resetWindowInnerHeight);
    };
  }, [resetWindowInnerHeight]);

  const fetchSinglePicture = async () => {
      setIsLoading(true);
      // TODO: use createdBy as folder
      const res = await getSinglePicture(key);
      const url = await getPictureUrl(`1/${key}`, "photos");
      try {
        await new Promise((resolve, reject) => {
          const loadImg = new Image();
          loadImg.src = url;
          loadImg.onload = () => resolve(url);
        });     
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
      linkLogo.style.opacity = 0.25;
      linkLogo.style.fontSize = "50em";
      setTimeout(() => {
        linkLogo.style.visibility = "hidden";
        linkLogo.style.opacity = 0;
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

  return isFound ? (
    <div className="overlay__overlay" style={{ height: windowInnerHeight }}>
      <div
        className="overlay__background"
        onClick={() => {
          if (props.picKey) {
            props.setShowSingleGallery(false);
          }
        }}
      ></div>
      {props.picKey && (
        <div
          className="overlay__closeButton"
          id="closeButton"
          onClick={() => {
            props.setShowSingleGallery(false);
          }}
        >
          <CloseOutlined />
        </div>
      )}
      {isLoading ? (
        <LoadingOutlined className="overlay__spinner" />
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
            className="overlay__picture"
            src={s3SignedUrl}
            alt={pic.id}
            key={`img__${pic.id}`}
          />
        </div>
      )}
    </div>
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
