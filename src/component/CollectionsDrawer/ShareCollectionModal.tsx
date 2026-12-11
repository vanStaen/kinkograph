import React, { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import { Button, Modal, Select, Spin, Tag } from "antd";
import { CloseOutlined } from "@ant-design/icons";

import { collectionStore } from "../../store/collectionStore";
import type { CollectionData } from "../../store/collectionStore";
import { searchUsersToShareWith } from "../../store/calls/collectionSharing";
import { UserSummary, displayName } from "../../pages/Profile/profileApi";
import { ProfileAvatar } from "../../pages/Profile/ProfileAvatar";

// The shortest search, as on the server
export const USER_SEARCH_MIN_LENGTH = 2;
// How long the user stops typing before the search is sent
export const USER_SEARCH_DELAY_MS = 250;

interface ShareCollectionModalProps {
  collection: CollectionData;
  open: boolean;
  onClose: () => void;
}

/**
 * Who a collection is shared with, for its owner: they look for any user
 * by their username or name and invite them (pending until they accept),
 * stop sharing it, or cancel an invitation.
 */
export const ShareCollectionModal = observer(
  ({ collection, open, onClose }: ShareCollectionModalProps) => {
    const { t } = useTranslation();
    const [search, setSearch] = useState("");
    const [results, setResults] = useState<UserSummary[]>([]);
    const [searching, setSearching] = useState(false);
    const [saving, setSaving] = useState(false);
    const collaborators = collection.collaborators ?? [];
    const pending = collection.pending ?? [];
    // The ones it is shared with, then the ones invited
    const people = [
      ...collaborators.map((user) => ({ user, isPending: false })),
      ...pending.map((user) => ({ user, isPending: true })),
    ];

    // Searched once the user stops typing; an older answer is dropped
    useEffect(() => {
      const text = search.trim();
      if (text.length < USER_SEARCH_MIN_LENGTH) {
        setResults([]);
        setSearching(false);
        return;
      }
      let current = true;
      setSearching(true);
      const timer = setTimeout(() => {
        searchUsersToShareWith(text)
          .then((users) => current && setResults(users ?? []))
          .catch(() => current && setResults([]))
          .finally(() => current && setSearching(false));
      }, USER_SEARCH_DELAY_MS);
      return () => {
        current = false;
        clearTimeout(timer);
      };
    }, [search]);

    const shareWith = async (userId: number) => {
      setSaving(true);
      if (await collectionStore.shareWith(collection.id, userId)) {
        setSearch("");
      }
      setSaving(false);
    };

    const shared = new Set(people.map(({ user }) => user.id));
    const candidates = results.filter((user) => !shared.has(user.id));
    const tooShort = search.trim().length < USER_SEARCH_MIN_LENGTH;

    return (
      <Modal
        open={open}
        title={t("collections.shareTitle", { title: collection.title })}
        onCancel={onClose}
        footer={
          <Button type="primary" onClick={onClose}>
            {t("collections.done")}
          </Button>
        }
        destroyOnHidden
      >
        <p className="collectionShare__help">{t("collections.shareHelp")}</p>
        <Select
          className="collectionShare__search"
          showSearch
          filterOption={false}
          value={null}
          searchValue={search}
          onSearch={setSearch}
          onChange={(userId: number) => shareWith(userId)}
          disabled={saving}
          loading={searching || saving}
          placeholder={t("collections.searchUser")}
          aria-label={t("collections.searchUser")}
          notFoundContent={
            searching ? (
              <Spin size="small" />
            ) : tooShort ? (
              t("collections.searchUserHint")
            ) : (
              t("collections.noUserFound")
            )
          }
          options={candidates.map((user) => ({
            value: user.id,
            label: (
              <span className="collectionShare__option">
                <ProfileAvatar user={user} size={22} />
                <span>{displayName(user)}</span>
                <span className="collectionShare__username">
                  @{user.username}
                </span>
              </span>
            ),
          }))}
        />

        <div className="collectionShare__listTitle">
          {t("collections.collaborators")}
        </div>
        {people.length === 0 ? (
          <div className="collectionShare__empty">
            {t("collections.noCollaborators")}
          </div>
        ) : (
          <ul className="collectionShare__list">
            {people.map(({ user, isPending }) => (
              <li className="collectionShare__person" key={user.id}>
                <ProfileAvatar user={user} size={28} />
                <span className="collectionShare__name">
                  {displayName(user)}
                  <span className="collectionShare__username">
                    @{user.username}
                  </span>
                </span>
                {isPending && (
                  <Tag className="collectionShare__pending">
                    {t("collections.pending")}
                  </Tag>
                )}
                <button
                  type="button"
                  className="collectionShare__remove"
                  aria-label={t(
                    isPending
                      ? "collections.cancelInvitation"
                      : "collections.removeCollaborator",
                    { name: displayName(user) },
                  )}
                  title={t(
                    isPending
                      ? "collections.cancelInvitation"
                      : "collections.removeCollaborator",
                    { name: displayName(user) },
                  )}
                  onClick={() =>
                    collectionStore.unshare(collection.id, user.id)
                  }
                >
                  <CloseOutlined />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    );
  },
);
