/**
 * Întrebările cu desen țin doar numele scenei și valorile ei: „/scena/resort?gol=5&mase=0,200”.
 * `dupa=1` = aceeași scenă, după răspuns. Numele sunt în `QuizScene.tsx`.
 */

export type SceneParams = Readonly<Record<string, string>>;

export interface SceneUrl {
  name: string;
  params: SceneParams;
  after: boolean;
  /** Aceeași înainte și după răspuns: scena rămâne pe ecran și doar se schimbă */
  key: string;
}

const PREFIX = "/scena/";

export function parseScene(src: string): SceneUrl | null {
  if (!src.startsWith(PREFIX)) return null;
  const [name, query = ""] = src.slice(PREFIX.length).split("?");
  const { dupa, ...params } = Object.fromEntries(new URLSearchParams(query));
  return { name, params, after: dupa === "1", key: `${name}?${new URLSearchParams(params)}` };
}

export const numberOf = (params: SceneParams, name: string, or: number) => {
  const value = Number(params[name] ?? or);
  return Number.isFinite(value) ? value : or;
};
