import React, { useCallback, useEffect, useState } from "react";
import { Button } from "antd";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { settingsStore } from "../../store/settingsStore";
import { notifyError } from "../../helpers/notifyError";
import { pictureStore } from "../../store/pictureStore";
import { UserList } from "../Profile/UserList";
import { UserSummary, getBlocked, unblock } from "../Profile/profileApi";

/** The users one blocked, to unblock them (in the privacy section) */
export const BlockedUsers = observer(() => {
  const { t } = useTranslation();
  const hasAccount = settingsStore.hasAccount;
  const [users, setUsers] = useState<UserSummary[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(() => {
    if (!hasAccount) return;
    getBlocked()
      .then(setUsers)
      .catch((err) => notifyError(err, t("settings.privacy.blockedFailed")));
  }, [hasAccount, t]);

  useEffect(() => {
    load();
  }, [load]);

  const unblockUser = async (user: UserSummary) => {
    setBusy(user.id);
    try {
      await unblock(user.username);
      setUsers((current) => current?.filter((u) => u.id !== user.id) ?? null);
      // Their pictures come back in the gallery
      pictureStore.setGalleryNeedsRefresh(true);
    } catch (err) {
      notifyError(err, t("settings.privacy.unblockFailed"));
    } finally {
      setBusy(null);
    }
  };

  if (!hasAccount) return null;
  return (
    <div className="settings__item">
      <h3 className="settings__subTitle">{t("settings.privacy.blocked")}</h3>
      <p className="settings__help">{t("settings.privacy.blockedHelp")}</p>
      {users && (
        <UserList
          users={users}
          empty={t("settings.privacy.noBlocked")}
          actions={(user) => (
            <Button
              size="small"
              loading={busy === user.id}
              onClick={() => unblockUser(user)}
            >
              {t("settings.privacy.unblock")}
            </Button>
          )}
        />
      )}
    </div>
  );
});
