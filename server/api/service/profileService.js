import { Op } from "sequelize";
import { v4 as uuid } from "uuid";

import { User } from "../../models/User.js";
import { Follow } from "../../models/Follow.js";
import {
  Friendship,
  FRIENDSHIP_ACCEPTED,
  FRIENDSHIP_PENDING,
} from "../../models/Friendship.js";
import { settingsService } from "./settingsService.js";
import { notificationService } from "./notificationService.js";
import {
  passesContentFilter,
  readProfilSettings,
} from "../../lib/userSettings.js";
import { parseTags, pictureService } from "./pictureService.js";
import { tagService } from "./tagService.js";
import {
  PARTICIPANT_TAGS,
  countParticipantTags,
} from "../../helpers/participants.js";
import { favoriteEventService } from "./favoriteEventService.js";
import {
  avatarUrlOf,
  createAvatarImage,
  ownAvatarKey,
} from "../../helpers/avatar.js";
import { picturePath } from "../../helpers/picturePath.js";
import { uploadFileToS3 } from "../../helpers/S3/uploadFileToS3.js";
import { deleteFileFromS3 } from "../../helpers/S3/deleteFileFromS3.js";
import { getUrlFromS3 } from "../../helpers/S3/getUrlFromS3.js";

export class ProfileError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "ProfileError";
    this.status = status;
  }
}

// What anyone may see of a user: never the email, the settings...
const SUMMARY_ATTRIBUTES = [
  "id",
  "username",
  "firstname",
  "lastname",
  "avatar",
];

// How much the profile pages show
export const ACTIVITY_LENGTH = 30;
const ACTIVITY_PICTURES = 90;
export const OWN_ONLINE_PICTURES = 120;

// How many tags a user may suggest for one of their pictures
export const MAX_TAGS_PER_PICTURE = 20;

// The relation of the viewer to the user of the profile
export const RELATION = {
  NONE: "none",
  FRIENDS: "friends",
  // The viewer asked, the user of the profile has not answered yet
  REQUESTED: "requested",
  // The user of the profile asked the viewer
  INCOMING: "incoming",
};

const sameId = (a, b) => String(a) === String(b);

/** A user as shown on a profile, in a list or in an activity */
export const summarizeUser = async (user) => ({
  id: user.id,
  username: user.username,
  firstname: user.firstname ?? null,
  lastname: user.lastname ?? null,
  avatarUrl: await avatarUrlOf(user),
});

/** The users of these ids (but the archived ones), in the order of the ids */
const summarizeUsers = async (ids) => {
  if (ids.length === 0) return [];
  const users = await User.findAll({
    attributes: SUMMARY_ATTRIBUTES,
    where: { id: { [Op.in]: ids }, archived: { [Op.not]: true } },
  });
  const byId = new Map(users.map((user) => [String(user.id), user]));
  return Promise.all(
    ids
      .map((id) => byId.get(String(id)))
      .filter(Boolean)
      .map(summarizeUser),
  );
};

/** The user of a profile: 404 when there is none, or it is archived */
const findProfileUser = async (username) => {
  if (typeof username !== "string" || username.length === 0) {
    throw new ProfileError("User not found", 404);
  }
  const user = await User.findOne({
    attributes: [
      ...SUMMARY_ATTRIBUTES,
      "archived",
      "createdAt",
      "profilSettings",
    ],
    where: { username },
  });
  if (!user || user.archived) {
    throw new ProfileError("User not found", 404);
  }
  return user;
};

/** The user one acts on (follow, friendship): never oneself */
const findOtherUser = async (viewerId, username) => {
  const user = await findProfileUser(username);
  if (sameId(user.id, viewerId)) {
    throw new ProfileError("You can't do this with your own profile", 400);
  }
  return user;
};

// The friendship of two users, whoever asked
const pairWhere = (a, b) => ({
  [Op.or]: [
    { requesterId: a, addresseeId: b },
    { requesterId: b, addresseeId: a },
  ],
});

const findFriendship = (a, b) => Friendship.findOne({ where: pairWhere(a, b) });

export const relationOf = (friendship, viewerId) => {
  if (!friendship) return RELATION.NONE;
  if (friendship.status === FRIENDSHIP_ACCEPTED) return RELATION.FRIENDS;
  return sameId(friendship.requesterId, viewerId)
    ? RELATION.REQUESTED
    : RELATION.INCOMING;
};

