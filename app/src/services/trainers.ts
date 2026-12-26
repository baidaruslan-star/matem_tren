import type { Trainer } from "../trainers/core/types";

const PREFIX = "../trainers/";
const files = import.meta.glob<Trainer>("../trainers/[0-9]*/*.tsx", { import: "default" });

/** id, наприклад "5/zvychaini-droby". */
export async function loadTrainer(id: string): Promise<Trainer | null> {
  const key = `${PREFIX}${id}.tsx`;
  return Object.hasOwn(files, key) ? files[key]!() : null;
}

export const trainerIds = Object.keys(files).map((path) => path.slice(PREFIX.length, -".tsx".length));
