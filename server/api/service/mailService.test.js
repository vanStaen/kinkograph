/**
 * @jest-environment node
 */
// loadEnv.js uses import.meta (ESM only); the tests set the env themselves.
jest.mock("../../helpers/loadEnv.js", () => ({}));
// Never send a real email from the tests
jest.mock("@sendgrid/mail", () => ({
  __esModule: true,
  default: { setApiKey: jest.fn(), send: jest.fn() },
}));
jest.mock("../../models/User.js", () => ({ User: { findOne: jest.fn() } }));
jest.mock("../../models/Emailtemplate.js", () => ({
  Emailtemplate: { findByPk: jest.fn() },
}));

const sgMail = require("@sendgrid/mail").default;
const { User } = require("../../models/User.js");
const { Emailtemplate } = require("../../models/Emailtemplate.js");
const { mailService, MailError } = require("./mailService.js");

beforeEach(() => {
  sgMail.send.mockReset().mockResolvedValue([{ statusCode: 202 }]);
  User.findOne.mockReset().mockResolvedValue({ username: "jane" });
  Emailtemplate.findByPk.mockReset().mockResolvedValue(null);
  process.env.AUTH_SECRET_KEY_RECOVERY = "recovery-secret";
  process.env.AUTH_SECRET_KEY_EMAILVERIFY = "verify-secret";
  process.env.ADMIN_EMAIL = "admin@example.com";
  process.env.KINKOGRAPH_SENDGRID_API_KEY = "SG.test";
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

const sent = () => sgMail.send.mock.calls[0][0];

describe("mailService", () => {
  it("sends the password recovery email with its link", async () => {
    await expect(mailService.recover("jane@example.com")).resolves.toBe(true);
    const email = sent();
    expect(email.to).toBe("jane@example.com");
    expect(email.from).toBe("Kinkograph <mail@kinkograph.com>");
    expect(email.subject).toBe(
      "Kinkograph.com | Reset your password with this link",
    );
    expect(email.html).toContain("Hello jane,");
    expect(email.html).toMatch(
      /<a href="https:\/\/kinkograph\.com\/recoverpwd\/[\w.-]+">/,
    );
  });

  it("sends the edited version of a template", async () => {
    Emailtemplate.findByPk.mockResolvedValue({
      subject: "Verify, {{username}}",
      html: "<p>Click {{link}}</p>",
    });
    await mailService.emailVerify("jane@example.com");
    expect(Emailtemplate.findByPk).toHaveBeenCalledWith("emailVerification");
    expect(sent().subject).toBe("Verify, jane");
    expect(sent().html).toMatch(
      /<p>Click https:\/\/kinkograph\.com\/emailverify\/[\w.-]+<\/p>/,
    );
  });

  it("sends the default when the template store is down", async () => {
    Emailtemplate.findByPk.mockRejectedValue(new Error("down"));
    User.findOne.mockRejectedValue(new Error("down"));
    await expect(mailService.emailVerify("jane@example.com")).resolves.toBe(
      true,
    );
    expect(sent().subject).toBe(
      "Kinkograph.com | Confirm your email address with this link",
    );
    expect(sent().html).toContain("Hello there,");
  });

  it("escapes the username", async () => {
    User.findOne.mockResolvedValue({ username: "<b>eve</b>" });
    await mailService.recover("eve@example.com");
    expect(sent().html).toContain("Hello &lt;b&gt;eve&lt;/b&gt;,");
  });

  it("tells the admin about a verified email, escaped", async () => {
    await mailService.emailVerifiedNotice("<x>@example.com");
    expect(sent().to).toBe("admin@example.com");
    expect(sent().html).toContain("validated: &lt;x&gt;@example.com");
  });

  it("sends the free-form email of an admin as written", async () => {
    await mailService.mail("jane@example.com", "Hello", "<b>News</b>");
    expect(sent().subject).toBe("Hello");
    expect(sent().html).toContain("<b>News</b>");
    expect(sent().html).toContain("GDPR");
  });

  it("returns false when SendGrid refuses the email", async () => {
    sgMail.send.mockRejectedValue(new Error("403"));
    await expect(mailService.recover("jane@example.com")).resolves.toBe(false);
  });

  it("sends a test with the sample values", async () => {
    await mailService.sendTest("admin@example.com", "passwordRecovery", {
      subject: "Hi {{username}}",
      html: "{{link}}",
    });
    expect(sent().to).toBe("admin@example.com");
    expect(sent().subject).toBe("[Test] Hi jane");
    expect(sent().html).toContain(
      "https://kinkograph.com/recoverpwd/sample-token",
    );
  });

  it("tells why a test was refused by SendGrid", async () => {
    sgMail.send.mockRejectedValue(
      Object.assign(new Error("Forbidden"), {
        code: 403,
        response: {
          body: {
            errors: [
              {
                message:
                  "The from address does not match a verified Sender Identity.",
              },
            ],
          },
        },
      }),
    );
    const sending = mailService.sendTest("a@b.c", "passwordRecovery", {
      subject: "s",
      html: "h",
    });
    await expect(sending).rejects.toBeInstanceOf(MailError);
    await expect(sending).rejects.toThrow(
      "does not match a verified Sender Identity",
    );
  });

  it("tells about a wrong API key", async () => {
    sgMail.send.mockRejectedValue(
      Object.assign(new Error("Unauthorized"), { code: 401 }),
    );
    await expect(
      mailService.sendTest("a@b.c", "passwordRecovery", {
        subject: "s",
        html: "h",
      }),
    ).rejects.toThrow("KINKOGRAPH_SENDGRID_API_KEY");
  });

  it("sends no test without an API key", async () => {
    delete process.env.KINKOGRAPH_SENDGRID_API_KEY;
    await expect(
      mailService.sendTest("a@b.c", "passwordRecovery", {
        subject: "s",
        html: "h",
      }),
    ).rejects.toMatchObject({ status: 503 });
    expect(sgMail.send).not.toHaveBeenCalled();
  });
});

describe("unsubscribe footer", () => {
  beforeEach(() => {
    process.env.EMAIL_PREFERENCES_SECRET = "preferences-secret";
  });

  it("ends every email with the link to the preferences of its address", async () => {
    const { makePreferencesToken } = require("../../lib/emailPreferences.js");
    const token = makePreferencesToken("jane@example.com");
    await mailService.recover("jane@example.com");
    const email = sent();
    expect(email.html).toContain("This email was sent to jane@example.com.");
    expect(email.html).toContain(
      `<a href="https://kinkograph.com/email-preferences/${token}"`,
    );
    expect(email.html).toContain(">Unsubscribe</a>");
    expect(email.headers).toEqual({
      "List-Unsubscribe": `<https://kinkograph.com/emailsettings/unsubscribe/${token}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  });

  it("adds it to the edited templates too", async () => {
    Emailtemplate.findByPk.mockResolvedValue({
      subject: "Hi",
      html: "<p>Edited</p>",
    });
    await mailService.mail("john@example.com", "Hi", "Hello");
    expect(sent().html).toContain("This email was sent to john@example.com.");
    expect(sent().html).toContain(">Unsubscribe</a>");
  });
});
