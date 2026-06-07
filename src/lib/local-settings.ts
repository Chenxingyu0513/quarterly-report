import "server-only";

import fs from "fs";
import path from "path";

const SETTINGS_PATH = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "local-settings.json");

export interface LocalSettings {
  defaultReportDepartment: string;
  specialWorkPhotoRoot: string;
  interfaceDensity: "comfortable" | "compact";
  reduceMotion: boolean;
}

const defaults: LocalSettings = {
  defaultReportDepartment: "质控部门",
  specialWorkPhotoRoot: "",
  interfaceDensity: "comfortable",
  reduceMotion: false,
};

export function getLocalSettings(): LocalSettings {
  if (!fs.existsSync(SETTINGS_PATH)) return defaults;
  try {
    const saved = JSON.parse(fs.readFileSync(SETTINGS_PATH, "utf8")) as Partial<LocalSettings>;
    return {
      ...defaults,
      ...saved,
      interfaceDensity: saved.interfaceDensity === "compact" ? "compact" : "comfortable",
      reduceMotion: saved.reduceMotion === true,
    };
  } catch {
    return defaults;
  }
}

export function saveLocalSettings(input: LocalSettings): LocalSettings {
  const next: LocalSettings = {
    defaultReportDepartment: input.defaultReportDepartment.trim() || defaults.defaultReportDepartment,
    specialWorkPhotoRoot: input.specialWorkPhotoRoot.trim(),
    interfaceDensity: input.interfaceDensity === "compact" ? "compact" : "comfortable",
    reduceMotion: input.reduceMotion === true,
  };

  if (next.specialWorkPhotoRoot) {
    const resolved = path.isAbsolute(next.specialWorkPhotoRoot)
      ? path.normalize(next.specialWorkPhotoRoot)
      : path.resolve(/* turbopackIgnore: true */ process.cwd(), next.specialWorkPhotoRoot);
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      throw new Error("专项资料目录不存在或不是文件夹");
    }
    next.specialWorkPhotoRoot = resolved;
  }

  fs.mkdirSync(path.dirname(SETTINGS_PATH), { recursive: true });
  const tempPath = `${SETTINGS_PATH}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  fs.renameSync(tempPath, SETTINGS_PATH);
  return next;
}

export function getConnectionStatus() {
  return {
    feishu: !!(
      process.env.FEISHU_APP_ID &&
      process.env.FEISHU_APP_SECRET &&
      process.env.FEISHU_APP_TOKEN &&
      process.env.FEISHU_TABLE_ID
    ),
    deepseek: !!process.env.DEEPSEEK_API_KEY,
    oracle: !!(
      process.env.ORACLE_USER &&
      process.env.ORACLE_PASSWORD &&
      process.env.ORACLE_DSN
    ),
    database: !!process.env.DATABASE_URL,
  };
}
