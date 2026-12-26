import type { CatalogItem } from "../src/lib/catalog";
import type { MathTest } from "../src/lib/testSchema";

export const root: string;
export function readTests(): { id: string; test: MathTest }[];
export function buildCatalog(): CatalogItem[];
