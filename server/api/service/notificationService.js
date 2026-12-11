import { Op } from "sequelize";

import { User } from "../../models/User.js";
import { Follow } from "../../models/Follow.js";
import { Picture } from "../../models/Picture.js";
import { Notification } from "../../models/Notification.js";
import { MAIN_DOMAIN } from "../../lib/emailTemplates.js";
import {
  passesContentFilter,
  contentFilterOf,
  inAppSettingOf,
  readEmailSettings,
  readProfilSettings,
} from "../../lib/userSettings.js";
import { mailService } from "./mailService.js";

// The emails a user asked for in their settings (see lib/userSettings.js),
// and the notifications shown in the app (the bell), each kind with its own
// setting. Emails are only sent to an account with a verified email that is
// not archived. A failure is logged, never thrown: a notification must not
// fail what triggered it (a follow, a moderation...).

// How long a notification of the app is kept
export const NOTIFICATION_MAX_AGE_DAYS = 90;

// The moderation of many pictures in a row makes one email, not one per
// picture: what happens to a user is gathered for this long, then sent.
export const BATCH_DELAY_MS = 5 * 60 * 1000;

const RECIPIENT_ATTRIBUTES = [
  "id",
  "username",
  "email",
  "verifiedEmail",
  "archived",
  "emailSettings",
  "profilSettings",
];

const canReceive = (user) =>
  Boolean(user?.email) && user.verifiedEmail === true && !user.archived;

const displayName = (user) =>
  [user.firstname, user.lastname].filter(Boolean).join(" ") || user.username;

const profileLink = (username) =>
  `https://${MAIN_DOMAIN}/profile/${encodeURIComponent(username)}`;

const plural = (count, word) => `${count} ${word}${count > 1 ? "s" : ""}`;

const logError = (what) => (err) =>
  console.error(`Could not send the ${what} email:`, err?.message ?? err);

const senderOf = (userId) =>
  User.findOne({
    attributes: ["id", "username", "firstname", "lastname"],
    where: { id: userId },
  });

/** The user if they can receive the email `setting` and want it */
const recipientFor = async (userId, setting) => {
  const user = await User.findOne({
    attributes: RECIPIENT_ATTRIBUTES,
    where: { id: userId },
  });
  if (!canReceive(user)) return null;
  // A switch, or a choice of when ("never" is no)
  const wanted = readEmailSettings(user.emailSettings)[setting];
  return wanted && wanted !== "never" ? user : null;
};

/**
 * Shows a notification in the app of a user, if they want this kind
 * (`notify<Kind>` in their settings). `data` says who or how many.
 */
const notifyInApp = async (userId, kind, data = {}) => {
  try {
    const user = await User.findOne({
      attributes: ["id", "archived", "profilSettings"],
      where: { id: userId },
    });
    if (!user || user.archived) return false;
    if (!readProfilSettings(user.profilSettings)[inAppSettingOf(kind)]) {
      return false;
    }
    await Notification.create({ userId, kind, data: JSON.stringify(data) });
    // The old ones go
    await Notification.destroy({
      where: {
        userId,
        createdAt: {
          [Op.lt]: new Date(
            Date.now() - NOTIFICATION_MAX_AGE_DAYS * 24 * 60 * 60 * 1000,
          ),
        },
      },
    });
    return true;
  } catch (err) {
    console.error(
      `Could not save the ${kind} notification:`,
      err?.message ?? err,
    );
    return false;
  }
};

// What is waiting to be sent, by user id
const moderationBatches = new Map();
const uploadBatches = new Map();
// How many of their pictures were added to favorites, by uploader id
const favoritedBatches = new Map();
let timer = null;

const scheduleFlush = () => {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    notificationService.flush().catch(logError("grouped"));
  }, BATCH_DELAY_MS);
  // Never keeps the process (or a test) alive
  timer.unref?.();
};

