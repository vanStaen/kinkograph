import React from "react";
import { Avatar } from "antd";

import { AdminUserRow } from "./adminTypes";

// Only a link can be shown as is; anything else falls back to the initials
const avatarUrl = (avatar: string | null): string | undefined =>
  avatar && /^(https?:\/\/|data:image\/)/i.test(avatar) ? avatar : undefined;

export const initials = (
  user: Pick<AdminUserRow, "username" | "firstname" | "lastname">,
): string => {
  const fromNames = [user.firstname, user.lastname]
    .map((name) => name?.trim()?.[0] ?? "")
    .join("");
  return (fromNames || user.username?.slice(0, 2) || "?").toUpperCase();
};

interface UserAvatarProps {
  user: AdminUserRow;
  size?: number;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({ user, size = 32 }) => (
  <Avatar
    className="avatarWall__avatar"
    size={size}
    src={avatarUrl(user.avatar)}
    alt={user.username}
  >
    {initials(user)}
  </Avatar>
);
