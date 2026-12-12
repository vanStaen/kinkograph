import sizeOf from "buffer-image-size";
import multer, { memoryStorage } from "multer";
import { Router } from "express";
import { v4 as uuid } from "uuid";

import { pictureService } from "../service/pictureService.js";
import { uploadFileToS3 } from "../../helpers/S3/uploadFileToS3.js";
import { getUrlFromS3 } from "../../helpers/S3/getUrlFromS3.js";
import {
  createBlurred,
  createThumbnail,
} from "../../helpers/createThumbnail.js";
import { ensureBlurred } from "../../helpers/blurredPicture.js";
import {
  isMember,
  requireAdmin,
  requireAuth,
  requireMember,
} from "../../middleware/guards.js";
import {
  BLURRED_SUFFIX,
  keysOfPath,
  picturePath,
  suffixOfPath,
} from "../../helpers/picturePath.js";
import { stripMetadata } from "../../helpers/stripMetadata.js";
import { settingsService } from "../service/settingsService.js";
import { notificationService } from "../service/notificationService.js";
import { User } from "../../models/User.js";
import {
  GALLERY_SORTS,
  TAG_MATCHES,
  readProfilSettings,
} from "../../lib/userSettings.js";
import { galleryOrder } from "../../lib/galleryOrder.js";
import { createFingerPrintImage } from "../../helpers/createFingerPrintImage.js";

const router = Router();

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 1024 * 1024 * 10; // 10MB

const upload = multer({
  storage: memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, callback) => {
    callback(null, ALLOWED_MIME_TYPES.includes(file.mimetype));
  },
});

// Only files of the photos bucket can be signed. Keys can be uuids or, for
// older uploads, original file names (dots, spaces...): only reject paths
// trying to escape the bucket structure.
const isValidPicturePath = (path) =>
  typeof path === "string" &&
  path.length > 0 &&
  !path.startsWith("/") &&
  !path.split("/").includes("..");

const sameUser = (a, b) =>
  a !== null && a !== undefined && String(a) === String(b);

const sendError = (res, err, status = 400) =>
  res.status(status).json({ error: `${err}` });

// Get a signed URL to a picture stored on s3. The users without an account
// only get the blurred version (`_b`) of the 18+ pictures.
router.post("/url/", async (req, res) => {
  try {
    const { path, bucket } = req.body;
    if (bucket !== "photos" || !isValidPicturePath(path)) {
      return sendError(res, "Invalid picture path");
    }
    const pictures = await pictureService.getPicturesByKeys(
      keysOfPath(path) ?? [],
    );
    const asked = pictures.map((picture) => ({
      picture,
      suffix: suffixOfPath(path, picture),
    }));
    // Without an account (guests), only the blurred version of an 18+
    // picture, and only the files of a known picture
    if (!isMember(req)) {
      if (
        asked.length === 0 ||
        asked.some(
          ({ picture, suffix }) =>
            picture.adult_content && suffix !== BLURRED_SUFFIX,
        )
      ) {
        return sendError(res, "You need an account to see this picture", 403);
      }
    }
    const blurred = asked.find(({ suffix }) => suffix === BLURRED_SUFFIX);
    if (blurred) {
      await ensureBlurred(blurred.picture);
    }
    const url = await getUrlFromS3(path, bucket);
    return res.send({ url });
  } catch (err) {
    sendError(res, err);
  }
});

// The pictures a user (not an admin) can have waiting for moderation
export const MAX_PENDING_PICTURES_PER_USER = 30;

