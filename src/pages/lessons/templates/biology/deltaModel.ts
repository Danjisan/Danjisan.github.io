/**
 * Cine pe cine mănâncă: câteva legături, fiecare găsită în studii despre specie, dar nu neapărat din Deltă.
 * Săgeata merge de la hrană la cel care mănâncă.
 */

export type SpeciesId = "plants" | "rudd" | "pike" | "pelican" | "otter";
/** `whom` = numele în „nu mănâncă …” */
export const SPECIES: Record<SpeciesId, { name: string; whom: string }> = {
  plants: { name: "Plante de apă", whom: "plante de apă" },
  rudd: { name: "Roșioară", whom: "roșioară" },
  pike: { name: "Știucă", whom: "știucă" },
  pelican: { name: "Pelican", whom: "pelicani" },
  otter: { name: "Vidră", whom: "vidre" },
};
export const SPECIES_IDS = Object.keys(SPECIES) as SpeciesId[];

export type Link = `${SpeciesId}>${SpeciesId}`;
export const linkOf = (food: SpeciesId, eater: SpeciesId): Link => `${food}>${eater}`;
export const LINKS: Link[] = ["plants>rudd", "rudd>pike", "rudd>pelican", "rudd>otter", "pike>pelican", "pike>otter"];

/** `reversed` = legătura există, dar săgeata e pusă invers */
export type Verdict = "right" | "again" | "reversed" | "wrong";
export function judge(found: Link[], food: SpeciesId, eater: SpeciesId): Verdict {
  const link = linkOf(food, eater);
  if (found.includes(link)) return "again";
  if (LINKS.includes(link)) return "right";
  return LINKS.includes(linkOf(eater, food)) ? "reversed" : "wrong";
}
