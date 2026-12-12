import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { s3, getBucketId } from "./s3Client.js";

/** The content of an S3 object, as a Buffer */
export const getFileFromS3 = async (path, bucket) => {
  const response = await s3.send(
    new GetObjectCommand({ Bucket: getBucketId(bucket), Key: path }),
  );
  return Buffer.from(await response.Body.transformToByteArray());
};

/** Whether an S3 object exists */
export const fileExistsOnS3 = async (path, bucket) => {
  try {
    await s3.send(
      new HeadObjectCommand({ Bucket: getBucketId(bucket), Key: path }),
    );
    return true;
  } catch (err) {
    // S3 answers 403 instead of 404 for a missing file when the key may
    // not list the bucket
    const status = err?.$metadata?.httpStatusCode;
    if (err?.name === "NotFound" || status === 404 || status === 403) {
      return false;
    }
    throw err;
  }
};
