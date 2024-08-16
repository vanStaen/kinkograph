import fs from "fs";

export const deleteLocalFile = async (filePath) => {
  try {
    fs.unlinkSync(filePath);
    // console.log(`File ${filePath} successfully deleted`);
  } catch (err) {
    console.log("error", err);
  }
};
