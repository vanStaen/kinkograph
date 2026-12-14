import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { ErrorState } from "../../component/ErrorState/ErrorState";
import { PictureGrid } from "./PictureGrid";
import { ProfilePicture, getFavorites } from "./profileApi";
import { Loader } from "../../component/Loader/Loader";

/** The favorites of a user, if they show them (see their settings) */
export const ProfileFavorites: React.FC<{ username: string }> = ({
  username,
}) => {
  const { t } = useTranslation();
  const [pictures, setPictures] = useState<ProfilePicture[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    return getFavorites(username).then(setPictures).catch(setError);
  }, [username]);

  useEffect(() => {
    load();
  }, [load]);

  if (error)
    return <ErrorState error={error} onRetry={load} fullPage={false} />;
  if (!pictures) return <Loader className="profile__tabLoader" />;
  if (pictures.length === 0) {
    return <p className="profile__empty">{t("profile.noFavorites")}</p>;
  }
  return <PictureGrid pictures={pictures} />;
};
