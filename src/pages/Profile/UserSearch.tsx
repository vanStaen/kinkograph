import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Input } from "antd";
import { SearchOutlined, UserOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { Loader } from "../../component/Loader/Loader";
import { ProfileAvatar } from "./ProfileAvatar";
import {
  USER_SEARCH_DELAY_MS,
  USER_SEARCH_MIN_LENGTH,
  UserSummary,
  displayName,
  profilePath,
  searchUsers,
} from "./profileApi";

/** A quiet line in the panel: the hint, no result, an error */
const Note: React.FC<{ children: React.ReactNode; hint?: boolean }> = ({
  children,
  hint = false,
}) => (
  <p className={`userSearch__note${hint ? " userSearch__note--hint" : ""}`}>
    <UserOutlined className="userSearch__noteIcon" aria-hidden />
    {children}
  </p>
);

/**
 * Finds other users by their username or name, each result linking to
 * their profile (in the sidebar of the profile).
 */
interface UserSearchProps {
  /** Shown before the field, on its row (e.g. a button) */
  action?: React.ReactNode;
}

export const UserSearch: React.FC<UserSearchProps> = ({ action }) => {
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
    body = <Loader className="userSearch__spinner" size="small" />;
  } else if (failed) {
    body = <Note>{t("profile.searchFailed")}</Note>;
  } else if (results === null) {
    body = <Note hint>{t("profile.searchHint")}</Note>;
  } else if (results.length === 0) {
    body = <Note>{t("profile.searchNoResult")}</Note>;
  } else {
    body = (
      <ul className="userSearch__list">
        {results.map((user) => (
          <li key={user.id}>
            <Link className="userSearch__row" to={profilePath(user.username)}>
              <ProfileAvatar user={user} size={36} />
              <span className="userSearch__names">
                <span className="userSearch__name">{displayName(user)}</span>
                <span className="userSearch__handle">@{user.username}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="userSearch" role="search">
      <h2 className="sidebar__title">{t("profile.searchTitle")}</h2>
      <div className="userSearch__bar">
        {action}
        <Input
          className="userSearch__input"
          allowClear
          prefix={<SearchOutlined aria-hidden />}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("profile.searchPlaceholder")}
          aria-label={t("profile.searchPlaceholder")}
        />
      </div>
      <div className="userSearch__results" aria-live="polite">
        {body}
      </div>
    </div>
  );
};
