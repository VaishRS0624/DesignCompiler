// process.routes.js
import { Router } from "express";
import { processProject } from "../controllers/process.controller.js";
const router = Router();

router.post("/:projectId", processProject);

export default router;
