import { pathToFileURL } from "url";
import { buildPublicArchive } from "./lib/public-archive.mjs";

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = buildPublicArchive();
    console.log(
      `公开归档生成完成：${result.reportCount} 期，${result.fileCount} 个文件，` +
      `${(result.totalBytes / 1024 / 1024).toFixed(2)} MB`,
    );
  } catch (error) {
    console.error(`公开归档生成失败：${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
