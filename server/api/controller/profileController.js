import multer, { memoryStorage } from "multer";
import { Router } from "express";

import { profileService } from "../service/profileService.js";
import { collectionService } from "../service/collectionService.js";
import {
  isMember,
  requireAuth,
  requireMember,
} from "../../middleware/guards.js";

const router = Router();

const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const AVATAR_MAX_FILE_SIZE = 1024 * 1024 * 5; // 5MB
// A cover is wider: a bigger file is fine
const COVER_MAX_FILE_SIZE = 1024 * 1024 * 10; // 10MB

const imageUpload = (maxFileSize) =>
  multer({
    storage: memoryStorage(),
    limits: { fileSize: maxFileSize },
    fileFilter: (req, file, callback) => {
      callback(null, AVATAR_MIME_TYPES.includes(file.mimetype));
    },
  });

const avatarUpload = imageUpload(AVATAR_MAX_FILE_SIZE);
const coverUpload = imageUpload(COVER_MAX_FILE_SIZE);

// Refuses a request without an allowed picture
const requireFile = (req) => {
  if (!req.file) {
    const error = new Error("No file, or file type not allowed (jpg/png/webp)");
    error.status = 400;
    throw error;
  }
};

// Who looks at a profile: a guest sees no 18+ picture, and can't follow
const viewerOf = (req) => ({ userId: req.userId, isMember: isMember(req) });

// Answers the result of the action, or its error (404, 400...) as JSON
const handle = (action) => async (req, res) => {
  try {
    res.status(200).json(await action(req));
  } catch (err) {
    const status = err.status ?? 400;
    if (status >= 500 || !err.status) console.error(err);
    res.status(status).json({ error: `${err.message ?? err}` });
  }
};

// The own profile of the logged in user. Before /:username, so that these
// paths are never taken for a username.
router.get(
  "/me/pictures",
  requireMember,
  handle((req) => profileService.getOwnPictures(req.userId)),
);

router.delete(
  "/me/pictures/:id",
  requireMember,
  handle((req) =>
    profileService.deleteOwnPendingPicture(req.userId, Number(req.params.id)),
  ),
);

// What one suggests for one of one's pictures waiting for moderation:
// body { tags: string[] (known tags only), isAdult?: boolean }
router.put(
  "/me/pictures/:id",
  requireMember,
  handle((req) =>
    profileService.updateOwnPendingPicture(req.userId, Number(req.params.id), {
      tags: req.body?.tags,
      isAdult: req.body?.isAdult,
    }),
  ),
);

// Puts one of one's online pictures offline
router.post(
  "/me/pictures/:id/offline",
  requireMember,
  handle((req) =>
    profileService.putOwnPictureOffline(req.userId, Number(req.params.id)),
  ),
);

router.get(
  "/me/requests",
  requireMember,
  handle((req) => profileService.getFriendRequests(req.userId)),
);

// The users one blocked
router.get(
  "/me/blocked",
  requireMember,
  handle((req) => profileService.getBlocked(req.userId)),
);

router.post(
  "/me/avatar",
  requireMember,
  avatarUpload.single("file"),
  handle((req) => {
    requireFile(req);
    return profileService.setAvatar(req.userId, req.file);
  }),
);

router.delete(
  "/me/avatar",
  requireMember,
  handle((req) => profileService.removeAvatar(req.userId)),
);

// The cover picture, behind the header of one's profile
router.post(
  "/me/cover",
  requireMember,
  coverUpload.single("file"),
  handle((req) => {
    requireFile(req);
    return profileService.setCover(req.userId, req.file);
  }),
);

// A background without a picture: { type: "preset", preset },
// { type: "color", color } or { type: "gradient", colors: [from, to] }
router.put(
  "/me/cover",
  requireMember,
  handle((req) => profileService.setCoverStyle(req.userId, req.body)),
);

router.delete(
  "/me/cover",
  requireMember,
  handle((req) => profileService.removeCover(req.userId)),
);

// Users whose username or name holds ?search= (at least 2 characters): not
// oneself, nor the blocked ones either way. Users who chose not to be
// listed only answer their exact username. The same search as the one that
// shares a collection.
router.get(
  "/search",
  requireMember,
  handle((req) => collectionService.searchUsers(req.userId, req.query.search)),
);

// Anybody logged in (guests too) can look at a profile
router.get(
  "/:username",
  requireAuth,
  handle((req) =>
    profileService.getProfile(viewerOf(req), req.params.username),
  ),
);

router.get(
  "/:username/activity",
  requireAuth,
  handle((req) =>
    profileService.getActivity(viewerOf(req), req.params.username),
  ),
);

router.get(
  "/:username/following",
  requireAuth,
  handle((req) =>
    profileService.getFollowing(viewerOf(req), req.params.username),
  ),
);

router.get(
  "/:username/friends",
  requireAuth,
  handle((req) =>
    profileService.getFriends(viewerOf(req), req.params.username),
  ),
);

router.get(
  "/:username/favorites",
  requireAuth,
  handle((req) =>
    profileService.getFavorites(viewerOf(req), req.params.username),
  ),
);

// Blocking a user needs an account
router.post(
  "/:username/block",
  requireMember,
  handle((req) => profileService.block(req.userId, req.params.username)),
);

router.delete(
  "/:username/block",
  requireMember,
  handle((req) => profileService.unblock(req.userId, req.params.username)),
);

// Following and friendships need an account
router.post(
  "/:username/follow",
  requireMember,
  handle((req) => profileService.follow(req.userId, req.params.username)),
);

router.delete(
  "/:username/follow",
  requireMember,
  handle((req) => profileService.unfollow(req.userId, req.params.username)),
);

// Asks to be friends, or accepts the request of this user
router.post(
  "/:username/friendship",
  requireMember,
  handle((req) =>
    profileService.requestFriendship(req.userId, req.params.username),
  ),
);

// Cancels a request, declines the one of this user, or ends a friendship
router.delete(
  "/:username/friendship",
  requireMember,
  handle((req) =>
    profileService.removeFriendship(req.userId, req.params.username),
  ),
);

export { router };
