import { Emailtemplate } from "../../models/Emailtemplate.js";
import {
  EMAIL_TEMPLATES,
  findDefaultTemplate,
  renderEmailTemplate,
  sampleValues,
} from "../../lib/emailTemplates.js";
import { preferencesLink } from "../../lib/emailPreferences.js";

// The unsubscribe footer of an email sent to `recipient`
const footerFor = (recipient) =>
  recipient ? { recipient, preferencesLink: preferencesLink(recipient) } : {};

export const MAX_SUBJECT_LENGTH = 300;
export const MAX_HTML_LENGTH = 100000;

export class EmailTemplateError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const defaultOf = (key) => {
  const template = findDefaultTemplate(key);
  if (!template) {
    throw new EmailTemplateError(`Unknown email template: ${key}`, 404);
  }
  return template;
};

// What the admin API answers for a template: its texts (edited or default),
// the defaults, the variables and whether it was edited.
const describe = (template, row) => ({
  key: template.key,
  name: template.name,
  description: template.description,
  variables: template.variables.map(({ name, description, sample }) => ({
    name,
    description,
    sample,
  })),
  subject: row?.subject ?? template.subject,
  html: row?.html ?? template.html,
  defaultSubject: template.subject,
  defaultHtml: template.html,
  customized: Boolean(row),
  updatedAt: row?.updatedAt ?? null,
});

const checkDraft = (draft) => {
  const subject = draft?.subject;
  const html = draft?.html;
  if (typeof subject !== "string" || subject.trim() === "") {
    throw new EmailTemplateError("Please provide a subject!");
  }
  if (typeof html !== "string" || html.trim() === "") {
    throw new EmailTemplateError("Please provide an email body!");
  }
  if (subject.length > MAX_SUBJECT_LENGTH) {
    throw new EmailTemplateError(
      `The subject is too long (${MAX_SUBJECT_LENGTH} characters at most).`,
    );
  }
  if (html.length > MAX_HTML_LENGTH) {
    throw new EmailTemplateError(
      `The email body is too long (${MAX_HTML_LENGTH} characters at most).`,
    );
  }
  return { subject, html };
};

export const emailTemplateService = {
  // Every template, edited or not (admin)
  async listTemplates() {
    const rows = await Emailtemplate.findAll();
    const byKey = new Map(rows.map((row) => [row.key, row]));
    return EMAIL_TEMPLATES.map((template) =>
      describe(template, byKey.get(template.key)),
    );
  },

  async getTemplate(key) {
    const template = defaultOf(key);
    return describe(template, await Emailtemplate.findByPk(key));
  },

  async saveTemplate(key, draft) {
    const template = defaultOf(key);
    const { subject, html } = checkDraft(draft);
    await Emailtemplate.upsert({ key, subject, html });
    return describe(template, await Emailtemplate.findByPk(key));
  },

  // Back to the default text: the edited version is deleted
  async resetTemplate(key) {
    const template = defaultOf(key);
    await Emailtemplate.destroy({ where: { key } });
    return describe(template, null);
  },

  /**
   * The subject and body to send for `key`: the edited version, or the
   * default one when it was never edited or when the database can't be
   * read. Never throws for a known key: sending an email must not fail
   * because of the template store.
   */
  async resolveTemplate(key) {
    const template = defaultOf(key);
    try {
      const row = await Emailtemplate.findByPk(key);
      if (row?.subject && row?.html) {
        return { subject: row.subject, html: row.html };
      }
    } catch (err) {
      console.warn(
        `Email template "${key}" could not be read, the default is used:`,
        err?.message ?? err,
      );
    }
    return { subject: template.subject, html: template.html };
  },

  /**
   * The email `key` with these values, ready to send to `recipient` (its
   * unsubscribe footer links to the email preferences of that address).
   */
  async renderEmail(key, values, recipient) {
    const template = defaultOf(key);
    const texts = await this.resolveTemplate(key);
    return renderEmailTemplate(
      texts,
      values,
      template.variables,
      footerFor(recipient),
    );
  },

  /**
   * A draft (not saved yet) rendered with the sample values: for the
   * preview and the test emails of the admin page. With `recipient`, the
   * unsubscribe footer of that address (the preview shows a sample one).
   */
  renderSample(key, draft, recipient = "jane@example.com") {
    const template = defaultOf(key);
    return renderEmailTemplate(
      checkDraft(draft),
      sampleValues(template),
      template.variables,
      footerFor(recipient),
    );
  },
};
