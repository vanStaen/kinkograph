/**
 * @jest-environment node
 */
jest.mock("../../models/Emailtemplate.js", () => ({
  Emailtemplate: {
    findAll: jest.fn(),
    findByPk: jest.fn(),
    upsert: jest.fn(),
    destroy: jest.fn(),
  },
}));

const { Emailtemplate } = require("../../models/Emailtemplate.js");
const {
  emailTemplateService,
  EmailTemplateError,
  MAX_SUBJECT_LENGTH,
} = require("./emailTemplateService.js");
const {
  EMAIL_TEMPLATES,
  findDefaultTemplate,
} = require("../../lib/emailTemplates.js");

const recovery = findDefaultTemplate("passwordRecovery");
const edited = {
  key: "passwordRecovery",
  subject: "New password for {{username}}",
  html: "<p>Hi {{username}}: {{link}}</p>",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

beforeEach(() => {
  Object.values(Emailtemplate).forEach((f) => f.mockReset());
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => console.warn.mockRestore());

describe("resolveTemplate", () => {
  it("uses the default when the template was never edited", async () => {
    Emailtemplate.findByPk.mockResolvedValue(null);
    await expect(
      emailTemplateService.resolveTemplate("passwordRecovery"),
    ).resolves.toEqual({ subject: recovery.subject, html: recovery.html });
  });

  it("uses the edited version", async () => {
    Emailtemplate.findByPk.mockResolvedValue(edited);
    await expect(
      emailTemplateService.resolveTemplate("passwordRecovery"),
    ).resolves.toEqual({ subject: edited.subject, html: edited.html });
  });

  it("falls back to the default when the database can't be read", async () => {
    Emailtemplate.findByPk.mockRejectedValue(new Error("ECONNREFUSED"));
    await expect(
      emailTemplateService.resolveTemplate("passwordRecovery"),
    ).resolves.toEqual({ subject: recovery.subject, html: recovery.html });
    expect(console.warn).toHaveBeenCalled();
  });

  it("refuses an unknown template", async () => {
    await expect(
      emailTemplateService.resolveTemplate("nope"),
    ).rejects.toBeInstanceOf(EmailTemplateError);
  });
});

describe("renderEmail", () => {
  it("renders the edited version with escaped values", async () => {
    Emailtemplate.findByPk.mockResolvedValue(edited);
    const email = await emailTemplateService.renderEmail("passwordRecovery", {
      username: "<img src=x onerror=alert(1)>",
      link: "https://kinkograph.com/recoverpwd/t",
      email: "a@b.c",
    });
    expect(email.subject).toBe("New password for <img src=x onerror=alert(1)>");
    expect(email.html).toContain(
      "<p>Hi &lt;img src=x onerror=alert(1)&gt;: https://kinkograph.com/recoverpwd/t</p>",
    );
    expect(email.html).toContain("GDPR");
  });

  it("still renders when the database fails", async () => {
    Emailtemplate.findByPk.mockRejectedValue(new Error("down"));
    const email = await emailTemplateService.renderEmail(
      "emailVerifiedNotice",
      {
        email: "jane@example.com",
      },
    );
    expect(email.subject).toBe("Kinkograph | New User's email validated!");
    expect(email.html).toContain(
      "The following email has just been validated: jane@example.com",
    );
  });
});

describe("listTemplates", () => {
  it("lists every template, edited or not", async () => {
    Emailtemplate.findAll.mockResolvedValue([edited]);
    const list = await emailTemplateService.listTemplates();
    expect(list.map((t) => t.key)).toEqual(EMAIL_TEMPLATES.map((t) => t.key));
    const first = list.find((t) => t.key === "passwordRecovery");
    expect(first).toMatchObject({
      customized: true,
      subject: edited.subject,
      html: edited.html,
      defaultSubject: recovery.subject,
      defaultHtml: recovery.html,
      updatedAt: edited.updatedAt,
    });
    expect(first.variables.map((v) => v.name)).toEqual([
      "username",
      "email",
      "link",
    ]);
    const other = list.find((t) => t.key === "emailVerification");
    expect(other.customized).toBe(false);
  });

  it("does not hide a database error from the admin", async () => {
    Emailtemplate.findAll.mockRejectedValue(new Error("down"));
    await expect(emailTemplateService.listTemplates()).rejects.toThrow("down");
  });
});

describe("saveTemplate", () => {
  it("saves the subject and the body", async () => {
    Emailtemplate.findByPk.mockResolvedValue(edited);
    const saved = await emailTemplateService.saveTemplate("passwordRecovery", {
      subject: edited.subject,
      html: edited.html,
      key: "ignored",
    });
    expect(Emailtemplate.upsert).toHaveBeenCalledWith({
      key: "passwordRecovery",
      subject: edited.subject,
      html: edited.html,
    });
    expect(saved.customized).toBe(true);
  });

  it.each([
    [{ subject: "", html: "x" }, "subject"],
    [{ subject: "x", html: "  " }, "body"],
    [{ subject: "x".repeat(MAX_SUBJECT_LENGTH + 1), html: "x" }, "too long"],
    [undefined, "subject"],
  ])("refuses %j", async (draft, message) => {
    await expect(
      emailTemplateService.saveTemplate("passwordRecovery", draft),
    ).rejects.toThrow(message);
    expect(Emailtemplate.upsert).not.toHaveBeenCalled();
  });

  it("answers 404 for an unknown template", async () => {
    await expect(
      emailTemplateService.saveTemplate("nope", { subject: "a", html: "b" }),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe("resetTemplate", () => {
  it("deletes the edited version and returns the default", async () => {
    const reset = await emailTemplateService.resetTemplate("passwordRecovery");
    expect(Emailtemplate.destroy).toHaveBeenCalledWith({
      where: { key: "passwordRecovery" },
    });
    expect(reset).toMatchObject({
      customized: false,
      subject: recovery.subject,
      html: recovery.html,
    });
  });
});

describe("renderSample", () => {
  it("renders a draft with the sample values", () => {
    const email = emailTemplateService.renderSample("passwordRecovery", {
      subject: "For {{username}}",
      html: "<a href='{{link}}'>go</a>",
    });
    expect(email.subject).toBe("For jane");
    expect(email.html).toContain(
      "<a href='https://kinkograph.com/recoverpwd/sample-token'>go</a>",
    );
    expect(Emailtemplate.findByPk).not.toHaveBeenCalled();
  });
});
