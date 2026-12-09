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

export const updateSchema = async (sequelize) => {
  for (const statement of ARCHIVED_AT_STATEMENTS) {
    await sequelize.query(statement);
  }
};
