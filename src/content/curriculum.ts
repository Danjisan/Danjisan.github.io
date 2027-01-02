/**
 * Lista mare de lecții de gimnaziu: materie → clasă → capitol → lecții, după programa oficială (OMEN 3393/2017).
 * Programa nu are capitole numerotate: împărțirea și titlurile scurte sunt ale noastre (docs/lessons-world-plan.md).
 * O lecție fără `exercises` și fără `wip` apare în listă ca „urmează”.
 */

export type SubjectId = "biologie" | "fizica" | "chimie";
export type Grade = 5 | 6 | 7 | 8;

export interface LessonExercise {
  /** `slug`-ul din `exercises.ts` și din tabelul `lessons` */
  slug: string;
  /** Doar mini-lecțiile din exercițiu care țin de lecția asta, după id-ul din `Exercise.parts` */
  parts?: string[];
}

export interface CurriculumLesson {
  title: string;
  exercises?: LessonExercise[];
  /** Se lucrează la ea */
  wip?: true;
}

export interface CurriculumChapter {
  /** În adresă: /lectii?m=fizica&c=6&cap=<id>. Unic în clasa lui. */
  id: string;
  title: string;
  lessons: CurriculumLesson[];
}

export interface CurriculumGrade {
  grade: Grade;
  chapters: CurriculumChapter[];
}

export interface CurriculumSubject {
  id: SubjectId;
  title: string;
  grades: CurriculumGrade[];
}

export const GRADE_LABELS: Record<Grade, string> = { 5: "a V-a", 6: "a VI-a", 7: "a VII-a", 8: "a VIII-a" };

