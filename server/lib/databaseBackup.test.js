/**
 * @jest-environment node
 */
jest.mock("../helpers/S3/s3Client.js", () => ({ s3: { send: jest.fn() } }));

const {
  BACKUP_FORMAT,
  backupKey,
  buildBackupDocument,
  castArrays,
  countRows,
  keepColumns,
  orderModels,
  parseBackupDocument,
} = require("./databaseBackup.js");

const model = (tableName, references = []) => ({
  getTableName: () => tableName,
  rawAttributes: Object.fromEntries([
    ["id", { field: "id" }],
    ...references.map((table) => [
      `${table}Id`,
      { field: `${table}Id`, references: { model: table, key: "id" } },
    ]),
  ]),
});

describe("orderModels", () => {
  it("puts each table after the tables it points to", () => {
    const ordered = orderModels([
      model("collections", ["users"]),
      model("users"),
      model("pictures"),
      model("appsettings"),
    ]).map((m) => m.getTableName());
    expect(ordered.indexOf("users")).toBeLessThan(
      ordered.indexOf("collections"),
    );
    expect(ordered).toHaveLength(4);
  });

  it("keeps the alphabetical order in a cycle", () => {
    const ordered = orderModels([model("b", ["a"]), model("a", ["b"])]).map(
      (m) => m.getTableName(),
    );
    expect(ordered.sort()).toEqual(["a", "b"]);
  });
});

describe("parseBackupDocument", () => {
  const valid = (tables) => JSON.stringify(buildBackupDocument(tables));

  it("reads a backup with an admin", () => {
    const tables = { users: [{ id: 3, is_admin: true }], tags: [] };
    expect(parseBackupDocument(valid(tables)).tables).toEqual(tables);
  });

  it.each([
    ["not JSON", "{", /not a valid JSON/],
    ["another format", JSON.stringify({ format: "x" }), /not a Kinkograph/],
    [
      "another version",
      JSON.stringify({ format: BACKUP_FORMAT, version: 9, tables: {} }),
      /version 9/,
    ],
    [
      "no tables",
      JSON.stringify({ format: BACKUP_FORMAT, version: 1 }),
      /no tables/,
    ],
    ["invalid rows", valid({ users: [[1]] }), /rows of the table users/],
    ["no users", valid({ tags: [] }), /no admin user/],
    ["no admin", valid({ users: [{ id: 1, is_admin: false }] }), /no admin/],
  ])("refuses %s", (_, json, error) => {
    expect(() => parseBackupDocument(json)).toThrow(error);
  });
});

describe("backupKey", () => {
  it("names the file after the time, in the kinkograph folder", () => {
    const date = new Date("2026-12-09T14:30:05.123Z");
    expect(backupKey(date)).toBe("kinkograph/2026-12-09T14-30-05Z.json");
    expect(backupKey(date, "_before-restore")).toBe(
      "kinkograph/2026-12-09T14-30-05Z_before-restore.json",
    );
  });
});

describe("rows", () => {
  it("keeps only the columns the table has", () => {
    expect(keepColumns([{ id: 1, gone: 2 }], ["id", "new"])).toEqual([
      { id: 1 },
    ]);
  });

  it("counts the rows of each table", () => {
    expect(countRows({ users: [{}, {}], tags: [] })).toEqual({
      users: 2,
      tags: 0,
    });
  });

  it("casts the arrays to the type of their column, empty ones included", () => {
    const cast = (value, type) => `${JSON.stringify(value)}::${type}`;
    expect(
      castArrays(
        [{ id: 1, similar: [], favorites: [2, 3], tags: "a b", other: null }],
        {
          id: "integer",
          similar: "integer[]",
          favorites: "integer[]",
          tags: "character varying(255)",
          other: "text[]",
        },
        cast,
      ),
    ).toEqual([
      {
        id: 1,
        similar: "[]::integer[]",
        favorites: "[2,3]::integer[]",
        tags: "a b",
        other: null,
      },
    ]);
  });

  it("leaves the rows of a table without arrays as they are", () => {
    const rows = [{ id: 1 }];
    expect(castArrays(rows, { id: "integer" }, jest.fn())).toBe(rows);
  });
});
