/** Câți pași are fiecare lecție trecută în 3D. Fișier mic, folosit și de lista capitolului, care nu încarcă scenele. */
export const STEPS_3D = {
  "c1-bateria": 3,
  "c1-inchis-deschis": 3,
  "c1-intrerupator": 3,
  "c1-led-sens": 3,
  "c1-rezistor": 3,
  "c1-singur": 3,
} as const;

/** Pașii arătați în listă; lecțiile încă în 2D îi numără pe ai lor. */
export const stepCount = (lesson: { id: string; steps: readonly unknown[] }): number =>
  (STEPS_3D as Record<string, number | undefined>)[lesson.id] ?? lesson.steps.length;
