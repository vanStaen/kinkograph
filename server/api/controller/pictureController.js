import sizeOf from "buffer-image-size";
import { Jimp } from "jimp";
import fs from "fs";
import path from "path";
import multer, { memoryStorage } from "multer";
import { Router } from "express";
import { v4 as uuid } from "uuid";

import { pictureService } from "../service/pictureService.js";
import { uploadFileToS3 } from "../../helpers/S3/uploadFileToS3.js";
import { deleteFileFromS3 } from "../../helpers/S3/deleteFileFromS3.js";
import { getUrlFromS3 } from "../../helpers/S3/getUrlFromS3.js";
import { createFingerPrintImage } from "../../helpers/createFingerPrintImage.js";
import { deleteLocalFile } from "../../helpers/deleteLocalFile.js";

const router = Router();

// Limits size of 10MB
const sizeLimits = { fileSize: 1024 * 1024 * 10 };

// Allow only JPG and PNG
const fileFilter = (req, file, callback) => {
  if (
    file.mimetype === "image/jpeg" ||
    file.mimetype === "image/png" ||
    file.mimetype === "image/webp"
  ) {
    callback(null, true);
  } else {
    // console.log("Wrong format!", file.mimetype);
    callback(null, false);
  }
};

const storage = memoryStorage();
const upload = multer({ storage, limits: sizeLimits, fileFilter });

