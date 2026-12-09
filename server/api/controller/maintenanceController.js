import { Router } from "express";

import { isAdminRequest } from "../../middleware/maintenanceGuard.js";
import { maintenanceService } from "../service/maintenanceService.js";

const router = Router();

// Whether the app is offline for maintenance, and whether the one asking
// can use it anyway (an admin). Open to everybody.
router.get("/", async (req, res) => {
  const maintenance = await maintenanceService.get();
  res.status(200).json({ ...maintenance, canBypass: isAdminRequest(req) });
});

export { router };
