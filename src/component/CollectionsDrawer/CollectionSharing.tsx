import React, { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Select } from "antd";
import { CloseOutlined, TeamOutlined } from "@ant-design/icons";

import { collectionStore } from "../../store/collectionStore";
import type { CollectionData } from "../../store/collectionStore";
import { userStore } from "../../store/userStore";
import {
  UserSummary,
  displayName,
  getFriends,
  profilePath,
} from "../../pages/Profile/profileApi";
import { ProfileAvatar } from "../../pages/Profile/ProfileAvatar";

interface CollectionSharingProps {
  collection: CollectionData;
  /** Whether the user owns it: only the owner chooses who it is shared with */
  isOwner: boolean;
}

/**
 * The friends a collection is shared with: they can add pictures to it and
 * remove them. Its owner adds friends, and removes them.
 */
export const CollectionSharing = observer(
  ({ collection, isOwner }: CollectionSharingProps) => {
    const { t } = useTranslation();
    const [friends, setFriends] = useState<UserSummary[] | null>(null);
    const [saving, setSaving] = useState(false);
    const collaborators = collection.collaborators ?? [];
    const username = userStore.username as string | null;

    useEffect(() => {
      if (!isOwner || !username) return;
      let current = true;
      getFriends(username)
        .then((list) => current && setFriends(list ?? []))
        .catch(() => current && setFriends([]));
      return () => {
        current = false;
      };
    }, [isOwner, username]);

    const shareWith = async (userId: number) => {
      setSaving(true);
      await collectionStore.shareWith(collection.id, userId);
      setSaving(false);
    };

    const shared = new Set(collaborators.map((user) => user.id));
    const candidates = (friends ?? []).filter(
      (friend) => !shared.has(friend.id),
    );

    return (
      <section
        className="collectionSharing"
        aria-label={t("collections.collaborators")}
      >
        <div className="collectionSharing__title">
          <TeamOutlined /> {t("collections.collaborators")}
        </div>
        {!isOwner && collection.owner && (
          <div className="collectionSharing__hint">
            {t("collections.sharedBy", {
              name: displayName(collection.owner),
            })}
          </div>
        )}
        {collaborators.length === 0 ? (
          <div className="collectionSharing__hint">
            {t("collections.noCollaborators")}
          </div>
        ) : (
          <ul className="collectionSharing__list">
            {collaborators.map((user) => (
              <li className="collectionSharing__person" key={user.id}>
                <Link
                  to={profilePath(user.username)}
                  className="collectionSharing__personLink"
                >
                  <ProfileAvatar user={user} size={24} />
                  <span>{displayName(user)}</span>
                </Link>
                {isOwner && (
                  <button
                    type="button"
                    className="collectionSharing__remove"
                    aria-label={t("collections.removeCollaborator", {
                      name: displayName(user),
                    })}
                    title={t("collections.removeCollaborator", {
                      name: displayName(user),
                    })}
                    onClick={() =>
                      collectionStore.unshare(collection.id, user.id)
                    }
                  >
                    <CloseOutlined />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {isOwner && (
          <Select
            className="collectionSharing__picker"
            size="small"
            showSearch
            value={null}
            loading={friends === null || saving}
            disabled={saving}
            placeholder={t("collections.shareWithFriend")}
            aria-label={t("collections.shareWithFriend")}
            notFoundContent={t("collections.noFriendToShare")}
            optionFilterProp="label"
            options={candidates.map((friend) => ({
              value: friend.id,
              label: `${displayName(friend)} (${friend.username})`,
            }))}
            onChange={(userId: number) => shareWith(userId)}
          />
        )}
      </section>
    );
  },
);
