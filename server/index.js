import path from "path";
import express from "express";
import cors from "cors";
import { fileURLToPath } from "url";

import db from "./models/index.js";
import isAuth from "./middleware/isAuth.js";
import cookieSession from "./middleware/cookieSession.js";
import redirectTraffic from "./middleware/redirectTraffic.js";

import { router as AuthRouter } from "./api/controller/authController.js";
import { router as UserRouter } from "./api/controller/userController.js";
import { router as MailRouter } from "./api/controller/mailController.js";
import { router as TagRouter } from "./api/controller/tagController.js";
import { router as PictureController } from "./api/controller/pictureController.js";
import { router as CollectionController } from "./api/controller/collectionController.js";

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
app.use(function (req, res, next) {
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
db.sequelize.sync().catch(err => {
  console.warn("Database sync failed:", err.message);
});

// Router to API endpoints
app.use("/user", UserRouter);
app.use("/auth", AuthRouter);
app.use("/mail", MailRouter);
app.use("/tags", TagRouter);
app.use("/pictures", PictureController);
app.use("/collections", CollectionController);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Set up for React
app.use(express.static(path.join(__dirname, "../build")));
app.get(/.+/, (req, res) => {
  res.sendFile(path.join(__dirname, "../build", "index.html"));
});

// Listen on a port
app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
