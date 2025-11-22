// react-parser.js
import fs from "fs-extra";
import { parse } from "@babel/parser";
// import traverse from "@babel/traverse";
// import * as babelParser from "@babel/parser";
import * as babelTraverse from "@babel/traverse";
const traverse = babelTraverse.default.default;

console.log("Resolved traverse import:", babelTraverse);

/**
 * Parse a React/JSX/TSX file and return a normalized UI subtree
 * focusing on the first exported component or the first top-level JSX.
 *
 * Input: source code string
 * Output: object { components: [ { name, file, node } ] } or a single tree
 */

function getJsxName(node) {
  // node can be JSXIdentifier or JSXMemberExpression
  if (!node) return "unknown";
  if (node.type === "JSXIdentifier") return node.name;
  if (node.type === "JSXMemberExpression") {
    // e.g. Layout.Header -> join parts
    const objectName = getJsxName(node.object);
    const prop = getJsxName(node.property);
    return `${objectName}.${prop}`;
  }
  return "unknown";
}

function attrValueToString(attr) {
  if (!attr) return null;
  if (attr.type === "StringLiteral") return attr.value;
  if (attr.type === "JSXExpressionContainer") {
    const expr = attr.expression;
    if (expr.type === "StringLiteral") return expr.value;
    // For complex expressions, return a short marker or the raw code if available
    return { __expr__: true, type: expr.type };
  }
  return null;
}

function extractAttributes(openingElement) {
  const attrs = {};
  for (const a of openingElement.attributes || []) {
    if (a.type === "JSXAttribute") {
      const name = a.name && a.name.name ? a.name.name : "unknown";
      const rawVal = a.value;
      let value = null;
      if (!rawVal) value = true; // <div hidden />
      else if (rawVal.type === "StringLiteral") value = rawVal.value;
      else if (rawVal.type === "JSXExpressionContainer") {
        const exp = rawVal.expression;
        if (exp.type === "StringLiteral" || exp.type === "NumericLiteral" || exp.type === "BooleanLiteral") {
          value = exp.value;
        } else {
          value = { __expr__: true, exprType: exp.type };
        }
      } else {
        value = null;
      }
      attrs[name] = value;
    } else if (a.type === "JSXSpreadAttribute") {
      attrs["...spread"] = { __spread__: true };
    }
  }
  return attrs;
}

function jsxChildToNode(child) {
  // children can be JSXElement, JSXText, JSXExpressionContainer
  if (!child) return null;
  if (child.type === "JSXElement") return jsxElementToNode(child);
  if (child.type === "JSXText") {
    const text = child.value.trim();
    if (text === "") return null;
    return { type: "text", text };
  }
  if (child.type === "JSXExpressionContainer") {
    const expr = child.expression;
    if (expr.type === "StringLiteral" || expr.type === "NumericLiteral") {
      return { type: "text", text: String(expr.value) };
    }
    // expression (map, ternary, var) -> mark it
    if (expr.type === "CallExpression" && expr.callee && expr.callee.property && expr.callee.property.name === "map") {
      return { type: "expression", exprType: "map" };
    }
    return { type: "expression", exprType: expr.type };
  }
  return { type: "unknown", nodeType: child.type };
}

function jsxElementToNode(element) {
  const opening = element.openingElement;
  const tagName = getJsxName(opening.name);
  const attrs = extractAttributes(opening);
  const children = (element.children || [])
    .map(jsxChildToNode)
    .filter(Boolean);
  return {
    type: "element",
    tag: tagName,
    props: attrs,
    children,
    selfClosing: opening.selfClosing || false
  };
}

