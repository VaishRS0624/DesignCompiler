// parse.routes.js
import { Router } from "express";
import { runParse } from "../controllers/parse.controller.js";
import fs from "fs";
import path from "path";

const router = Router();

router.post("/:projectId", runParse);
router.get("/results/:projectId", (req, res) => {
  // convenience endpoint to return the ui-tree.json if exists
//   const fs = require("fs");
//   const path = require("path");
  const uiPath = path.join("uploads", req.params.projectId, "parsed", "ui-tree.json");
  if (fs.existsSync(uiPath)) {
    return res.sendFile(path.resolve(uiPath));
  } else {
    return res.status(404).json({ error: "results not found" });
  }
});

export default router;
