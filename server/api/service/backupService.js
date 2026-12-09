import db from "../../models/index.js";
import {
  BEFORE_RESTORE_SUFFIX,
  BackupError,
  backupKey,
  buildBackupDocument,
  castArrays,
  countRows,
  keepColumns,
  modelTableName,
  orderModels,
  parseBackupDocument,
} from "../../lib/databaseBackup.js";
import * as storage from "../../helpers/S3/backupStorage.js";
import { maintenanceService } from "./maintenanceService.js";
import { updateSchema } from "../../lib/schemaUpdates.js";

// Rows inserted per INSERT statement on a restore
const INSERT_CHUNK_SIZE = 500;

const quote = (name) => `"${String(name).replace(/"/g, '""')}"`;

// One backup, restore or deletion at a time (on this server)
let busy = false;

const exclusive = async (task) => {
  if (busy) {
    throw new BackupError(
      "A backup or a restore is already running, try again in a moment",
      409,
    );
  }
  busy = true;
  try {
    return await task();
  } finally {
    busy = false;
  }
};

/**
 * Calls the S3 bucket of the backups. Its failures tell the admin what is
 * wrong (missing key or permission, no such bucket...): they are answered
 * with S3's own message.
 */
const s3 = async (action, ...args) => {
  try {
    return await storage[action](...args);
  } catch (err) {
    if (err?.name === "NoSuchKey") {
      throw new BackupError("This backup does not exist (any more)", 404);
    }
    console.error(`S3 backups (${action}):`, err);
    throw new BackupError(
      `The backup bucket ${storage.getBackupBucket()} refused the request: ${
        err?.name ?? "Error"
      }: ${err?.message ?? err}`,
      502,
    );
  }
};

const checkKey = (key) => {
  if (!storage.isBackupKey(key)) {
    throw new BackupError(`${key} is not a backup of Kinkograph`);
  }
};

// Every model of the app, parents before children
const models = () => orderModels(Object.values(db.sequelize.models));

// The columns of a table and their SQL types, as the database has them
const columnTypes = async (table) => {
  const columns = await db.sequelize.query(
    `SELECT a.attname AS "column", format_type(a.atttypid, a.atttypmod) AS "type"
     FROM pg_attribute a
     WHERE a.attrelid = to_regclass(:table) AND a.attnum > 0 AND NOT a.attisdropped`,
    {
      replacements: { table: quote(table) },
      type: db.sequelize.QueryTypes.SELECT,
    },
  );
  return Object.fromEntries(columns.map(({ column, type }) => [column, type]));
};

// An array as a typed literal, ARRAY[...]::integer[]: an empty one has no type
const castArray = (value, type) =>
  db.sequelize.literal(
    `${db.sequelize.getQueryInterface().queryGenerator.escape(value)}::${type}`,
  );

// The attributes of a model, by column name (what bulkInsert expects)
const attributesByField = (model) =>
  Object.fromEntries(
    Object.values(model.rawAttributes).map((attribute) => [
      attribute.field,
      attribute,
    ]),
  );

const readTables = async () => {
  const tables = {};
  for (const model of models()) {
    const table = modelTableName(model);
    const orderBy = model.primaryKeyAttributes
      .map((name) => quote(model.rawAttributes[name]?.field ?? name))
      .join(", ");
    tables[table] = await db.sequelize.query(
      `SELECT * FROM ${quote(table)}${orderBy ? ` ORDER BY ${orderBy}` : ""}`,
      { type: db.sequelize.QueryTypes.SELECT },
    );
  }
  return tables;
};

const saveBackup = async (suffix = "") => {
  const createdAt = new Date();
  const tables = await readTables();
  const key = backupKey(createdAt, suffix);
  await s3(
    "putBackup",
    key,
    JSON.stringify(buildBackupDocument(tables, createdAt)),
  );
  return { key, createdAt: createdAt.toISOString(), rows: countRows(tables) };
};

// The next id of each auto-increment column: after the highest restored one
const resetSequences = async (model, transaction) => {
  const table = modelTableName(model);
  const columns = Object.values(model.rawAttributes).filter(
    (attribute) => attribute.autoIncrement,
  );
  for (const { field } of columns) {
    await db.sequelize.query(
      `SELECT setval(pg_get_serial_sequence(:table, :field), COALESCE(MAX(${quote(
        field,
      )}), 0) + 1, false) FROM ${quote(table)}`,
      { replacements: { table: quote(table), field }, transaction },
    );
  }
};

const queryInterface = () => db.sequelize.getQueryInterface();

// In one transaction: empties every table, then inserts the rows of the
// backup, parents before children, and moves the sequences after them
const restoreTables = (tables, ordered, types, restored) =>
  db.sequelize.transaction(async (transaction) => {
    await db.sequelize.query(
      `TRUNCATE ${ordered
        .map((model) => quote(modelTableName(model)))
        .join(", ")} RESTART IDENTITY CASCADE`,
      { transaction },
    );
    for (const model of ordered) {
      const table = modelTableName(model);
      const rows = castArrays(
        keepColumns(tables[table] ?? [], Object.keys(types[table])),
        types[table],
        castArray,
      );
      for (let i = 0; i < rows.length; i += INSERT_CHUNK_SIZE) {
        await queryInterface().bulkInsert(
          table,
          rows.slice(i, i + INSERT_CHUNK_SIZE),
          { transaction },
          attributesByField(model),
        );
      }
      await resetSequences(model, transaction);
      restored[table] = rows.length;
    }
  });

export const backupService = {
  /** The backups on S3, newest first */
  list: () => s3("listBackups"),

  /** Saves every table of the database in a new backup file on S3 */
  create: () => exclusive(() => saveBackup()),

  /** Deletes a backup file from S3, for good */
  remove: (key) =>
    exclusive(async () => {
      checkKey(key);
      await s3("deleteBackup", key);
      return { key };
    }),

  /**
   * Replaces all the content of the database with a backup, in a single
   * transaction: nothing changes if any of it fails. The current content is
   * saved first, in a backup of its own.
   */
  restore: (key) =>
    exclusive(async () => {
      checkKey(key);
      const { tables } = parseBackupDocument(await s3("getBackup", key));
      const safety = await saveBackup(BEFORE_RESTORE_SUFFIX);

      const ordered = models();
      const types = {};
      for (const model of ordered) {
        const table = modelTableName(model);
        types[table] = await columnTypes(table);
      }

      const restored = {};
      try {
        await restoreTables(tables, ordered, types, restored);
      } catch (err) {
        console.error("Restore of the backup failed:", err);
        throw new BackupError(
          `The restore failed and was undone, the database is unchanged: ${
            err?.message ?? err
          }`,
          500,
        );
      }

      // The app settings (the maintenance mode) may have changed
      maintenanceService.resetCache();
      // An older backup may have archived accounts without a date
      await updateSchema(db.sequelize).catch((err) =>
        console.error("Could not update the schema:", err?.message ?? err),
      );

      const known = new Set(ordered.map(modelTableName));
      return {
        key,
        restored,
        // Tables of the backup the app doesn't have anymore
        skipped: Object.keys(tables).filter((table) => !known.has(table)),
        safetyBackup: safety.key,
      };
    }),
};

export { BackupError };
