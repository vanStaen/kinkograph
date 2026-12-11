/**
 * @jest-environment node
 */
const model = () => ({
  findOne: jest.fn(),
  findAll: jest.fn(),
  count: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  destroy: jest.fn(),
});
jest.mock("../../models/Contactmessage.js", () => ({
  Contactmessage: model(),
}));
jest.mock("../../models/User.js", () => ({ User: model() }));
jest.mock("../../helpers/avatar.js", () => ({
  avatarUrlOf: jest.fn(async (user) =>
    user.avatar ? `https://cdn.example.com/${user.avatar}` : null,
  ),
}));
jest.mock("./mailService.js", () => ({
  mailService: {
    mail: jest.fn().mockResolvedValue(true),
    send: jest.fn().mockResolvedValue(true),
  },
}));
jest.mock("./notificationService.js", () => ({
  notificationService: { contactReply: jest.fn() },
}));

const { Contactmessage } = require("../../models/Contactmessage.js");
const { User } = require("../../models/User.js");
const { mailService } = require("./mailService.js");
const { notificationService } = require("./notificationService.js");
const {
  contactService,
  ContactError,
  escapeHtml,
  CONTACT_MESSAGE_MAX_LENGTH,
} = require("./contactService.js");

const row = (overrides) => ({
  id: 1,
  userId: null,
  visitorName: null,
  visitorEmail: null,
  text: "Hello",
  fromAdmin: false,
  read: false,
  createdAt: "2026-12-01T10:00:00.000Z",
  ...overrides,
});

const ADMIN_EMAIL = process.env.ADMIN_EMAIL;

beforeEach(() => {
  jest.clearAllMocks();
  process.env.ADMIN_EMAIL = "admin@example.com";
  Contactmessage.create.mockImplementation(async (data) => row(data));
  Contactmessage.count.mockResolvedValue(1);
  User.findOne.mockResolvedValue({ id: 5, username: "jane", email: "j@x.io" });
});

afterAll(() => {
  process.env.ADMIN_EMAIL = ADMIN_EMAIL;
});

describe("sendFromUser", () => {
  it("saves the trimmed message and tells the team", async () => {
    const { message } = await contactService.sendFromUser(5, "  Hi there ");
    expect(Contactmessage.create).toHaveBeenCalledWith({
      userId: 5,
      text: "Hi there",
    });
    expect(message).toMatchObject({ text: "Hi there", fromAdmin: false });
    expect(mailService.mail).toHaveBeenCalledWith(
      "admin@example.com",
      expect.any(String),
      expect.stringContaining("@jane"),
    );
  });

  it("does not mail the team again while a message is unread", async () => {
    Contactmessage.count.mockResolvedValue(2);
    await contactService.sendFromUser(5, "Again");
    expect(mailService.mail).not.toHaveBeenCalled();
  });

  it.each([
    ["", 400],
    ["   ", 400],
    ["x".repeat(CONTACT_MESSAGE_MAX_LENGTH + 1), 400],
  ])("refuses the text %#", async (text, status) => {
    await expect(contactService.sendFromUser(5, text)).rejects.toMatchObject({
      status,
    });
    expect(Contactmessage.create).not.toHaveBeenCalled();
  });

  it("refuses an invalid user id", async () => {
    await expect(contactService.sendFromUser("guest", "Hi")).rejects.toThrow(
      ContactError,
    );
  });
});

describe("sendFromVisitor", () => {
  const input = { name: " Ann ", email: " Ann@Example.com ", text: "Hello" };

  it("saves the name, the lowercased email and the message", async () => {
    await contactService.sendFromVisitor(input);
    expect(Contactmessage.create).toHaveBeenCalledWith({
      visitorName: "Ann",
      visitorEmail: "ann@example.com",
      text: "Hello",
    });
  });

  it("escapes the name in the mail to the team", async () => {
    await contactService.sendFromVisitor({ ...input, name: "<b>Ann</b>" });
    expect(mailService.mail.mock.calls[0][2]).toContain(
      "&lt;b&gt;Ann&lt;/b&gt;",
    );
  });

  it.each([
    [{ ...input, name: "" }, "Please give your name"],
    [{ ...input, email: "not-an-email" }, "Please give a valid email address"],
    [{ ...input, honeypot: "http://spam" }, "Unable to send the message."],
  ])("refuses %#", async (bad, error) => {
    await expect(contactService.sendFromVisitor(bad)).rejects.toThrow(error);
    expect(Contactmessage.create).not.toHaveBeenCalled();
  });
});