// Get file object from s3 (via signed URL)
router.post("/url/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const url = await getUrlFromS3(req.body.path, req.body.bucket);
    return res.send({ url });
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// POST single file object to s3
router.post("/", upload.single("file"), async (req, res) => {
  try {
    if (!req.isAuth) {
      res.status(403).json({
        error: "Unauthorized!",
      });
      return;
    }

    const key = uuid();
    const tempPath = "./server/temp/thumbs/";
    const tempURL = tempPath + `${key}_t`;

    const fileBufferJimp = await Jimp.read(req.file.buffer);
    if (fileBufferJimp.bitmap.width > fileBufferJimp.bitmap.length) {
      await fileBufferJimp.rotate(270);
    }
    await fileBufferJimp
      .resize(240, Jimp.AUTO, Jimp.RESIZE_BILINEAR)
      .quality(60)
      .writeAsync(tempURL);

    const imgPath = path.resolve(`./server/temp/thumbs/${key}_t`);
    const imgData = fs.readFileSync(imgPath);

    await uploadFileToS3(key, req.file, "photos", req.userId);
    await uploadFileToS3(`${key}_t`, imgData, "photos", req.userId);
    await deleteLocalFile(`./server/temp/thumbs/${key}_t`);

    const dimensions = sizeOf(req.file.buffer);
    const originalName = req.file.originalname.substring(
      0,
      req.file.originalname.lastIndexOf("."),
    );

    // Add picture to db:
    await pictureService.addPicture(
      originalName,
      req.file.mimetype.split("/")[1],
      key,
      dimensions.width,
      dimensions.height,
      req.file.buffer,
    );

    // Return file name and file url to client
    return res.status(200).json({
      message: "Upload success!",
      key,
      imageOriginalName: req.file.originalname.split(".")[0],
      imageOriginalType: req.file.mimetype.split("/")[1],
    });
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// DELETE single file object from s3 (based on key)
router.delete("/:key", async (req, res) => {
  if (!req.isAuth) {
    res.status(403).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    // Delete picture from S3
    await deleteFileFromS3(req.params.key, "photos");
    // Delete picture from DB
    await pictureService.deletePicture(req.params.key, req.userId);
    // Response
    res
      .status(200)
      .json({ success: `Picture with key #${req.params.key} was deleted.` });
  } catch (err) {
    res.status(400).json({
      error: `${err} `,
    });
  }
});

// GET all pictures
router.get("/all/:limit/:showMissing", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const pictures = await pictureService.getPictures(
      req.params.showMissing,
      req.params.limit,
      0,
      null,
      "DESC",
    );

    /*
    // Generate and Store fingerprint if missing
    pictures.forEach(async (picture) => {
      if (picture.fingerprint === null) {
        const fingerprint = await createFingerPrintImage(picture.url_original);
        await pictureService.patchPictureFingerprintById(
          picture.id,
          fingerprint,
        );
      }
    });
    */

    res.status(201).json(pictures);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// GET all pictures unfiltered
router.get("/all/unfiltered/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const allPictures = await pictureService.getAllPictures();
    res.status(201).json(allPictures);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// POST all pictures, with pagination and filter
router.post("/page/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const pageNumber = req.body.pageNumber;
    const pageSize = req.body.pageSize;
    const offSet = pageSize * (pageNumber - 1);
    let filters = "";
    if (req.body.filter) {
      const array = req.body.filter;
      array.forEach(
        (filter) => (filters = filters + `AND tags LIKE '%"${filter}"%' `),
      );
    }
    const pictures = await pictureService.getPictures(
      false,
      pageSize,
      offSet,
      req.body.filter,
      "DESC",
    );
    res.status(201).json(pictures);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// POST: Get Total of pictures, with filter
router.post("/total/", async (req, res) => {
  try {
    const count = await pictureService.countPictures(false, req.body.filter);
    res.status(201).json(count);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// POST: Get Total of pictures, with filter
router.get("/total/:days", async (req, res) => {
  try {
    const count = await pictureService.countPicturesSinceDays(req.params.days);
    res.status(201).json(count);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// POST, check if a picture is already in db
router.post("/duplicate/", async (req, res) => {
  if (!req.isAdmin) {
    res.status(401).json({
      error: "You do not have administrator rights.",
    });
    return;
  }
  try {
    const picture = await pictureService.getPictureByName(req.body.name);
    if (picture) {
      res.status(201).json(picture);
    } else {
      res.status(201).json([]);
    }
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// POST duplicate of an image based on its fingerprint
router.post("/duplicate/fingerprint/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const fingerprint = await pictureService.getPicturesByFingerPrint(
      req.body.id,
      req.body.fingerprint,
    );
    res.status(201).json(fingerprint);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// POST duplicate of an image based on its fingerprint
router.post("/similar/fingerprint/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const result = await pictureService.getSimilarPicturesByFingerPrint(
      req.body.id,
      req.body.fingerprint,
      req.body.threshold,
    );
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// GET all pictures with missing tag
router.get("/tagsmissing/:limit", async (req, res) => {
  if (!req.isAdmin) {
    res.status(401).json({
      error: "You do not have administrator rights.",
    });
    return;
  }
  try {
    const pictures = await pictureService.getPictures(
      true,
      req.params.limit,
      null,
      null,
      "DESC",
    );
    res.status(201).json(pictures);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// GET COUNT all pictures with missing tag
router.get("/tagsmissingcount/", async (req, res) => {
  if (!req.isAdmin) {
    res.status(401).json({
      error: "You do not have administrator rights.",
    });
    return;
  }
  try {
    const count = await pictureService.countPictures(true, null);
    res.status(201).json(count);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// PATCH picture based on ID
router.patch("/:id", async (req, res) => {
  if (!req.isAdmin) {
    res.status(401).json({
      error: "You do not have administrator rights.",
    });
    return;
  }
  try {
    await pictureService.patchPictureById(req.params.id, req.body.tags);
    res.status(201).json(`Picture with id #${req.params.id} was udpated`);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// PATCH picture based on ID
router.patch("/isAdult/:id", async (req, res) => {
  if (!req.isAdmin) {
    res.status(401).json({
      error: "You do not have administrator rights.",
    });
    return;
  }
  try {
    await pictureService.patchPictureAdultContentById(
      req.params.id,
      req.body.isAdult,
    );
    res.status(201).json(`Picture with id #${req.params.id} was udpated`);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// GET picture based on key
router.get("/:key", async (req, res) => {
  try {
    const picture = await pictureService.getPictureByKey(req.params.key);
    if (picture) {
      res.status(201).json(picture);
    } else {
      res.status(400).json({
        error: `No picture found with key ${req.params.key} !`,
      });
    }
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// GET picture based on id
router.get("/id/:id", async (req, res) => {
  try {
    const picture = await pictureService.getPictureById(req.params.id);
    if (picture) {
      res.status(201).json(picture);
    } else {
      res.status(400).json({
        error: `No picture found with key ${req.params.id} !`,
      });
    }
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// POST: Get all of favorites pictures
router.post("/favorites/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const pictures = await pictureService.getFavoritePictureById(
      req.body.favorites,
    );
    res.status(201).json(pictures);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// Post fingerprint of an image based on its URL
router.post("/fingerprint/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const fingerprint = await createFingerPrintImage(req.body.url);
    res.status(201).json(fingerprint);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

export { router };
