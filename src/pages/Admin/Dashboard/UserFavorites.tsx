import React, { useEffect, useState } from "react";
import { Spin } from "antd";

import { getPicturesFromId } from "../../../store/calls/getPicturesFromId";
import { ErrorState } from "../../../component/ErrorState/ErrorState";

interface UserFavoritesProps {
  ids: number[];
  onOpen: (key: string) => void;
}

interface FavoritePicture {
  id: number;
  key: string;
  url_med?: string;
}

/** The favorite pictures of a user (expanded row of the users table). */
export const UserFavorites: React.FC<UserFavoritesProps> = ({
  ids,
  onOpen,
}) => {
  const [pictures, setPictures] = useState<FavoritePicture[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (ids.length === 0) return;
    let cancelled = false;
    getPicturesFromId(ids)
      .then((result) => {
        if (!cancelled) setPictures(result ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      });
    return () => {
      cancelled = true;
    };
  }, [ids, attempt]);

  if (ids.length === 0) {
    return <span className="userTable__muted">No favorites yet</span>;
  }
  if (error) {
    return (
      <ErrorState
        error={error}
        fullPage={false}
        onRetry={() => {
          setError(null);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  if (!pictures) return <Spin size="small" />;
  return (
    <div className="userTable__favorites">
      {pictures.map((picture) => (
        <img
          key={picture.id}
          className="userTable__favorite"
          src={picture.url_med}
          alt={`#${picture.id}`}
          title={`#${picture.id}`}
          onClick={() => onOpen(picture.key)}
        />
      ))}
    </div>
  );
};
