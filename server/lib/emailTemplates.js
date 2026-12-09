// The emails Kinkograph sends, their default texts and how they are rendered.
//
// Each template has a subject (plain text) and an HTML body, both with
// named variables written {{name}}. The body is wrapped in the shared
// layout (header, signature, disclaimer). Admins can edit the subject and
// the body from the Emails tab of the admin page: the edited versions are
// stored in the `emailtemplates` table (see emailTemplateService.js), these
// are the defaults, used whenever a template was never edited or the
// database can't be read.

export const MAIN_DOMAIN = "kinkograph.com";

export const EMAIL_FROM = "Kinkograph <info@kinkograph.com>";

// Each variable: its name, what it holds and a sample value (for the
// preview and the test emails). A `trustedHtml` value is HTML written by an
// admin, inserted as is: every other value is escaped.
export const EMAIL_TEMPLATES = [
  {
    key: "passwordRecovery",
    name: "Password recovery",
    description:
      "Sent when someone asks for a new password, with the link to set it (valid 10 minutes).",
    variables: [
      {
        name: "username",
        description: "Username of the account ('there' when unknown)",
        sample: "jane",
      },
      {
        name: "email",
        description: "Email address the link was requested for",
        sample: "jane@example.com",
      },
      {
        name: "link",
        description: "Link to the page where the new password is set",
        sample: `https://${MAIN_DOMAIN}/recoverpwd/sample-token`,
      },
    ],
    subject: "Kinkograph.com | Reset your password with this link",
    html: `Hello {{username}},<br/>
<br/>
A recover-link has been requested for this email address.
By following this link you'll be able to generate a new password for your account.<br/>
<b>If you did not request this, ignore this email</b> and nothing else will happen.<br/>
<br/>
This link will only be active for 10 minutes.<br/>
<a href="{{link}}">{{link}}</a><br/>`,
  },
  {
    key: "emailVerification",
    name: "Email verification",
    description:
      "Sent after signing up, with the link that verifies the email address (valid 24 hours).",
    variables: [
      {
        name: "username",
        description: "Username of the account ('there' when unknown)",
        sample: "jane",
      },
      {
        name: "email",
        description: "Email address to verify",
        sample: "jane@example.com",
      },
      {
        name: "link",
        description: "Link that verifies the email address",
        sample: `https://${MAIN_DOMAIN}/emailverify/sample-token`,
      },
    ],
    subject: "Kinkograph.com | Confirm your email address with this link",
    html: `Hello {{username}},<br/>
<br/>
Thank you for joining us, and welcome to your next aventure.
Protecting our community is the upmost important: By following the link
underneath you will help us verify the email now linked to your account.
This is the first step in getting the "verified-account" status.<br/>
<br/>
<b>If you did not created an account with us, please ignore this email</b> and nothing else will happen.<br/>
Feel free anytime to respond to this mail in order to contact us.<br/>
<br/>
This link will only be active for 24 hours.<br/>
<a href="{{link}}">{{link}}</a><br/>`,
  },
  {
    key: "emailVerifiedNotice",
    name: "New verified email (to the admin)",
    description:
      "Sent to the admin address (ADMIN_EMAIL) when a user has verified their email address.",
    variables: [
      {
        name: "email",
        description: "The email address that has just been verified",
        sample: "jane@example.com",
      },
    ],
    subject: "Kinkograph | New User's email validated!",
    html: `The following email has just been validated: {{email}}`,
  },
  {
    key: "adminMessage",
    name: "Message from an admin",
    description:
      "Free-form email sent by an admin through POST /mail: the subject and the message are given with each email.",
    variables: [
      {
        name: "subject",
        description: "Subject given by the admin",
        sample: "News from Kinkograph",
      },
      {
        name: "message",
        description: "Message written by the admin (HTML, inserted as is)",
        sample: "Hello,<br/><br/>This is a <b>sample</b> message.",
        trustedHtml: true,
      },
    ],
    subject: "{{subject}}",
    html: `{{message}}<br/>`,
  },
];

