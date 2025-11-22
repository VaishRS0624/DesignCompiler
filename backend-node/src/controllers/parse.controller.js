// parse.controller.js
import path from "path";
import fs from "fs-extra";
import { parseReactFile } from "../services/ast-parser/react-parser.js";
import { parseVueFile } from "../services/ast-parser/vue-parser.js";

/**
 * POST /api/parse/:projectId
 * - Reads uploads/<projectId>/ (we expect the extracted files are there)
 * - Scans for .jsx, .tsx, .js, .ts, .vue files
 * - Runs parsers and writes ui-tree.json to uploads/<projectId>/parsed/ui-tree.json
 */

export async function runParse(req, res) {
  try {
    const { projectId } = req.params;
    if (!projectId) return res.status(400).json({ error: "Missing projectId" });

    const projectPath = path.join("uploads", projectId);
    const exists = await fs.pathExists(projectPath);
    if (!exists) return res.status(404).json({ error: "project not found" });

    // gather files
    const files = await getAllFiles(projectPath);

    const parsersResults = [];

    for (const f of files) {
      const full = path.join(projectPath, f);
      if (f.endsWith(".vue")) {
        try {
          const out = await parseVueFile(full);
          if (out && out.length) parsersResults.push(...out);
        } catch (e) {
          console.error("Vue parse error", f, e.message);
        }
      } else if (f.endsWith(".jsx") || f.endsWith(".tsx") || f.endsWith(".js") || f.endsWith(".ts")) {
        try {
          const out = await parseReactFile(full);
          if (out && out.length) parsersResults.push(...out);
        } catch (e) {
          console.error("React parse error", f, e.message);
        }
      } else {
        // skip other files
      }
    }

    const parsedDir = path.join(projectPath, "parsed");
    await fs.ensureDir(parsedDir);

    const uiTreePath = path.join(parsedDir, "ui-tree.json");
    await fs.writeJson(uiTreePath, { projectId, parsedAt: new Date().toISOString(), components: parsersResults }, { spaces: 2 });

    return res.json({ message: "Parsed", projectId, uiTreePath, componentsCount: parsersResults.length });

  } catch (err) {
    console.error("parse error", err);
    res.status(500).json({ error: "internal parse error" });
  }
}

// utility to walk a dir and return relative file paths (same as earlier scanner)
async function getAllFiles(dir, base = dir) {
  const fileList = [];
  async function walk(curr) {
    const items = await fs.readdir(curr);
    for (const it of items) {
      const full = path.join(curr, it);
      const stat = await fs.stat(full);
      if (stat.isDirectory()) {
        await walk(full);
      } else {
        fileList.push(path.relative(base, full));
      }
    }
  }
  await walk(dir);
  return fileList;
}
