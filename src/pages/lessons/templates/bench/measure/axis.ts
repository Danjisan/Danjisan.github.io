/** Gradațiile unei axe de la zero: pași de 1, 2 sau 5, cel mult șase, care cuprind valoarea cea mai mare */
export function ticksTo(max: number): number[] {
  const rough = Math.max(max, 1e-6) / 6;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * power).find((s) => s >= rough * (1 - 1e-9))!;
  const count = Math.ceil(max / step - 1e-9);
  return Array.from({ length: Math.max(1, count) + 1 }, (_, i) => Number((i * step).toPrecision(6)));
}

/** Unde iese din grafic o dreaptă prin origine */
export const endOf = (slope: number, maxX: number, maxY: number) =>
  slope * maxX <= maxY ? { x: maxX, y: slope * maxX } : { x: maxY / slope, y: maxY };
