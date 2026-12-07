import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseGuide, type Guides } from "./parse-guide";

export async function loadGuides(): Promise<Guides> {
  const [zh, en] = await Promise.all(["USER_GUIDE.zh-CN.md", "USER_GUIDE.md"].map(async name =>
    parseGuide(await readFile(join(process.cwd(), "docs", name), "utf8"))));
  return { zh, en };
}
