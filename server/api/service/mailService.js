import jsonwebtoken from "jsonwebtoken";
import sgMail from "@sendgrid/mail";
import "../../helpers/loadEnv.js";
import { User } from "../../models/User.js";
import { EMAIL_FROM, MAIN_DOMAIN } from "../../lib/emailTemplates.js";
import { emailTemplateService } from "./emailTemplateService.js";
import { unsubscribeHeaders } from "../../lib/emailPreferences.js";

sgMail.setApiKey(process.env.KINKOGRAPH_SENDGRID_API_KEY);

// The username of the account using this email, "there" when unknown (the
// emails then start with "Hello there,")
const usernameOf = async (email) => {
  try {
    const user = await User.findOne({
      where: { email },
      attributes: ["username"],
    });
    return user?.username || "there";
  } catch {
    return "there";
  }
};

// Why SendGrid did not send an email, in words an admin can act on
export const describeSendError = (err) => {
  const status = err?.code ?? err?.response?.statusCode;
  const detail = err?.response?.body?.errors?.[0]?.message ?? err?.message;
  if (status === 401) {
    return "SendGrid refused the API key (401): check KINKOGRAPH_SENDGRID_API_KEY.";
  }
  if (status === 403) {
    return `SendGrid refused to send (403): ${
      detail ?? "the API key may lack the Mail Send permission"
    }. The sender (${EMAIL_FROM}) must be a verified sender identity.`;
  }
  return `SendGrid could not send the email${status ? ` (${status})` : ""}${
    detail ? `: ${detail}` : "."
  }`;
};

// Logs a SendGrid error with its reasons spelled out (Node prints the
// nested list of errors as "[Array]")
const logSendError = (err) => {
  const errors = err?.response?.body?.errors;
  console.log(
    `SendGrid error${err?.code ? ` ${err.code}` : ""}:`,
    errors ? JSON.stringify(errors, null, 2) : err,
  );
};

export class MailError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

export const mailService = {
  // Sends a rendered email. Returns true when SendGrid accepted it. Its
  // headers let mail clients offer their own "Unsubscribe" button.
  async deliver(sendto, { subject, html }) {
    try {
      await sgMail.send({
        from: EMAIL_FROM,
        to: sendto,
        subject,
        html,
        headers: unsubscribeHeaders(sendto),
      });
      return true;
    } catch (err) {
      logSendError(err);
      return false;
    }
  },

  // Sends the email `key` (see lib/emailTemplates.js), in its edited
  // version when an admin edited it. Every email ends with the link to
  // unsubscribe (the email preferences of `sendto`).
  async send(sendto, key, values) {
    let email;
    try {
      email = await emailTemplateService.renderEmail(key, values, sendto);
    } catch (err) {
      console.log(err);
      return false;
    }
    return this.deliver(sendto, email);
  },

  // Free-form email of an admin
  async mail(sendto, subject, body) {
    return this.send(sendto, "adminMessage", { subject, message: body });
  },

  async recover(sendto) {
    const recoveryToken = jsonwebtoken.sign(
      { email: sendto },
      process.env.AUTH_SECRET_KEY_RECOVERY,
      { expiresIn: "10m" },
    );
    return this.send(sendto, "passwordRecovery", {
      username: await usernameOf(sendto),
      email: sendto,
      link: `https://${MAIN_DOMAIN}/recoverpwd/${recoveryToken}`,
    });
  },

  async emailVerify(sendto) {
    const emailVerifyToken = jsonwebtoken.sign(
      { email: sendto },
      process.env.AUTH_SECRET_KEY_EMAILVERIFY,
      { expiresIn: "24h" },
    );
    return this.send(sendto, "emailVerification", {
      username: await usernameOf(sendto),
      email: sendto,
      link: `https://${MAIN_DOMAIN}/emailverify/${emailVerifyToken}`,
    });
  },

  // The link that confirms the new email address of an account
  async emailChange(user, newEmail) {
    const token = jsonwebtoken.sign(
      { userId: user.id, newEmail },
      process.env.AUTH_SECRET_KEY_EMAILVERIFY,
      { expiresIn: "24h" },
    );
    return this.send(newEmail, "emailChange", {
      username: user.username,
      email: newEmail,
      link: `https://${MAIN_DOMAIN}/emailverify/${token}`,
    });
  },

  // Tells the admin that a user has verified their email
  async emailVerifiedNotice(email) {
    return this.send(process.env.ADMIN_EMAIL, "emailVerifiedNotice", {
      email,
    });
  },

  // A draft of the template `key` with its sample values, to the admin
  // Throws a MailError saying why when the email is not sent
  async sendTest(sendto, key, draft) {
    const { subject, html } = emailTemplateService.renderSample(
      key,
      draft,
      sendto,
    );
    if (!process.env.KINKOGRAPH_SENDGRID_API_KEY) {
      throw new MailError(
        "Emails can't be sent: KINKOGRAPH_SENDGRID_API_KEY is not set on the server.",
        503,
      );
    }
    try {
      await sgMail.send({
        from: EMAIL_FROM,
        to: sendto,
        subject: `[Test] ${subject}`,
        html,
        headers: unsubscribeHeaders(sendto),
      });
      return true;
    } catch (err) {
      logSendError(err);
      throw new MailError(describeSendError(err));
    }
  },
};
