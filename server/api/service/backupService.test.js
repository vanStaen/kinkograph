/**
 * @jest-environment node
 */
// Neither S3 nor a database: both are mocked. Never run a backup or a
// restore against a real database from the tests.
jest.mock("../../helpers/S3/backupStorage.js", () => ({
  ...jest.requireActual("../../helpers/S3/backupStorage.js"),
  deleteBackup: jest.fn(),
  getBackup: jest.fn(),
  listBackups: jest.fn(),
  putBackup: jest.fn(),
}));
jest.mock("../../helpers/S3/s3Client.js", () => ({ s3: { send: jest.fn() } }));
jest.mock("./maintenanceService.js", () => ({
  maintenanceService: { resetCache: jest.fn() },
}));
jest.mock("../../lib/schemaUpdates.js", () => ({
  updateSchema: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../models/index.js", () => ({
  __esModule: true,
  default: {
    sequelize: {
      models: {},
      QueryTypes: { SELECT: "SELECT" },
      literal: jest.fn((sql) => ({ literal: sql })),
      query: jest.fn(),
      transaction: jest.fn((run) => run("tx")),
      getQueryInterface: jest.fn(),
    },
  },
}));

const { default: models } = require("../../models/index.js");
const storage = require("../../helpers/S3/backupStorage.js");
const { maintenanceService } = require("./maintenanceService.js");
const { updateSchema } = require("../../lib/schemaUpdates.js");
const { buildBackupDocument } = require("../../lib/databaseBackup.js");
const { backupService } = require("./backupService.js");

const model = (tableName, attributes) => ({
  getTableName: () => tableName,
  primaryKeyAttributes: ["id"],
  rawAttributes: attributes,
});

const users = model("users", {
  id: { field: "id", autoIncrement: true },
  username: { field: "username" },
  is_admin: { field: "is_admin" },
  favorites: { field: "favorites" },
});
const collections = model("collections", {
  id: { field: "id", autoIncrement: true },
  userId: { field: "userId", references: { model: "users", key: "id" } },
  pictures: { field: "pictures" },
});
const appsettings = {
  ...model("appsettings", { key: { field: "key" } }),
  primaryKeyAttributes: ["key"],
};

const queryInterface = {
  bulkInsert: jest.fn(),
  queryGenerator: { escape: (value) => `ARRAY[${value.join(",")}]` },
};

const db = models.sequelize;
// The columns of the tables in the database, as pg_attribute gives them
const COLUMNS = {
  '"users"': [
    { column: "id", type: "integer" },
    { column: "username", type: "character varying(255)" },
    { column: "is_admin", type: "boolean" },
    { column: "favorites", type: "integer[]" },
  ],
  '"collections"': [
    { column: "id", type: "integer" },
    { column: "userId", type: "integer" },
    { column: "pictures", type: "integer[]" },
    // A column the model doesn't have (any more)
    { column: "sharedWith", type: "integer[]" },
  ],
  '"appsettings"': [
    { column: "key", type: "character varying(255)" },
    { column: "value", type: "text" },
  ],
};
const ROWS = {
  appsettings: [{ key: "maintenance", value: "{}" }],
  users: [{ id: 1, username: "admin", is_admin: true, favorites: [3] }],
  collections: [{ id: 4, userId: 1, pictures: [] }],
};

const backupOf = (tables) => JSON.stringify(buildBackupDocument(tables));

