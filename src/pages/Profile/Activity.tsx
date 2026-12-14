import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { ErrorState } from "../../component/ErrorState/ErrorState";
import { ProfileAvatar } from "./ProfileAvatar";
import { PictureGrid } from "./PictureGrid";
import {
  ActivityItem,
  UserSummary,
  displayName,
  getActivity,
  profilePath,
} from "./profileApi";
import { Loader } from "../../component/Loader/Loader";

interface ActivityProps {
  user: UserSummary;
}

/** What a user did lately: new friendships, pictures put online */
export const Activity: React.FC<ActivityProps> = ({ user }) => {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    return getActivity(user.username).then(setItems).catch(setError);
  }, [user.username]);

  useEffect(() => {
    load();
  }, [load]);

  if (error)
    return <ErrorState error={error} onRetry={load} fullPage={false} />;
  if (!items) return <Loader className="profile__tabLoader" />;
  if (items.length === 0) {
    return <p className="profile__empty">{t("profile.noActivity")}</p>;
  }

  const name = displayName(user);
  return (
    <ol className="profile__activity">
      {items.map((item) => (
        <li
          key={
            item.type === "friendship"
              ? `friendship-${item.friend.id}`
              : `${item.type}-${item.date}`
          }
          className="profile__activityItem"
        >
          <div className="profile__activityHeader">
            <span>
              <span className="profile__activityName">{name}</span>{" "}
              {item.type === "friendship" ? (
                <>
                  {t("profile.activityFriendship")}{" "}
                  <Link to={profilePath(item.friend.username)}>
                    {displayName(item.friend)}
                  </Link>
                </>
              ) : item.type === "favorites" ? (
                t("profile.activityFavorites", { count: item.pictures.length })
              ) : (
                t("profile.activityPictures", { count: item.pictures.length })
              )}
            </span>
            <time className="profile__activityDate" dateTime={item.date}>
              {new Date(item.date).toLocaleDateString(i18n.language)}
            </time>
          </div>
          {item.type === "friendship" ? (
            <Link
              className="profile__activityFriend"
              to={profilePath(item.friend.username)}
            >
              <ProfileAvatar user={item.friend} size={32} />
            </Link>
          ) : (
            <PictureGrid pictures={item.pictures} />
          )}
        </li>
      ))}
    </ol>
  );
};
