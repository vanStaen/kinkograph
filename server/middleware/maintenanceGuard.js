import { maintenanceService } from "../api/service/maintenanceService.js";

// Offline for maintenance: answers 503 to everybody but an admin. Mounted
// (in server/index.js) on the API routes of the app only: /auth stays open
// so that an admin can still log in, as do /admin (admins only anyway),
// GET /maintenance and /healthcheck. Must run after the isAuth middleware.
// The API routes of the app closed while offline. Not /auth (login, access
// check, logout, access codes, guest access), so that an admin can always
// log in; a user or a guest who logs in still sees the maintenance page.
// /mail and /user are closed, password recovery included: an admin who
// forgot their password resets it once the app is back online.
export const MAINTENANCE_GUARDED_PATHS = [
  "/user",
  "/mail",
  "/tags",
  "/pictures",
  "/collections",
  "/profiles",
  "/notifications",
  "/contactmessage",
];

export const isAdminRequest = (req) =>
  req.isAuth === true && req.isAdmin === true;

export default async (req, res, next) => {
  if (isAdminRequest(req)) {
    return next();
  }
  const maintenance = await maintenanceService.get();
  if (!maintenance.enabled) {
    return next();
  }
  res.set("Retry-After", "300");
  res.status(503).json({
    error: "Kinkograph is offline for maintenance",
    maintenance: true,
  });
};
