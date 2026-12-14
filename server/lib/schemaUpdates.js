// Changes to the schema of existing tables, which sequelize.sync() does not
// make (it only creates the missing tables). Each one can run any number of
// times: it is run on every start of the server, after the sync.

/**
 * The users."archivedAt" column, and its value for the accounts archived
 * before it existed. Kinkograph did not record when an account was
 * archived: they get their last change ("updatedAt"), which is never before
 * the day they were archived (archiving was a change, and every later visit
 * of the user moves it forward). So an account is never seen as archived
 * for longer than it really was, and never deleted too soon.
 */
export const ARCHIVED_AT_STATEMENTS = [
  'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP WITH TIME ZONE',
  'UPDATE "users" SET "archivedAt" = "updatedAt" WHERE "archived" = true AND "archivedAt" IS NULL',
];

/**
 * The users."selfArchived" column: the user archived their account
 * themselves, and a login reactivates it.
 */
export const USER_SELF_ARCHIVED_STATEMENTS = [
  'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "selfArchived" BOOLEAN NOT NULL DEFAULT false',
];

/**
 * The pictures."userId" column: who uploaded the picture. Left empty for
 * the pictures uploaded before it existed (all in the S3 folder of the
 * user 1).
 */
export const PICTURE_USER_STATEMENTS = [
  'ALTER TABLE "pictures" ADD COLUMN IF NOT EXISTS "userId" INTEGER',
  'CREATE INDEX IF NOT EXISTS "pictures_user_id" ON "pictures" ("userId")',
];

/**
 * The pictures."adult_checked" column: an admin confirmed that the picture
 * is not 18+ (see the admin "+18" tab).
 */
export const PICTURE_ADULT_CHECKED_STATEMENTS = [
  'ALTER TABLE "pictures" ADD COLUMN IF NOT EXISTS "adult_checked" BOOLEAN NOT NULL DEFAULT false',
];

/**
 * The users."last_digest_at" column: when the last summary of new pictures
 * was sent to the user (see lib/digest.js).
 */
export const USER_LAST_DIGEST_STATEMENTS = [
  'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_digest_at" TIMESTAMP WITH TIME ZONE',
];

/**
 * The pictures."offline" column: the uploader put the picture offline.
 */
export const PICTURE_OFFLINE_STATEMENTS = [
  'ALTER TABLE "pictures" ADD COLUMN IF NOT EXISTS "offline" BOOLEAN NOT NULL DEFAULT false',
];

/**
 * The contactmessages."resolved" column: an admin marked the conversation
 * as resolved (see the admin Contact tab).
 */
export const CONTACT_RESOLVED_STATEMENTS = [
  'ALTER TABLE "contactmessages" ADD COLUMN IF NOT EXISTS "resolved" BOOLEAN NOT NULL DEFAULT false',
];

/**
 * The users."last_favorited_mail_at" column: when the last daily email
 * about favorited pictures was sent (see lib/favoritedMail.js).
 */
export const USER_LAST_FAVORITED_MAIL_STATEMENTS = [
  'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_favorited_mail_at" TIMESTAMP WITH TIME ZONE',
];

/**
 * The users."username_changes" column: how many times the user changed
 * their username (limited, see helpers/usernameRules.js).
 */
export const USER_USERNAME_CHANGES_STATEMENTS = [
  'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username_changes" INTEGER NOT NULL DEFAULT 0',
];

/**
 * The collections."pendingWith" column: the users invited to a collection
 * who have not accepted yet (see collectionService.shareWith).
 */
export const COLLECTION_PENDING_WITH_STATEMENTS = [
  `ALTER TABLE "collections" ADD COLUMN IF NOT EXISTS "pendingWith" INTEGER[] DEFAULT '{}'`,
];

/**
 * The users."cover" column: the S3 key of the cover picture of the
 * profile, in the folder of the user of the users bucket.
 */
export const USER_COVER_STATEMENTS = [
  'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "cover" VARCHAR(255)',
];

export const updateSchema = async (sequelize) => {
  for (const statement of [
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
  ]) {
    await sequelize.query(statement);
  }
};