export const notificationService = {
  /** Shows a notification in the app (see notifyInApp) */
  notifyInApp,

  /** `requesterId` asked `addresseeId` to be friends */
  async friendRequest(addresseeId, requesterId) {
    try {
      const requester = await senderOf(requesterId);
      if (!requester) return false;
      await notifyInApp(addresseeId, "friendRequest", {
        username: requester.username,
      });
      const user = await recipientFor(addresseeId, "friendRequest");
      if (!user) return false;
      return await mailService.send(user.email, "friendRequest", {
        username: user.username,
        from: displayName(requester),
        link: profileLink(requester.username),
      });
    } catch (err) {
      logError("friend request")(err);
      return false;
    }
  },

  /** `ownerId` invited `userId` to their collection `title` */
  async collectionInvite(userId, ownerId, title) {
    try {
      const owner = await senderOf(ownerId);
      if (!owner) return false;
      await notifyInApp(userId, "collectionInvite", {
        username: owner.username,
        title,
      });
      const user = await recipientFor(userId, "collectionInvite");
      if (!user) return false;
      return await mailService.send(user.email, "collectionInvite", {
        username: user.username,
        from: displayName(owner),
        title,
        link: `https://${MAIN_DOMAIN}/my-collections`,
      });
    } catch (err) {
      logError("collection invitation")(err);
      return false;
    }
  },

  /** `followerId` started following `followedId` */
  async newFollower(followedId, followerId) {
    try {
      const follower = await senderOf(followerId);
      if (!follower) return false;
      await notifyInApp(followedId, "newFollower", {
        username: follower.username,
      });
      const user = await recipientFor(followedId, "newFollower");
      if (!user) return false;
      return await mailService.send(user.email, "newFollower", {
        username: user.username,
        from: displayName(follower),
        link: profileLink(follower.username),
      });
    } catch (err) {
      logError("new follower")(err);
      return false;
    }
  },

  /**
   * A moderator decided on a picture uploaded by `picture.userId`:
   * `online` (it is in the gallery now) or refused. The uploader, and
   * their followers for a picture put online, get it in the next email.
   */
  pictureReviewed(picture, online) {
    if (!picture?.userId) return;
    const batch = moderationBatches.get(picture.userId) ?? {
      online: 0,
      refused: 0,
    };
    batch[online ? "online" : "refused"] += 1;
    moderationBatches.set(picture.userId, batch);
    if (online) {
      const pictures = uploadBatches.get(picture.userId) ?? [];
      pictures.push({
        id: picture.id,
        tags: picture.tags,
        adult_content: picture.adult_content,
      });
      uploadBatches.set(picture.userId, pictures);
    }
    scheduleFlush();
  },

  /**
   * `userId` added these pictures to their favorites: their uploaders are
   * told in the next grouped email (when they want it at once) and in the
   * app. One's own pictures don't count.
   */
  async picturesFavorited(userId, pictureIds) {
    if (!Array.isArray(pictureIds) || pictureIds.length === 0) return;
    try {
      const pictures = await Picture.findAll({
        attributes: ["id", "userId"],
        where: {
          id: { [Op.in]: pictureIds },
          userId: { [Op.ne]: null },
          tags_missing: false,
        },
      });
      pictures
        .filter((picture) => String(picture.userId) !== String(userId))
        .forEach((picture) => {
          favoritedBatches.set(
            picture.userId,
            (favoritedBatches.get(picture.userId) ?? 0) + 1,
          );
        });
      if (favoritedBatches.size > 0) scheduleFlush();
    } catch (err) {
      logError("favorites")(err);
    }
  },

  /** The team answered the member `userId` (their inbox) */
  async contactReply(userId) {
    await notifyInApp(userId, "contactReply");
  },

  /** Sends the grouped emails now (see BATCH_DELAY_MS) */
  async flush() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    const moderation = [...moderationBatches.entries()];
    const uploads = [...uploadBatches.entries()];
    const favorited = [...favoritedBatches.entries()];
    moderationBatches.clear();
    uploadBatches.clear();
    favoritedBatches.clear();
    await Promise.all(
      moderation.map(([userId, batch]) =>
        sendModeration(userId, batch).catch(logError("moderation")),
      ),
    );
    await sendFollowingUploads(uploads).catch(logError("new pictures"));
    await Promise.all(
      favorited.map(([userId, count]) =>
        sendFavorited(userId, count).catch(logError("favorites")),
      ),
    );
  },
};

