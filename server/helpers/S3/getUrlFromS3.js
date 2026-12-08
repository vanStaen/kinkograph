import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3, getBucketId } from "./s3Client.js";

const URL_VALIDITY_IN_SECONDS = 900;

/** Returns a signed URL giving temporary read access to an S3 object. */
export const getUrlFromS3 = (path, bucket) =>
  getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: getBucketId(bucket), Key: path }),
    { expiresIn: URL_VALIDITY_IN_SECONDS },
  );
