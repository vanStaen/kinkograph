import React, { useCallback, useEffect, useState } from "react";
import { Button, Space } from "antd";
import { useTranslation } from "react-i18next";

import { ErrorState } from "../../component/ErrorState/ErrorState";
import { notifyError } from "../../helpers/notifyError";
import { UserList } from "./UserList";
import {
  UserSummary,
  getFriendRequests,
  getFriends,
  removeFriendship,
  requestFriendship,
} from "./profileApi";
import { Loader } from "../../component/Loader/Loader";

interface FriendsProps {
  username: string;
  /** On one's own profile: the friend requests to answer, on top */
  isOwn: boolean;
  /** Called once a request was accepted or declined */
  onChange?: () => void;
}

export const Friends: React.FC<FriendsProps> = ({
  username,
  isOwn,
  onChange,
}) => {
  const { t } = useTranslation();
  const [friends, setFriends] = useState<UserSummary[] | null>(null);
  const [requests, setRequests] = useState<UserSummary[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(() => {
    setError(null);
    return Promise.all([
      getFriends(username),
      isOwn ? getFriendRequests() : Promise.resolve([]),
    ])
      .then(([friendList, requestList]) => {
        setFriends(friendList);
        setRequests(requestList);
      })
      .catch(setError);
  }, [username, isOwn]);

  useEffect(() => {
    load();
  }, [load]);

  const answer = async (user: UserSummary, accept: boolean) => {
    setBusy(user.id);
    try {
      await (accept ? requestFriendship : removeFriendship)(user.username);
      await load();
      onChange?.();
    } catch (err) {
      notifyError(err, t("profile.actionFailed"));
    } finally {
      setBusy(null);
    }
  };

  if (error)
    return <ErrorState error={error} onRetry={load} fullPage={false} />;
  if (!friends) return <Loader className="profile__tabLoader" />;

  return (
    <>
      {requests.length > 0 && (
        <>
          <h2 className="profile__sectionTitle">
            {t("profile.friendRequests")}
            <span className="profile__count">{requests.length}</span>
          </h2>
          <UserList
            users={requests}
            empty=""
            actions={(user) => (
              <Space>
                <Button
                  type="primary"
                  size="small"
                  loading={busy === user.id}
                  onClick={() => answer(user, true)}
                >
                  {t("profile.accept")}
                </Button>
                <Button
                  size="small"
                  disabled={busy === user.id}
                  onClick={() => answer(user, false)}
                >
                  {t("profile.decline")}
                </Button>
              </Space>
            )}
          />
          <h2 className="profile__sectionTitle">{t("profile.friends")}</h2>
        </>
      )}
      <UserList users={friends} empty={t("profile.noFriends")} />
    </>
  );
};
