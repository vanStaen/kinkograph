import {
  S3Client,
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from "@aws-sdk/client-s3";

// Also loads the .env file
import { s3 as appS3 } from "./s3Client.js";

// The database backups are JSON files in the `kinkograph/` folder of this
// bucket, shared with the other apps (each one has its own folder). Same
// AWS key as the photos (AWS_ACCESS_KEY, AWS_ACCESS_SECRET_KEY).
export const DEFAULT_BACKUP_BUCKET = "cvs-database-backups";
export const BACKUP_FOLDER = "kinkograph/";

export const getBackupBucket = () =>
  process.env.S3_BUCKET_BACKUPS || DEFAULT_BACKUP_BUCKET;

// The client of the app (eu-central-1), or one of its own when the bucket
// is in another region (S3_BACKUP_REGION)
let backupClient = null;
const client = () => {
  const region = process.env.S3_BACKUP_REGION;
  if (!region || region === "eu-central-1") return appS3;
  backupClient ??= new S3Client({
    region,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY,
      secretAccessKey: process.env.AWS_ACCESS_SECRET_KEY,
    },
  });
  return backupClient;
};

/** A key of a backup of this app: in its folder, a JSON file, no other path */
export const isBackupKey = (key) =>
  typeof key === "string" &&
  key.startsWith(BACKUP_FOLDER) &&
  key.endsWith(".json") &&
  key.length > BACKUP_FOLDER.length + ".json".length &&
  !key.slice(BACKUP_FOLDER.length).includes("/");

export const putBackup = async (key, body) => {
  await client().send(
    new PutObjectCommand({
      Bucket: getBackupBucket(),
      Key: key,
      Body: body,
      ContentType: "application/json",
    }),
  );
};

/** Every backup of the folder: { key, size, lastModified }, newest first */
export const listBackups = async () => {
  const backups = [];
  let ContinuationToken;
  do {
    const page = await client().send(
      new ListObjectsV2Command({
        Bucket: getBackupBucket(),
        Prefix: BACKUP_FOLDER,
        ContinuationToken,
      }),
    );
    for (const object of page.Contents ?? []) {
      if (isBackupKey(object.Key)) {
        backups.push({
          key: object.Key,
          size: object.Size ?? 0,
          lastModified: new Date(object.LastModified).toISOString(),
        });
      }
    }
    ContinuationToken = page.IsTruncated
      ? page.NextContinuationToken
      : undefined;
  } while (ContinuationToken);
  return backups.sort(
    (a, b) =>
      b.lastModified.localeCompare(a.lastModified) ||
      b.key.localeCompare(a.key),
  );
};

export const getBackup = async (key) => {
  const response = await client().send(
    new GetObjectCommand({ Bucket: getBackupBucket(), Key: key }),
  );
  return response.Body.transformToString("utf-8");
};

export const deleteBackup = async (key) => {
  await client().send(
    new DeleteObjectCommand({ Bucket: getBackupBucket(), Key: key }),
  );
};
