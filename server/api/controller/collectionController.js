import { Router } from "express";
import { collectionService } from "../service/collectionService.js";

const router = Router();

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

export { router };
