// First: stop early on an unsupported Node.js version
import "./helpers/checkNodeVersion.js";
import path from "path";
import express from "express";
import cors from "cors";
import { fileURLToPath } from "url";

import db from "./models/index.js";
import isAuth from "./middleware/isAuth.js";
import cookieSession from "./middleware/cookieSession.js";
import { getSpaStatus, wantsAppPage } from "./lib/spaStatus.js";
import { updateSchema } from "./lib/schemaUpdates.js";
import redirectTraffic from "./middleware/redirectTraffic.js";
import maintenanceGuard, {
  MAINTENANCE_GUARDED_PATHS,
} from "./middleware/maintenanceGuard.js";
import { corsOptions } from "./middleware/corsOptions.js";
import { startDigestSchedule } from "./lib/digest.js";
import { startFavoritedMailSchedule } from "./lib/favoritedMail.js";
import { notificationService } from "./api/service/notificationService.js";

import { router as AuthRouter } from "./api/controller/authController.js";
import { router as UserRouter } from "./api/controller/userController.js";
import { router as MailRouter } from "./api/controller/mailController.js";
import { router as TagRouter } from "./api/controller/tagController.js";
import { router as PictureRouter } from "./api/controller/pictureController.js";
import { router as NotificationRouter } from "./api/controller/notificationController.js";
import { router as CollectionRouter } from "./api/controller/collectionController.js";
import { router as AdminRouter } from "./api/controller/adminController.js";
import { router as DevRouter } from "./api/controller/devController.js";
import { router as MaintenanceRouter } from "./api/controller/maintenanceController.js";
import { router as ProfileRouter } from "./api/controller/profileController.js";
import { router as ContactRouter } from "./api/controller/contactController.js";
import { router as EmailPreferencesRouter } from "./api/controller/emailPreferencesController.js";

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

// Allow cross origin request (from a fixed list of origins)
app.use(cors(corsOptions()));

// Sync sequelize to create tables, then add the columns sync() doesn't
db.sequelize
  .sync()
  .then(() => updateSchema(db.sequelize))
  .catch((err) => {
    console.warn("Database sync failed:", err.message);
  });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BUILD_DIR = path.join(__dirname, "..", "build");
const sendApp = (req, res) => {
  // The app renders its 404 page, the status tells it to crawlers too
  res.status(getSpaStatus(req.path));
  res.sendFile(path.join(BUILD_DIR, "index.html"));
};

// A page of the app at a path of the API (/collections): a browser loading
// it gets the app, not the JSON of the API. Before the maintenance guard:
// in maintenance, the app shows its maintenance page itself.
app.use((req, res, next) => (wantsAppPage(req) ? sendApp(req, res) : next()));

// Offline for maintenance: the API of the app answers 503 to everybody but
// an admin. Logging in (/auth), the admin API, the maintenance status and
// the healthcheck stay open, so that an admin can always log in and bring
// the app back online.
app.use(MAINTENANCE_GUARDED_PATHS, maintenanceGuard);

// Router to API endpoints
app.use("/user", UserRouter);
app.use("/auth", AuthRouter);
app.use("/mail", MailRouter);
app.use("/tags", TagRouter);
app.use("/pictures", PictureRouter);
app.use("/collections", CollectionRouter);
app.use("/profiles", ProfileRouter);
app.use("/notifications", NotificationRouter);
app.use("/admin", AdminRouter);
// Messages to the team: the footer's "contact" link (/inbox, /contact)
app.use("/contactmessage", ContactRouter);
// The unsubscribe link of the emails (no login: a token signs the address)
app.use("/emailsettings", EmailPreferencesRouter);
// Development only (404 elsewhere): the user the dev login shortcut is
app.use("/dev", DevRouter);
app.use("/maintenance", MaintenanceRouter);
// For uptime checks: the server answers (whatever the maintenance mode)
app.get("/healthcheck", (req, res) => res.status(200).json({ status: "ok" }));

// Serve the React app (built by `npm run build`)
app.use(express.static(BUILD_DIR));
app.get(/.+/, sendApp);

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

// The summaries of new pictures and the daily emails about favorites:
// from the production server only
if (process.env.NODE_ENV === "production") {
  startDigestSchedule();
  startFavoritedMailSchedule();
}

// Heroku stops the server with SIGTERM (restart, deploy): the grouped
// notification emails still waiting are sent first
process.on("SIGTERM", () => {
  notificationService
    .flush()
    .catch((err) => console.error(err))
    .finally(() => process.exit(0));
});