export const findDefaultTemplate = (key) =>
  EMAIL_TEMPLATES.find((template) => template.key === key);

export const sampleValues = (template) =>
  Object.fromEntries(template.variables.map((v) => [v.name, v.sample]));

const HTML_ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);

const VARIABLE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

/**
 * Replaces the {{name}} of `text` with the values. With `escape`, the values
 * are HTML-escaped, except the ones named in `trusted`. An unknown variable
 * is left as written, so that a typo shows in the preview.
 */
export const fillVariables = (
  text,
  values,
  { escape = false, trusted = [] } = {},
) =>
  String(text ?? "").replace(VARIABLE, (match, name) => {
    if (!Object.prototype.hasOwnProperty.call(values, name)) return match;
    const value = values[name] ?? "";
    return escape && !trusted.includes(name)
      ? escapeHtml(value)
      : String(value);
  });

const emailDisclaimer = `
  <hr size="1px" width="100%" color="#CCC">
  <br/>
  <span style="color: #999">
  <b>Eco friendly</b><br/>
  Please do not print this email unless it is necessary.
  Every unprinted email helps the environment.<br/><br/>
  <b>Confidentiality</b><br/>
  The information transmitted by this email is intended only for the person or
  entity to which it is addressed. This email may contain proprietary,
  business-confidential and/or privileged material. If you are not the
  intended recipient of this message, be aware that any use, review,
  retransmission, distribution, reproduction or any action taken in
  reliance upon this message is strictly prohibited. If you received this in error,
  please contact the sender and delete the material from all computers.<br/><br/>
  <b>Cyber Security</b><br/>
  Do not click on links or attachments from senders that you do not recognize.
  Be especially wary of .zip or other compressed or executable file types.
  Do not provide sensitive personal information (like usernames and passwords) over email.
  Watch for email senders that use suspicious or misleading domain names.
  If you can’t tell if an email is legitimate or not, please transfer it to us at <u>info@kinkograph.com</u>.
  Be especially cautious when opening attachments or clicking links if you receive an email
  containing a warning banner indicating that it originated from an external source.<br/><br/>
  <b>Virus transmission</b><br/>
  Warning: Although taking reasonable precautions to ensure no viruses or malicious
  software are present in this email, the sender cannot accept responsibility for any
  loss or damage arising from the use of this email or attachments.<br/><br/>
  <b>Personal opinions</b><br/>
  All views and opinions expressed in this email message are the personal opinions
  of the author and do not represent those of the company. No liability can be held
  for any damages, however, caused, to any recipients of this message.<br/><br/>
  <b>GDPR</b><br/>
  Kinkograph is compliant with the General Data Protection Regulation (GDPR) (EU) 2016/679.
  We are committed to guaranteeing the security and protection of the private information
  that we process. To understand more about how we collect, store, and process your personal
  information in compliance with GDPR, please take a look at our privacy policy
  </span>`;

/** The shared layout around every body: header, signature, disclaimer. */
export const wrapInLayout = (
  body,
) => `<div style="font-family: Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.5; color: #222;">
  <div style="padding: 0 0 12px; margin-bottom: 20px; border-bottom: 2px solid #c6a75e; letter-spacing: 4px; font-size: 13px; color: #111;">
    <a href="https://${MAIN_DOMAIN}" style="color: #111; text-decoration: none;">KINKOGRAPH</a>
  </div>
  ${body}
  <br/>
  Kinkograph<br/>
  <i>Curated photographs to inspire</i><br/>
  <br/>
  ${emailDisclaimer}
</div>`;

/**
 * Renders a subject and an HTML body with the values of their variables:
 * the subject on one line, the body escaped and wrapped in the layout.
 */
export const renderEmailTemplate = (
  { subject, html },
  values,
  variables = [],
) => {
  const trusted = variables.filter((v) => v.trustedHtml).map((v) => v.name);
  return {
    subject: fillVariables(subject, values)
      .replace(/[\r\n]+/g, " ")
      .trim(),
    html: wrapInLayout(fillVariables(html, values, { escape: true, trusted })),
  };
};
