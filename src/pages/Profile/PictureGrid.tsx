import React from "react";
import { Link } from "react-router-dom";
import { PictureOutlined } from "@ant-design/icons";

import { ProfilePicture } from "./profileApi";

interface PictureGridProps {
  pictures: ProfilePicture[];
  /** Online pictures open in the gallery; pending ones can't */
  linkToPicture?: boolean;
  /** Shown over each thumbnail (e.g. withdraw a pending picture) */
  action?: (picture: ProfilePicture) => React.ReactNode;
}

const Thumbnail = ({ picture }: { picture: ProfilePicture }) =>
  picture.thumbUrl ? (
    <img
      className="profile__thumbImage"
      src={picture.thumbUrl}
      alt=""
      loading="lazy"
    />
  ) : (
    <span className="profile__thumbMissing">
      <PictureOutlined />
    </span>
  );

/** Square thumbnails of pictures */
export const PictureGrid: React.FC<PictureGridProps> = ({
  pictures,
  linkToPicture = true,
  action,
}) => (
  <ul className="profile__pictureGrid">
    {pictures.map((picture) => (
      <li key={picture.id} className="profile__thumb">
        {linkToPicture ? (
          <Link to={`/${picture.key}`} aria-label={`#${picture.id}`}>
            <Thumbnail picture={picture} />
          </Link>
        ) : (
          <Thumbnail picture={picture} />
        )}
        {action && (
          <span className="profile__thumbAction">{action(picture)}</span>
        )}
      </li>
    ))}
  </ul>
);
