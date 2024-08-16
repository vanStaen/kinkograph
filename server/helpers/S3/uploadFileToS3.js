import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getBucketId } from "./getBuketId.js";

const s3 = new S3Client({
  region: "eu-central-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY,
    secretAccessKey: process.env.AWS_ACCESS_SECRET_KEY,
  },
});

export const uploadFileToS3 = async (key, file, bucket, userId) => {
  const path = `${userId}/${key}`;
  const s3BucketId = getBucketId(bucket);

  try {
    const putObjectOriginal = new PutObjectCommand({
      Bucket: s3BucketId,
      Key: path,
      Body: file.buffer,
      ContentType: file.mimetype,
    });
    await s3.send(putObjectOriginal);
    return true;
  } catch (e) {
    return e;
  }
};
