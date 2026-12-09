import { Appsetting } from "../../models/Appsetting.js";
import {
  buildMaintenance,
  MAINTENANCE_OFF,
  parseMaintenance,
} from "../../lib/maintenance.js";

const KEY = "maintenance";

// The state is read for every guarded API request: it is kept in memory,
// and read again from the database after this delay (another dyno may have
// changed it).
export const CACHE_TTL_IN_MS = 10000;

let cached = null;
let cachedAt = 0;

export const maintenanceService = {
  /** { enabled, message, since } */
  async get() {
    if (cached && Date.now() - cachedAt < CACHE_TTL_IN_MS) {
      return cached;
    }
    try {
      const row = await Appsetting.findOne({ where: { key: KEY } });
      cached = row ? parseMaintenance(row.value) : { ...MAINTENANCE_OFF };
      cachedAt = Date.now();
    } catch (err) {
      // Keep the last known state: a database hiccup must neither take the
      // app offline, nor bring it back online
      console.error(
        "Could not read the maintenance mode:",
        err?.message ?? err,
      );
      if (!cached) return { ...MAINTENANCE_OFF };
    }
    return cached;
  },

  /** Turns the maintenance mode on or off: { enabled, message? } */
  async set(input) {
    cachedAt = 0;
    const current = await maintenanceService.get();
    const next = buildMaintenance(input, current);
    await Appsetting.upsert({ key: KEY, value: JSON.stringify(next) });
    cached = next;
    cachedAt = Date.now();
    return next;
  },

  /** Forgets the cached state (after a restore of the database, the tests) */
  resetCache() {
    cached = null;
    cachedAt = 0;
  },
};
