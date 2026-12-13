import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CloseOutlined } from "@ant-design/icons";

import { getPictureUrl } from "../../../../helpers/picture/getPictureUrl";
import { picturePath } from "../../../../helpers/picture/picturePath";
import { LoaderRing } from "../../../../component/Loader/Loader";

import "./FullscreenPicture.less";

interface FullscreenPictureProps {
  picture: { id: number; key: string; original_name?: string };
  onClose: () => void;
}

/**
 * The picture alone, at full size over the whole screen. Escape, the close
 * button or a click anywhere leaves it.
 */
export const FullscreenPicture = ({
  picture,
  onClose,
}: FullscreenPictureProps) => {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "loaded" | "error">("loading");

  const path = picturePath(picture);
  useEffect(() => {
    let cancelled = false;
    setState("loading");
    setUrl(null);
    getPictureUrl(path, "photos").then((signedUrl) => {
      if (cancelled) {
        return;
      }
      if (signedUrl) {
        setUrl(signedUrl);
      } else {
        setState("error");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [path]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    // No scrolling of the page behind
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fullscreenPicture"
      role="dialog"
      aria-modal="true"
      aria-label={`Picture #${picture.id}`}
      onClick={onClose}
    >
      {state === "loading" && (
        <LoaderRing className="fullscreenPicture__status" />
      )}
      {state === "error" && (
        <CloseOutlined className="fullscreenPicture__status" />
      )}
      {url && state !== "error" && (
        <img
          src={url}
          alt={picture.original_name ?? `#${picture.id}`}
          className={
            state === "loaded" ? "" : "fullscreenPicture__img--loading"
          }
          onLoad={() => setState("loaded")}
          onError={() => setState("error")}
        />
      )}
      <button
        type="button"
        className="fullscreenPicture__close"
        aria-label="Close the full screen"
        title="Close (Esc)"
        onClick={onClose}
      >
        <CloseOutlined />
      </button>
    </div>,
    document.body,
  );
};
