// index.js (style-parser)
import { parseCssFiles } from "./css-parser.js";
import { resolveTailwindClasses } from "./tailwind-resolver.js";

export async function runStyleParsing(projectPath, fileList) {
  const cssInfo = await parseCssFiles(projectPath, fileList);
  // we do not resolve tailwind across all files yet; just expose the resolver for later use
  return {
    cssInfo,
    resolveTailwindClasses
  };
}
