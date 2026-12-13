import { S3Client } from "@aws-sdk/client-s3";
import "../loadEnv.js";

// One S3 client shared by every S3 helper.
export const s3 = new S3Client({
  region: "eu-central-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY,
    secretAccessKey: process.env.AWS_ACCESS_SECRET_KEY,
  },
});

// The avatars and profile covers of the users, in the folder of each user (`<userId>/...`)
export const DEFAULT_USERS_BUCKET = "kinkograph-users-bucket";

const BUCKETS = {
  photos: () => process.env.S3_BUCKET_PHOTOS,
  users: () => process.env.S3_BUCKET_USERS || DEFAULT_USERS_BUCKET,
};

/** Resolves a logical bucket name ("photos", "users") to the S3 bucket id. */
export const getBucketId = (bucket) => {
  const resolve = BUCKETS[bucket];
  if (!resolve) {
    throw new Error(`Unknown bucket '${bucket}'`);
  }
  return resolve();
};
