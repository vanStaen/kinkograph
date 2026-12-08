import { PutObjectCommand } from "@aws-sdk/client-s3";
import { s3, getBucketId } from "./s3Client.js";

/**
 * Uploads a file to `<userId>/<key>` in the given bucket.
 * @param {string} key
 * @param {{ buffer: Buffer, mimetype: string }} file
 * @param {string} bucket
 * @param {number|string} userId
 */
export const uploadFileToS3 = async (key, file, bucket, userId) => {
  await s3.send(
    new PutObjectCommand({
      Bucket: getBucketId(bucket),
      Key: `${userId}/${key}`,
      Body: file.buffer,
      ContentType: file.mimetype,
    }),
  );
};
