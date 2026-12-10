import { apiRequest } from "../../helpers/api";

/** The page of the conversation with the team, for members */
export const INBOX_PATH = "/inbox";
/** The same conversation, for visitors and guests (no account) */
export const CONTACT_PATH = "/contact";

/** The name the team writes under */
export const CONTACT_NAME = "kinkograph";

/** Most characters a contact message can have (same as the server) */
export const CONTACT_MESSAGE_MAX_LENGTH = 2000;

export interface ContactMessage {
  id: number;
  text: string;
  /** An answer of the team, else written by the member or visitor */
  fromAdmin: boolean;
  read: boolean;
  createdAt: string;
}

export interface VisitorContactInput {
  name: string;
  email: string;
  text: string;
  /** Hidden field: only bots fill it */
  honeypot?: string;
}

/** The contact conversation of the logged-in member, oldest first */
export const getContactThread = async (): Promise<ContactMessage[]> =>
  (await apiRequest<{ messages: ContactMessage[] }>("/contactmessage"))
    ?.messages ?? [];

/** A member writes to the team */
export const postContactMessage = async (
  text: string,
): Promise<ContactMessage> =>
  (
    await apiRequest<{ message: ContactMessage }>("/contactmessage", {
      method: "POST",
      body: { text },
    })
  ).message;

/** A visitor (or a guest) writes to the team */
export const postVisitorContactMessage = async (
  input: VisitorContactInput,
): Promise<ContactMessage> =>
  (
    await apiRequest<{ message: ContactMessage }>("/contactmessage", {
      method: "POST",
      body: input,
    })
  ).message;

/** Marks the answers of the team as read */
export const postContactRead = async (): Promise<void> => {
  await apiRequest("/contactmessage/read", { method: "POST" });
};
