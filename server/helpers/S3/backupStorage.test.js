/**
 * @jest-environment node
 */
jest.mock("./s3Client.js", () => ({ s3: { send: jest.fn() } }));

const { s3 } = require("./s3Client.js");
const {
  deleteBackup,
  getBackup,
  getBackupBucket,
  isBackupKey,
  listBackups,
  putBackup,
} = require("./backupStorage.js");

const commandOf = (call) => ({
  name: call[0].constructor.name,
  input: call[0].input,
});

describe("backupStorage", () => {
  const env = process.env;

  beforeEach(() => {
    s3.send.mockReset();
    process.env = { ...env };
    delete process.env.S3_BUCKET_BACKUPS;
    delete process.env.S3_BACKUP_REGION;
  });

  afterAll(() => {
    process.env = env;
  });

  it("uses the cvs-database-backups bucket, or the one of S3_BUCKET_BACKUPS", () => {
    expect(getBackupBucket()).toBe("cvs-database-backups");
    process.env.S3_BUCKET_BACKUPS = "other";
    expect(getBackupBucket()).toBe("other");
  });

  it.each([
    ["kinkograph/2026-12-09T14-30-05Z.json", true],
    ["kinkograph/2026-12-09T14-30-05Z_before-restore.json", true],
    ["kinkograph/.json", false],
    ["kinkograph/sub/a.json", false],
    ["rewaer/a.json", false],
    ["kinkograph/a.txt", false],
    [undefined, false],
  ])("tells whether %p is a backup key", (key, expected) => {
    expect(isBackupKey(key)).toBe(expected);
  });

  it("uploads a backup as JSON", async () => {
    await putBackup("kinkograph/a.json", "{}");
    expect(commandOf(s3.send.mock.calls[0])).toEqual({
      name: "PutObjectCommand",
      input: {
        Bucket: "cvs-database-backups",
        Key: "kinkograph/a.json",
        Body: "{}",
        ContentType: "application/json",
      },
    });
  });

  it("lists the backups of every page, in the kinkograph folder only, newest first", async () => {
    s3.send
      .mockResolvedValueOnce({
        Contents: [
          {
            Key: "kinkograph/old.json",
            Size: 10,
            LastModified: new Date("2026-01-01T00:00:00Z"),
          },
          { Key: "kinkograph/notes.txt", Size: 1, LastModified: new Date() },
        ],
        IsTruncated: true,
        NextContinuationToken: "next",
      })
      .mockResolvedValueOnce({
        Contents: [
          {
            Key: "kinkograph/new.json",
            Size: 20,
            LastModified: new Date("2026-12-01T00:00:00Z"),
          },
        ],
        IsTruncated: false,
      });
    await expect(listBackups()).resolves.toEqual([
      {
        key: "kinkograph/new.json",
        size: 20,
        lastModified: "2026-12-01T00:00:00.000Z",
      },
      {
        key: "kinkograph/old.json",
        size: 10,
        lastModified: "2026-01-01T00:00:00.000Z",
      },
    ]);
    const [first, second] = s3.send.mock.calls.map(commandOf);
    expect(first).toEqual({
      name: "ListObjectsV2Command",
      input: {
        Bucket: "cvs-database-backups",
        Prefix: "kinkograph/",
        ContinuationToken: undefined,
      },
    });
    expect(second.input.ContinuationToken).toBe("next");
  });

  it("reads a backup", async () => {
    s3.send.mockResolvedValue({
      Body: { transformToString: jest.fn().mockResolvedValue("{}") },
    });
    await expect(getBackup("kinkograph/a.json")).resolves.toBe("{}");
    expect(commandOf(s3.send.mock.calls[0]).name).toBe("GetObjectCommand");
  });

  it("deletes a backup", async () => {
    await deleteBackup("kinkograph/a.json");
    expect(commandOf(s3.send.mock.calls[0])).toEqual({
      name: "DeleteObjectCommand",
      input: { Bucket: "cvs-database-backups", Key: "kinkograph/a.json" },
    });
  });
});
