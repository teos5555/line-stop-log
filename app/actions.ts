"use server";

import type { Stop } from "@/lib/domain/schemas";
import { sortNewestFirst } from "@/lib/domain/filters";
import { readAll } from "@/lib/storage/stopRepository";

export async function getStops(): Promise<Stop[]> {
  return sortNewestFirst(await readAll());
}
