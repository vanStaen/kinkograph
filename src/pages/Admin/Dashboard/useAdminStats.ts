import { useCallback, useEffect, useRef, useState } from "react";

import { AdminStats } from "./adminTypes";
import { archiveUser, deleteUser, fetchAdminStats } from "./adminApi";

export interface AdminStatsState {
  stats: AdminStats | null;
  error: unknown;
  loading: boolean;
  reload: () => Promise<void>;
  archive: (userId: number, archived: boolean) => Promise<void>;
  remove: (userId: number) => Promise<void>;
}

/**
 * The statistics of the dashboard, loaded once the first time `enabled` is
 * true (a dashboard tab is opened), and kept while switching tabs. They are
 * reloaded after archiving, restoring or deleting a user.
 */
export const useAdminStats = (enabled: boolean): AdminStatsState => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const requested = useRef(false);
  // Only the answer of the last request is kept
  const lastRequest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++lastRequest.current;
    setLoading(true);
    try {
      const result = await fetchAdminStats();
      if (request !== lastRequest.current) return;
      setStats(result);
      setError(null);
    } catch (err) {
      if (request !== lastRequest.current) return;
      setError(err);
    } finally {
      if (request === lastRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled && !requested.current) {
      requested.current = true;
      reload();
    }
  }, [enabled, reload]);

  // The row changes at once, then the statistics are reloaded: archived
  // accounts are not counted as users.
  const archive = useCallback(
    async (userId: number, archived: boolean) => {
      await archiveUser(userId, archived);
      setStats(
        (current) =>
          current && {
            ...current,
            users: {
              ...current.users,
              list: current.users.list.map((u) =>
                u.id === userId ? { ...u, archived } : u,
              ),
            },
          },
      );
      reload();
    },
    [reload],
  );

  const remove = useCallback(
    async (userId: number) => {
      await deleteUser(userId);
      setStats(
        (current) =>
          current && {
            ...current,
            users: {
              ...current.users,
              list: current.users.list.filter((u) => u.id !== userId),
            },
          },
      );
      reload();
    },
    [reload],
  );

  return { stats, error, loading, reload, archive, remove };
};