describe("backupService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ["deleteBackup", "getBackup", "listBackups", "putBackup"].forEach((name) =>
      storage[name].mockReset(),
    );
    // collections first: the service must order them after users
    db.models = {
      collection: collections,
      user: users,
      appsetting: appsettings,
    };
    db.getQueryInterface.mockReturnValue(queryInterface);
    db.transaction.mockImplementation((run) => run("tx"));
    db.query.mockImplementation(async (sql, options) => {
      if (sql.includes("pg_attribute")) {
        return COLUMNS[options.replacements.table] ?? [];
      }
      const table = sql.match(/^SELECT \* FROM "(\w+)"/)?.[1];
      return table ? ROWS[table] : [];
    });
  });

  it("lists the backups of S3", async () => {
    storage.listBackups.mockResolvedValue([{ key: "kinkograph/a.json" }]);
    await expect(backupService.list()).resolves.toEqual([
      { key: "kinkograph/a.json" },
    ]);
  });

  it("saves every table in one JSON file on S3", async () => {
    const result = await backupService.create();
    expect(result.rows).toEqual({ appsettings: 1, users: 1, collections: 1 });
    expect(result.key).toMatch(/^kinkograph\/\d{4}-\d\d-\d\dT[\d-]+Z\.json$/);
    expect(db.query).toHaveBeenCalledWith(
      'SELECT * FROM "users" ORDER BY "id"',
      { type: "SELECT" },
    );
    expect(db.query).toHaveBeenCalledWith(
      'SELECT * FROM "appsettings" ORDER BY "key"',
      { type: "SELECT" },
    );
    const [key, body] = storage.putBackup.mock.calls[0];
    expect(key).toBe(result.key);
    expect(JSON.parse(body)).toEqual(
      expect.objectContaining({
        format: "kinkograph-database-backup",
        version: 1,
        tables: ROWS,
      }),
    );
  });

  it("restores a backup in one transaction, after saving the current content", async () => {
    storage.getBackup.mockResolvedValue(
      backupOf({
        collections: [
          { id: 7, userId: 1, pictures: [], sharedWith: [], gone: "x" },
        ],
        users: [{ id: 1, username: "admin", is_admin: true, favorites: [] }],
        oldtable: [],
      }),
    );
    const result = await backupService.restore("kinkograph/a.json");

    // The safety backup is saved before anything is changed
    expect(storage.putBackup.mock.calls[0][0]).toMatch(
      /^kinkograph\/.*_before-restore\.json$/,
    );
    expect(storage.putBackup.mock.invocationCallOrder[0]).toBeLessThan(
      db.transaction.mock.invocationCallOrder[0],
    );
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.query).toHaveBeenCalledWith(
      'TRUNCATE "appsettings", "users", "collections" RESTART IDENTITY CASCADE',
      { transaction: "tx" },
    );
    // Users before collections, without the columns the table doesn't have,
    // the arrays cast to the type of their column in the database (even one
    // the model lacks), and no insert for an empty table
    expect(
      queryInterface.bulkInsert.mock.calls.map((c) => c.slice(0, 3)),
    ).toEqual([
      [
        "users",
        [
          {
            id: 1,
            username: "admin",
            is_admin: true,
            favorites: { literal: "ARRAY[]::integer[]" },
          },
        ],
        { transaction: "tx" },
      ],
      [
        "collections",
        [
          {
            id: 7,
            userId: 1,
            pictures: { literal: "ARRAY[]::integer[]" },
            sharedWith: { literal: "ARRAY[]::integer[]" },
          },
        ],
        { transaction: "tx" },
      ],
    ]);
    // Every insert in the transaction
    queryInterface.bulkInsert.mock.calls.forEach(([, , options]) =>
      expect(options.transaction).toBe("tx"),
    );
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("setval(pg_get_serial_sequence"),
      {
        replacements: { table: '"collections"', field: "id" },
        transaction: "tx",
      },
    );
    expect(maintenanceService.resetCache).toHaveBeenCalled();
    expect(updateSchema).toHaveBeenCalled();
    expect(result).toEqual({
      key: "kinkograph/a.json",
      restored: { appsettings: 0, users: 1, collections: 1 },
      skipped: ["oldtable"],
      safetyBackup: storage.putBackup.mock.calls[0][0],
    });
  });

  it("inserts the rows of a big table in chunks", async () => {
    const many = Array.from({ length: 1201 }, (_, i) => ({
      id: i + 1,
      username: `u${i}`,
      is_admin: i === 0,
      favorites: [],
    }));
    storage.getBackup.mockResolvedValue(backupOf({ users: many }));
    await backupService.restore("kinkograph/a.json");
    expect(
      queryInterface.bulkInsert.mock.calls.map(([, rows]) => rows.length),
    ).toEqual([500, 500, 201]);
  });

  it("tells that nothing changed when the restore fails", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    storage.getBackup.mockResolvedValue(
      backupOf({ users: [{ id: 1, is_admin: true }] }),
    );
    db.transaction.mockRejectedValue(new Error("duplicate key"));
    await expect(
      backupService.restore("kinkograph/a.json"),
    ).rejects.toMatchObject({
      status: 500,
      expose: true,
      message:
        "The restore failed and was undone, the database is unchanged: duplicate key",
    });
    expect(maintenanceService.resetCache).not.toHaveBeenCalled();
    console.error.mockRestore();
  });

  it("refuses a key outside the backups, without reading it", async () => {
    await expect(
      backupService.restore("kinkograph/../photos/1.json"),
    ).rejects.toMatchObject({ status: 400 });
    await expect(backupService.restore(undefined)).rejects.toThrow(
      /not a backup/,
    );
    expect(storage.getBackup).not.toHaveBeenCalled();
  });

  it("refuses a backup without an admin, and changes nothing", async () => {
    storage.getBackup.mockResolvedValue(
      backupOf({ users: [{ id: 2, is_admin: false }] }),
    );
    await expect(backupService.restore("kinkograph/a.json")).rejects.toThrow(
      /no admin/,
    );
    expect(storage.putBackup).not.toHaveBeenCalled();
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it("tells the admin why S3 refused a request", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    storage.putBackup.mockRejectedValue(
      Object.assign(new Error("not authorized to perform: s3:PutObject"), {
        name: "AccessDenied",
      }),
    );
    await expect(backupService.create()).rejects.toMatchObject({
      status: 502,
      message:
        "The backup bucket cvs-database-backups refused the request: AccessDenied: not authorized to perform: s3:PutObject",
    });
    console.error.mockRestore();
  });

  it("answers 404 for a backup that is gone", async () => {
    storage.getBackup.mockRejectedValue(
      Object.assign(new Error("gone"), { name: "NoSuchKey" }),
    );
    await expect(
      backupService.restore("kinkograph/a.json"),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("deletes a backup", async () => {
    await expect(backupService.remove("kinkograph/a.json")).resolves.toEqual({
      key: "kinkograph/a.json",
    });
    expect(storage.deleteBackup).toHaveBeenCalledWith("kinkograph/a.json");
  });

  it("refuses to delete a file outside the backups", async () => {
    await expect(backupService.remove("rewaer/a.json")).rejects.toThrow(
      /not a backup/,
    );
    expect(storage.deleteBackup).not.toHaveBeenCalled();
  });

  it("runs one backup, restore or deletion at a time", async () => {
    let release;
    storage.putBackup.mockImplementationOnce(
      () => new Promise((resolve) => (release = resolve)),
    );
    const first = backupService.create();
    await expect(backupService.create()).rejects.toMatchObject({
      status: 409,
    });
    await expect(
      backupService.restore("kinkograph/a.json"),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      backupService.remove("kinkograph/a.json"),
    ).rejects.toMatchObject({ status: 409 });
    while (!release) await new Promise((resolve) => setTimeout(resolve, 0));
    release();
    await first;
    // Free again once it is done
    await expect(backupService.create()).resolves.toBeDefined();
  });
});
