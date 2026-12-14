import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { ErrorState } from "../../component/ErrorState/ErrorState";
import { UserList } from "./UserList";
import { UserSummary, getFollowing } from "./profileApi";
import { Loader } from "../../component/Loader/Loader";

/** Who a user follows */
export const Following: React.FC<{ username: string }> = ({ username }) => {
  const { t } = useTranslation();
  const [users, setUsers] = useState<UserSummary[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    return getFollowing(username).then(setUsers).catch(setError);
  }, [username]);

  useEffect(() => {
    load();
  }, [load]);

  if (error)
    return <ErrorState error={error} onRetry={load} fullPage={false} />;
  if (!users) return <Loader className="profile__tabLoader" />;
  return <UserList users={users} empty={t("profile.noFollowing")} />;
};
