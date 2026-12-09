import { apiRequest } from "../../../helpers/api";

export interface EmailVariable {
  name: string;
  description: string;
  /** Used in the preview and the test emails */
  sample: string;
}

export interface EmailTemplate {
  key: string;
  name: string;
  description: string;
  variables: EmailVariable[];
  subject: string;
  html: string;
  defaultSubject: string;
  defaultHtml: string;
  /** Edited by an admin (otherwise the default is sent) */
  customized: boolean;
  updatedAt: string | null;
}

export interface EmailDraft {
  subject: string;
  html: string;
}

const path = (key: string) => `/admin/emails/${encodeURIComponent(key)}`;

export const fetchEmailTemplates = (): Promise<EmailTemplate[]> =>
  apiRequest<EmailTemplate[]>("/admin/emails");

export const saveEmailTemplate = (key: string, draft: EmailDraft) =>
  apiRequest<EmailTemplate>(path(key), { method: "PUT", body: draft });

export const resetEmailTemplate = (key: string) =>
  apiRequest<EmailTemplate>(path(key), { method: "DELETE" });

/** The draft rendered by the server with the sample values */
export const previewEmailTemplate = (key: string, draft: EmailDraft) =>
  apiRequest<EmailDraft>(`${path(key)}/preview`, {
    method: "POST",
    body: draft,
  });

/** Sends the draft, with the sample values, to the logged-in admin */
export const sendTestEmail = (key: string, draft: EmailDraft) =>
  apiRequest<{ sent: boolean; to: string }>(`${path(key)}/test`, {
    method: "POST",
    body: draft,
  });
