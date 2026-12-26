/**
 * Curenții la care comparăm LED-urile. Trei dintre ei sunt cei dați de rezistoarele din catalog la bateria de 9 V
 * (testul îi verifică cu simulatorul); 2,5 și 20 mA arată cum e la capătul slab și la un curent obișnuit.
 */
export interface LedCurrent {
  mA: number;
  text: string;
  /** Rezistorul din catalog care dă curentul ăsta la 9 V */
  resistor?: string;
}

export const LED_CURRENTS: LedCurrent[] = [
  { mA: 0, text: "Stins." },
  { mA: 2.5, text: "Foarte puțin curent." },
  { mA: 7, text: "Puțin curent: 9 V cu 1 kΩ.", resistor: "resistor-1k" },
  { mA: 20, text: "Curent obișnuit." },
  { mA: 30, text: "Ca în „Primul circuit”: 9 V cu 220 Ω.", resistor: "resistor-220" },
  { mA: 60, text: "Prea mult: 9 V cu 100 Ω.", resistor: "resistor-100" },
];
