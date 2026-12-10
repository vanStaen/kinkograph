import { apiRequest } from "../../helpers/api";

/** Why a picture is suspected to be 18+ */
export type AdultSuspectReason =
  /** One of its tags names explicit content */
  | { type: "keyword"; tag: string; word: string }
  /** One of its tags is mostly found on 18+ pictures */
  | { type: "tag"; tag: string; adult: number; total: number }
  /** It looks like (near duplicate of) the 18+ picture `id` */
  | { type: "similar"; id: number; similarity: number };

export interface AdultSuspect {
  id: number;
  key: string;
  userId: number | null;
  tags?: string | null;
  /** How likely it is 18+ (0-1) */
  score: number;
  reasons: AdultSuspectReason[];
  /** Signed URL of the thumbnail, null when it could not be signed */
  thumbUrl: string | null;
}

/** The pictures not flagged 18+ that probably should be, most likely first */
export const getAdultSuspects = () =>
  apiRequest<{ pictures: AdultSuspect[]; total: number }>(
    "/pictures/adult-suspects",
  );

/** These pictures are not 18+: no longer suggested */
export const patchAdultChecked = (ids: number[]) =>
  apiRequest<{ updated: number }>("/pictures/adult-suspects/checked", {
    method: "PATCH",
    body: { ids },
  });
