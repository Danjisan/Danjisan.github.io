/** Stările în care comparăm bateria. Curenții sunt cei din simulator (testul îi verifică). */
export const BATTERY_STATES = [
  { label: "Nelegată", text: "Prin fire nu trece curent.", currentA: 0, danger: false },
  { label: "LED aprins", text: "Curentul din „Primul circuit”, 30\u00a0mA.", currentA: 0.03, danger: false },
  { label: "Scurtcircuit", text: "+ legat direct la −: 4,5\u00a0A, prea mult.", currentA: 4.5, danger: true },
];
