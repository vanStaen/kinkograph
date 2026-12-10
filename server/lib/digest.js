import { Op } from "sequelize";

import { User } from "../models/User.js";
import { Picture } from "../models/Picture.js";
import { buildWhere } from "../api/service/pictureService.js";
import { mailService } from "../api/service/mailService.js";
import { MAIN_DOMAIN } from "./emailTemplates.js";
import {
  DIGEST_PERIOD_DAYS,
  contentFilterOf,
  readEmailSettings,
} from "./userSettings.js";

// The summary of new pictures: sent weekly, monthly or every 3 months (as
// the user chose, see the settings), and only when pictures were put online
// since their last visit. The server looks every hour for the users it is
// due to.

const DAY_IN_MS = 24 * 60 * 60 * 1000;
export const DIGEST_CHECK_INTERVAL_MS = 60 * 60 * 1000;
// The first check, a while after the server started
const FIRST_CHECK_DELAY_MS = 60 * 1000;

const time = (date) => (date ? new Date(date).getTime() : 0);

/**
 * Whether the summary is due to a user: the period they chose has passed
 * since their last visit and since the last summary.
 */
export const isDigestDue = (user, now = new Date()) => {
  const days = DIGEST_PERIOD_DAYS[readEmailSettings(user.emailSettings).digest];
  if (!days) return false;
  const reference = Math.max(
    time(user.last_login),
    time(user.last_digest_at),
    time(user.createdAt),
  );
  return time(now) - reference >= days * DAY_IN_MS;
};

/** How many pictures the user would see that were added since their visit */
const countNewPictures = (user) =>
  Picture.count({
    where: {
      ...buildWhere(false, null, contentFilterOf(user.profilSettings)),
      createdAt: { [Op.gt]: new Date(user.last_login ?? user.createdAt) },
    },
  });

const sendDigest = async (user, now) => {
  if (!isDigestDue(user, now)) return false;
  const count = await countNewPictures(user);
  if (count === 0) return false;
  // Claimed first, so that two servers never send it twice
  const previous = user.last_digest_at ?? null;
  const [claimed] = await User.update(
    { last_digest_at: now },
    {
      where: {
        id: user.id,
        last_digest_at: previous === null ? { [Op.is]: null } : previous,
      },
    },
  );
  if (claimed !== 1) return false;
  const sent = await mailService.send(user.email, "digest", {
    username: user.username,
    count: String(count),
    link: `https://${MAIN_DOMAIN}`,
  });
  if (!sent) {
    // Tried again at the next check
    await User.update({ last_digest_at: previous }, { where: { id: user.id } });
  }
  return sent;
};

/** Sends the summaries that are due. Returns how many were sent. */
export const runDigest = async (now = new Date()) => {
  const users = await User.findAll({
    attributes: [
      "id",
      "username",
      "email",
      "emailSettings",
      "profilSettings",
      "last_login",
      "last_digest_at",
      "createdAt",
    ],
    where: {
      verifiedEmail: true,
      archived: { [Op.not]: true },
      email: { [Op.ne]: null },
    },
  });
  let sent = 0;
  // One after the other: no burst of emails
  for (const user of users) {
    try {
      if (await sendDigest(user, now)) sent += 1;
    } catch (err) {
      console.error(
        `Could not send the summary to the user #${user.id}:`,
        err?.message ?? err,
      );
    }
  }
  return sent;
};

const runSafely = () =>
  runDigest().catch((err) =>
    console.error("The summaries could not be sent:", err?.message ?? err),
  );

/** Checks for the summaries due soon after the start, then every hour */
export const startDigestSchedule = () => {
  setTimeout(runSafely, FIRST_CHECK_DELAY_MS).unref?.();
  setInterval(runSafely, DIGEST_CHECK_INTERVAL_MS).unref?.();
};