const friendsWhere = (userId) => ({
  status: FRIENDSHIP_ACCEPTED,
  [Op.or]: [{ requesterId: userId }, { addresseeId: userId }],
});

const otherSide = (friendship, userId) =>
  sameId(friendship.requesterId, userId)
    ? friendship.addresseeId
    : friendship.requesterId;

/**
 * Whether what a user opened to `level` (their privacy settings:
 * "everyone", "members", "friends" or "nobody") is visible to the viewer.
 * Members are users with an account: guests are not.
 */
export const isVisibleTo = (level, { isMember, isFriend }) =>
  level === "everyone" ||
  (level === "members" && isMember) ||
  (level === "friends" && isMember && isFriend);

/**
 * What the viewer may see of a user, as their privacy settings say: their
 * profile (counts, friends), activity and who they follow. Everything on
 * one's own profile.
 */
const accessOf = async (viewer, user) => {
  const isOwn = Boolean(viewer.isMember) && sameId(user.id, viewer.userId);
  const settings = readProfilSettings(user.profilSettings);
  const friendship =
    viewer.isMember && !isOwn
      ? await findFriendship(viewer.userId, user.id)
      : null;
  const who = {
    isMember: Boolean(viewer.isMember),
    isFriend: friendship?.status === FRIENDSHIP_ACCEPTED,
  };
  const profile = isOwn || isVisibleTo(settings.profileVisibility, who);
  return {
    isOwn,
    settings,
    friendship,
    profile,
    activity:
      isOwn || (profile && isVisibleTo(settings.activityVisibility, who)),
    following: isOwn || (profile && settings.showFollowing),
  };
};

const PRIVATE = {
  profile: "This profile is private",
  activity: "This activity is private",
  following: "Who this user follows is private",
};

const requireAccess = (access, part) => {
  if (!access[part]) {
    throw new ProfileError(PRIVATE[part], 403);
  }
};

/**
 * Whether the viewer may ask the user to be friends, as the user's
 * settings say: from everyone, from the people they follow, or nobody.
 */
const acceptsRequestFrom = async (settings, userId, viewerId) => {
  switch (settings.friendRequests) {
    case "everyone":
      return true;
    case "following":
      return Boolean(
        await Follow.findOne({
          where: { followerId: userId, followingId: viewerId },
        }),
      );
    default:
      return false;
  }
};

const signThumbnail = async (picture) => {
  try {
    return await getUrlFromS3(picturePath(picture, "_t"), "photos");
  } catch (err) {
    console.error(err?.message ?? err);
    return null;
  }
};

const withThumbnail = async (picture) => ({
  id: picture.id,
  key: picture.key,
  adult_content: picture.adult_content ?? null,
  createdAt: picture.createdAt,
  thumbUrl: await signThumbnail(picture),
});

// One's own pictures also come with their tags
const withTags = async (picture) => ({
  ...(await withThumbnail(picture)),
  tags: parseTags(picture.tags),
});

/**
 * The tags picked by a user, as stored in the list of tags: only known
 * tags (case ignored), without empty or duplicate ones. Throws a 400 when
 * it is not a list of strings, when a tag is unknown, or when there are
 * too many.
 */
export const knownTagsOf = async (tags) => {
  if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === "string")) {
    throw new ProfileError("Invalid list of tags", 400);
  }
  const wanted = [
    ...new Set(tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean)),
  ];
  if (wanted.length > MAX_TAGS_PER_PICTURE) {
    throw new ProfileError(
      `A picture can have at most ${MAX_TAGS_PER_PICTURE} tags`,
      400,
    );
  }
  if (wanted.length === 0) return [];
  // The participants tags are always known, as spelled in their list
  const known = new Map(
    [
      ...(await tagService.getTags()).map(({ tag }) => tag),
      ...PARTICIPANT_TAGS,
    ].map((tag) => [tag.toLowerCase(), tag]),
  );
  const unknown = wanted.filter((tag) => !known.has(tag));
  if (unknown.length > 0) {
    throw new ProfileError(`Unknown tag(s): ${unknown.join(", ")}`, 400);
  }
  return wanted.map((tag) => known.get(tag));
};

const dayOf = (date) => new Date(date).toISOString().slice(0, 10);

/**
 * The pictures of these favorite events that are online (no 18+ for a
 * guest), dated by when they were favorited, newest first.
 */
