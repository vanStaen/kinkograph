import { apiRequest } from "../../helpers/api";

/** A user as shown on a profile, in a list or in an activity */
export interface UserSummary {
  id: number;
  username: string;
  firstname: string | null;
  lastname: string | null;
  avatarUrl: string | null;
}

/** How the viewer relates to the user of a profile, as to friendship */
export type FriendshipRelation = "none" | "friends" | "requested" | "incoming";

export interface ProfileData {
  user: UserSummary & {
    createdAt: string;
    /** The day of their last visit (YYYY-MM-DD), if they show it */
    lastOnline?: string | null;
  };
  isOwn: boolean;
  /** null when the profile is private for the viewer */
  counts: {
    following: number;
    followers: number;
    friends: number;
    pictures: number;
  } | null;
  /** null on one's own profile, and for guests */
  relation: {
    isFollowing: boolean;
    friendship: FriendshipRelation;
    /** Whether the user accepts a friend request from the viewer */
    canRequestFriendship?: boolean;
    /** The viewer blocked this user */
    isBlocked?: boolean;
  } | null;
  /** What the viewer may see (the privacy settings of the user) */
  visibility?: {
    profile: boolean;
    activity: boolean;
    following: boolean;
    favorites?: boolean;
    collections?: boolean;
  };
}

/** A collection a user shared, as shown on their profile */
export interface SharedCollection {
  uuid: string;
  title: string;
  desc: string | null;
  count: number;
}

export interface ProfilePicture {
  id: number;
  key: string;
  adult_content: boolean | null;
  createdAt: string;
  thumbUrl: string | null;
  /** Only on one's own pictures */
  tags?: string[];
}

export type ActivityItem =
  | { type: "friendship"; date: string; friend: UserSummary }
  | { type: "pictures"; date: string; pictures: ProfilePicture[] }
  // Pictures added to the favorites that day
  | { type: "favorites"; date: string; pictures: ProfilePicture[] };

export interface OwnPictures {
  pending: ProfilePicture[];
  online: ProfilePicture[];
  onlineTotal: number;
  /** The ones the user put offline */
  offline: ProfilePicture[];
}

const user = (username: string) => `/profiles/${encodeURIComponent(username)}`;

export const getProfile = (username: string) =>
  apiRequest<ProfileData>(user(username));

export const getActivity = (username: string) =>
  apiRequest<ActivityItem[]>(`${user(username)}/activity`);

export const getFollowing = (username: string) =>
  apiRequest<UserSummary[]>(`${user(username)}/following`);

export const getFriends = (username: string) =>
  apiRequest<UserSummary[]>(`${user(username)}/friends`);

export const getFavorites = (username: string) =>
  apiRequest<ProfilePicture[]>(`${user(username)}/favorites`);

export const getSharedCollections = (username: string) =>
  apiRequest<SharedCollection[]>(`${user(username)}/collections`);

export const block = (username: string) =>
  apiRequest<{ isBlocked: boolean }>(`${user(username)}/block`, {
    method: "POST",
  });

export const unblock = (username: string) =>
  apiRequest<{ isBlocked: boolean }>(`${user(username)}/block`, {
    method: "DELETE",
  });

/** The users one blocked */
export const getBlocked = () =>
  apiRequest<UserSummary[]>("/profiles/me/blocked");

export const follow = (username: string) =>
  apiRequest<{ isFollowing: boolean }>(`${user(username)}/follow`, {
    method: "POST",
  });

export const unfollow = (username: string) =>
  apiRequest<{ isFollowing: boolean }>(`${user(username)}/follow`, {
    method: "DELETE",
  });

/** Asks to be friends, or accepts the request of this user */
export const requestFriendship = (username: string) =>
  apiRequest<{ friendship: FriendshipRelation }>(
    `${user(username)}/friendship`,
    { method: "POST" },
  );

/** Cancels a request, declines one, or ends a friendship */
export const removeFriendship = (username: string) =>
  apiRequest<{ friendship: FriendshipRelation }>(
    `${user(username)}/friendship`,
    { method: "DELETE" },
  );

export const getOwnPictures = () =>
  apiRequest<OwnPictures>("/profiles/me/pictures");

export const deleteOwnPendingPicture = (id: number) =>
  apiRequest(`/profiles/me/pictures/${id}`, { method: "DELETE" });

/**
 * What one suggests for one of one's pictures waiting for moderation: its
 * tags (known tags only) and whether it is 18+. Answers them as saved.
 */
export const updateOwnPendingPicture = (
  id: number,
  changes: { tags: string[]; isAdult?: boolean },
) =>
  apiRequest<{ id: number; tags: string[]; adult_content?: boolean }>(
    `/profiles/me/pictures/${id}`,
    { method: "PUT", body: changes },
  );

/** Puts one of one's online pictures offline (it can't be undone) */
export const putPictureOffline = (id: number) =>
  apiRequest<{ id: number; offline: true }>(
    `/profiles/me/pictures/${id}/offline`,
    { method: "POST" },
  );

export const getFriendRequests = () =>
  apiRequest<UserSummary[]>("/profiles/me/requests");

export const uploadAvatar = (file: File) => {
  const body = new FormData();
  body.append("file", file);
  return apiRequest<{ avatarUrl: string | null }>("/profiles/me/avatar", {
    method: "POST",
    body,
  });
};

export const removeAvatar = () =>
  apiRequest<{ avatarUrl: null }>("/profiles/me/avatar", { method: "DELETE" });

/**
 * Uploads a picture: it waits for moderation. A picture already in
 * kinkograph is refused (409) when the settings ask for a warning, unless
 * `allowDuplicate`.
 */
export const uploadPicture = (file: File, { allowDuplicate = false } = {}) => {
  const body = new FormData();
  if (allowDuplicate) body.append("allowDuplicate", "true");
  body.append("file", file);
  return apiRequest("/pictures", { method: "POST", body });
};

/** "Firstname Lastname", or the username when there is no name */
export const displayName = (
  user: Pick<UserSummary, "username" | "firstname" | "lastname">,
): string =>
  [user.firstname, user.lastname]
    .map((name) => name?.trim())
    .filter(Boolean)
    .join(" ") || user.username;

export const initialsOf = (
  user: Pick<UserSummary, "username" | "firstname" | "lastname">,
): string => {
  const fromNames = [user.firstname, user.lastname]
    .map((name) => name?.trim()?.[0] ?? "")
    .join("");
  return (fromNames || user.username?.slice(0, 2) || "?").toUpperCase();
};

export const profilePath = (username: string) =>
  `/profile/${encodeURIComponent(username)}`;
