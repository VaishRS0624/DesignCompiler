// tailwind-resolver.js
/**
 * Lightweight Tailwind resolver.
 * - Recognizes common classes and maps to approximate styles.
 * - This is a heuristic mapping useful for wireframes; you can extend it later.
 *
 * Examples:
 *  bg-blue-500 -> { backgroundColor: '#3b82f6' }
 *  text-xl -> { fontSize: '20px' }
 */

const simpleMap = {
  // colors (small sample)
  "bg-blue-500": { backgroundColor: "#3b82f6" },
  "bg-gray-100": { backgroundColor: "#f3f4f6" },
  "text-white": { color: "#ffffff" },
  "text-black": { color: "#000000" },

  // typography
  "text-xs": { fontSize: "12px" },
  "text-sm": { fontSize: "14px" },
  "text-base": { fontSize: "16px" },
  "text-lg": { fontSize: "18px" },
  "text-xl": { fontSize: "20px" },
  "text-2xl": { fontSize: "24px" },

  // spacing
  "p-1": { padding: "4px" },
  "p-2": { padding: "8px" },
  "p-4": { padding: "16px" },
  "m-1": { margin: "4px" },

  // layout
  "flex": { display: "flex" },
  "grid": { display: "grid" },
  "flex-row": { flexDirection: "row" },
  "flex-col": { flexDirection: "column" },
  "items-center": { alignItems: "center" },
  "justify-center": { justifyContent: "center" },

  // border radius
  "rounded": { borderRadius: "4px" },
  "rounded-md": { borderRadius: "6px" },
  "rounded-lg": { borderRadius: "8px" }
};

export function resolveTailwindClasses(classNameString) {
  if (!classNameString) return {};
  const classes = classNameString.split(/\s+/).map(s => s.trim()).filter(Boolean);
  const result = {};
  for (const c of classes) {
    if (simpleMap[c]) {
      Object.assign(result, simpleMap[c]);
    } else {
      // heuristic parsing for classes like p-6, text-[size], bg-[#hex]
      if (/^p-\d+$/.test(c)) {
        const n = parseInt(c.split("-")[1], 10);
        result.padding = `${4 * n}px`;
      } else if (/^m-\d+$/.test(c)) {
        const n = parseInt(c.split("-")[1], 10);
        result.margin = `${4 * n}px`;
      } else if (/^bg-\[?#?[0-9a-fA-F]{3,8}\]?$/.test(c)) {
        // try to extract hex
        const hex = c.match(/#?[0-9a-fA-F]{3,8}/);
        if (hex) result.backgroundColor = hex[0].startsWith("#") ? hex[0] : `#${hex[0]}`;
      }
    }
  }
  return result;
}
