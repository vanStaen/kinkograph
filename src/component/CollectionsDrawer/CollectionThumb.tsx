import React, { useEffect, useRef, useState } from "react";
import { EyeInvisibleOutlined, PictureOutlined } from "@ant-design/icons";

import { getPictureUrl } from "../../helpers/picture/getPictureUrl";
import { useInView } from "../../helpers/useInView";
import type { CollectionPicture } from "./useCollectionPictures";

interface CollectionThumbProps {
  picture?: CollectionPicture;
  className?: string;
}

/**
 * The thumbnail of a picture, loaded once it comes near the screen. Without
 * a picture (still loading, or deleted), an empty tile.
 */
export const CollectionThumb = ({
  picture,
  className = "",
}: CollectionThumbProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { rootMargin: "300px", once: true });
  const [url, setUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const pictureKey = picture?.key;

  useEffect(() => {
    if (!pictureKey || !inView) return undefined;
    let cancelled = false;
    setLoaded(false);
    setFailed(false);
    // TODO: use createdBy as folder
    getPictureUrl(`1/${pictureKey}_t`, "photos").then((signedUrl) => {
      if (cancelled) return;
      if (signedUrl) {
        setUrl(signedUrl);
      } else {
        setFailed(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pictureKey, inView]);

  return (
    <div
      ref={ref}
      className={`collectionThumb ${loaded ? "collectionThumb--loaded" : ""} ${className}`}
    >
      {url && !failed && (
        <img
          src={url}
          alt={picture ? `#${picture.id}` : ""}
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}
      {failed && (
        <span className="collectionThumb__placeholder">
          {picture?.adult_content ? (
            <EyeInvisibleOutlined />
          ) : (
            <PictureOutlined />
          )}
        </span>
      )}
    </div>
  );
};