// POST single picture: stored on s3 (original + thumbnail) and in the db,
// in the folder of the uploader. Any user with an account can upload: the
// picture waits in the moderation queue (no tags) until an admin tags it.
router.post("/", requireMember, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return sendError(res, "No file, or file type not allowed (jpg/png/webp)");
    }
    if (!req.isAdmin) {
      const pending = await pictureService.countPendingPicturesOf(req.userId);
      if (pending >= MAX_PENDING_PICTURES_PER_USER) {
        return sendError(
          res,
          `You already have ${pending} pictures waiting for moderation: please wait until they are reviewed.`,
          429,
        );
      }
    }
    // The settings of the uploader: remove the metadata (GPS, camera...)
    // before anything is saved, and whether it starts marked as 18+
    const settings = await settingsService.profilSettingsOf(req.userId);
    if (settings.stripMetadata) {
      req.file.buffer = stripMetadata(req.file.buffer);
    }
    // A picture already in kinkograph (the same fingerprint) is refused
    // with a 409, when the uploader wants to be warned: they can send it
    // again with `allowDuplicate`
    let fingerprint;
    if (settings.warnDuplicates && req.body?.allowDuplicate !== "true") {
      fingerprint = await createFingerPrintImage(req.file.buffer);
      if (await pictureService.hasPictureWithFingerprint(fingerprint)) {
        return res.status(409).json({
          error: "This picture is already in kinkograph",
          duplicate: true,
        });
      }
    }
    const key = uuid();
    const thumbnail = await createThumbnail(req.file.buffer);

    await uploadFileToS3(key, req.file, "photos", req.userId);
    await uploadFileToS3(`${key}_t`, thumbnail, "photos", req.userId);
    await uploadFileToS3(
      `${key}${BLURRED_SUFFIX}`,
      await createBlurred(thumbnail.buffer),
      "photos",
      req.userId,
    );

    const dimensions = sizeOf(req.file.buffer);
    const { originalname, mimetype } = req.file;
    const extensionIndex = originalname.lastIndexOf(".");
    const originalName =
      extensionIndex > 0
        ? originalname.substring(0, extensionIndex)
        : originalname;
    const originalType = mimetype.split("/")[1];

    await pictureService.addPicture(
      originalName,
      originalType,
      key,
      dimensions.width,
      dimensions.height,
      req.file.buffer,
      req.userId,
      settings.defaultAdult,
      fingerprint,
    );

    return res.status(200).json({
      message: "Upload success!",
      key,
      imageOriginalName: originalName,
      imageOriginalType: originalType,
    });
  } catch (err) {
    sendError(res, err);
  }
});

// DELETE single picture (based on key), from s3 and from the db
router.delete("/:key", requireAdmin, async (req, res) => {
  try {
    const picture = await pictureService.getPictureByKey(req.params.key);
    await pictureService.deletePicture(req.params.key);
    // Deleted from the moderation queue: the picture was refused
    if (picture?.tags_missing && !sameUser(picture.userId, req.userId)) {
      notificationService.pictureReviewed(picture, false);
    }
    res
      .status(200)
      .json({ success: `Picture with key #${req.params.key} was deleted.` });
  } catch (err) {
    sendError(res, err);
  }
});

const MANAGE_MAX_PAGE_SIZE = 100;
const BULK_MAX_PICTURES = 200;

const isTagList = (value) =>
  value === undefined ||
  (Array.isArray(value) &&
    value.every((tag) => typeof tag === "string" && tag.trim().length > 0));

// GET a page of tagged pictures, for the admin "Pictures" tab. Query:
// page, pageSize, tag, adult=yes|no, id (a single picture).
// The thumbnails come signed, so the page needs no other request to show.
router.get("/manage", requireAdmin, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(
      MANAGE_MAX_PAGE_SIZE,
      Math.max(1, parseInt(req.query.pageSize, 10) || 48),
    );
    const { tag, adult } = req.query;
    const id = parseInt(`${req.query.id ?? ""}`.replace("#", ""), 10);
    const { pictures, total } = await pictureService.getManagedPictures(
      {
        tag: typeof tag === "string" ? tag : undefined,
        adult,
        id: Number.isNaN(id) ? undefined : id,
      },
      pageSize,
      pageSize * (page - 1),
    );
    const withUrls = await Promise.all(
      pictures.map(async (picture) => {
        const data = picture.toJSON ? picture.toJSON() : picture;
        let thumbUrl = null;
        try {
          thumbUrl = await getUrlFromS3(picturePath(data, "_t"), "photos");
        } catch (err) {
          console.error(err);
        }
        return { ...data, thumbUrl };
      }),
    );
    res.status(200).json({ pictures: withUrls, total, page, pageSize });
  } catch (err) {
    sendError(res, err);
  }
});

// PATCH several pictures at once: { ids, addTags, removeTags, isAdult }
router.patch("/bulk", requireAdmin, async (req, res) => {
  try {
    const { ids, addTags, removeTags, isAdult } = req.body ?? {};
    if (
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.length > BULK_MAX_PICTURES ||
      !ids.every((id) => Number.isInteger(id))
    ) {
      return sendError(res, "Invalid list of pictures");
    }
    if (!isTagList(addTags) || !isTagList(removeTags)) {
      return sendError(res, "Invalid list of tags");
    }
    if (isAdult !== undefined && typeof isAdult !== "boolean") {
      return sendError(res, "Invalid adult flag");
    }
    const pictures = await pictureService.bulkUpdatePictures(ids, {
      addTags: (addTags ?? []).map((tag) => tag.trim()),
      removeTags: (removeTags ?? []).map((tag) => tag.trim()),
      isAdult,
    });
    res.status(200).json(pictures);
  } catch (err) {
    sendError(res, err);
  }
});

