import bcrypt from "bcryptjs";
import jsonwebtoken from "jsonwebtoken";
import { User } from "../../models/User.js";
import { mailService } from "./mailService.js";
import { checkUsernameforbidden } from "../../helpers/checkUsernameforbidden.js";
import {
  USERNAME_MAX_CHANGES,
  usernameProblem,
} from "../../helpers/usernameRules.js";
import { avatarUrlOf } from "../../helpers/avatar.js";
import { favoriteEventService } from "./favoriteEventService.js";
import { Op } from "sequelize";
import { Collection } from "../../models/Collection.js";
import { Follow } from "../../models/Follow.js";
import { Friendship } from "../../models/Friendship.js";
import { Picture } from "../../models/Picture.js";
import {
  LANGUAGES,
  readEmailSettings,
  readProfilSettings,
  sanitizeEmailSettings,
  sanitizeProfilSettings,
} from "../../lib/userSettings.js";

import {
  ADMIN_USER_FIELDS,
  OWN_USER_FIELDS,
  serializeOwnUser,
  serializeUserForAdmin,
} from "../../helpers/serializers.js";

// The errors of a user's own change, with the status to answer
export class AccountError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "AccountError";
    this.status = status;
  }
}

export const NAME_MAX_LENGTH = 50;
export const PASSWORD_MIN_LENGTH = 8;

const cleanName = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new AccountError("A name must be text.");
  }
  const name = value.trim();
  if (name.length > NAME_MAX_LENGTH) {
    throw new AccountError(
      `A name can't be longer than ${NAME_MAX_LENGTH} characters.`,
    );
  }
  return name || null;
};

const isEmail = (value) =>
  typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// The longest username an admin may give (the size of the column)
const ADMIN_USERNAME_MAX_LENGTH = 255;

/**
 * The fields to save for a new username of the user: the username and the
 * count of changes. Nothing when it is their current username. A user may
 * change it USERNAME_MAX_CHANGES times, to a username that follows the
 * rules. An admin may change it any number of times, to any username that
 * is not empty and not taken.
 */
const checkedUsername = async (userId, value) => {
  const username = String(value ?? "").trim();
  const user = await User.findByPk(userId, {
    attributes: ["id", "username", "username_changes", "is_admin"],
  });
  if (!user) {
    throw new AccountError("This account doesn't exist.", 404);
  }
  if (username === user.username) return {};
  const changes = user.username_changes ?? 0;
  if (user.is_admin) {
    if (!username || username.length > ADMIN_USERNAME_MAX_LENGTH) {
      throw new AccountError("This username can't be used.");
    }
  } else {
    if (changes >= USERNAME_MAX_CHANGES) {
      throw new AccountError(
        `A username can only be changed ${USERNAME_MAX_CHANGES} times.`,
        403,
      );
    }
    if (usernameProblem(username)) {
      throw new AccountError("This username can't be used.");
    }
  }
  const taken = await User.findOne({
    attributes: ["id"],
    where: { username, id: { [Op.ne]: userId } },
  });
  if (taken || (!user.is_admin && checkUsernameforbidden(username))) {
    throw new AccountError("This username is already taken.");
  }
  return { username, username_changes: changes + 1 };
};

/**
 * The fields of the logged in user that PATCH /user changes, checked: the
 * names, a username that is allowed and free (see checkedUsername), a known language,
 * and only the known settings with a valid value.
 */
const checkedUpdates = async (userId, input) => {
  const updates = {};
  ["firstname", "lastname"].forEach((field) => {
    if (field in input) updates[field] = cleanName(input[field]);
  });
  if ("username" in input) {
    Object.assign(updates, await checkedUsername(userId, input.username));
  }
  if ("language" in input) {
    if (!LANGUAGES.includes(input.language)) {
      throw new AccountError("This language is not available.");
    }
    updates.language = input.language;
  }
  if ("profilSettings" in input) {
    updates.profilSettings = JSON.stringify(
      sanitizeProfilSettings(input.profilSettings),
    );
  }
  if ("emailSettings" in input) {
    updates.emailSettings = JSON.stringify(
      sanitizeEmailSettings(input.emailSettings),
    );
  }
  return updates;
};

