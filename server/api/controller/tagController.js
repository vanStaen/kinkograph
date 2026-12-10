import { Router } from "express";
import _ from "lodash";

import { pictureService } from "../service/pictureService.js";
import { tagService } from "../service/tagService.js";
import { requireAdmin, requireAuth } from "../../middleware/guards.js";

const router = Router();

const sendError = (res, err, status = 400) =>
  res.status(status).json({ error: `${err}` });

// Tags of a picture are stored as a JSON array in a string column.
const parseTags = (tags) => {
  try {
    const parsed = JSON.parse(tags);
    return Array.isArray(parsed) ? parsed.filter((tag) => tag !== null) : [];
  } catch {
    return [];
  }
};

// Rewrites the tags of every (tagged) picture containing `tag`.
const updatePicturesWithTag = async (tag, updateTags) => {
  const pictures = await pictureService.getPicturesByTag(false, [tag], "DESC");
  await Promise.all(
    pictures.map((picture) => {
      const updatedTags = _.uniq(updateTags(parseTags(picture.tags)));
      return pictureService.patchPictureById(
        picture.id,
        JSON.stringify(updatedTags),
      );
    }),
  );
  return pictures.length;
};

// GET all tags
router.get("/", requireAuth, async (req, res) => {
  try {
    const tags = await tagService.getTags();
    res.status(201).json(tags);
  } catch (err) {
    sendError(res, err);
  }
});

// GET tags count
router.get("/count/", async (req, res) => {
  try {
    const count = await tagService.getTagsCount();
    res.status(201).json(count);
  } catch (err) {
    sendError(res, err);
  }
});

// POST: tags of the pictures matching a filter, with their occurrences.
router.post("/filter/", requireAuth, async (req, res) => {
  try {
    const filter = Array.isArray(req.body.filter) ? req.body.filter : [];
    const tagMatch = req.body.tagMatch === "any" ? "any" : "all";
    const pictures = await pictureService.getPicturesByTag(
      false,
      filter,
      "DESC",
      tagMatch,
    );
    const occurrences = {};
    pictures.forEach((picture) => {
      parseTags(picture.tags).forEach((tag) => {
        occurrences[tag] = (occurrences[tag] ?? 0) + 1;
      });
    });
    const tags = Object.entries(occurrences).map(([tag, occur]) => ({
      tag,
      occur,
    }));
    res.status(201).json(_.sortBy(tags, "tag"));
  } catch (err) {
    sendError(res, err);
  }
});

// POST new tag in DB
router.post("/", requireAdmin, async (req, res) => {
  try {
    const tag = req.body.tag;
    if (!tag) {
      return sendError(res, "Please provide a tag");
    }
    if (await tagService.checkTagExist(tag)) {
      return res.status(201).json({
        value: "failed",
        message: `the tag '${tag}' exist already!`,
      });
    }
    await tagService.addTag(tag);
    res.status(201).json({
      value: "success",
      message: `${tag} was added to the table 'tags'`,
    });
  } catch (err) {
    sendError(res, err);
  }
});

// PATCH: rename a tag (in the tag table and in every picture)
router.patch("/", requireAdmin, async (req, res) => {
  try {
    const { oldtag, newtag } = req.body;
    if (!oldtag || !newtag) {
      return sendError(res, "Please provide 'oldtag' and 'newtag'");
    }
    const updatedCount = await updatePicturesWithTag(oldtag, (tags) =>
      tags.map((tag) => (tag === oldtag ? newtag : tag)),
    );
    if (updatedCount < 1) {
      return sendError(res, `No picture found with the tag '${oldtag}'`);
    }
    if (!(await tagService.checkTagExist(newtag))) {
      await tagService.addTag(newtag);
    }
    await tagService.deleteTag(oldtag);
    res.status(201).json({
      message: `Tag '${oldtag}' was updated to '${newtag}'`,
    });
  } catch (err) {
    sendError(res, err);
  }
});

// DELETE a tag (from the tag table and from every picture)
router.delete("/", requireAdmin, async (req, res) => {
  try {
    const tagToDelete = req.body.tagToDelete;
    if (!tagToDelete) {
      return sendError(res, "Please provide 'tagToDelete'");
    }
    await tagService.deleteTag(tagToDelete);
    await updatePicturesWithTag(tagToDelete, (tags) =>
      tags.filter((tag) => tag !== tagToDelete),
    );
    res.status(201).json({
      value: "success",
      message: `Tag '${tagToDelete}' was deleted.`,
    });
  } catch (err) {
    sendError(res, err);
  }
});

export { router };