// GET a page of the tagged pictures not flagged 18+ that probably should
// be, for the admin "+18" tab, the most likely first. Query: page,
// pageSize. Only the thumbnails of this page come signed.
router.get("/adult-suspects", requireAdmin, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(
      MANAGE_MAX_PAGE_SIZE,
      Math.max(1, parseInt(req.query.pageSize, 10) || 48),
    );
    const suspects = await pictureService.getAdultSuspects();
    const start = pageSize * (page - 1);
    const pictures = await Promise.all(
      suspects.slice(start, start + pageSize).map(async (picture) => {
        let thumbUrl = null;
        try {
          thumbUrl = await getUrlFromS3(picturePath(picture, "_t"), "photos");
        } catch (err) {
          console.error(err);
        }
        return { ...picture, thumbUrl };
      }),
    );
    res.status(200).json({ pictures, total: suspects.length, page, pageSize });
  } catch (err) {
    sendError(res, err);
  }
});

// PATCH { ids }: an admin confirmed these pictures are not 18+, they are no
// longer suggested in the "+18" tab
router.patch("/adult-suspects/checked", requireAdmin, async (req, res) => {
  try {
    const { ids } = req.body ?? {};
    if (
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.length > BULK_MAX_PICTURES ||
      !ids.every((id) => Number.isInteger(id))
    ) {
      return sendError(res, "Invalid list of pictures");
    }
    const updated = await pictureService.markAdultChecked(ids);
    res.status(200).json({ updated });
  } catch (err) {
    sendError(res, err);
  }
});

// GET all pictures unfiltered
router.get("/all/unfiltered/", requireAuth, async (req, res) => {
  try {
    const allPictures = await pictureService.getAllPictures();
    res.status(201).json(allPictures);
  } catch (err) {
    sendError(res, err);
  }
});

// The most pictures a page of the gallery can have
export const MAX_GALLERY_PAGE_SIZE = 100;

// What the viewer asks of the gallery: whether a picture needs all the tags
// of the search or any of them
const tagMatchOf = (body) =>
  TAG_MATCHES.includes(body?.tagMatch) ? body.tagMatch : "all";

// POST all pictures, with pagination, filter and order (`sort`: newest,
// oldest or random, with the `seed` of the shuffle). Without the pictures
// the settings of the viewer leave out (18+ hidden, muted tags, blocked
// users).
router.post("/page/", requireAuth, async (req, res) => {
  try {
    const { filter, sort, seed } = req.body ?? {};
    const pageNumber = Math.max(1, parseInt(req.body?.pageNumber, 10) || 1);
    const pageSize = Math.min(
      MAX_GALLERY_PAGE_SIZE,
      Math.max(1, parseInt(req.body?.pageSize, 10) || 24),
    );
    const offSet = pageSize * (pageNumber - 1);
    const contentFilter = await settingsService.contentFilterOf(req.userId);
    const pictures = await pictureService.getPictures(
      false,
      pageSize,
      offSet,
      filter,
      galleryOrder(GALLERY_SORTS.includes(sort) ? sort : "newest", seed),
      contentFilter,
      tagMatchOf(req.body),
    );
    res.status(201).json(pictures);
  } catch (err) {
    sendError(res, err);
  }
});

// POST: Get Total of pictures, with filter
router.post("/total/", async (req, res) => {
  try {
    const contentFilter = req.isAuth
      ? await settingsService.contentFilterOf(req.userId)
      : null;
    const count = await pictureService.countPictures(
      false,
      req.body?.filter,
      contentFilter,
      tagMatchOf(req.body),
    );
    res.status(201).json(count);
  } catch (err) {
    sendError(res, err);
  }
});

// GET: Total of pictures added in the last x days
router.get("/total/:days", async (req, res) => {
  try {
    const count = await pictureService.countPicturesSinceDays(req.params.days);
    res.status(201).json(count);
  } catch (err) {
    sendError(res, err);
  }
});

