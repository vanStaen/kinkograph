import Jimp from "jimp";
import fs from "fs";
import path from "path";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import jsondata from './db_backup_02072024.json' assert { type: 'json' };


const S3_BUCKET_PHOTOS = 'kinkograph-photos-bucket';
const AWS_ACCESS_KEY = 'AKIA4MTWKFO6ULZUSIUU';
const AWS_ACCESS_SECRET_KEY = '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';

let fileDoneCounter = 0;
const fileTotal = jsondata.length;

const s3 = new S3Client({
    region: "eu-central-1",
    credentials: {
      accessKeyId: AWS_ACCESS_KEY,
      secretAccessKey: AWS_ACCESS_SECRET_KEY,
    },
  });

const uploadFile = async (file, fileName) => {
    const path = `1/${fileName}`;

    try {
      const putObjectOriginal = new PutObjectCommand({
        Bucket: S3_BUCKET_PHOTOS,
        Key: path,
        Body: file,
        ContentType: 'image/jpeg',
      });
      await s3.send(putObjectOriginal);
    } catch (e) {
      console.error('Upload error:', e)
    }
  };

export const resizeImageAndDownload = async ( originalImageUrl, name ) => {

  const tempPath = "./thumbs/";
  const tempURL = tempPath + name;

  try {
    const image = await Jimp.read(originalImageUrl);
    if (image.bitmap.width > image.bitmap.length) {
      await image.rotate(270);
    }
    await image
      .resize(240, Jimp.AUTO, Jimp.RESIZE_BILINEAR)
      .quality(60)
      .writeAsync(tempURL);

  } catch (err) {
    console.error(err);
  }
};

const getUrl = (async (key) => {
try {
    const path = `1/${key}`;
    const command = new GetObjectCommand({ Bucket: S3_BUCKET_PHOTOS, Key: path });
    const url = await getSignedUrl(s3, command, { expiresIn: 900 });
    return url;
  } catch (e) {
    console.error(e);
    return { e };
  }
});

const run = async () => {
    for (const data of jsondata) {
        const signedIUrl = await getUrl(data.key);
        await resizeImageAndDownload(signedIUrl, `${data.key}_t`);
        const imgPath = path.resolve(`thumbs/${data.key}_t`);
        const imgData = fs.readFileSync(imgPath);
        await uploadFile(imgData, `${data.key}_t`);
        console.log(`${fileDoneCounter} / ${fileTotal}`);
        fileDoneCounter++;
    }
}

run();