describe("getAdminThreads", () => {
  it("groups the messages by thread, the most recent first", async () => {
    Contactmessage.findAll.mockResolvedValue([
      row({ id: 1, userId: 5, createdAt: "2026-12-01T10:00:00.000Z" }),
      row({
        id: 2,
        visitorName: "Ann",
        visitorEmail: "ann@example.com",
        createdAt: "2026-12-02T10:00:00.000Z",
      }),
      row({
        id: 3,
        userId: 5,
        fromAdmin: true,
        createdAt: "2026-12-03T10:00:00.000Z",
      }),
      row({
        id: 4,
        resolved: true,
        visitorName: "Ann B.",
        visitorEmail: "ann@example.com",
        read: true,
        createdAt: "2026-12-04T10:00:00.000Z",
      }),
    ]);
    User.findAll.mockResolvedValue([
      { id: 5, username: "jane", archived: false, avatar: "jane.jpg" },
    ]);

    const { threads, unreadCount } = await contactService.getAdminThreads();

    expect(threads.map((t) => t.key)).toEqual([
      "visitor-ann@example.com",
      "user-5",
    ]);
    expect(threads[0].visitor).toEqual({
      name: "Ann B.",
      email: "ann@example.com",
    });
    expect(threads[0].unreadCount).toBe(1);
    // Resolved when its last message is
    expect(threads[0].resolved).toBe(true);
    expect(threads[1].resolved).toBe(false);
    expect(threads[1].user).toEqual({
      id: 5,
      username: "jane",
      archived: false,
      avatarUrl: "https://cdn.example.com/jane.jpg",
    });
    expect(threads[1].messages.map((m) => m.id)).toEqual([1, 3]);
    expect(threads[1].unreadCount).toBe(1);
    expect(unreadCount).toBe(2);
  });
});

describe("markThreadAsRead", () => {
  it("marks the messages of a member's thread", async () => {
    await contactService.markThreadAsRead("user-5");
    expect(Contactmessage.update).toHaveBeenCalledWith(
      { read: true },
      { where: { userId: 5, fromAdmin: false, read: false } },
    );
  });

  it("marks the messages of a visitor's thread", async () => {
    await contactService.markThreadAsRead("visitor-ann@example.com");
    expect(Contactmessage.update).toHaveBeenCalledWith(
      { read: true },
      {
        where: {
          userId: null,
          visitorEmail: "ann@example.com",
          fromAdmin: false,
          read: false,
        },
      },
    );
  });

  it("refuses an unknown key", async () => {
    await expect(contactService.markThreadAsRead("nope")).rejects.toThrow(
      "Invalid thread",
    );
  });
});

describe("setThreadResolved", () => {
  it("resolves every message of the thread, and reads it", async () => {
    await expect(
      contactService.setThreadResolved("user-5", true),
    ).resolves.toEqual({ key: "user-5", resolved: true });
    expect(Contactmessage.update).toHaveBeenCalledWith(
      { resolved: true },
      { where: { userId: 5 } },
    );
    expect(Contactmessage.update).toHaveBeenCalledWith(
      { read: true },
      { where: { userId: 5, fromAdmin: false, read: false } },
    );
  });

  it("reopens a visitor's thread, without touching what was read", async () => {
    await contactService.setThreadResolved("visitor-ann@example.com", false);
    expect(Contactmessage.update).toHaveBeenCalledTimes(1);
    expect(Contactmessage.update).toHaveBeenCalledWith(
      { resolved: false },
      { where: { userId: null, visitorEmail: "ann@example.com" } },
    );
  });

  it.each([
    ["user-5", "yes", "'resolved' must be true or false"],
    ["nope", true, "Invalid thread"],
  ])("refuses %p, %p", async (key, resolved, error) => {
    await expect(
      contactService.setThreadResolved(key, resolved),
    ).rejects.toThrow(error);
    expect(Contactmessage.update).not.toHaveBeenCalled();
  });
});

