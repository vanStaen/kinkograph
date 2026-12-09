import { BACKUP_FOLDER } from "../helpers/S3/backupStorage.js";

// A backup is one JSON file: every table of the database, as its rows.
//   { format, version, createdAt, tables: { <table name>: [<row>, ...] } }
export const BACKUP_FORMAT = "kinkograph-database-backup";
export const BACKUP_VERSION = 1;

// Added to the name of the backup taken just before a restore
export const BEFORE_RESTORE_SUFFIX = "_before-restore";

export class BackupError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "BackupError";
    this.status = status;
    // The message is for the admin (e.g. why S3 refused the request)
    this.expose = true;
  }
}

const tableNameOf = (value) =>
  typeof value === "string" ? value : value?.tableName;

export const modelTableName = (model) => tableNameOf(model.getTableName());

// The tables a model's foreign keys point to (but itself)
const referencedTables = (model) => {
  const own = modelTableName(model);
  return Object.values(model.rawAttributes)
    .map((attribute) => tableNameOf(attribute.references?.model))
    .filter((table) => table && table !== own);
};

/**
 * The models in an order where each table comes after the tables its foreign
 * keys point to (collections after users), so that their rows can be
 * inserted in that order. A cycle, if any, keeps the alphabetical order.
 */
export const orderModels = (models) => {
  const byTable = new Map(
    [...models]
      .sort((a, b) => modelTableName(a).localeCompare(modelTableName(b)))
      .map((model) => [modelTableName(model), model]),
  );
  const ordered = [];
  const state = new Map(); // table -> "visiting" | "done"
  const visit = (table) => {
    if (state.has(table) || !byTable.has(table)) return;
    state.set(table, "visiting");
    referencedTables(byTable.get(table)).forEach(visit);
    state.set(table, "done");
    ordered.push(byTable.get(table));
  };
  [...byTable.keys()].forEach(visit);
  return ordered;
};

export const buildBackupDocument = (tables, createdAt = new Date()) => ({
  format: BACKUP_FORMAT,
  version: BACKUP_VERSION,
  createdAt: createdAt.toISOString(),
  tables,
});

const isAdminRow = (user) => user?.is_admin === true || user?.is_admin === "t";

/**
 * Parses and checks a backup file. It must hold the users, an admin among
 * them: restoring it without one would lock every admin out of the app.
 */
export const parseBackupDocument = (json) => {
  let document;
  try {
    document = JSON.parse(json);
  } catch {
    throw new BackupError("The backup is not a valid JSON file");
  }
  if (document?.format !== BACKUP_FORMAT) {
    throw new BackupError("The file is not a Kinkograph database backup");
  }
  if (document.version !== BACKUP_VERSION) {
    throw new BackupError(
      `The backup has the version ${document.version}, only the version ${BACKUP_VERSION} can be restored`,
    );
  }
  const { tables } = document;
  if (!tables || typeof tables !== "object" || Array.isArray(tables)) {
    throw new BackupError("The backup has no tables");
  }
  for (const [table, rows] of Object.entries(tables)) {
    if (
      !Array.isArray(rows) ||
      rows.some((row) => !row || typeof row !== "object" || Array.isArray(row))
    ) {
      throw new BackupError(`The rows of the table ${table} are not valid`);
    }
  }
  if (!Array.isArray(tables.users) || !tables.users.some(isAdminRow)) {
    throw new BackupError(
      "The backup has no admin user: restoring it would lock you out",
    );
  }
  return document;
};

// kinkograph/2026-12-09T14-30-05Z.json, the time in UTC (safe in a file name)
export const backupKey = (date = new Date(), suffix = "") =>
  `${BACKUP_FOLDER}${date
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z")
    .replace(/:/g, "-")}${suffix}.json`;

// Only the columns the table has now (a column may have been removed since)
export const keepColumns = (rows, columns) => {
  const kept = new Set(columns);
  return rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).filter(([column]) => kept.has(column)),
    ),
  );
};

export const countRows = (tables) =>
  Object.fromEntries(
    Object.entries(tables).map(([table, rows]) => [table, rows.length]),
  );

/**
 * The values of the array columns, cast to the column's type: Postgres
 * can't insert an empty ARRAY[] it doesn't know the type of ("cannot
 * determine type of empty array"). `types` are the SQL types of the table's
 * columns, by column name, as the database has them (integer[], character
 * varying(255)[]...), not as the models say; `castArray(value, type)` gives
 * the cast value (a Sequelize literal).
 */
export const castArrays = (rows, types, castArray) => {
  const arrayColumns = Object.entries(types).filter(([, type]) =>
    String(type).endsWith("[]"),
  );
  if (arrayColumns.length === 0) return rows;
  return rows.map((row) => {
    const cast = { ...row };
    for (const [column, type] of arrayColumns) {
      if (Array.isArray(cast[column])) {
        cast[column] = castArray(cast[column], type);
      }
    }
    return cast;
  });
};
