/** Locul fiecărui capitol în copac, pus cu mâna ca ramurile să nu se intersecteze. */
export interface Place {
  /** De sus: unghiul, în grade */
  angle: number;
  /** Din față: poziția, de la -0.5 la 0.5 din lățime */
  across: number;
  /** Capitolul din care crește; fără el, pornește din materia lui */
  from?: string;
  /** Pe unde trece printr-un an în care nu are capitol: [clasa, unghiul, poziția] */
  via?: [number, number, number][];
}

/** Cheia: materie/clasă/id-ul capitolului */
export const PLACES: Record<string, Place> = {
  "biologie/5/vietuitoarele-in-mediul-lor": { angle: 85, across: -0.13 },
  "biologie/5/grupe-de-vietuitoare": { angle: 160, across: -0.37 },
  "biologie/5/laboratorul-de-biologie": { angle: 245, across: 0.38 },
  "biologie/5/alte-medii-de-viata": { angle: 335, across: 0.13 },
  "biologie/6/circulatia": { angle: 48, across: -0.06, from: "biologie/5/vietuitoarele-in-mediul-lor" },
  "biologie/6/hranirea": { angle: 72, across: -0.15, from: "biologie/5/vietuitoarele-in-mediul-lor" },
  "biologie/6/respiratia": { angle: 98, across: -0.25, from: "biologie/5/vietuitoarele-in-mediul-lor" },
  "biologie/6/excretia": { angle: 150, across: -0.36, from: "biologie/5/grupe-de-vietuitoare" },
  "biologie/6/organismul-un-tot-unitar": { angle: 187, across: -0.46, from: "biologie/5/grupe-de-vietuitoare" },
  "biologie/7/reproducerea": { angle: 117, across: -0.205, from: "biologie/5/vietuitoarele-in-mediul-lor", via: [[6, 123, -0.2]] },
  "biologie/7/autoreglarea": { angle: 148, across: -0.29, from: "biologie/6/excretia" },
  "biologie/7/miscarea": { angle: 175, across: -0.385, from: "biologie/6/organismul-un-tot-unitar" },
  "biologie/7/sensibilitatea": { angle: 199, across: -0.47, from: "biologie/6/organismul-un-tot-unitar" },
  "biologie/8/sanatatea-omului-si-a-mediului": { angle: 101, across: -0.3, from: "biologie/6/respiratia", via: [[7, 98, -0.246]] },
  "biologie/8/ereditatea": { angle: 128, across: -0.2, from: "biologie/7/reproducerea" },
  "biologie/8/evolutia": { angle: 165, across: -0.4, from: "biologie/5/grupe-de-vietuitoare", via: [[6, 168, -0.41], [7, 162, -0.338]] },
  "fizica/6/fenomene-optice": { angle: 296, across: 0.235 },
  "fizica/6/miscare-si-repaus": { angle: 222, across: 0.47 },
  "fizica/6/interactiunea-si-fortele": { angle: 272, across: 0.315 },
  "fizica/6/fenomene-termice": { angle: 246, across: 0.395 },
  "fizica/6/fenomene-electrice-si-magnetice": { angle: 320, across: 0.165 },
  "fizica/6/inertia": { angle: 345, across: 0.1 },
  "fizica/6/marimi-fizice": { angle: 369, across: 0.04 },
  "fizica/7/unde-si-sunet": { angle: 217, across: 0.487, from: "fizica/6/miscare-si-repaus" },
  "fizica/7/lucrul-mecanic-si-energia": { angle: 232, across: 0.442, from: "fizica/6/miscare-si-repaus" },
  "fizica/7/echilibrul-corpurilor": { angle: 260, across: 0.368, from: "fizica/6/interactiunea-si-fortele" },
  "fizica/7/interactiuni-si-forte": { angle: 277, across: 0.322, from: "fizica/6/interactiunea-si-fortele" },
  "fizica/7/presiunea-si-fluidele": { angle: 294, across: 0.277, from: "fizica/6/interactiunea-si-fortele" },
  "fizica/8/lumina": { angle: 277, across: 0.34, from: "fizica/6/fenomene-optice", via: [[7, 307, 0.237]] },
  "fizica/8/energia": { angle: 224, across: 0.465, from: "fizica/7/lucrul-mecanic-si-energia" },
  "fizica/8/fenomene-termice": { angle: 246, across: 0.405, from: "fizica/6/fenomene-termice", via: [[7, 246, 0.405]] },
  "fizica/8/electrostatica": { angle: 293, across: 0.28, from: "fizica/6/fenomene-electrice-si-magnetice", via: [[7, 319, 0.2]] },
  "fizica/8/curentul-electric": { angle: 309, across: 0.23, from: "fizica/6/fenomene-electrice-si-magnetice", via: [[7, 319, 0.2]] },
  "fizica/8/efectul-magnetic-al-curentului": { angle: 324, across: 0.185, from: "fizica/6/fenomene-electrice-si-magnetice", via: [[7, 319, 0.2]] },
  "chimie/7/ioni-si-molecule": { angle: -17, across: 0.145 },
  "chimie/7/atomul-si-tabelul-periodic": { angle: 0, across: 0.097 },
  "chimie/7/calcule-cu-formule": { angle: 17, across: 0.048 },
  "chimie/7/substante-chimice": { angle: 33, across: 0 },
  "chimie/7/chimia-stiinta-a-naturii": { angle: 49, across: -0.048 },
  "chimie/7/laboratorul-de-chimie": { angle: 64, across: -0.097 },
  "chimie/7/aerul-apa-solul": { angle: 80, across: -0.145 },
  "chimie/8/ecuatia-reactiei": { angle: -4, across: 0.115, from: "chimie/7/atomul-si-tabelul-periodic" },
  "chimie/8/calcule-cu-ecuatii": { angle: 17, across: 0.045, from: "chimie/7/calcule-cu-formule" },
  "chimie/8/tipuri-de-reactii": { angle: 38, across: -0.03, from: "chimie/7/substante-chimice" },
  "chimie/8/chimia-in-viata-noastra": { angle: 78, across: -0.13, from: "chimie/7/aerul-apa-solul" },
};
