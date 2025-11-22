// process.controller.js
import axios from "axios";
import path from "path";
import fs from "fs-extra";

/**
 * POST /api/process/:projectId
 * Calls the Python agent server and waits for a response (simple sync flow).
 * For large jobs you should use a queue — but for Milestone 0/1 sync is fine.
 */

const PYTHON_BASE = process.env.PYTHON_URL || "http://localhost:8001";

export async function processProject(req, res) {
  try {
    const { projectId } = req.params;
    if (!projectId) return res.status(400).json({ error: "projectId required" });
    const projectPath = path.join("uploads", projectId);
    const parsedPath = path.join(projectPath, "parsed", "ui-tree.json");
    const stylesPath = path.join(projectPath, "parsed", "styles.json");

    // ensure ui-tree exists
    if (!(await fs.pathExists(parsedPath))) {
      return res.status(400).json({ error: "ui-tree.json not found; run parse first" });
    }

    // post to python
    const payload = {
      project_id: projectId,
      ui_tree_path: path.resolve(parsedPath),
      styles_path: path.resolve(stylesPath)
    };

    const resp = await axios.post(`${PYTHON_BASE}/process`, payload, { timeout: 120000 });
    return res.json({ message: "Python processing finished", python: resp.data });
  } catch (e) {
    console.error("processProject error", e.message);
    return res.status(500).json({ error: e.message });
  }
}
