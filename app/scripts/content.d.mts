import type { CatalogItem } from "../src/lib/catalog";
import type { MathTest } from "../src/lib/testSchema";

export const root: string;
export function readTests(): { id: string; test: MathTest }[];
export function readCatalog(): { id?: string; path?: string; title: string; legacyPaths?: string[]; tests?: string[] }[];
export function buildCatalog(): CatalogItem[];
