// vue-parser.js
import fs from "fs-extra";
import { parse as sfcParse } from "@vue/compiler-sfc";
import { parse as vueParse } from "@vue/compiler-dom";

/**
 * Parse a Vue SFC file (.vue) and return a normalized UI subtree.
 * We'll parse the <template> block with @vue/compiler-dom parse() which
 * returns an AST we traverse and convert to our normalized shape.
 */

function elementToNode(node) {
  // node.tag, node.props, node.children
  const tag = node.tag || "unknown";
  const props = {};
  for (const p of node.props || []) {
    if (p.type === 6) {
      // ATTRIBUTE
      props[p.name] = p.value ? p.value.content : true;
    } else if (p.type === 7) {
      // DIRECTIVE e.g. :class, v-if, @click
      const dirName = p.name;
      // For simplicity, collect expression type or raw exp
      props[`v-${dirName}`] = p.exp ? (p.exp.content || { __expr__: true }) : { __expr__: true };
    } else {
      props["unknown-prop"] = true;
    }
  }

  const children = (node.children || []).map(child => {
    if (child.type === 2) {
      // text
      const text = child.content.trim();
      if (!text) return null;
      return { type: "text", text };
    }
    if (child.type === 5) {
      // interpolation {{ expr }}
      return { type: "expression", expr: child.content && child.content.content ? child.content.content : { __expr__: true } };
    }
    if (child.type === 1) {
      return elementToNode(child);
    }
    return null;
  }).filter(Boolean);

  return {
    type: "element",
    tag,
    props,
    children
  };
}

export async function parseVueFile(filePath) {
  const code = await fs.readFile(filePath, "utf8");
  const sfc = sfcParse(code);
  const template = sfc.descriptor && sfc.descriptor.template ? sfc.descriptor.template.content : null;
  if (!template) {
    return []; // no template -> maybe purely script
  }
  const ast = vueParse(template, { comment: false });

  const roots = (ast.children || []).map(child => {
    if (child.type === 1) return elementToNode(child);
    if (child.type === 2) {
      const text = child.content.trim();
      if (!text) return null;
      return { type: "text", text };
    }
    if (child.type === 5) {
      return { type: "expression", expr: child.content && child.content.content ? child.content.content : { __expr__: true } };
    }
    return null;
  }).filter(Boolean);

  return [{
    name: "VueTemplate",
    node: {
      type: "root",
      children: roots
    },
    file: filePath
  }];
}
