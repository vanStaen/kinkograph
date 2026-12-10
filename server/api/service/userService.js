import bcrypt from "bcryptjs";
import jsonwebtoken from "jsonwebtoken";
import { User } from "../../models/User.js";
import { mailService } from "./mailService.js";
import { checkUsernameforbidden } from "../../helpers/checkUsernameforbidden.js";
import { usernameProblem } from "../../helpers/usernameRules.js";
import { avatarUrlOf } from "../../helpers/avatar.js";
import { favoriteEventService } from "./favoriteEventService.js";

import {
  ADMIN_USER_FIELDS,
  OWN_USER_FIELDS,
  serializeOwnUser,
  serializeUserForAdmin,
} from "../../helpers/serializers.js";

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
    const updateFields = {};
    // Not the avatar: it is uploaded from the profile page (POST
    // /profiles/me/avatar), never set to free text
    const updatableFields = [
      "firstname",
      "lastname",
      "username",
      "emailSettings",
      "profilSettings",
      "language",
      "gender",
      "archived",
      "favorites",
    ];
    updatableFields.forEach((field) => {
      if (field in data.input) {
        updateFields[field] = data.input[field];
      }
    });
    if (data.input.password) {
      updateFields.pwd = await bcrypt.hash(data.input.password, 12);
    }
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
