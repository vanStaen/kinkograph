import { apiRequest } from "../../../helpers/api";

// Messages written to the team from the footer's "contact" link. Admin only.

export interface ContactThreadMessage {
  id: number;
  text: string;
  /** An answer of the team */
  fromAdmin: boolean;
  read: boolean;
  createdAt: string;
}

export interface ContactThread {
  /** "user-<id>" or "visitor-<email>" */
  key: string;
  /** The member of the thread (username null: deleted); null for a visitor */
  user: {
    id: number;
    username: string | null;
    archived: boolean;
    /** The URL of their avatar; null: the initials show */
    avatarUrl: string | null;
  } | null;
  /** The visitor of the thread; null for a member */
  visitor: { name: string; email: string } | null;
  /** Oldest first */
  messages: ContactThreadMessage[];
  /** Messages the team has not read */
  unreadCount: number;
  /** Marked as resolved by an admin (a new message reopens it) */
  resolved: boolean;
}

export interface AdminContact {
  /** The most recent first */
  threads: ContactThread[];
  unreadCount: number;
}

export const fetchAdminContact = (): Promise<AdminContact> =>
  apiRequest<AdminContact>("/admin/contact");

export const markContactThreadRead = async (key: string): Promise<void> => {
  await apiRequest("/admin/contact/read", { method: "POST", body: { key } });
};

/** Marks a thread as resolved, or reopens it */
export const setContactThreadResolved = async (
  key: string,
  resolved: boolean,
): Promise<void> => {
  await apiRequest("/admin/contact/resolve", {
    method: "POST",
    body: { key, resolved },
  });
};

/** Answers a member, as "kinkograph": it shows on their inbox page */
export const replyToContact = async (
  userId: number,
  text: string,
): Promise<void> => {
  await apiRequest("/admin/contact/reply", {
    method: "POST",
    body: { userId, text },
  });
};

/** Corrects the text of an answer of the team */
export const editContactMessage = async (
  id: number,
  text: string,
): Promise<void> => {
  await apiRequest(`/admin/contact/messages/${id}`, {
    method: "PATCH",
    body: { text },
  });
};

/** Deletes an answer of the team */
export const deleteContactMessage = async (id: number): Promise<void> => {
  await apiRequest(`/admin/contact/messages/${id}`, { method: "DELETE" });
};
