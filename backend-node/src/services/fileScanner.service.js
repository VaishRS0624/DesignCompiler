import fs from "fs-extra";
import path from "path";

export const scanProjectFiles = async (projectPath) => {
  const fileList = [];

  const walk = async (dir) => {
    const files = await fs.readdir(dir);

    for (let file of files) {
      const fullPath = path.join(dir, file);
      const stat = await fs.stat(fullPath);

      if (stat.isDirectory()) {
        await walk(fullPath);
      } else {
        fileList.push(fullPath.replace(projectPath + path.sep, ""));
      }
    }
  };

  await walk(projectPath);

  const components = fileList.filter(
    (f) => f.endsWith(".jsx") || f.endsWith(".tsx") || f.endsWith(".vue") || f.endsWith(".js")
  );

  return {
    totalFiles: fileList.length,
    components,
    files: fileList,
  };
};
