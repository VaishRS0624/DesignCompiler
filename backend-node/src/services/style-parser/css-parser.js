// css-parser.js
import fs from "fs-extra";
import path from "path";
import postcss from "postcss";
import valueParser from "postcss-value-parser";

/**
 * Simple CSS parser that extracts a map of tokens from CSS files.
 * - colors (hex/rgb)
 * - font-sizes
 * - spacing (px/rem)
 *
 * This is intentionally lightweight — extend later for full CSS cascade resolution.
 */

const COLOR_RE = /#([0-9a-f]{3,8})|\brgba?\(|\brgb\(/i;

export async function parseCssFiles(projectPath, files) {
  // files: array of relative file paths under projectPath
  const tokens = { colors: {}, fontSizes: new Set(), spacings: new Set(), raw: {} };

  for (const f of files) {
    if (!f.endsWith(".css") && !f.endsWith(".scss") && !f.endsWith(".sass")) continue;
    const full = path.join(projectPath, f);
    if (!(await fs.pathExists(full))) continue;
    const code = await fs.readFile(full, "utf8");
    try {
      const root = postcss.parse(code);
      root.walkDecls(decl => {
        const prop = decl.prop;
        const val = decl.value;
        if (!val) return;
        // colors
        if (COLOR_RE.test(val)) {
          // pick the first color-like token
          const match = val.match(COLOR_RE)[0];
          tokens.colors[match] = tokens.colors[match] ? tokens.colors[match] + 1 : 1;
        }
        // font-size
        if (prop.includes("font-size")) {
          const parsed = valueParser(val).nodes[0];
          if (parsed) tokens.fontSizes.add(parsed.value);
        }
        // spacing / padding / margin
        if (prop.includes("padding") || prop.includes("margin") || prop.includes("gap")) {
          const parsed = valueParser(val).nodes[0];
          if (parsed) tokens.spacings.add(parsed.value);
        }
      });
      tokens.raw[f] = code.slice(0, 5000); // small preview for debugging
    } catch (e) {
      // ignore parse errors but log
      console.warn("postcss parse error in", f, e.message);
    }
  }

  // convert sets to arrays
  return {
    colors: Object.keys(tokens.colors).sort((a,b)=>tokens.colors[b]-tokens.colors[a]),
    fontSizes: Array.from(tokens.fontSizes),
    spacings: Array.from(tokens.spacings),
    raw: tokens.raw
  };
}