const favoritedPictures = async (events, viewer, contentFilter = null) => {
  if (events.length === 0) return [];
  const pictures = (
    await pictureService.getOnlinePicturesByIds(
      events.map((event) => event.pictureId),
      { includeAdult: viewer.isMember },
    )
  ).filter((picture) => passesContentFilter(picture, contentFilter));
  const byId = new Map(
    pictures.map((picture) => [String(picture.id), picture]),
  );
  return Promise.all(
    events
      .filter((event) => byId.has(String(event.pictureId)))
      .map(async (event) => ({
        ...(await withThumbnail(byId.get(String(event.pictureId)))),
        date: event.createdAt,
      })),
  );
};

// Items of the given type, one per day: { type, date (the latest), pictures }
const groupByDay = (type, pictures) => {
  const days = new Map();
  pictures.forEach((picture) => {
    const day = dayOf(picture.date);
    if (!days.has(day)) {
      days.set(day, { type, date: picture.date, pictures: [] });
    }
    const group = days.get(day);
    const { date, ...rest } = picture;
    group.pictures.push(rest);
    if (new Date(date) > new Date(group.date)) {
      group.date = date;
    }
  });
  return [...days.values()];
};

/**
 * The activity of a user, newest first: their new friendships, the pictures
 * they uploaded that are online, and the pictures they added to their
 * favorites (the last two grouped by day). `pictures` are dated by their
 * upload (`createdAt`), `favorites` by `date`, when they were favorited.
 */
export const buildActivity = (
  { friendships = [], pictures = [], favorites = [] },
  length = ACTIVITY_LENGTH,
) => {
  const items = [
    ...friendships.map(({ date, friend }) => ({
      type: "friendship",
      date,
      friend,
    })),
    ...groupByDay(
      "pictures",
      pictures.map((picture) => ({ ...picture, date: picture.createdAt })),
    ),
    ...groupByDay("favorites", favorites),
  ];
  return items
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, length);
};

