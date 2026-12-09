import jsonwebtoken from "jsonwebtoken";
import sgMail from "@sendgrid/mail";
import "../../helpers/loadEnv.js";
import { User } from "../../models/User.js";
import { EMAIL_FROM, MAIN_DOMAIN } from "../../lib/emailTemplates.js";
import { emailTemplateService } from "./emailTemplateService.js";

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

export const mailService = {
  // Sends a rendered email. Returns true when SendGrid accepted it.
  async deliver(sendto, { subject, html }) {
    try {
      await sgMail.send({ from: EMAIL_FROM, to: sendto, subject, html });
      return true;
    } catch (err) {
      console.log(err);
      return false;
    }
  },

  // Sends the email `key` (see lib/emailTemplates.js), in its edited
  // version when an admin edited it
  async send(sendto, key, values) {
    let email;
    try {
      email = await emailTemplateService.renderEmail(key, values);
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

  // Tells the admin that a user has verified their email
  async emailVerifiedNotice(email) {
    return this.send(process.env.ADMIN_EMAIL, "emailVerifiedNotice", {
      email,
    });
  },

  // A draft of the template `key` with its sample values, to the admin
  async sendTest(sendto, key, draft) {
    const { subject, html } = emailTemplateService.renderSample(key, draft);
    return this.deliver(sendto, { subject: `[Test] ${subject}`, html });
  },
};