describe("reply", () => {
  it("saves the answer, reads the thread and mails the member", async () => {
    const { message } = await contactService.reply(5, "Thanks!");
    expect(Contactmessage.create).toHaveBeenCalledWith({
      userId: 5,
      text: "Thanks!",
      fromAdmin: true,
    });
    expect(message.fromAdmin).toBe(true);
    expect(Contactmessage.update).toHaveBeenCalledWith(
      { read: true },
      { where: { userId: 5, fromAdmin: false, read: false } },
    );
    expect(notificationService.contactReply).toHaveBeenCalledWith(5);
    expect(mailService.send).toHaveBeenCalledWith(
      "j@x.io",
      "contactReply",
      expect.objectContaining({ link: expect.stringContaining("/inbox") }),
    );
  });

  it("doesn't mail a member who turned the answers off", async () => {
    User.findOne.mockResolvedValue({
      id: 5,
      email: "j@x.io",
      emailSettings: { contactReply: false },
    });
    await contactService.reply(5, "Thanks!");
    expect(notificationService.contactReply).toHaveBeenCalledWith(5);
    expect(mailService.send).not.toHaveBeenCalled();
  });

  it("answers 404 for an unknown member", async () => {
    User.findOne.mockResolvedValue(null);
    await expect(contactService.reply(9, "Hi")).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe("member thread", () => {
  it("lists the messages of the member, oldest first", async () => {
    Contactmessage.findAll.mockResolvedValue([row({ userId: 5 })]);
    const { messages } = await contactService.getThread(5);
    expect(Contactmessage.findAll).toHaveBeenCalledWith({
      where: { userId: 5 },
      order: [["createdAt", "ASC"]],
    });
    expect(messages).toHaveLength(1);
  });

  it("marks the answers of the team as read", async () => {
    await contactService.markAsRead(5);
    expect(Contactmessage.update).toHaveBeenCalledWith(
      { read: true },
      { where: { userId: 5, fromAdmin: true, read: false } },
    );
  });
});

describe("escapeHtml", () => {
  it("escapes the markup characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
  });
});

describe("editMessage", () => {
  it("saves the new text of an answer of the team, trimmed", async () => {
    Contactmessage.findOne.mockResolvedValue(
      row({ id: 4, text: "Helo", fromAdmin: true }),
    );
    const result = await contactService.editMessage("4", "  Hello ");
    expect(Contactmessage.update).toHaveBeenCalledWith(
      { text: "Hello" },
      { where: { id: 4, fromAdmin: true } },
    );
    expect(result.message).toMatchObject({
      id: 4,
      text: "Hello",
      fromAdmin: true,
    });
  });

  it("refuses a message of a member or visitor", async () => {
    Contactmessage.findOne.mockResolvedValue(row({ id: 4, fromAdmin: false }));
    await expect(contactService.editMessage(4, "Hello")).rejects.toMatchObject({
      status: 403,
    });
    expect(Contactmessage.update).not.toHaveBeenCalled();
  });

  it("refuses an unknown message, an invalid id or an empty text", async () => {
    Contactmessage.findOne.mockResolvedValue(null);
    await expect(contactService.editMessage(4, "Hello")).rejects.toMatchObject({
      status: 404,
    });
    await expect(contactService.editMessage("x", "Hello")).rejects.toThrow(
      ContactError,
    );
    await expect(contactService.editMessage(4, "  ")).rejects.toThrow(
      ContactError,
    );
    expect(Contactmessage.update).not.toHaveBeenCalled();
  });
});

describe("deleteMessage", () => {
  it("deletes an answer of the team", async () => {
    Contactmessage.findOne.mockResolvedValue(row({ id: 4, fromAdmin: true }));
    await expect(contactService.deleteMessage("4")).resolves.toBe(true);
    expect(Contactmessage.destroy).toHaveBeenCalledWith({
      where: { id: 4, fromAdmin: true },
    });
  });

  it("refuses a message of a member or visitor", async () => {
    Contactmessage.findOne.mockResolvedValue(row({ id: 4, fromAdmin: false }));
    await expect(contactService.deleteMessage(4)).rejects.toMatchObject({
      status: 403,
    });
    expect(Contactmessage.destroy).not.toHaveBeenCalled();
  });

  it("refuses an unknown message or an invalid id", async () => {
    Contactmessage.findOne.mockResolvedValue(null);
    await expect(contactService.deleteMessage(4)).rejects.toMatchObject({
      status: 404,
    });
    await expect(contactService.deleteMessage(-1)).rejects.toThrow(
      ContactError,
    );
    expect(Contactmessage.destroy).not.toHaveBeenCalled();
  });
});