export const userService = {
  // For admins. The access_code is read only to tell whether a user has one:
  // the serializer never sends it.
  async getUsers() {
    const users = await User.findAll({
      attributes: [...ADMIN_USER_FIELDS, "access_code"],
      order: [
        ["id", "ASC"],
        ["last_login", "DESC"],
      ],
    });
    return users.map(serializeUserForAdmin);
  },

  async getUser(userId) {
    const users = await User.findAll({
      attributes: OWN_USER_FIELDS,
      where: {
        id: userId,
      },
    });
    // The avatar as a URL to show (a signed one for an uploaded avatar)
    return Promise.all(
      users.map(async (row) => {
        const user = serializeOwnUser(row);
        return { ...user, avatarUrl: await avatarUrlOf(user) };
      }),
    );
  },

  // Only admins may create users that log in with an access code: the code
  // login skips the email verification.
  async addUser(input, { isAdmin = false } = {}) {
    // The same rules as the sign-up form (see helpers/usernameRules.js)
    if (usernameProblem(input.username)) {
      throw new Error("This username can't be used.");
    }
    const foundUserEmail = await User.findOne({
      where: {
        email: input.email,
      },
    });
    if (foundUserEmail) {
      throw new Error("This email is already associated with an account.");
    }
    const foundUserUsername = await User.findOne({
      where: {
        username: input.username,
      },
    });
    if (foundUserUsername) {
      throw new Error("This username is already associated with an account.");
    }

    try {
      const hashedPassword = input.pwd
        ? await bcrypt.hash(input.pwd, 12)
        : undefined;
      const user = new User({
        firstname: input.firstname,
        lastname: input.lastname,
        username: input.username,
        language: input.language,
        email: input.email,
        access_code: isAdmin ? input.access_code || undefined : undefined,
        pwd: hashedPassword,
      });
      return await user.save();
    } catch (err) {
      console.error(err);
      throw new Error("Error when creating the user!");
    }
  },

  async updateUser(userId, data) {
    const input = data?.input ?? {};
    // Not the avatar: it is uploaded from the profile page (POST
    // /profiles/me/avatar), never set to free text. Not the password nor
    // the email: they have their own requests, which ask for the password.
    const updateFields = await checkedUpdates(userId, input);
    // Not "archived": the account is archived with archiveOwnAccount, and
    // reactivated by a login.
    ["gender", "favorites"].forEach((field) => {
      if (field in input) {
        updateFields[field] = input[field];
      }
    });
    const changesFavorites = "favorites" in updateFields;
    try {
      // The favorites before the change: to date the ones added (activity
      // of the profile)
      const previous = changesFavorites
        ? await User.findOne({
            attributes: ["id", "favorites"],
            where: { id: userId },
          })
        : null;
      const updatedUser = await User.update(updateFields, {
        where: {
          id: userId,
        },
        returning: true,
        plain: true,
      });
      if (changesFavorites && previous) {
        await favoriteEventService.recordChanges(
          userId,
          previous.favorites ?? [],
          updateFields.favorites,
        );
      }
      // updatedUser[0]: number or row udpated
      // updatedUser[1]: rows updated
      return updatedUser[1];
    } catch (err) {
      console.error(err);
      throw new Error("Error when updating the user!");
    }
  },

  /**
   * Archives the account of the logged in user, from the settings page: it
   * is hidden from the others, and reactivated when they log in again
   * (otherwise an admin can delete it after 30 days). An admin account
   * can't be archived.
   */
  async archiveOwnAccount(userId) {
    const user = await User.findOne({
      attributes: ["id", "is_admin", "archived"],
      where: { id: userId },
    });
    if (!user) {
      throw new AccountError("User not found", 404);
    }
    if (user.is_admin) {
      throw new AccountError("An admin account can't be archived.", 403);
    }
    // The date is the day it was archived: archiving it again keeps it
    const changes = { archived: true, selfArchived: true };
    if (!user.archived) {
      changes.archivedAt = new Date();
    }
    await User.update(changes, { where: { id: userId } });
    return { archived: true };
  },

  /** The user, if `password` is theirs: before changing a credential */
  async checkPassword(userId, password) {
    const user = await User.findOne({ where: { id: userId } });
    if (!user) {
      throw new AccountError("User not found", 404);
    }
    const isValid =
      typeof password === "string" &&
      Boolean(user.pwd) &&
      (await bcrypt.compare(password, user.pwd));
    if (!isValid) {
      throw new AccountError("The password is incorrect.", 403);
    }
    return user;
  },

  /** Changes the password of the logged in user, who gives the current one */
  async changeOwnPassword(userId, currentPassword, newPassword) {
    if (
      typeof newPassword !== "string" ||
      newPassword.length < PASSWORD_MIN_LENGTH
    ) {
      throw new AccountError(
        `The new password needs at least ${PASSWORD_MIN_LENGTH} characters.`,
      );
    }
    await this.checkPassword(userId, currentPassword);
    const pwd = await bcrypt.hash(newPassword, 12);
    await User.update({ pwd }, { where: { id: userId } });
    return true;
  },

  /**
   * Asks to change the email of the logged in user: a link is sent to the
   * new address, and the account keeps the old one until it is followed
   * (see emailverified).
   */
  async requestEmailChange(userId, password, newEmail) {
    const email = typeof newEmail === "string" ? newEmail.trim() : "";
    if (!isEmail(email)) {
      throw new AccountError("This email address is not valid.");
    }
    const user = await this.checkPassword(userId, password);
    if (user.email === email) {
      throw new AccountError("This is already your email address.");
    }
    const taken = await User.findOne({ attributes: ["id"], where: { email } });
    if (taken) {
      throw new AccountError(
        "This email is already associated with an account.",
      );
    }
    const sent = await mailService.emailChange(user, email);
    if (!sent) {
      throw new AccountError("The email could not be sent.", 502);
    }
    return true;
  },

  /**
   * Everything Kinkograph keeps about the logged in user, in one object:
   * the account (no password nor access code), the settings, favorites,
   * collections, friends, follows and the list of their uploads.
   */
  async exportData(userId) {
    const user = await User.findOne({
      attributes: OWN_USER_FIELDS.concat("createdAt"),
      where: { id: userId },
    });
    if (!user) {
      throw new AccountError("User not found", 404);
    }
    const own = serializeOwnUser(user);
    const [collections, following, followers, friendships, pictures] =
      await Promise.all([
        Collection.findAll({ where: { userId }, order: [["id", "ASC"]] }),
        Follow.findAll({ where: { followerId: userId } }),
        Follow.findAll({ where: { followingId: userId } }),
        Friendship.findAll({
          where: {
            [Op.or]: [{ requesterId: userId }, { addresseeId: userId }],
          },
        }),
        Picture.findAll({
          attributes: [
            "id",
            "key",
            "original_name",
            "tags",
            "adult_content",
            "tags_missing",
            "createdAt",
          ],
          where: { userId },
          order: [["id", "ASC"]],
        }),
      ]);
    const otherIds = new Set([
      ...following.map((f) => f.followingId),
      ...followers.map((f) => f.followerId),
      ...friendships.map((f) =>
        String(f.requesterId) === String(userId)
          ? f.addresseeId
          : f.requesterId,
      ),
    ]);
    const others = otherIds.size
      ? await User.findAll({
          attributes: ["id", "username"],
          where: { id: { [Op.in]: [...otherIds] } },
        })
      : [];
    const usernameOf = new Map(others.map((u) => [String(u.id), u.username]));
    const nameOf = (id) => usernameOf.get(String(id)) ?? null;
    return {
      exportedAt: new Date().toISOString(),
      account: {
        id: own.id,
        username: own.username,
        firstname: own.firstname,
        lastname: own.lastname,
        email: own.email,
        language: own.language,
        verifiedEmail: own.verifiedEmail,
        createdAt: user.createdAt ?? null,
        lastLogin: own.last_login ?? null,
      },
      settings: {
        profile: readProfilSettings(own.profilSettings),
        emails: readEmailSettings(own.emailSettings),
      },
      favorites: own.favorites ?? [],
      collections: collections.map((c) => ({
        title: c.title,
        description: c.desc ?? null,
        pictures: c.pictures ?? [],
        createdAt: c.createdAt,
      })),
      following: following.map((f) => nameOf(f.followingId)).filter(Boolean),
      followers: followers.map((f) => nameOf(f.followerId)).filter(Boolean),
      friendships: friendships
        .map((f) => {
          const asked = String(f.requesterId) === String(userId);
          return {
            username: nameOf(asked ? f.addresseeId : f.requesterId),
            status: f.status,
            askedBy: asked ? "you" : "them",
            since: f.acceptedAt ?? f.createdAt,
          };
        })
        .filter((f) => f.username),
      uploads: pictures.map((p) => ({
        id: p.id,
        key: p.key,
        originalName: p.original_name,
        tags: p.tags ? JSON.parse(p.tags) : [],
        adult: p.adult_content ?? null,
        status: p.tags_missing ? "waiting for moderation" : "online",
        uploadedAt: p.createdAt,
      })),
    };
  },

  async taken(username) {
    const foundUser = await User.findOne({
      where: { username },
    });
    if (foundUser) {
      return true;
    }
    if (checkUsernameforbidden(username)) {
      return true;
    }
    return false;
  },

  async email(email) {
    const foundUser = await User.findOne({
      where: { email },
    });
    if (!foundUser) {
      return false;
    } else {
      return true;
    }
  },

  async changepassword(token, password) {
    try {
      const decodedToken = jsonwebtoken.verify(
        token,
        process.env.AUTH_SECRET_KEY_RECOVERY,
      );
      const email = decodedToken.email;
      const hashedPassword = await bcrypt.hash(password, 12);
      await User.update(
        { pwd: hashedPassword },
        {
          where: {
            email,
          },
          returning: true,
          plain: true,
        },
      );
      return true;
    } catch {
      return false;
    }
  },

  async emailverified(token) {
    try {
      const decodedToken = jsonwebtoken.verify(
        token,
        process.env.AUTH_SECRET_KEY_EMAILVERIFY,
      );
      // A new address of an existing account (see requestEmailChange)
      if (decodedToken.newEmail && decodedToken.userId) {
        const taken = await User.findOne({
          attributes: ["id"],
          where: { email: decodedToken.newEmail },
        });
        if (taken && String(taken.id) !== String(decodedToken.userId)) {
          return false;
        }
        await User.update(
          { email: decodedToken.newEmail, verifiedEmail: true },
          { where: { id: decodedToken.userId } },
        );
        return true;
      }
      const email = decodedToken.email;
      await User.update(
        { verifiedEmail: true },
        {
          where: {
            email,
          },
          returning: true,
          plain: true,
        },
      );
      // Send a mail to admin
      await mailService.emailVerifiedNotice(email);
      return true;
    } catch {
      return false;
    }
  },

  async validtoken(token) {
    try {
      jsonwebtoken.verify(token, process.env.AUTH_SECRET_KEY_RECOVERY);
    } catch {
      return false;
    }
    return true;
  },
};
