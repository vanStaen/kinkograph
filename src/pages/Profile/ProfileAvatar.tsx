import React from "react";
import { Avatar } from "antd";

import { UserSummary, initialsOf } from "./profileApi";

interface ProfileAvatarProps {
  user: Pick<UserSummary, "username" | "firstname" | "lastname" | "avatarUrl">;
  size?: number;
}

/** The avatar of a user, or their initials when they have none */
export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  user,
  size = 40,
}) => (
  <Avatar
    className="profile__avatar"
    size={size}
    src={user.avatarUrl ?? undefined}
    alt={user.username}
  >
    {initialsOf(user)}
  </Avatar>
);
