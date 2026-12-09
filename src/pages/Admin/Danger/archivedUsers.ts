import { apiRequest } from "../../../helpers/api";

// The ages (days since archived) archived accounts can be deleted at.
// Matches ARCHIVED_AGES on the server.
export const ARCHIVED_AGES = [30, 60, 120, 365] as const;
export type ArchivedAge = (typeof ARCHIVED_AGES)[number];

export interface ArchivedCounts {
  // Every archived account (admins can't be archived)
  total: number;
  // How many were archived for at least that many days
  counts: Record<ArchivedAge, number>;
}

export interface DeleteArchivedResult {
  days: ArchivedAge;
  deleted: number;
  failed: { id: number; username: string; error: string }[];
}

export const fetchArchivedCounts = (): Promise<ArchivedCounts> =>
  apiRequest<ArchivedCounts>("/admin/archived-users");

/** Deletes for good the accounts archived for at least `days`. Admins only. */
export const deleteArchivedUsers = (
  days: ArchivedAge,
): Promise<DeleteArchivedResult> =>
  apiRequest<DeleteArchivedResult>(`/admin/archived-users?days=${days}`, {
    method: "DELETE",
  });