export const CURRICULUM: CurriculumSubject[] = [
  {
    id: "biologie",
    title: "Biologie",
    grades: [
      {
        grade: 5,
        chapters: [
          {
            id: "laboratorul-de-biologie",
            title: "Laboratorul de biologie",
            lessons: [
              { title: "Microscopul și lupa" },
              { title: "Cum observi natura" },
            ],
          },
          {
            id: "vietuitoarele-in-mediul-lor",
            title: "Viețuitoarele în mediul lor",
            lessons: [
              { title: "Ecosistemul: locul și viețuitoarele lui" },
              { title: "Factorii de mediu", exercises: [{ slug: "planta-tamagotchi", parts: ["fasole-lumina", "fasole-apa"] }] },
              { title: "Grădina, parcul și livada" },
              { title: "Pajiștea" },
              { title: "Pădurea" },
              { title: "Apele curgătoare și stătătoare" },
              { title: "Cine pe cine mănâncă: lanțuri trofice" },
              { title: "Cum se înmulțesc și cum se apără" },
              { title: "Cum se ajută viețuitoarele", exercises: [{ slug: "planta-tamagotchi", parts: ["fasole-solul"] }] },
              { title: "Omul și mediul" },
            ],
          },
          {
            id: "alte-medii-de-viata",
            title: "Alte medii de viață",
            lessons: [
              { title: "Peștera" },
              { title: "Delta Dunării", wip: true },
              { title: "Marea Neagră" },
              { title: "Alte zone ale planetei" },
            ],
          },
          {
            id: "grupe-de-vietuitoare",
            title: "Grupe de viețuitoare",
            lessons: [
              { title: "Bacteriile", wip: true },
              { title: "Protistele", wip: true },
              { title: "Ciupercile", wip: true },
              { title: "Plante fără flori: mușchi și ferigi" },
              { title: "Plante cu semințe: gimnosperme și angiosperme" },
              { title: "Nevertebratele" },
              { title: "Pești, amfibieni, reptile" },
              { title: "Păsări și mamifere" },
            ],
          },
        ],
      },
      {
        grade: 6,
        chapters: [
          {
            id: "organismul-un-tot-unitar",
            title: "Organismul, un tot unitar",
            lessons: [
              { title: "Celule, țesuturi, organe" },
              { title: "Organismul unei plante" },
              { title: "Organismul omului și al mamiferelor" },
            ],
          },
          {
            id: "hranirea",
            title: "Hrănirea",
            lessons: [
              { title: "Fotosinteza" },
              { title: "Digestia la om" },
              { title: "Digestia la alte vertebrate" },
              { title: "Alte feluri de hrănire" },
            ],
          },
          {
            id: "respiratia",
            title: "Respirația",
            lessons: [
              { title: "Respirația și energia" },
              { title: "Respirația la plante" },
              { title: "Respirația la om" },
              { title: "Respirația în alte medii" },
            ],
          },
          {
            id: "circulatia",
            title: "Circulația",
            lessons: [
              { title: "Drumul sevei prin plantă" },
              { title: "Sângele, grupele și vaccinarea" },
              { title: "Inima și circulația la om" },
              { title: "Circulația la alte vertebrate" },
            ],
          },
          {
            id: "excretia",
            title: "Excreția",
            lessons: [
              { title: "Transpirația la plante" },
              { title: "Excreția la om" },
              { title: "Excreția în alte medii" },
              { title: "Cum lucrează împreună funcțiile de nutriție" },
              { title: "Igienă și prevenire" },
            ],
          },
        ],
      },
      {
        grade: 7,
        chapters: [
          {
            id: "sensibilitatea",
            title: "Sensibilitatea",
            lessons: [
              { title: "Mișcările plantelor" },
              { title: "Sistemul nervos și neuronul" },
              { title: "Ochiul și văzul" },
              { title: "Urechea, nasul, limba, pielea" },
              { title: "Simțurile la alte vertebrate" },
              { title: "Glandele endocrine" },
            ],
          },
          {
            id: "miscarea",
            title: "Mișcarea",
            lessons: [
              { title: "Oasele și scheletul" },
              { title: "Articulațiile și mușchii" },
              { title: "Mișcarea în apă, pe uscat, în aer" },
              { title: "Igiena simțurilor și a mișcării" },
            ],
          },
          {
            id: "reproducerea",
            title: "Reproducerea",
            lessons: [
              { title: "Floarea, fructul și sămânța", exercises: [{ slug: "planta-tamagotchi", parts: ["fasole-samanta", "fasole-flori"] }] },
              { title: "Germinația și creșterea plantei", exercises: [{ slug: "planta-tamagotchi", parts: ["fasole-germinarea"] }] },
              { title: "Înmulțirea fără flori" },
              { title: "Pubertatea" },
              { title: "Reproducerea la om" },
              { title: "Reproducerea la alte vertebrate" },
              { title: "Igienă și prevenire" },
            ],
          },
          {
            id: "autoreglarea",
            title: "Autoreglarea",
            lessons: [
              { title: "Termoreglarea și bioritmurile" },
            ],
          },
        ],
      },
      {
        grade: 8,
        chapters: [
          {
            id: "ereditatea",
            title: "Ereditatea",
            lessons: [
              { title: "Cromozomi, gene, ADN" },
              { title: "Cum se transmit caracterele" },
              { title: "Mutațiile" },
            ],
          },
          {
            id: "evolutia",
            title: "Evoluția",
            lessons: [
              { title: "Originea vieții" },
              { title: "Dovezile evoluției" },
              { title: "Selecția naturală" },
              { title: "Evoluția omului" },
            ],
          },
          {
            id: "sanatatea-omului-si-a-mediului",
            title: "Sănătatea omului și a mediului",
            lessons: [
              { title: "Aerul, apa și solul" },
              { title: "Boli influențate de mediu și de comportament" },
              { title: "Omul, tehnologia și energia" },
              { title: "Biodiversitatea și dezvoltarea durabilă" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "fizica",
    title: "Fizică",
    grades: [
      {
        grade: 6,
        chapters: [
          {
            id: "marimi-fizice",
            title: "Mărimi fizice",
            lessons: [
              { title: "Ce e fizica. Mărimi și unități" },
              { title: "Măsurarea lungimii, ariei, volumului și timpului" },
              { title: "Erori și valoarea medie" },
            ],
          },
          {
            id: "miscare-si-repaus",
            title: "Mișcare și repaus",
            lessons: [
              { title: "Reper, traiectorie, distanță, durată" },
              { title: "Viteza medie" },
              { title: "Mișcarea uniformă pe grafic", exercises: [{ slug: "cand-ajunge" }] },
              { title: "Pornirea și oprirea. Accelerația" },
            ],
          },
          {
            id: "inertia",
            title: "Inerția",
            lessons: [
              { title: "Inerția" },
              { title: "Masa și cântărirea" },
              { title: "Densitatea", exercises: [{ slug: "densitatea" }] },
            ],
          },
          {
            id: "interactiunea-si-fortele",
            title: "Interacțiunea și forțele",
            lessons: [
              { title: "Ce e o forță" },
              { title: "Greutatea, frecarea, forța elastică", exercises: [{ slug: "resortul" }, { slug: "frecarea" }] },
              { title: "Măsurarea forțelor. Dinamometrul", exercises: [{ slug: "dinamometrul" }] },
              { title: "Masă și greutate", exercises: [{ slug: "masa-si-greutatea" }] },
            ],
          },
          {
            id: "fenomene-termice",
            title: "Fenomene termice",
            lessons: [
              { title: "Temperatura și echilibrul termic" },
              { title: "Încălzire și răcire" },
              { title: "Dilatarea" },
              { title: "Topire, fierbere și circuitul apei" },
            ],
          },
          {
            id: "fenomene-electrice-si-magnetice",
            title: "Fenomene electrice și magnetice",
            lessons: [
              { title: "Magneții și busola" },
              { title: "Electrizarea și fulgerul" },
              { title: "Conductoare și izolatoare" },
              { title: "Circuitul electric simplu", exercises: [{ slug: "primul-circuit" }] },
              { title: "Becuri în serie și în paralel" },
              { title: "Protecția împotriva electrocutării" },
            ],
          },
          {
            id: "fenomene-optice",
            title: "Fenomene optice",
            lessons: [
              { title: "Surse de lumină și corpuri transparente" },
              { title: "Cum merge lumina" },
              { title: "Umbra. Eclipsele" },
              { title: "Reflexia și refracția" },
            ],
          },
        ],
      },
      {
        grade: 7,
        chapters: [
          {
            id: "interactiuni-si-forte",
            title: "Interacțiuni și forțe",
            lessons: [
              { title: "Efectele interacțiunii" },
              { title: "Principiul inerției" },
              { title: "Acțiune și reacțiune" },
              { title: "Apăsarea, frecarea, tensiunea, forța elastică" },
              { title: "Compunerea forțelor" },
              { title: "Planul înclinat" },
            ],
          },
          {
            id: "lucrul-mecanic-si-energia",
            title: "Lucrul mecanic și energia",
            lessons: [
              { title: "Lucrul mecanic" },
              { title: "Puterea și randamentul" },
              { title: "Energia cinetică" },
              { title: "Energia potențială" },
              { title: "Conservarea energiei mecanice" },
            ],
          },
          {
            id: "echilibrul-corpurilor",
            title: "Echilibrul corpurilor",
            lessons: [
              { title: "Translație și rotație" },
              { title: "Momentul forței" },
              { title: "Pârghia" },
              { title: "Scripetele" },
              { title: "Centrul de greutate" },
            ],
          },
          {
            id: "presiunea-si-fluidele",
            title: "Presiunea și fluidele",
            lessons: [
              { title: "Presiunea" },
              { title: "Presiunea în lichide" },
              { title: "Presiunea atmosferică" },
              { title: "Legea lui Pascal" },
              { title: "Legea lui Arhimede" },
            ],
          },
          {
            id: "unde-si-sunet",
            title: "Unde și sunet",
            lessons: [
              { title: "Undele mecanice" },
              { title: "Cum se produce și se aude sunetul" },
              { title: "Propagarea sunetului. Ecoul" },
              { title: "Înălțime, tărie, timbru" },
            ],
          },
        ],
      },
      {
        grade: 8,
        chapters: [
          {
            id: "fenomene-termice",
            title: "Fenomene termice",
            lessons: [
              { title: "Agitația termică și difuzia" },
              { title: "Căldura și transmiterea ei" },
              { title: "Calorimetrie" },
              { title: "Stări de agregare" },
              { title: "Transformări de stare și călduri latente" },
              { title: "Motorul termic și combustibilii" },
            ],
          },
          {
            id: "electrostatica",
            title: "Electrostatica",
            lessons: [
              { title: "Sarcina electrică" },
              { title: "Legea lui Coulomb" },
            ],
          },
          {
            id: "curentul-electric",
            title: "Curentul electric",
            lessons: [
              { title: "Circuitul și generatoarele" },
              { title: "Tensiunea și intensitatea" },
              { title: "Aparate de măsură" },
              { title: "Rezistența electrică" },
              { title: "Legea lui Ohm" },
              { title: "Gruparea rezistoarelor" },
              { title: "Legile lui Kirchhoff" },
              { title: "Energia și puterea electrică. Legea lui Joule" },
              { title: "Electroliza" },
            ],
          },
          {
            id: "efectul-magnetic-al-curentului",
            title: "Efectul magnetic al curentului",
            lessons: [
              { title: "Electromagnetul" },
              { title: "De ce depinde forța lui" },
            ],
          },
          {
            id: "lumina",
            title: "Lumina",
            lessons: [
              { title: "Propagarea luminii și culoarea" },
              { title: "Reflexia și oglinzile" },
              { title: "Refracția" },
              { title: "Reflexia totală" },
              { title: "Lentilele" },
              { title: "Ochiul, lupa și ochelarii" },
            ],
          },
          {
            id: "energia",
            title: "Energia",
            lessons: [
              { title: "Forme și surse de energie" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "chimie",
    title: "Chimie",
    grades: [
      {
        grade: 7,
        chapters: [
          {
            id: "chimia-stiinta-a-naturii",
            title: "Chimia, știință a naturii",
            lessons: [
              { title: "Materie și substanță" },
              { title: "Fenomene fizice și fenomene chimice" },
              { title: "Substanțe pure și amestecuri" },
              { title: "Separarea amestecurilor" },
            ],
          },
          {
            id: "aerul-apa-solul",
            title: "Aerul, apa, solul",
            lessons: [
              { title: "Aerul și arderea" },
              { title: "Apa" },
              { title: "Dizolvarea" },
              { title: "Concentrația soluțiilor" },
              { title: "Solul" },
            ],
          },
          {
            id: "laboratorul-de-chimie",
            title: "Laboratorul de chimie",
            lessons: [
              { title: "Ustensilele" },
              { title: "Protecția în laborator" },
            ],
          },
          {
            id: "atomul-si-tabelul-periodic",
            title: "Atomul și tabelul periodic",
            lessons: [
              { title: "Structura atomului" },
              { title: "Element, simbol, izotopi, masă atomică" },
              { title: "Electronii pe straturi", wip: true },
              { title: "Tabelul periodic", wip: true },
            ],
          },
          {
            id: "ioni-si-molecule",
            title: "Ioni și molecule",
            lessons: [
              { title: "Cum se formează ionii" },
              { title: "Metale, nemetale și aliaje" },
              { title: "Compușii ionici", wip: true },
              { title: "Moleculele" },
              { title: "Valența și formula chimică" },
            ],
          },
          {
            id: "substante-chimice",
            title: "Substanțe chimice",
            lessons: [
              { title: "Substanțe simple și compuse" },
              { title: "Oxizi, acizi, baze, săruri" },
              { title: "Indicatorii și pH-ul" },
            ],
          },
          {
            id: "calcule-cu-formule",
            title: "Calcule cu formule",
            lessons: [
              { title: "Molul și masa molară" },
              { title: "Raport de masă și compoziție procentuală" },
              { title: "Aflarea formulei unei substanțe" },
            ],
          },
        ],
      },
      {
        grade: 8,
        chapters: [
          {
            id: "ecuatia-reactiei",
            title: "Ecuația reacției",
            lessons: [
              { title: "Ecuația chimică" },
              { title: "Conservarea masei și a atomilor" },
              { title: "Stabilirea coeficienților" },
            ],
          },
          {
            id: "tipuri-de-reactii",
            title: "Tipuri de reacții",
            lessons: [
              { title: "Combinarea" },
              { title: "Descompunerea și catalizatorii" },
              { title: "Substituția și seria activității", exercises: [{ slug: "reactii-chimice-simple" }] },
              { title: "Neutralizarea" },
              { title: "Reacții cu precipitat" },
            ],
          },
          {
            id: "calcule-cu-ecuatii",
            title: "Calcule cu ecuații",
            lessons: [
              { title: "Cantități din ecuație" },
              { title: "Puritate, exces și randament" },
            ],
          },
          {
            id: "chimia-in-viata-noastra",
            title: "Chimia în viața noastră",
            lessons: [
              { title: "Combustibilii și arderea" },
              { title: "Arderea, mediul și sănătatea" },
              { title: "Materiale de construcții" },
              { title: "Antiacide și ameliorarea solului" },
              { title: "Ionii metalici în organism" },
              { title: "Îngrășăminte" },
              { title: "Reciclarea" },
            ],
          },
        ],
      },
    ],
  },
];
