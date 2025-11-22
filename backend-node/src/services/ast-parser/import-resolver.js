// import-resolver.js
import fs from "fs-extra";
import path from "path";
import recast from "recast";
import { parse } from "@babel/parser";

/**
 * Simple import resolver:
 * - Given a file and an import specifier, try to resolve to a file path on disk.
 * - Handles relative imports (./, ../). Does not resolve node_modules.
 *
 * Also provides a helper to inline small components: if a target file exports
 * a default function/arrow that returns a literal JSX tree (no complex logic),
 * we can return its source code string for the parent parser to inline.
 */

export async function resolveImport(projectPath, fromFile, specifier) {
  // only handle relative paths
  if (!specifier.startsWith(".") && !specifier.startsWith("/")) return null;
  const basedir = path.dirname(path.join(projectPath, fromFile));
  const candidate = path.join(basedir, specifier);

  const extensions = [".jsx", ".tsx", ".js", ".ts", ".vue", "/index.jsx", "/index.js", "/index.ts", "/index.tsx"];
  for (const ext of extensions) {
    const p = candidate.endsWith(ext) ? candidate : candidate + ext;
    if (await fs.pathExists(p)) return path.relative(projectPath, p);
  }
  // try as file without extension
  for (const ext of extensions) {
    const p = candidate + ext;
    if (await fs.pathExists(p)) return path.relative(projectPath, p);
  }
  // fallback: check candidate directly
  if (await fs.pathExists(candidate)) return path.relative(projectPath, candidate);
  return null;
}

export async function tryInlineComponent(projectPath, relFilePath) {
  // read file, parse AST, attempt to find a simple default export returning JSX
  const full = path.join(projectPath, relFilePath);
  if (!(await fs.pathExists(full))) return null;
  try {
    const code = await fs.readFile(full, "utf8");
    const ast = parse(code, {
      sourceType: "module",
      plugins: ["jsx", "typescript", "classProperties", "dynamicImport"]
    });
    // simple heuristic: find ExportDefaultDeclaration whose declaration is ArrowFunctionExpression or FunctionDeclaration and contains a ReturnStatement with JSXElement
    let found = null;
    recast.types.visit(ast, {
      visitExportDefaultDeclaration(path) {
        const decl = path.node.declaration;
        if (!decl) return false;
        // function / arrow
        if (decl.type === "ArrowFunctionExpression" || decl.type === "FunctionDeclaration" || decl.type === "FunctionExpression") {
          // search for return statement with JSX directly in this node
          let hasJsx = false;
          recast.types.visit(decl, {
            visitJSXElement(p) {
              hasJsx = true;
              return false;
            }
          });
          if (hasJsx) {
            found = { code, reason: "default export function with JSX" };
          }
        } else if (decl.type === "Identifier") {
          // export default ComponentName -> find its declaration
          // We'll fallback to returning entire file for now
          found = { code, reason: "default identifier export" };
        } else if (decl.type === "ClassDeclaration") {
          // check render method for JSX
          let hasJsx = false;
          recast.types.visit(decl, {
            visitJSXElement(p) {
              hasJsx = true;
              return false;
            }
          });
          if (hasJsx) found = { code, reason: "class component with JSX" };
        }
        this.abort();
      }
    });
    return found;
  } catch (e) {
    return null;
  }
}
