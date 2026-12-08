import path from "path";
import express from "express";
import cors from "cors";
import { fileURLToPath } from "url";

import db from "./models/index.js";
import isAuth from "./middleware/isAuth.js";
import cookieSession from "./middleware/cookieSession.js";
import { getSpaStatus } from "./lib/spaStatus.js";
import redirectTraffic from "./middleware/redirectTraffic.js";

import { router as AuthRouter } from "./api/controller/authController.js";
import { router as UserRouter } from "./api/controller/userController.js";
import { router as MailRouter } from "./api/controller/mailController.js";
import { router as TagRouter } from "./api/controller/tagController.js";
import { router as PictureRouter } from "./api/controller/pictureController.js";
import { router as CollectionRouter } from "./api/controller/collectionController.js";

const PORT = process.env.PORT || 5009;

// Init Express
const app = express();

// Redirect www trafic to root
app.set("trust proxy", true);
app.use(redirectTraffic);

// Body Parser Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Session Cookie Middleware
app.use(cookieSession);

// Authorization Middleware
app.use(isAuth);

// Allow cross origin request
app.use((req, res, next) => {
  let corsOptions = {};
  if (req.get("host") === "localhost:5009") {
    corsOptions = {
      origin: "http://localhost:9000",
      optionsSuccessStatus: 200,
    };
  } else {
    corsOptions = {
      origin: [
        "https://www.kinkograph.com",
        "https://kinkograph.com",
        "http://kinkograph.herokuapp.com",
        "https://kinkograph.herokuapp.com",
      ],
      credentials: true,
      optionsSuccessStatus: 200,
    };
  }
  cors(corsOptions)(req, res, next);
});

// Sync sequelize to create tables
db.sequelize.sync().catch((err) => {
  console.warn("Database sync failed:", err.message);
});

// Router to API endpoints
app.use("/user", UserRouter);
app.use("/auth", AuthRouter);
app.use("/mail", MailRouter);
app.use("/tags", TagRouter);
app.use("/pictures", PictureRouter);
app.use("/collections", CollectionRouter);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BUILD_DIR = path.join(__dirname, "..", "build");

// Serve the React app (built by `npm run build`)
app.use(express.static(BUILD_DIR));
app.get(/.+/, (req, res) => {
  // The app renders its 404 page, the status tells it to crawlers too
  res.status(getSpaStatus(req.path));
  res.sendFile(path.join(BUILD_DIR, "index.html"));
});

// Last resort error handler: answer JSON instead of an HTML stack trace.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status ?? err.statusCode ?? 500;
  res
    .status(status)
    .json({ error: status === 500 ? "Internal error" : `${err.message}` });
});

// Listen on a port
app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
