import { Contactmessage } from "../../models/Contactmessage.js";
import { User } from "../../models/User.js";
import { avatarUrlOf } from "../../helpers/avatar.js";
import { MAIN_DOMAIN } from "../../lib/emailTemplates.js";
import { mailService } from "./mailService.js";
import { notificationService } from "./notificationService.js";
import { readEmailSettings } from "../../lib/userSettings.js";

// The contact conversation with "kinkograph": members and visitors write to
// the team, who answer from the admin page (Contact tab). Members read the
// answers on their inbox page (/inbox), visitors get them by email.

export const CONTACT_MESSAGE_MAX_LENGTH = 2000;
export const VISITOR_NAME_MAX_LENGTH = 100;
export const VISITOR_EMAIL_MAX_LENGTH = 254;

const EMAIL_REGEX =
  /^[^\s@<>()[\]\\,;:"]+(\.[^\s@<>()[\]\\,;:"]+)*@([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/;

/** An error with the HTTP status to answer it with */
export class ContactError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const messageSummary = (message) => ({
  id: message.id,
  text: message.text,
  fromAdmin: !!message.fromAdmin,
  read: !!message.read,
  createdAt: message.createdAt,
});

const userSummary = (user, avatarUrl = null) => ({
  id: Number(user.id),
  username: user.username,
  archived: !!user.archived,
  avatarUrl,
});

const toUserId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ContactError(400, "Invalid user id");
  }
  return id;
};

const toMessageId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ContactError(400, "Invalid message id");
  }
  return id;
};

/**
 * A message written by the team, or an error: the messages of members and
 * visitors can't be changed or deleted
 */
const findTeamAnswer = async (id) => {
  const message = await Contactmessage.findOne({ where: { id } });
  if (!message) {
    throw new ContactError(404, "Message not found");
  }
  if (!message.fromAdmin) {
    throw new ContactError(403, "Only the answers of the team can be changed");
  }
  return message;
};

/** The text of a message, trimmed, or an error if empty or too long */
const checkText = (text) => {
  const content = typeof text === "string" ? text.trim() : "";
  if (!content) {
    throw new ContactError(400, "The message can't be empty");
  }
  if (content.length > CONTACT_MESSAGE_MAX_LENGTH) {
    throw new ContactError(
      400,
      `The message can't be longer than ${CONTACT_MESSAGE_MAX_LENGTH} characters`,
    );
  }
  return content;
};

// Visitor names are shown in the admin mail: no markup
export const escapeHtml = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );

/**
 * Tells the team about a new thread, or a new message after theirs were
 * all read: one mail until they read it, not one per message. The text of
 * the message is not in the mail, only who wrote.
 */
const notifyAdmin = async (where, from) => {
  if (!process.env.ADMIN_EMAIL) return;
  const unread = await Contactmessage.count({
    where: { ...where, fromAdmin: false, read: false },
  });
  if (unread > 1) return;
  await mailService.mail(
    process.env.ADMIN_EMAIL,
    "Kinkograph | New contact message",
    `<p>New message from ${from}.</p><p><a href="https://${MAIN_DOMAIN}/admin?page=contact">Read it on the admin page</a></p>`,
  );
};

/** The `where` of the messages of a thread, from its key */
const whereOfThread = (key) => {
  if (typeof key === "string" && key.startsWith("user-")) {
    return { userId: toUserId(key.slice("user-".length)) };
  }
  if (typeof key === "string" && key.startsWith("visitor-")) {
    const email = key.slice("visitor-".length);
    if (email) return { userId: null, visitorEmail: email };
  }
  throw new ContactError(400, "Invalid thread");
};

