/**
 * @jest-environment node
 */
import {
  ARCHIVED_AT_STATEMENTS,
  USER_SELF_ARCHIVED_STATEMENTS,
  PICTURE_USER_STATEMENTS,
  PICTURE_ADULT_CHECKED_STATEMENTS,
  USER_LAST_DIGEST_STATEMENTS,
  PICTURE_OFFLINE_STATEMENTS,
  CONTACT_RESOLVED_STATEMENTS,
  USER_LAST_FAVORITED_MAIL_STATEMENTS,
  USER_USERNAME_CHANGES_STATEMENTS,
  COLLECTION_PENDING_WITH_STATEMENTS,
  USER_COVER_STATEMENTS,
  updateSchema,
} from "./schemaUpdates.js";

describe("updateSchema", () => {
  it("adds users.archivedAt, then dates the accounts archived before it", async () => {
    const sequelize = { query: jest.fn().mockResolvedValue([]) };
    await updateSchema(sequelize);
    expect(sequelize.query.mock.calls.map(([sql]) => sql)).toEqual([
      ...ARCHIVED_AT_STATEMENTS,
      ...USER_SELF_ARCHIVED_STATEMENTS,
      ...PICTURE_USER_STATEMENTS,
      ...PICTURE_ADULT_CHECKED_STATEMENTS,
      ...USER_LAST_DIGEST_STATEMENTS,
      ...PICTURE_OFFLINE_STATEMENTS,
      ...CONTACT_RESOLVED_STATEMENTS,
      ...USER_LAST_FAVORITED_MAIL_STATEMENTS,
      ...USER_USERNAME_CHANGES_STATEMENTS,
      ...COLLECTION_PENDING_WITH_STATEMENTS,
      ...USER_COVER_STATEMENTS,
    ]);
    expect(ARCHIVED_AT_STATEMENTS[0]).toMatch(/ADD COLUMN IF NOT EXISTS/);
    // Only the archived accounts without a date, from their last change
    expect(ARCHIVED_AT_STATEMENTS[1]).toMatch(
      /SET "archivedAt" = "updatedAt" WHERE "archived" = true AND "archivedAt" IS NULL/,
    );
  });

  it("adds users.cover, empty by default", () => {
    expect(USER_COVER_STATEMENTS).toEqual([
      'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "cover" VARCHAR(255)',
    ]);
  });

  it("adds users.selfArchived, false by default", () => {
    expect(USER_SELF_ARCHIVED_STATEMENTS).toEqual([
      'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "selfArchived" BOOLEAN NOT NULL DEFAULT false',
    ]);
  });

  it("adds pictures.userId, the uploader, with an index", () => {
    expect(PICTURE_USER_STATEMENTS[0]).toBe(
      'ALTER TABLE "pictures" ADD COLUMN IF NOT EXISTS "userId" INTEGER',
    );
    expect(PICTURE_USER_STATEMENTS[1]).toMatch(/CREATE INDEX IF NOT EXISTS/);
  });

  it("adds pictures.adult_checked, false by default", () => {
    expect(PICTURE_ADULT_CHECKED_STATEMENTS[0]).toMatch(
      /ADD COLUMN IF NOT EXISTS "adult_checked" BOOLEAN NOT NULL DEFAULT false/,
    );
  });

  it("adds pictures.offline, false by default", () => {
    expect(PICTURE_OFFLINE_STATEMENTS[0]).toMatch(
      /ADD COLUMN IF NOT EXISTS "offline" BOOLEAN NOT NULL DEFAULT false/,
    );
  });

  it("adds contactmessages.resolved, false by default", () => {
    expect(CONTACT_RESOLVED_STATEMENTS[0]).toMatch(
      /"contactmessages" ADD COLUMN IF NOT EXISTS "resolved" BOOLEAN NOT NULL DEFAULT false/,
    );
  });

  it("stops at the first failure", async () => {
    const sequelize = { query: jest.fn().mockRejectedValue(new Error("x")) };
    await expect(updateSchema(sequelize)).rejects.toThrow("x");
    expect(sequelize.query).toHaveBeenCalledTimes(1);
  });
});
