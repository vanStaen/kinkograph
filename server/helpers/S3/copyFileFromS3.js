import { S3Client, CopyObjectCommand } from "@aws-sdk/client-s3";
import { getBucketId } from "./getBuketId.js";

const s3 = new S3Client({
  region: "eu-central-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY,
    secretAccessKey: process.env.AWS_ACCESS_SECRET_KEY,
  },
});

export const copyFileFromS3 = async (path, fromBucket, toBucket) => {
  const fromBucketId = getBucketId(fromBucket);
  const toBucketId = getBucketId(toBucket);

  try {
    const copyObjectCommandOriginal = new CopyObjectCommand({
      Bucket: toBucketId,
      CopySource: `/${fromBucketId}/${path}`,
      Key: path,
    });
    await s3.send(copyObjectCommandOriginal);

    return true;
  } catch (e) {
    console.error(e);
    return { e };
  }
};
