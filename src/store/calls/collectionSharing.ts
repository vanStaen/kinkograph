import { apiRequest } from "../../helpers/api";
import type { UserSummary } from "../../pages/Profile/profileApi";

/** Shares a collection with someone (its owner only) */
export const postCollaborator = (collectionId: number, userId: number) =>
  apiRequest(`/collections/single/${collectionId}/collaborators`, {
    method: "POST",
    body: { userId },
  });

/** Stops sharing a collection with someone, or leaves it ("me") */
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
