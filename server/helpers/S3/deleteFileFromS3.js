import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { s3, getBucketId } from "./s3Client.js";

export const deleteFileFromS3 = async (path, bucket) => {
  await s3.send(
    new DeleteObjectCommand({ Bucket: getBucketId(bucket), Key: path }),
  );
};
