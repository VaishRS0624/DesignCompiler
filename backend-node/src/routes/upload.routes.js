import { Router } from "express";
import multer from "multer";
import { handleUpload } from "../controllers/upload.controller.js";

const router = Router();

// Multer storage (store the zip temporarily in memory)
const upload = multer({ storage: multer.memoryStorage() });

router.post("/upload", upload.single("file"), handleUpload);

export default router;
