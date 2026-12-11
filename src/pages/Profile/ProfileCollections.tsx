import React, { useCallback, useEffect, useState } from "react";
import { Spin } from "antd";
import { useTranslation } from "react-i18next";

import { ErrorState } from "../../component/ErrorState/ErrorState";
import { SharedCollection, getSharedCollections } from "./profileApi";

/**
 * The collections a user shows on their profile (see their settings): their
 * titles, and how many pictures they hold.
 */
export const ProfileCollections: React.FC<{ username: string }> = ({
  username,
}) => {
  const { t } = useTranslation();
  const [collections, setCollections] = useState<SharedCollection[] | null>(
    null,
  );
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    return getSharedCollections(username).then(setCollections).catch(setError);
  }, [username]);

  useEffect(() => {
    load();
  }, [load]);

  if (error)
    return <ErrorState error={error} onRetry={load} fullPage={false} />;
  if (!collections) return <Spin className="profile__spinner" />;
  if (collections.length === 0) {
    return <p className="profile__empty">{t("profile.noCollections")}</p>;
  }
  return (
    <ul className="profile__collectionList">
      {collections.map((collection) => (
        <li key={collection.uuid} className="profile__collectionItem">
          <span>{collection.title}</span>
          <span className="profile__collectionCount">
            {t("profile.collectionCount", { count: collection.count })}
          </span>
        </li>
      ))}
    </ul>
  );
};