export const profileService = {
  /**
   * A profile as the viewer sees it: the user (names, avatar), counts, and
   * the relation of the viewer to them. `viewer`: { userId, isMember }.
   * Collections are private: never on a profile.
   */
  async getProfile(viewer, username) {
    const user = await findProfileUser(username);
    const access = await accessOf(viewer, user);
    const { isOwn } = access;

    let counts = null;
    if (access.profile) {
      const [following, followers, friends, pictures] = await Promise.all([
        Follow.count({ where: { followerId: user.id } }),
        Follow.count({ where: { followingId: user.id } }),
        Friendship.count({ where: friendsWhere(user.id) }),
        pictureService.countPicturesOfUser(user.id, {
          online: true,
          includeAdult: viewer.isMember,
        }),
      ]);
      counts = { following, followers, friends, pictures };
    }

    let relation = null;
    if (viewer.isMember && !isOwn) {
      const follow = await Follow.findOne({
        where: { followerId: viewer.userId, followingId: user.id },
      });
      const friendship = relationOf(access.friendship, viewer.userId);
      relation = {
        isFollowing: Boolean(follow),
        friendship,
        // A new request (answering theirs is always possible)
        canRequestFriendship:
          friendship !== RELATION.NONE ||
          (await acceptsRequestFrom(access.settings, user.id, viewer.userId)),
      };
    }

    return {
      user: { ...(await summarizeUser(user)), createdAt: user.createdAt },
      isOwn,
      // Null when the profile is private for the viewer
      counts,
      relation,
      // What the viewer may open (the privacy settings of the user)
      visibility: {
        profile: access.profile,
        activity: access.activity,
        following: access.following,
      },
    };
  },

  /** The activity of a user (see buildActivity). No 18+ picture for guests */
  // What the user chose to show of their activity, without the pictures
  // the settings of the viewer leave out (muted tags, 18+ hidden)
  async getActivity(viewer, username) {
    const user = await findProfileUser(username);
    const access = await accessOf(viewer, user);
    requireAccess(access, "activity");
    const shows = (setting) => access.isOwn || access.settings[setting];
    const none = Promise.resolve([]);
    const [friendships, allPictures, favoriteEvents, contentFilter] =
      await Promise.all([
        shows("activityFriendships")
          ? Friendship.findAll({
              where: friendsWhere(user.id),
              order: [["acceptedAt", "DESC"]],
              limit: ACTIVITY_LENGTH,
            })
          : none,
        shows("activityUploads")
          ? pictureService.getPicturesOfUser(user.id, {
              online: true,
              includeAdult: viewer.isMember,
              limit: ACTIVITY_PICTURES,
            })
          : none,
        shows("activityFavorites")
          ? favoriteEventService.getLatest(user.id, ACTIVITY_PICTURES)
          : none,
        viewer.isMember
          ? settingsService.contentFilterOf(viewer.userId)
          : Promise.resolve(null),
      ]);
    const pictures = allPictures.filter((picture) =>
      passesContentFilter(picture, contentFilter),
    );
    const favorites = await favoritedPictures(
      favoriteEvents,
      viewer,
      contentFilter,
    );
    const friends = await summarizeUsers(
      friendships.map((friendship) => otherSide(friendship, user.id)),
    );
    const friendById = new Map(friends.map((f) => [String(f.id), f]));
    const friendshipItems = friendships
      .map((friendship) => ({
        date: friendship.acceptedAt ?? friendship.updatedAt,
        friend: friendById.get(String(otherSide(friendship, user.id))),
      }))
      .filter((item) => item.friend);
    return buildActivity({
      friendships: friendshipItems,
      pictures: await Promise.all(pictures.map(withThumbnail)),
      favorites,
    });
  },

  /** Who a user follows, the latest first (if they show it) */
  async getFollowing(viewer, username) {
    const user = await findProfileUser(username);
    requireAccess(await accessOf(viewer, user), "following");
    const follows = await Follow.findAll({
      where: { followerId: user.id },
      order: [["createdAt", "DESC"]],
    });
    return summarizeUsers(follows.map((follow) => follow.followingId));
  },

  /** The friends of a user, the latest first (if their profile is open) */
  async getFriends(viewer, username) {
    const user = await findProfileUser(username);
    requireAccess(await accessOf(viewer, user), "profile");
    const friendships = await Friendship.findAll({
      where: friendsWhere(user.id),
      order: [["acceptedAt", "DESC"]],
    });
    return summarizeUsers(
      friendships.map((friendship) => otherSide(friendship, user.id)),
    );
  },

  /** The friendship requests a user has not answered yet, the latest first */
  async getFriendRequests(userId) {
    const requests = await Friendship.findAll({
      where: { addresseeId: userId, status: FRIENDSHIP_PENDING },
      order: [["createdAt", "DESC"]],
    });
    return summarizeUsers(requests.map((request) => request.requesterId));
  },

  /**
   * The pictures a user uploaded: the ones waiting for moderation, the
   * latest ones online (with the total of them), and the latest ones the
   * user put offline.
   */
  async getOwnPictures(userId) {
    const [pending, online, onlineTotal, offline] = await Promise.all([
      pictureService.getPicturesOfUser(userId, { online: false }),
      pictureService.getPicturesOfUser(userId, {
        online: true,
        limit: OWN_ONLINE_PICTURES,
      }),
      pictureService.countPicturesOfUser(userId, { online: true }),
      pictureService.getPicturesOfUser(userId, {
        offline: true,
        limit: OWN_ONLINE_PICTURES,
      }),
    ]);
    return {
      pending: await Promise.all(pending.map(withTags)),
      online: await Promise.all(online.map(withTags)),
      onlineTotal,
      offline: await Promise.all(offline.map(withTags)),
    };
  },

  async deleteOwnPendingPicture(userId, pictureId) {
    if (!Number.isInteger(pictureId) || pictureId <= 0) {
      throw new ProfileError("Invalid picture id", 400);
    }
    const deleted = await pictureService.deletePendingPictureOf(
      userId,
      pictureId,
    );
    if (!deleted) {
      throw new ProfileError("No such picture waiting for moderation", 404);
    }
    return { id: pictureId, deleted: true };
  },

  /**
   * What the user suggests for one of their pictures waiting for
   * moderation: its tags, picked among the known tags, with exactly one
   * participants tag (MF, MFF...), and whether it is 18+ (optional). Once online, a picture can't be changed by its uploader
   * any more.
   */
  async updateOwnPendingPicture(userId, pictureId, { tags, isAdult } = {}) {
    if (!Number.isInteger(pictureId) || pictureId <= 0) {
      throw new ProfileError("Invalid picture id", 400);
    }
    if (isAdult !== undefined && typeof isAdult !== "boolean") {
      throw new ProfileError("Invalid adult flag", 400);
    }
    const known = await knownTagsOf(tags);
    if (countParticipantTags(known) !== 1) {
      throw new ProfileError(
        `Pick exactly one of the participants tags (${PARTICIPANT_TAGS.join(", ")})`,
        400,
      );
    }
    const saved = await pictureService.updatePendingPictureOfUser(
      userId,
      pictureId,
      { tags: known, isAdult },
    );
    if (!saved) {
      throw new ProfileError("No such picture waiting for moderation", 404);
    }
    return {
      id: pictureId,
      tags: known,
      ...(isAdult === undefined ? {} : { adult_content: isAdult }),
    };
  },

  /** The user puts one of their online pictures offline, for good */
  async putOwnPictureOffline(userId, pictureId) {
    if (!Number.isInteger(pictureId) || pictureId <= 0) {
      throw new ProfileError("Invalid picture id", 400);
    }
    const done = await pictureService.putPictureOfUserOffline(
      userId,
      pictureId,
    );
    if (!done) {
      throw new ProfileError("No such picture online", 404);
    }
    return { id: pictureId, offline: true };
  },

  async follow(viewerId, username) {
    const user = await findOtherUser(viewerId, username);
    const result = await Follow.findOrCreate({
      where: { followerId: viewerId, followingId: user.id },
    });
    if (Array.isArray(result) && result[1]) {
      // Not awaited: the email never delays (nor fails) the follow
      notificationService.newFollower(user.id, viewerId);
    }
    return { isFollowing: true };
  },

  async unfollow(viewerId, username) {
    const user = await findOtherUser(viewerId, username);
    await Follow.destroy({
      where: { followerId: viewerId, followingId: user.id },
    });
    return { isFollowing: false };
  },

  /**
   * Asks the user to be friends, or accepts when they asked first. Asking
   * again changes nothing. Returns the relation afterwards.
   */
  async requestFriendship(viewerId, username) {
    const user = await findOtherUser(viewerId, username);
    const friendship = await findFriendship(viewerId, user.id);
    if (!friendship) {
      const settings = readProfilSettings(user.profilSettings);
      if (!(await acceptsRequestFrom(settings, user.id, viewerId))) {
        throw new ProfileError(
          `${user.username} doesn't accept friend requests`,
          403,
        );
      }
      const created = await Friendship.create({
        requesterId: viewerId,
        addresseeId: user.id,
        status: FRIENDSHIP_PENDING,
      });
      notificationService.friendRequest(user.id, viewerId);
      return { friendship: relationOf(created, viewerId) };
    }
    if (
      friendship.status === FRIENDSHIP_PENDING &&
      sameId(friendship.addresseeId, viewerId)
    ) {
      friendship.status = FRIENDSHIP_ACCEPTED;
      friendship.acceptedAt = new Date();
      await friendship.save();
    }
    return { friendship: relationOf(friendship, viewerId) };
  },

  /** Cancels a request, declines one, or ends a friendship */
  async removeFriendship(viewerId, username) {
    const user = await findOtherUser(viewerId, username);
    await Friendship.destroy({ where: pairWhere(viewerId, user.id) });
    return { friendship: RELATION.NONE };
  },

  /**
   * Sets the avatar of a user: the image, cropped to a square, in their
   * folder of the users bucket. The previous avatar file is deleted.
   */
  async setAvatar(userId, file) {
    let image;
    try {
      image = await createAvatarImage(file.buffer);
    } catch {
      throw new ProfileError("This file can't be read as a picture", 400);
    }
    const user = await User.findByPk(userId, { attributes: ["id", "avatar"] });
    if (!user) {
      throw new ProfileError("User not found", 404);
    }
    const name = `avatar_${uuid()}.jpg`;
    await uploadFileToS3(name, image, "users", userId);
    const avatar = `${userId}/${name}`;
    await User.update({ avatar }, { where: { id: userId } });
    await deleteOldAvatar(user);
    return { avatarUrl: await avatarUrlOf({ id: userId, avatar }) };
  },

  async removeAvatar(userId) {
    const user = await User.findByPk(userId, { attributes: ["id", "avatar"] });
    if (!user) {
      throw new ProfileError("User not found", 404);
    }
    await User.update({ avatar: null }, { where: { id: userId } });
    await deleteOldAvatar(user);
    return { avatarUrl: null };
  },
};

// The file goes once the account points to the new one: a failure leaves an
// orphan file behind, never a broken avatar.
const deleteOldAvatar = async (user) => {
  const key = ownAvatarKey(user);
  if (!key) return;
  try {
    await deleteFileFromS3(key, "users");
  } catch (err) {
    console.error(
      `Could not delete the old avatar of the user #${user.id}:`,
      err?.message ?? err,
    );
  }
};
