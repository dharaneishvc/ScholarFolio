import { readFile } from "node:fs/promises";
import path from "node:path";
import { institute } from "./institute";

/** The logo file from the institute/ folder, as it is. */
export async function logoFile() {
  const data = await readFile(path.join(process.cwd(), "institute", path.basename(institute.logo)));
  return { data, type: logoType(institute.logo) };
}

export function logoType(file: string) {
  const ext = path.extname(file).toLowerCase();
  return ext === ".svg" ? "image/svg+xml" : ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
}