export async function parseReactFile(filePath, projectPath) {
  const code = await fs.readFile(filePath, "utf8");

  // Parse with JSX + TS support
  const ast = parse(code, {
    sourceType: "module",
    plugins: [
      "jsx",
      "typescript",
      "classProperties",
      "decorators-legacy",
      "dynamicImport",
      "optionalChaining",
      "nullishCoalescingOperator"
    ]
  });

  const components = [];

  // store import map for this file
  const importMap = {}; // localName -> specifier

  // find exported functions/classes that return JSX OR top-level JSX
  traverse(ast, {
    ImportDeclaration(path) {
      const spec = path.node.source.value;
      for (const s of path.node.specifiers) {
        const local = s.local.name;
        importMap[local] = spec;
      }
    },
    ExportNamedDeclaration(path) {
      // export function Comp() { return (<div/>) }
      const decl = path.node.declaration;
      if (!decl) return;
      if (decl.type === "FunctionDeclaration" || decl.type === "TSDeclareFunction") {
        // search for return JSX inside
        let found = null;
        path.traverse({
          ReturnStatement(retPath) {
            const arg = retPath.node.argument;
            if (!found && arg && (arg.type === "JSXElement" || arg.type === "JSXFragment")) {
              found = arg;
            }
          }
        });
        if (found) {
          components.push({
            name: decl.id ? decl.id.name : "AnonymousExport",
            node: jsxElementToNode(found),
            file: filePath
          });
        }
      }
    },
    ExportDefaultDeclaration(path) {
      // default export
      const decl = path.node.declaration;
      if (!decl) return;
      // If it's a function/class, try to find return JSX
      if (decl.type === "FunctionDeclaration" || decl.type === "FunctionExpression" || decl.type === "ArrowFunctionExpression") {
        let found = null;
        path.traverse({
          ReturnStatement(retPath) {
            const arg = retPath.node.argument;
            if (!found && arg && (arg.type === "JSXElement" || arg.type === "JSXFragment")) {
              found = arg;
            }
          }
        });
        if (found) {
          components.push({
            name: decl.id ? decl.id.name : "DefaultExport",
            node: jsxElementToNode(found),
            file: filePath
          });
        }
      } else if (decl.type === "ClassDeclaration") {
        // class extends React.Component
        // find render method
        const bodyNodes = decl.body && decl.body.body ? decl.body.body : [];
        for (const method of bodyNodes) {
          if (method.kind === "method" && method.key && method.key.name === "render") {
            // find return in render
            // method.value is a FunctionExpression
            // Walk body to find return
            let found = null;
            path.traverse(method, {
              ReturnStatement(retPath) {
                const arg = retPath.node.argument;
                if (!found && arg && (arg.type === "JSXElement" || arg.type === "JSXFragment")) {
                  found = arg;
                }
              }
            }, path.scope, path.state, path);
            if (found) {
              components.push({
                name: decl.id ? decl.id.name : "DefaultClass",
                node: jsxElementToNode(found),
                file: filePath
              });
            }
          }
        }
      } else if (decl.type === "Identifier") {
        // exported identifier — try to find its declaration or inline the import
        const ident = decl.name;
        // if ident is imported from another file, try to resolve and inline
        if (importMap[ident]) {
          const resolved = await resolveImport(projectPath, filePath, importMap[ident]);
          if (resolved) {
            const inline = await tryInlineComponent(projectPath, resolved);
            if (inline && inline.code) {
              components.push({
                name: ident,
                file: resolved,
                inlined: true,
                sourceReason: inline.reason
              });
              // we do not yet parse the inlined source into nodes here — we leave to the caller or call parseReactFile recursively
              const fullResolved = pathJoin(projectPath, resolved);
              // best-effort recursion: parse that file too
              try {
                const nested = await parseReactFile(fullResolved, projectPath);
                if (nested && nested.length) components.push(...nested);
              } catch (e) {
                // ignore nested parse errors
              }
              return;
            }
          }
        }
      }
    },
    JSXElement(path) {
      // top-level JSX used outside exports (e.g., storybook files)
      // Only capture if not inside a function/class we already captured
      // We only add if there's no parent JSXElement that is an export's child
      const parentFunc = path.getFunctionParent();
      if (!parentFunc) {
        // top-level JSX
        const node = path.node;
        components.push({
          name: "TopLevelJSX",
          node: jsxElementToNode(node),
          file: filePath
        });
      }
    }
  });

  // fallback: capture first JSXElement if none found
  if (components.length === 0) {
    traverse(ast, {
      JSXElement(path) {
        components.push({
          name: "AutoCaptured",
          node: jsxElementToNode(path.node),
          file: filePath
        });
        path.stop();
      }
    });
  }

   // normalize file paths to relative to projectPath
  const relFile = (p) => path.relative(projectPath, p);

  return components.map(c => ({ ...c, file: relFile(filePath) }));
}

// small helper used earlier
function pathJoin(...parts) {
  return parts.join(path.sep);
}