export const contactService = {
  /** The contact thread of a member, oldest first */
  async getThread(userId) {
    const messages = await Contactmessage.findAll({
      where: { userId: toUserId(userId) },
      order: [["createdAt", "ASC"]],
    });
    return { messages: messages.map(messageSummary) };
  },

  /** Number of answers of the team the member has not read yet */
  async getUnreadCount(userId) {
    return Contactmessage.count({
      where: { userId: toUserId(userId), fromAdmin: true, read: false },
    });
  },

  /** Marks the answers of the team as read by the member */
  async markAsRead(userId) {
    await Contactmessage.update(
      { read: true },
      { where: { userId: toUserId(userId), fromAdmin: true, read: false } },
    );
    return true;
  },

  /** A member writes to the team */
  async sendFromUser(userId, text) {
    const id = toUserId(userId);
    const content = checkText(text);
    const message = await Contactmessage.create({ userId: id, text: content });
    const user = await User.findOne({
      where: { id },
      attributes: ["username"],
    });
    await notifyAdmin(
      { userId: id },
      `@${escapeHtml(user?.username ?? String(id))}`,
    );
    return { message: messageSummary(message) };
  },

  /**
   * A visitor (or a guest) writes to the team, with a name and an email to
   * be answered at. A filled honeypot (a field only bots see) is refused.
   */
  async sendFromVisitor(input = {}) {
    if (input?.honeypot) {
      throw new ContactError(400, "Unable to send the message.");
    }
    const name = typeof input?.name === "string" ? input.name.trim() : "";
    const email =
      typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";
    if (!name || name.length > VISITOR_NAME_MAX_LENGTH) {
      throw new ContactError(400, "Please give your name");
    }
    if (
      !email ||
      email.length > VISITOR_EMAIL_MAX_LENGTH ||
      !EMAIL_REGEX.test(email)
    ) {
      throw new ContactError(400, "Please give a valid email address");
    }
    const content = checkText(input.text);
    const message = await Contactmessage.create({
      visitorName: name,
      visitorEmail: email,
      text: content,
    });
    await notifyAdmin(
      { userId: null, visitorEmail: email },
      `${escapeHtml(name)} (visitor)`,
    );
    return { message: messageSummary(message) };
  },

  /**
   * Every thread (admin), the most recent first: the member or visitor, the
   * messages oldest first, and how many the team has not read.
   */
  async getAdminThreads() {
    const messages = await Contactmessage.findAll({
      order: [["createdAt", "ASC"]],
    });
    const userIds = [
      ...new Set(messages.filter((m) => m.userId).map((m) => +m.userId)),
    ];
    const users = userIds.length
      ? await User.findAll({
          where: { id: userIds },
          attributes: ["id", "username", "archived", "avatar"],
        })
      : [];
    const usersById = new Map(users.map((u) => [Number(u.id), u]));
    // The avatar shown on each member's thread (null: the initials show)
    const avatarUrls = new Map(
      await Promise.all(
        users.map(async (u) => [Number(u.id), await avatarUrlOf(u)]),
      ),
    );

    const threads = new Map();
    for (const message of messages) {
      const key = message.userId
        ? `user-${message.userId}`
        : `visitor-${message.visitorEmail}`;
      if (!threads.has(key)) {
        const user = message.userId
          ? usersById.get(Number(message.userId))
          : null;
        threads.set(key, {
          key,
          user: message.userId
            ? user
              ? userSummary(user, avatarUrls.get(Number(user.id)) ?? null)
              : {
                  id: Number(message.userId),
                  username: null,
                  archived: false,
                  avatarUrl: null,
                }
            : null,
          visitor: message.userId
            ? null
            : { name: message.visitorName, email: message.visitorEmail },
          messages: [],
          unreadCount: 0,
          resolved: false,
        });
      }
      const thread = threads.get(key);
      // A visitor may give another name in a later message: the last one
      if (thread.visitor) thread.visitor.name = message.visitorName;
      thread.messages.push(messageSummary(message));
      // Resolved when its last message is: a new message reopens it
      thread.resolved = !!message.resolved;
      if (!message.fromAdmin && !message.read) thread.unreadCount += 1;
    }

    const list = [...threads.values()].sort(
      (a, b) =>
        new Date(b.messages.at(-1).createdAt).getTime() -
        new Date(a.messages.at(-1).createdAt).getTime(),
    );
    return {
      threads: list,
      unreadCount: list.reduce((sum, t) => sum + t.unreadCount, 0),
    };
  },

  /** Marks the messages of a thread (see getAdminThreads) as read by the team */
  async markThreadAsRead(key) {
    const where = whereOfThread(key);
    await Contactmessage.update(
      { read: true },
      { where: { ...where, fromAdmin: false, read: false } },
    );
    return true;
  },

  /**
   * Marks a thread (see getAdminThreads) as resolved, or reopens it.
   * Resolving also reads it.
   */
  async setThreadResolved(key, resolved) {
    if (typeof resolved !== "boolean") {
      throw new ContactError(400, "'resolved' must be true or false");
    }
    const where = whereOfThread(key);
    await Contactmessage.update({ resolved }, { where });
    if (resolved) await this.markThreadAsRead(key);
    return { key, resolved };
  },

  /**
   * The team answers a member, who is told so in the app and by email
   * (unless they turned these off in their settings)
   */
  async reply(userId, text) {
    const id = toUserId(userId);
    const content = checkText(text);
    const user = await User.findOne({
      where: { id },
      attributes: ["id", "email", "username", "emailSettings"],
    });
    if (!user) {
      throw new ContactError(404, "User not found");
    }
    const message = await Contactmessage.create({
      userId: id,
      text: content,
      fromAdmin: true,
    });
    // Answering reads the thread
    await Contactmessage.update(
      { read: true },
      { where: { userId: id, fromAdmin: false, read: false } },
    );
    await notificationService.contactReply(id);
    if (user.email && readEmailSettings(user.emailSettings).contactReply) {
      await mailService.send(user.email, "contactReply", {
        username: user.username,
        link: `https://${MAIN_DOMAIN}/inbox`,
      });
    }
    return { message: messageSummary(message) };
  },
  /** The team corrects the text of one of its answers (admin) */
  async editMessage(messageId, text) {
    const id = toMessageId(messageId);
    const content = checkText(text);
    const message = await findTeamAnswer(id);
    await Contactmessage.update(
      { text: content },
      { where: { id, fromAdmin: true } },
    );
    return { message: { ...messageSummary(message), text: content } };
  },

  /** The team deletes one of its answers (admin) */
  async deleteMessage(messageId) {
    const id = toMessageId(messageId);
    await findTeamAnswer(id);
    await Contactmessage.destroy({ where: { id, fromAdmin: true } });
    return true;
  },
};
