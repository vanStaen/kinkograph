import { User } from "../../models/User.js";
import { GUEST_USER_ID } from "../../helpers/authSession.js";
import {
  contentFilterOf,
  readEmailSettings,
  readProfilSettings,
} from "../../lib/userSettings.js";

const isAccount = (userId) =>
  userId !== undefined && userId !== null && userId !== GUEST_USER_ID;

/** The settings of users, read from the database with their defaults */
export const settingsService = {
  /** The profile settings of a user (the defaults for a guest or unknown) */
  async profilSettingsOf(userId) {
    if (!isAccount(userId)) return readProfilSettings({});
    const user = await User.findOne({
      attributes: ["id", "profilSettings"],
      where: { id: userId },
    });
    return readProfilSettings(user?.profilSettings);
  },

  /**
   * What the gallery leaves out for this viewer (their 18+ choice and their
   * muted tags), null for a guest: guests have no settings.
   */
  async contentFilterOf(userId) {
    if (!isAccount(userId)) return null;
    try {
      const user = await User.findOne({
        attributes: ["id", "profilSettings"],
        where: { id: userId },
      });
      return user ? contentFilterOf(user.profilSettings) : null;
    } catch (err) {
      // The pictures show unfiltered rather than not at all
      console.error("Could not read the settings:", err?.message ?? err);
      return null;
    }
  },

  /** The email settings of a user */
  async emailSettingsOf(userId) {
    if (!isAccount(userId)) return readEmailSettings({});
    const user = await User.findOne({
      attributes: ["id", "emailSettings"],
      where: { id: userId },
    });
    return readEmailSettings(user?.emailSettings);
  },
};
