/** Punțile dintre materii: două lecții cu aceeași idee. Cheia lecției: materie/clasă/titlu, ca în `lessonKey`. */
export interface Bridge {
  lessons: [string, string];
  idea: string;
}

export const BRIDGES: Bridge[] = [
  { lessons: ["fizica/7/parghia", "biologie/7/oasele-si-scheletul"], idea: "Brațul tău e o pârghie" },
  { lessons: ["fizica/7/cum-se-produce-si-se-aude-sunetul", "biologie/7/urechea-nasul-limba-pielea"], idea: "Sunetul și urechea" },
  { lessons: ["fizica/8/ochiul-lupa-si-ochelarii", "biologie/7/ochiul-si-vazul"], idea: "Ochiul are o lentilă" },
  { lessons: ["fizica/6/conductoare-si-izolatoare", "chimie/7/compusii-ionici"], idea: "Ionii duc curentul" },
  { lessons: ["fizica/6/electrizarea-si-fulgerul", "chimie/7/cum-se-formeaza-ionii"], idea: "Sarcina electrică" },
  { lessons: ["fizica/6/topire-fierbere-si-circuitul-apei", "chimie/7/apa"], idea: "Apa își schimbă starea" },
  { lessons: ["fizica/8/motorul-termic-si-combustibilii", "chimie/8/combustibilii-si-arderea"], idea: "Arderea dă energie" },
  { lessons: ["chimie/7/aerul-si-arderea", "biologie/6/respiratia-si-energia"], idea: "Oxigenul, la foc și în celule" },
  { lessons: ["chimie/7/solul", "biologie/5/cum-se-ajuta-vietuitoarele"], idea: "Ce primește fasolea din sol" },
  { lessons: ["chimie/8/ionii-metalici-in-organism", "biologie/6/sangele-grupele-si-vaccinarea"], idea: "Fierul din sânge" },
  { lessons: ["chimie/8/arderea-mediul-si-sanatatea", "biologie/8/aerul-apa-si-solul"], idea: "Aerul pe care îl respirăm" },
];
