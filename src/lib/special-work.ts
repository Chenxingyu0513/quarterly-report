import "server-only";

import fs from "fs";
import path from "path";
import { getLocalSettings, saveLocalSettings } from "@/lib/local-settings";

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"]);

export interface SpecialWorkFolder {
  registrationNumber: string;
  photoCount: number;
  modifiedAt: string;
}

export function saveSpecialWorkRoot(photoRoot: string) {
  const input = photoRoot.trim();
  const resolved = path.isAbsolute(input)
    ? path.join(/*turbopackIgnore: true*/ input)
    : path.join(/*turbopackIgnore: true*/ process.cwd(), input);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    throw new Error("所选路径不存在或不是文件夹");
  }
  saveLocalSettings({ ...getLocalSettings(), specialWorkPhotoRoot: resolved });
  return resolved;
}

export function scanSpecialWorkFolders() {
  const configuredRoot = getLocalSettings().specialWorkPhotoRoot;
  if (!configuredRoot) {
    return { configured: false, photoRoot: "", folderCount: 0, photoCount: 0, folders: [] as SpecialWorkFolder[] };
  }
  const photoRoot = path.join(/*turbopackIgnore: true*/ configuredRoot);
  if (!fs.existsSync(photoRoot) || !fs.statSync(photoRoot).isDirectory()) {
    return {
      configured: true,
      photoRoot,
      folderCount: 0,
      photoCount: 0,
      folders: [] as SpecialWorkFolder[],
      error: "已配置的照片目录不存在，请重新设置",
    };
  }

  const folders = fs.readdirSync(photoRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const folderPath = path.join(/*turbopackIgnore: true*/ photoRoot, entry.name);
      const files = fs.readdirSync(folderPath, { withFileTypes: true });
      const photoCount = files.filter(
        (file) => file.isFile() && IMAGE_EXTENSIONS.has(path.extname(file.name).toLowerCase()),
      ).length;
      return {
        registrationNumber: entry.name,
        photoCount,
        modifiedAt: fs.statSync(folderPath).mtime.toISOString(),
      };
    })
    .sort((left, right) => right.modifiedAt.localeCompare(left.modifiedAt));

  return {
    configured: true,
    photoRoot,
    folderCount: folders.length,
    photoCount: folders.reduce((sum, folder) => sum + folder.photoCount, 0),
    folders,
  };
}
