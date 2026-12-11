import React from "react";
import { observer } from "mobx-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TeamOutlined } from "@ant-design/icons";

import type { CollectionData } from "../../store/collectionStore";
import { displayName, profilePath } from "../../pages/Profile/profileApi";
import { ProfileAvatar } from "../../pages/Profile/ProfileAvatar";

interface CollectionSharingProps {
  collection: CollectionData;
  isOwner: boolean;
  /** Opens the share modal (its owner only) */
  onManage?: () => void;
}

/**
 * Who a collection is shared with, under its toolbar: who owns it (for the
 * people it is shared with), and the people it is shared with. Nothing for
 * the owner of a collection shared with nobody.
 */
export const CollectionSharing = observer(
  ({ collection, isOwner, onManage }: CollectionSharingProps) => {
    const { t } = useTranslation();
    const collaborators = collection.collaborators ?? [];
    if (isOwner && collaborators.length === 0) return null;

    return (
      <section
        className="collectionSharing"
        aria-label={t("collections.collaborators")}
      >
        {!isOwner && collection.owner && (
          <div className="collectionSharing__hint">
            {t("collections.sharedBy", {
              name: displayName(collection.owner),
            })}
          </div>
        )}
        {collaborators.length > 0 && (
          <div className="collectionSharing__row">
            <span className="collectionSharing__title">
              <TeamOutlined /> {t("collections.collaborators")}
            </span>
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
                </li>
              ))}
            </ul>
            {isOwner && onManage && (
              <button
                type="button"
                className="collectionSharing__manage"
                onClick={onManage}
              >
                {t("collections.manageSharing")}
              </button>
            )}
          </div>
        )}
      </section>
    );
  },
);