const favoritedSummary = (count) =>
  count > 1
    ? `${count} of your pictures were added to favorites.`
    : "One of your pictures was added to favorites.";

/** Pictures of the user were added to favorites: in the app, and by email */
const sendFavorited = async (userId, count) => {
  await notifyInApp(userId, "favorited", { count });
  const user = await recipientFor(userId, "favorited");
  if (!user) return false;
  if (readEmailSettings(user.emailSettings).favorited !== "instant") {
    return false;
  }
  return mailService.send(user.email, "picturesFavorited", {
    username: user.username,
    summary: favoritedSummary(count),
    link: `https://${MAIN_DOMAIN}/profile?tab=pictures`,
  });
};

export { favoritedSummary };

const sendModeration = async (userId, { online, refused }) => {
  await notifyInApp(userId, "moderation", { online, refused });
  const user = await recipientFor(userId, "moderation");
  if (!user) return false;
  const summary = [
    online > 0 &&
      `${plural(online, "picture")} ${online > 1 ? "were" : "was"} put online.`,
    refused > 0 &&
      `${plural(refused, "picture")} ${refused > 1 ? "were" : "was"} refused.`,
  ]
    .filter(Boolean)
    .join(" ");
  return mailService.send(user.email, "picturesReviewed", {
    username: user.username,
    summary,
    link: `https://${MAIN_DOMAIN}/profile?tab=pictures`,
  });
};

/**
 * To each follower who wants it: who they follow put how many pictures
 * online, without the pictures their content settings leave out.
 */
const sendFollowingUploads = async (uploads) => {
  if (uploads.length === 0) return;
  const uploaderIds = uploads.map(([userId]) => userId);
  const [follows, uploaders] = await Promise.all([
    Follow.findAll({ where: { followingId: { [Op.in]: uploaderIds } } }),
    User.findAll({
      attributes: ["id", "username", "archived"],
      where: { id: { [Op.in]: uploaderIds } },
    }),
  ]);
  const uploaderById = new Map(uploaders.map((u) => [String(u.id), u]));
  const followedBy = new Map();
  follows.forEach((follow) => {
    const list = followedBy.get(String(follow.followerId)) ?? [];
    list.push(String(follow.followingId));
    followedBy.set(String(follow.followerId), list);
  });
  const picturesOf = new Map(uploads.map(([id, p]) => [String(id), p]));

  await Promise.all(
    [...followedBy.entries()].map(async ([followerId, followedIds]) => {
      const user = await User.findOne({
        attributes: RECIPIENT_ATTRIBUTES,
        where: { id: followerId },
      });
      if (!user || user.archived) return;
      const filter = contentFilterOf(user.profilSettings);
      const parts = followedIds
        .map((id) => {
          const uploader = uploaderById.get(id);
          if (!uploader || uploader.archived) return null;
          const count = (picturesOf.get(id) ?? []).filter((picture) =>
            passesContentFilter(picture, filter),
          ).length;
          return count > 0
            ? `${uploader.username}: ${plural(count, "picture")}`
            : null;
        })
        .filter(Boolean);
      if (parts.length === 0) return;
      await notifyInApp(user.id, "followingUploads", {
        summary: parts.join(", "),
      });
      if (
        !canReceive(user) ||
        !readEmailSettings(user.emailSettings).followingUploads
      ) {
        return;
      }
      await mailService
        .send(user.email, "followingUploads", {
          username: user.username,
          summary: parts.join(", "),
          link: `https://${MAIN_DOMAIN}`,
        })
        .catch(logError("new pictures"));
    }),
  );
};
