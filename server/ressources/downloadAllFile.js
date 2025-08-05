import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { finished } from "stream/promises";
import jsondata from "./db_backup_02072024.json" with { type: "json" };

let fileDoneCounter = 0;
const fileTotal = jsondata.length;

const downloadFile = async (url, fileName) => {
  const res = await fetch(url);
  const destination = path.resolve(fileName);
  const fileStream = fs.createWriteStream(destination, { flags: "wx" });
  await finished(Readable.fromWeb(res.body).pipe(fileStream));
};

const runDownloadAllFile = async () => {
  for (const data of jsondata) {
    const original_type =
      data.original_type === "jpg"
        ? "jpg"
        : data.original_type === "png"
          ? "png"
          : "jpg";
    await downloadFile(
      data.url_original,
      `server/ressources/pictures/${data.id}.${original_type}`,
    );
    fileDoneCounter++;
    console.log(`${fileDoneCounter} / ${fileTotal}`);
  }
};

runDownloadAllFile();
