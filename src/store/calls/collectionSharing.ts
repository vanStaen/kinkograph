import { apiRequest } from "../../helpers/api";
import type { UserSummary } from "../../pages/Profile/profileApi";

/** Invites someone to a collection (its owner only) */
export const postCollaborator = (collectionId: number, userId: number) =>
  apiRequest(`/collections/single/${collectionId}/collaborators`, {
    method: "POST",
    body: { userId },
  });

/** Stops sharing a collection with someone (or cancels their invitation), or leaves it ("me") */
export const deleteCollaborator = (
  collectionId: number,
  userId: number | "me",
) =>
  apiRequest(`/collections/single/${collectionId}/collaborators/${userId}`, {
    method: "DELETE",
  });

/** Adds a picture to a collection; resolves with its pictures */
export const postCollectionPicture = (
  collectionId: number,
  pictureId: number,
): Promise<{ pictures: number[] }> =>
  apiRequest(`/collections/single/${collectionId}/pictures/${pictureId}`, {
    method: "POST",
  });

/** Removes a picture from a collection; resolves with its pictures */
export const deleteCollectionPicture = (
  collectionId: number,
  pictureId: number,
): Promise<{ pictures: number[] }> =>
  apiRequest(`/collections/single/${collectionId}/pictures/${pictureId}`, {
    method: "DELETE",
  });

/** The users one may share a collection with, whose name holds `search` */
export const searchUsersToShareWith = (search: string) =>
  apiRequest<UserSummary[]>(
    `/collections/users?search=${encodeURIComponent(search)}`,
  );

/** Accepts the invitation to a collection; resolves with the collection */
export const postInvitation = (collectionId: number) =>
  apiRequest(`/collections/single/${collectionId}/invitation`, {
    method: "POST",
  });

/** Declines the invitation to a collection */
export const deleteInvitation = (collectionId: number) =>
  apiRequest(`/collections/single/${collectionId}/invitation`, {
    method: "DELETE",
  });
