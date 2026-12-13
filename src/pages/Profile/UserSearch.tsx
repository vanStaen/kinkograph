import React, { useEffect, useState } from "react";
import { Input, Spin } from "antd";
import { useTranslation } from "react-i18next";

import { UserList } from "./UserList";
import {
  USER_SEARCH_DELAY_MS,
  USER_SEARCH_MIN_LENGTH,
  UserSummary,
  searchUsers,
} from "./profileApi";

/**
 * A panel beside the profile to find other users by their username or name,
 * each result linking to their profile.
 */
export const UserSearch: React.FC = () => {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<UserSummary[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);

  // Searched once the user stops typing; an older answer is dropped
  useEffect(() => {
    const text = search.trim();
    setFailed(false);
    if (text.length < USER_SEARCH_MIN_LENGTH) {
      setResults(null);
      setSearching(false);
      return;
    }
    let current = true;
    setSearching(true);
    const timer = setTimeout(() => {
      searchUsers(text)
        .then((users) => current && setResults(users ?? []))
        .catch(() => {
          if (!current) return;
          setResults(null);
          setFailed(true);
        })
        .finally(() => current && setSearching(false));
    }, USER_SEARCH_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [search]);

  let body: React.ReactNode;
  if (searching) {
    body = <Spin className="profile__spinner" size="small" />;
  } else if (failed) {
    body = <p className="profile__help">{t("profile.searchFailed")}</p>;
  } else if (results === null) {
    body = <p className="profile__help">{t("profile.searchHint")}</p>;
  } else {
    body = <UserList users={results} empty={t("profile.searchNoResult")} />;
  }

  return (
    <aside className="profile__search" aria-label={t("profile.searchTitle")}>
      <h2 className="profile__sectionTitle profile__searchTitle">
        {t("profile.searchTitle")}
      </h2>
      <Input.Search
        allowClear
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t("profile.searchPlaceholder")}
        aria-label={t("profile.searchPlaceholder")}
      />
      <div className="profile__searchResults" aria-live="polite">
        {body}
      </div>
    </aside>
  );
};
