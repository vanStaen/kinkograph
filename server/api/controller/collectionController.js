import { Router } from "express";
import { collectionService } from "../service/collectionService.js";

const router = Router();

// GET collection (userId, collectionId)
router.get("/", async (req, res) => {
  try {
    const userId = req.userId;
    const collectionId = req.body.collectionId;
    const res = await collectionService.getCollection(userId, collectionId);
    res.status(201).json(res);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// GET collections (userId)
router.get("/", async (req, res) => {
  if (!req.isAuth) {
    throw new Error("Unauthorized!");
  }
  try {
    const userId = req.userId;
    const res = await collectionService.getCollections(userId);
    res.status(201).json(res);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// GET collections (userId)
router.get("/", async (req, res) => {
  if (!req.isAdmin) {
    res.status(401).json({
      error: "You do not have administrator rights.",
    });
    return;
  }
  try {
    const res = await collectionService.getAllCollectionsAsAdmin();
    res.status(201).json(res);
  } catch (err) {
    res.status(400).json({
      error: `${err})`,
    });
  }
});

// POST collection (userId, desc)
router.post("/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const res = await collectionService.createCollection(req.userId, req.body.desc);
    res.status(201).json(res);
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// PATCH collection (userId, input)
router.patch("/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const userId = req.userId;
    const collectionId = req.body.collectionId;
    const input = req.body.input;
    const res = await collectionService.updateCollection(userId, collectionId, { input });
    res.status(201).json(res);
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

// Delete collection (collectionId)
router.delete("/", async (req, res) => {
  if (!req.isAuth) {
    res.status(401).json({
      error: "Unauthorized",
    });
    return;
  }
  try {
    const res = await collectionService.deleteeCollection(req.collectionId);
    res.status(201).json(res);
  } catch (err) {
    res.status(400).json({
      error: `${err}`,
    });
  }
});

export { router };
