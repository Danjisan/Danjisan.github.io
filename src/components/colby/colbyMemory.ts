import type { ColbyMemory, Topic } from "../../content/colbyTips";

const KEY = "colabme:colby";
const VISIT_KEY = "colabme:colby-vizita";

/** Ce ți-a spus deja, pe dispozitivul ăsta. Fără stocare (fereastră privată) te salută din nou. */
export function readColby(): ColbyMemory {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<ColbyMemory> | null;
    return {
      visits: typeof saved?.visits === "number" ? saved.visits : 0,
      told: Array.isArray(saved?.told) ? saved.told : [],
    };
  } catch {
    return { visits: 0, told: [] };
  }
}

function save(memory: ColbyMemory): ColbyMemory {
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    // Merge și fără: doar nu ține minte
  }
  return memory;
}

/** Numără vizita o singură dată pe filă */
export function countVisit(): ColbyMemory {
  const memory = readColby();
  try {
    if (sessionStorage.getItem(VISIT_KEY)) return memory;
    sessionStorage.setItem(VISIT_KEY, "1");
  } catch {
    return memory;
  }
  return save({ ...memory, visits: memory.visits + 1 });
}

export function markTold(topics: Topic[]): ColbyMemory {
  const memory = readColby();
  return save({ ...memory, told: [...new Set([...memory.told, ...topics])] });
}
