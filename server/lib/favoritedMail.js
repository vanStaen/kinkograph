import { Op } from "sequelize";

import { User } from "../models/User.js";
import { Picture } from "../models/Picture.js";
import { FavoriteEvent } from "../models/FavoriteEvent.js";
import { mailService } from "../api/service/mailService.js";
import { favoritedSummary } from "../api/service/notificationService.js";
import { MAIN_DOMAIN } from "./emailTemplates.js";
import { readEmailSettings } from "./userSettings.js";

// The daily email about the pictures of a user that others added to their
// favorites (for the users who chose "daily" in their settings; "instant"
// is grouped by the notification service). The server looks every hour for
// the users it is due to.

const DAY_IN_MS = 24 * 60 * 60 * 1000;
export const FAVORITED_CHECK_INTERVAL_MS = 60 * 60 * 1000;
const FIRST_CHECK_DELAY_MS = 2 * 60 * 1000;

const time = (date) => (date ? new Date(date).getTime() : 0);

/** Whether a day has passed since the last of these emails */
export const isFavoritedMailDue = (user, now = new Date()) =>
  readEmailSettings(user.emailSettings).favorited === "daily" &&
  time(now) - time(user.last_favorited_mail_at) >= DAY_IN_MS;

/**
 * How many times others added pictures of the user to their favorites
 * since the last email (or the last day, before the first one)
 */
export const countFavoritedSince = async (userId, since) => {
  const pictures = await Picture.findAll({
    attributes: ["id"],
    where: { userId, tags_missing: false, offline: false },
  });
  if (pictures.length === 0) return 0;
  return FavoriteEvent.count({
    where: {
      pictureId: { [Op.in]: pictures.map((picture) => picture.id) },
      userId: { [Op.ne]: userId },
      createdAt: { [Op.gt]: since },
    },
  });
};

const sendFavoritedMail = async (user, now) => {
  if (!isFavoritedMailDue(user, now)) return false;
  const previous = user.last_favorited_mail_at ?? null;
  const since = previous ?? new Date(time(now) - DAY_IN_MS);
  const count = await countFavoritedSince(user.id, since);
  if (count === 0) return false;
  // Claimed first, so that two servers never send it twice
  const [claimed] = await User.update(
    { last_favorited_mail_at: now },
    {
      where: {
        id: user.id,
        last_favorited_mail_at:
          previous === null ? { [Op.is]: null } : previous,
      },
    },
  );
  if (claimed !== 1) return false;
  const sent = await mailService.send(user.email, "picturesFavorited", {
    username: user.username,
    summary: favoritedSummary(count),
    link: `https://${MAIN_DOMAIN}/profile?tab=pictures`,
  });
  if (!sent) {
    // Tried again at the next check
    await User.update(
      { last_favorited_mail_at: previous },
      { where: { id: user.id } },
    );
  }
  return sent;
};

/** Sends the daily emails that are due. Returns how many were sent. */
export const runFavoritedMails = async (now = new Date()) => {
  const users = await User.findAll({
    attributes: [
      "id",
      "username",
      "email",
      "emailSettings",
      "last_favorited_mail_at",
    ],
    where: {
      verifiedEmail: true,
      archived: { [Op.not]: true },
      email: { [Op.ne]: null },
    },
  });
  let sent = 0;
  for (const user of users) {
    try {
      if (await sendFavoritedMail(user, now)) sent += 1;
    } catch (err) {
      console.error(
        `Could not send the favorites email to the user #${user.id}:`,
        err?.message ?? err,
      );
    }
  }
  return sent;
};

const runSafely = () =>
  runFavoritedMails().catch((err) =>
    console.error(
      "The favorites emails could not be sent:",
      err?.message ?? err,
    ),
  );

/** Checks for the emails due soon after the start, then every hour */
export const startFavoritedMailSchedule = () => {
  setTimeout(runSafely, FIRST_CHECK_DELAY_MS).unref?.();
  setInterval(runSafely, FAVORITED_CHECK_INTERVAL_MS).unref?.();
};
