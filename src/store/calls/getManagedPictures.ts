import { apiRequest } from "../../helpers/api";

export type AdultFilter = "all" | "yes" | "no";

export interface ManagedPicturesFilters {
  /** Only pictures with this tag */
  tag?: string | null;
  adult?: AdultFilter;
  /** Only the picture with this id */
  id?: number | null;
}

export interface ManagedPicture {
  id: number;
  key: string;
  tags?: string | null;
  adult_content?: boolean | null;
  /** Signed URL of the thumbnail, null when it could not be signed */
  thumbUrl: string | null;
}

export interface ManagedPicturesPage {
  pictures: ManagedPicture[];
  total: number;
}

/** One page of tagged pictures, for the admin "Pictures" tab. */
export const getManagedPictures = (
  page: number,
  pageSize: number,
  { tag, adult, id }: ManagedPicturesFilters = {},
) => {
  const params = new URLSearchParams({
    page: `${page}`,
    pageSize: `${pageSize}`,
  });
  if (tag) params.set("tag", tag);
  if (adult && adult !== "all") params.set("adult", adult);
  if (id) params.set("id", `${id}`);
  return apiRequest<ManagedPicturesPage>(`/pictures/manage?${params}`);
};

export interface BulkPictureChanges {
  addTags?: string[];
  removeTags?: string[];
  isAdult?: boolean;
}

export interface BulkUpdatedPicture {
  id: number;
  tags: string | null;
  adult_content: boolean | null;
  /** True when the picture lost all its tags (back to moderation) */
  tags_missing: boolean;
}

/** Adds/removes tags and/or sets the 18+ flag of several pictures at once. */
export const patchPicturesBulk = (ids: number[], changes: BulkPictureChanges) =>
  apiRequest<BulkUpdatedPicture[]>("/pictures/bulk", {
    method: "PATCH",
    body: { ids, ...changes },
  });
