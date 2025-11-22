import { v4 as uuid } from "uuid";
import fs from "fs-extra";
import unzipper from "unzipper";
import path from "path";
import { scanProjectFiles } from "../services/fileScanner.service.js";

export const handleUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const projectId = uuid();
    const projectPath = path.join("uploads", projectId);

    // Create project directory
    await fs.ensureDir(projectPath);

    // Save zip buffer
    const zipPath = path.join(projectPath, "source.zip");
    await fs.writeFile(zipPath, req.file.buffer);

    // Extract zip
    await fs.createReadStream(zipPath)
      .pipe(unzipper.Extract({ path: projectPath }))
      .promise();

    // Scan extracted files
    const manifest = await scanProjectFiles(projectPath);

    return res.json({
      message: "Upload successful",
      projectId,
      manifest
    });

  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};