// POST, check if a picture is already in db (based on its name)
router.post("/duplicate/", requireAdmin, async (req, res) => {
  try {
    const picture = await pictureService.getPictureByName(req.body.name);
    res.status(201).json(picture ?? []);
  } catch (err) {
    sendError(res, err);
  }
});

// POST duplicates of an image, based on its fingerprint
router.post("/duplicate/fingerprint/", requireAuth, async (req, res) => {
  try {
    const pictures = await pictureService.getPicturesByFingerPrint(
      req.body.id,
      req.body.fingerprint,
    );
    res.status(201).json(pictures);
  } catch (err) {
    sendError(res, err);
  }
});

// POST similar images, based on their fingerprint
router.post("/similar/fingerprint/", requireAuth, async (req, res) => {
  try {
    const pictures = await pictureService.getSimilarPicturesByFingerPrint(
      req.body.id,
      req.body.fingerprint,
      req.body.threshold,
    );
    res.status(201).json(pictures);
  } catch (err) {
    sendError(res, err);
  }
});

// GET pictures with missing tag (the moderation queue), newest first.
// `?offset=` skips the first pictures, to load the queue page by page.
router.get("/tagsmissing/:limit", requireAdmin, async (req, res) => {
  try {
    const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
    const pictures = await pictureService.getPictures(
      true,
      req.params.limit,
      offset,
      null,
      "DESC",
    );
    res.status(201).json(pictures);
  } catch (err) {
    sendError(res, err);
  }
});

// GET COUNT all pictures with missing tag
router.get("/tagsmissingcount/", requireAdmin, async (req, res) => {
  try {
    const count = await pictureService.countPictures(true, null);
    res.status(201).json(count);
  } catch (err) {
    sendError(res, err);
  }
});

// PATCH picture tags, based on ID
router.patch("/:id", requireAdmin, async (req, res) => {
  try {
    const before = await pictureService.getPictureById(req.params.id);
    await pictureService.patchPictureById(req.params.id, req.body.tags);
    // Out of the moderation queue: the picture is online now
    if (before?.tags_missing && !sameUser(before.userId, req.userId)) {
      notificationService.pictureReviewed(
        {
          id: before.id,
          userId: before.userId,
          tags: req.body.tags,
          adult_content: before.adult_content,
        },
        true,
      );
    }
    res.status(201).json(`Picture with id #${req.params.id} was updated`);
  } catch (err) {
    sendError(res, err);
  }
});

// PATCH picture adult flag, based on ID
router.patch("/isAdult/:id", requireAdmin, async (req, res) => {
  try {
    await pictureService.patchPictureAdultContentById(
      req.params.id,
      req.body.isAdult,
    );
    res.status(201).json(`Picture with id #${req.params.id} was updated`);
  } catch (err) {
    sendError(res, err);
  }
});

// GET who to credit for a picture: the username of the uploader, when
// their settings say so (null otherwise)
router.get("/credit/:id", async (req, res) => {
  try {
    const picture = await pictureService.getPictureById(req.params.id);
    let username = null;
    if (picture?.userId && !picture.tags_missing) {
      const uploader = await User.findOne({
        attributes: ["id", "username", "archived", "profilSettings"],
        where: { id: picture.userId },
      });
      if (uploader && !uploader.archived) {
        const { credit } = readProfilSettings(uploader.profilSettings);
        username = credit ? uploader.username : null;
      }
    }
    res.status(200).json({ username });
  } catch (err) {
    sendError(res, err);
  }
});

// GET picture based on key
router.get("/:key", async (req, res) => {
  try {
    const picture = await pictureService.getPictureByKey(req.params.key);
    if (picture) {
      res.status(201).json(picture);
    } else {
      sendError(res, `No picture found with key ${req.params.key} !`);
    }
  } catch (err) {
    sendError(res, err);
  }
});

// GET picture based on id
router.get("/id/:id", async (req, res) => {
  try {
    const picture = await pictureService.getPictureById(req.params.id);
    if (picture) {
      res.status(201).json(picture);
    } else {
      sendError(res, `No picture found with id ${req.params.id} !`);
    }
  } catch (err) {
    sendError(res, err);
  }
});

// POST: Get pictures from a list of ids (favorites, collections)
router.post("/favorites/", requireAuth, async (req, res) => {
  try {
    const pictures = await pictureService.getFavoritePictureById(
      req.body.favorites,
    );
    res.status(201).json(pictures);
  } catch (err) {
    sendError(res, err);
  }
});

export { router };
