import { Op } from "sequelize";

import { User } from "../../models/User.js";
import { Follow } from "../../models/Follow.js";
import { MAIN_DOMAIN } from "../../lib/emailTemplates.js";
import {
  passesContentFilter,
  contentFilterOf,
  readEmailSettings,
} from "../../lib/userSettings.js";
import { mailService } from "./mailService.js";

// The emails a user asked for in their settings (see lib/userSettings.js).
// They are only sent to an account with a verified email that is not
// archived. A failure is logged, never thrown: a notification must not fail
// what triggered it (a follow, a moderation...).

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
  return readEmailSettings(user.emailSettings)[setting] ? user : null;
};

// What is waiting to be sent, by user id
const moderationBatches = new Map();
const uploadBatches = new Map();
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
  /** `requesterId` asked `addresseeId` to be friends */
  async friendRequest(addresseeId, requesterId) {
    try {
      const user = await recipientFor(addresseeId, "friendRequest");
      if (!user) return false;
      const requester = await senderOf(requesterId);
      if (!requester) return false;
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

  /** `followerId` started following `followedId` */
  async newFollower(followedId, followerId) {
    try {
      const user = await recipientFor(followedId, "newFollower");
      if (!user) return false;
      const follower = await senderOf(followerId);
      if (!follower) return false;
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

  /** Sends the grouped emails now (see BATCH_DELAY_MS) */
  async flush() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    const moderation = [...moderationBatches.entries()];
    const uploads = [...uploadBatches.entries()];
    moderationBatches.clear();
    uploadBatches.clear();
    await Promise.all(
      moderation.map(([userId, batch]) =>
        sendModeration(userId, batch).catch(logError("moderation")),
      ),
    );
    await sendFollowingUploads(uploads).catch(logError("new pictures"));
  },
};

const sendModeration = async (userId, { online, refused }) => {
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
      const user = await recipientFor(followerId, "followingUploads");
      if (!user) return;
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
