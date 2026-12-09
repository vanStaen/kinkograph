import React from "react";
import { Link } from "react-router-dom";

import { ProfileAvatar } from "./ProfileAvatar";
import { UserSummary, displayName, profilePath } from "./profileApi";

interface UserListProps {
  users: UserSummary[];
  empty: string;
  /** Buttons shown at the end of each row (e.g. accept a request) */
  actions?: (user: UserSummary) => React.ReactNode;
}

/** Users, each linking to their profile */
export const UserList: React.FC<UserListProps> = ({ users, empty, actions }) =>
  users.length === 0 ? (
    <p className="profile__empty">{empty}</p>
  ) : (
    <ul className="profile__userList">
      {users.map((user) => (
        <li key={user.id} className="profile__userRow">
          <Link className="profile__userLink" to={profilePath(user.username)}>
            <ProfileAvatar user={user} size={40} />
            <span className="profile__userNames">
              <span className="profile__userName">{displayName(user)}</span>
              <span className="profile__userHandle">@{user.username}</span>
            </span>
          </Link>
          {actions && (
            <span className="profile__userActions">{actions(user)}</span>
          )}
        </li>
      ))}
    </ul>
  );
