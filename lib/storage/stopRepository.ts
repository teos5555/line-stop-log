import { copyFile, readFile } from "node:fs/promises";
import path from "node:path";
import type { Stop } from "../domain/schemas";

// The only module that touches the file system. Swapping storage = replacing this file.
const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "stops.json");
const SEED_FILE = path.join(DATA_DIR, "stops.seed.json");

export async function readAll(): Promise<Stop[]> {
  try {
    return JSON.parse(await readFile(DATA_FILE, "utf8")) as Stop[];
  } catch (error) {
    if (!isFileMissing(error)) throw error;
  }
  // First run (or data reset): start from the committed seed.
  await copyFile(SEED_FILE, DATA_FILE);
  return JSON.parse(await readFile(DATA_FILE, "utf8")) as Stop[];
}

function isFileMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}
