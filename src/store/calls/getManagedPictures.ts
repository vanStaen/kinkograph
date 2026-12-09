import { apiRequest } from "../../helpers/api";

export type AdultFilter = "all" | "yes" | "no";

export interface ManagedPicturesFilters {
  /** Only pictures with this tag (or without it, with `withoutTag`) */
  tag?: string | null;
  withoutTag?: boolean;
  adult?: AdultFilter;
  /** A picture id (e.g. 123 or #123) or a part of its original name */
  search?: string;
}

export interface ManagedPicture {
  id: number;
  key: string;
  original_name?: string | null;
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
  { tag, withoutTag, adult, search }: ManagedPicturesFilters = {},
) => {
  const params = new URLSearchParams({
    page: `${page}`,
    pageSize: `${pageSize}`,
  });
  if (tag) {
    params.set("tag", tag);
    if (withoutTag) params.set("withoutTag", "true");
  }
  if (adult && adult !== "all") params.set("adult", adult);
  if (search?.trim()) params.set("search", search.trim());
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
