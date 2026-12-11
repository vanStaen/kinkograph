import { Router } from "express";
import { collectionService } from "../service/collectionService.js";
import { requireMember } from "../../middleware/guards.js";

const router = Router();

// Answers the result of the action, or its error (404, 403...) as JSON
const handle = (action) => async (req, res) => {
  try {
    res.status(200).json(await action(req));
  } catch (err) {
    const status = err.status ?? 400;
    if (status >= 500 || !err.status) console.error(err);
    res.status(status).json({ error: `${err.message ?? err}` });
  }
};

// GET collection by Id (userId, collectionId)
router.get("/single/id/:id/", async (req, res) => {
  try {
    const viewer = { userId: req.userId, isAdmin: req.isAdmin === true };
    const collectionId = req.params.id;
    const result = await collectionService.getCollectionById(
      viewer,
      collectionId,
    );
    if (!result) {
      res.status(404).json({ error: "Collection not found" });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// GET collection by Uuid (userId, collectionUuid)
router.get("/single/Uuid/:id/", async (req, res) => {
  try {
    const viewer = { userId: req.userId, isAdmin: req.isAdmin === true };
    const collectionUuid = req.params.id;
    const result = await collectionService.getCollectionByUuid(
      viewer,
      collectionUuid,
    );
    if (!result) {
      res.status(404).json({ error: "Collection not found" });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// GET collections (userId)
router.get("/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const userId = req.userId;
    const result = await collectionService.getCollections(userId);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// GET collections (userId)
router.get("/all/", async (req, res) => {
  if (!req.isAdmin) {
    res.status(401).json({
      error: "You do not have administrator rights.",
    });
    return;
  }
  try {
    const result = await collectionService.getAllCollectionsAsAdmin();
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// POST collection (userId, title)
router.post("/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const userId = req.userId;
    const title = req.body.title;
    const result = await collectionService.createCollection(userId, title);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// PATCH collection (userId, input)
router.patch("/single/:id/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const userId = req.userId;
    const collectionId = req.params.id;
    const input = req.body.input;

    const result = await collectionService.updateCollection(
      userId,
      collectionId,
      { input },
    );
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// Delete collection (collectionId)
router.delete("/single/:id/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const collectionId = req.params.id;
    const result = await collectionService.deleteCollection(
      req.userId,
      collectionId,
    );
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// The users one may share a collection with: ?search=<part of a name>
router.get(
  "/users",
  requireMember,
  handle((req) => collectionService.searchUsers(req.userId, req.query.search)),
);

// Accepts or declines the invitation to a collection
router.post(
  "/single/:id/invitation",
  requireMember,
  handle((req) =>
    collectionService.acceptInvitation(req.userId, req.params.id),
  ),
);

router.delete(
  "/single/:id/invitation",
  requireMember,
  handle((req) =>
    collectionService.declineInvitation(req.userId, req.params.id),
  ),
);

// Invites another user to a collection (its owner only): body { userId }
router.post(
  "/single/:id/collaborators",
  requireMember,
  handle((req) =>
    collectionService.shareWith(req.userId, req.params.id, req.body?.userId),
  ),
);

// Stops sharing a collection with someone, or cancels their invitation: its
// owner removes them, or they leave it themselves ("me")
router.delete(
  "/single/:id/collaborators/:userId",
  requireMember,
  handle((req) =>
    collectionService.unshare(
      req.userId,
      req.params.id,
      req.params.userId === "me" ? req.userId : req.params.userId,
    ),
  ),
);

// Adds a picture to a collection, or removes it: its owner, or someone it
// is shared with
router.post(
  "/single/:id/pictures/:pictureId",
  requireMember,
  handle((req) =>
    collectionService.addPicture(
      req.userId,
      req.params.id,
      req.params.pictureId,
    ),
  ),
);

router.delete(
  "/single/:id/pictures/:pictureId",
  requireMember,
  handle((req) =>
    collectionService.removePicture(
      req.userId,
      req.params.id,
      req.params.pictureId,
    ),
  ),
);

export { router };
