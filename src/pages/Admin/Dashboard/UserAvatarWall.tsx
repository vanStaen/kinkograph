import React, { useState } from "react";
import { Tooltip } from "antd";

import { AdminUserRow } from "./adminTypes";
import { UserAvatar } from "./UserAvatar";

interface UserAvatarWallProps {
  users: AdminUserRow[];
}

/**
 * The avatar (or initials) of every user. Archived accounts are hidden,
 * unless asked for with the discreet toggle at the end; they are faded.
 */
export const UserAvatarWall: React.FC<UserAvatarWallProps> = ({ users }) => {
  const [showArchived, setShowArchived] = useState(false);
  const archivedCount = users.filter((u) => u.archived).length;
  // Oldest accounts first
  const shown = users
    .filter((u) => showArchived || !u.archived)
    .sort((a, b) => a.id - b.id);

  return (
    <>
      {shown.length === 0 ? (
        <p className="avatarWall__empty">No users yet</p>
      ) : (
        <ul className="avatarWall" aria-label="Every user">
          {shown.map((user) => (
            <li
              key={user.id}
              className={
                user.archived ? "avatarWall__user--archived" : undefined
              }
              data-testid={`avatar-${user.id}`}
            >
              <Tooltip
                title={
                  user.archived ? `${user.username} (archived)` : user.username
                }
              >
                <span>
                  <UserAvatar user={user} size={44} />
                </span>
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
      {archivedCount > 0 && (
        <button
          type="button"
          className="dashboard__discreetToggle"
          onClick={() => setShowArchived((show) => !show)}
          aria-pressed={showArchived}
        >
          {showArchived ? "hide archived" : `+ ${archivedCount} archived`}
        </button>
      )}
    </>
  );
};
