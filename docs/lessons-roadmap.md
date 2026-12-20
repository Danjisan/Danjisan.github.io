# Lumea Lecțiilor — roadmap de conținut (primul an de studiu)

Status: **propunere**, 2026-12-19. Nimic de aici nu e aprobat încă de Dan și nu e revizuit de profesori.

Ce acoperă: biologie (clasa a V-a), fizică (clasa a VI-a), chimie (clasa a VII-a). Doar conținutul lecțiilor; pagina `/roadmap` e altceva. A doua versiune, după rezumatul discuției despre laboratorul de chimie.

Documente înrudite: [`circuit-revamp.md`](./circuit-revamp.md), [`circuit-step2.md`](./circuit-step2.md), [`garden-lab-plan.md`](./garden-lab-plan.md).

---

## Pe scurt

| Materie | Începe în | Ore / săpt. | Primele lecții recomandate |
|---|---|---|---|
| Biologie | clasa a V-a | 1 | Lumina și fasolea · Apa și fasolea · Microscopul și nodozitățile |
| Fizică | clasa a VI-a | 2 | Conductoare și izolatoare · Becuri în serie și în paralel · Siguranța fuzibilă |
| Chimie | clasa a VII-a | 2 | Cunoaște elementele · Fier și sulf · Indicatorii și pH-ul |

Trei lucruri care schimbă ce credeam până acum:

1. **Circuitul simplu e în primul an de fizică**, nu doar în clasa a VIII-a, cum scrie în `circuit-revamp.md`. Clasa a VI-a cere circuitul simplu și becurile în serie / paralel. Rezistența, intensitatea și legea lui Ohm sunt în clasa a VIII-a. Deci **capitolul „Serie și paralel” ar trebui făcut înaintea capitolului „Rezistența”**.
2. **Fasolea e doar parțial materie de clasa a V-a.** Germinația și floarea sunt în a VII-a, fotosinteza și stomatele în a VI-a. Pentru a V-a se potrivesc lumina, apa și nodozitățile. Detalii în [secțiunea de biologie](#fasolea-și-programa-ce-lecție-ține-de-ce-clasă).
3. **Ecuațiile reacțiilor chimice sunt în clasa a VIII-a.** În a VII-a reacțiile se văd și se descriu, dar nu se scriu ca ecuații și nu se calculează pe ele. Asta se potrivește cu ideea de reacții spectaculoase vizual.

### Ce am preluat din discuția despre laboratorul de chimie

Rezumatul discuției din 18–19 decembrie 2026 a venit după prima versiune a acestui document. Spune despre el însuși că e o explorare, nu un plan aprobat.

- **Se confirmă:** aceleași 16 experimente; reacțiile vin dintr-un tabel, nu dintr-un simulator general; banca 2D întâi, 3D mai târziu; lichidul credibil e partea grea.
- **Am adăugat:** fișa de laborator, cele trei reprezentări legate, dulapul de substanțe, „Desfă amestecul” (C10), „Masa de probe” (C17), citirea la menisc (C5).
- **Am lăsat pentru mai târziu:** titrarea. Discuția o propune printre primele două lucrări, ca test pentru motor, dar e materie de liceu. Pentru primul an ajunge soluția de sare (C5), cealaltă lucrare propusă acolo.

---

## Cum se citește

**Tipul** fiecărui experiment:

- 📘 **Din programă** — e cerut sau sugerat de programa oficială pentru **primul an** al materiei. Are link la pagina din PDF.
- 💡 **Complementar** — propunerea noastră: ajută la înțelegere sau aprofundează. Dacă tema apare în programă, dar **în alt an**, scrie anul.

„Din programă” nu înseamnă „obligatoriu la clasă”: programele spun că listele lor de experimente sunt orientative.

**Starea:** ✅ există (merge pe site) · 🔨 în lucru (cod sau parte din el scrisă) · ⬜ planificat (neînceput).

Ordinea rândurilor e **ordinea propusă de construit**, nu ordinea din manual.

### Sursele

| Ce | Sursa |
|---|---|
| Programele de biologie, fizică, chimie (gimnaziu) | [PDF oficial, OMEN 3393/28.02.2017][prog], publicat de CNEE pe [pagina programelor de gimnaziu][cnee] |
| Orele pe clase | [Planul-cadru, OMENCS 3590/05.04.2016, p. 6][plan] |

**S-au schimbat recent?**

- **Programele:** nu. Pagina CNEE indică tot ordinul 3393/2017 pentru toate trei materiile (verificat pe 2026-12-19).
- **Planul-cadru:** nu am găsit unul nou pentru gimnaziu. O [sursă secundară actualizată în octombrie 2026][mate] spune același lucru. Modificările din 2025–2026 sunt la liceu.
- **Ce e nou:** [standardele naționale de evaluare][std] (ordinul 4615/2026), valabile din anul școlar 2026–2027. Nu schimbă materia, ci felul în care se evaluează: accent pe raționament, transfer și verificare, nu pe reprodus informația. Pașii noștri „prezice” și „repară” merg exact în direcția asta. **De citit** anexele pentru cele trei materii înainte de a scrie întrebările.

**Neverificat:** manualele. Am folosit doar programa; ce experimente apar concret în manualele aprobate rămâne de verificat cu un profesor.

Numerele de pagină din linkuri sunt paginile PDF-ului, nu cele tipărite în josul paginii.

---

## Fizică — clasa a VI-a

Programa propune 21 de experimente ([1–7][f57], [8–21][f58]); toate apar mai jos. Temele: mecanică, termic, electric și magnetic, optică ([conținuturi, partea 1][f46], [partea 2][f47]).

| # | Tema din programă | Experimentul | Tip | Ce înțelege elevul | Materiale și echipamente virtuale | Ce refolosim | Stare |
|---|---|---|---|---|---|---|---|
| F1 | [Circuitul electric simplu][f47] ([exp. 14][f58]) | Primul circuit: închis, deschis, întrerupător, lanterna stricată | 📘 | Curentul are nevoie de un drum complet | Baterie, fire, întrerupător, LED, rezistor | Capitolul 1 (`01-primul-circuit.ts`) | ✅ |
| F2 | — (rezistența: cl. a VIII-a) | LED-ul are sens; de ce îi trebuie rezistor | 💡 | Unele piese au polaritate; rezistorul limitează curentul | LED, rezistor | Capitolul 1, mini-lecțiile 4–5 | ✅ |
| F3 | [Conductoare și izolatoare][f47] | Pui obiecte între două borne și vezi dacă se aprinde becul | 📘 | Ce materiale lasă curentul să treacă | Bec, cleme, obiecte: cui, monedă, radieră, lemn, plastic, mină de creion | Editorul de circuite + o piesă nouă „obiect de testat” | ⬜ |
| F4 | [Becuri în serie și în paralel][f47] ([exp. 15][f58]) | Două becuri în serie, apoi în paralel; scoți unul | 📘 | De ce se stinge tot la serie și de ce casa e legată în paralel | 2–3 becuri, baterie, întrerupător | Simulatorul știe deja ramificații; lipsește piesa **bec** | ⬜ |
| F5 | [Efectul termic. Siguranța fuzibilă][f58] (exp. 16) + [riscul de scurtcircuit][f44] | Provoci un scurtcircuit; siguranța se topește și salvează circuitul | 📘 | Curentul încălzește; siguranța e o piesă care se sacrifică | Siguranță fuzibilă, sârmă subțire, bec | Detectarea scurtcircuitului există; piesă nouă **siguranță** | ⬜ |
| F6 | [Magneți, poli, busola][f47] ([exp. 12][f58]) | Apropii magneți, urmărești acul busolei, vezi liniile cu pilitură | 📘 | Polii la fel se resping; Pământul e un magnet | 2 magneți bară, busolă, pilitură de fier | — | ⬜ |
| F7 | [Efectul magnetic al curentului][f58] (exp. 17) | Busola de lângă un fir se mișcă când închizi circuitul | 📘 | Curentul produce magnetism | Busolă, fir, baterie, întrerupător | Circuitele + busola de la F6 | ⬜ |
| F8 | — (electromagneți: cl. a VIII-a) | Motorul DC: pornești un ventilator, îi schimbi sensul | 💡 | La ce folosește efectul de la F7 | Motor DC, elice | Piesa motor există în catalog | ⬜ |
| F9 | [Densitatea][f46] ([exp. 3, 4, 7][f57], [exp. 8][f58]) | Cântărești un corp, îl scufunzi în cilindrul gradat, calculezi densitatea | 📘 | Același volum poate avea mase diferite | Balanță, cilindru gradat, apă, cuburi din materiale diferite | — | ⬜ |
| F10 | — (provocare pe F9) | **Aur sau nu?** Ai un lingou suspect: descoperă dacă e fals | 💡 | Densitatea e o „amprentă” a substanței | Ca la F9 + lingouri din aur, alamă, plumb aurit | F9; legătură cu elementul aur din C1 | ⬜ |
| F11 | [Temperatura. Termometrul][f46] ([exp. 9][f58]) | Pui în contact un corp cald și unul rece; citești termometrele până se egalează | 📘 | Echilibrul termic | Termometru, două vase, cronometru | Termometrul, comun cu biologia | ⬜ |
| F12 | [Dilatarea][f46] ([exp. 10, 11][f58]) | Bila care nu mai trece prin inel; lichidul care urcă în tub; balonul pe sticlă | 📘 | Corpurile se dilată când se încălzesc | Inel și bilă, spirtieră, balon, tub subțire | Modelul de particule (comun cu C8) | ⬜ |
| F13 | [Transformări de stare. Circuitul apei][f46] | Gheață → apă → vapori, cu graficul temperaturii | 📘 | Cât timp se topește gheața, temperatura stă pe loc | Vas, sursă de căldură, termometru, grafic | Modelul de particule | ⬜ |
| F14 | [Electrizarea][f47] ([exp. 13][f58]) | Freci un balon și atragi hârtiuțe; două baloane se resping; cum apare fulgerul | 📘 | Există două feluri de sarcină | Balon, lână, hârtiuțe, electroscop | Electronii animați de la circuite, ca stil vizual | ⬜ |
| F15 | [Umbra][f47] ([exp. 18, 19][f58]) | Muți o lampă și un obiect, vezi umbra și penumbra | 📘 | Lumina merge drept | Sursă punctiformă și sursă mare, corpuri opace / translucide / transparente, ecran | Scenă 3D (R3F) | ⬜ |
| F16 | [Eclipsele][f47] (*extindere*; [exp. 20][f58]) | Muți Luna și provoci o eclipsă | 📘 | Eclipsa e o umbră | Soare, Pământ, Lună | F15 | ⬜ |
| F17 | [Reflexia și refracția][f47] ([exp. 21][f58]) | Îndrepți un laser spre oglindă și spre apă; creionul „rupt” | 📘 | Lumina își schimbă direcția | Laser, oglindă, vas cu apă, creion | F15 | ⬜ |
| F18 | [Mișcarea. Viteza medie][f46] ([exp. 5][f57], [exp. 6][f57]) | Cronometrezi o mașinuță și vezi graficul mișcării desenându-se | 📘 | Ce spune un grafic distanță–timp | Pistă, mașinuță, ruletă, cronometru | Componenta de grafic (comună cu jurnalul de la fasole) | ⬜ |
| F19 | [Măsurarea. Erori][f46] ([exp. 1, 2][f57]) | Măsori de mai multe ori și faci media; aria unei frunze pe hârtie milimetrică | 📘 | Nicio măsurătoare nu e perfectă | Riglă, șubler, hârtie milimetrică | Rigla, comună cu biologia | ⬜ |
| F20 | [Inerția. Forțe, dinamometrul][f46] | Tragi de un corp cu dinamometrul; frânarea bruscă | 📘 | Forța se măsoară; corpurile „vor” să rămână cum sunt | Dinamometru, corpuri, cărucior | F18 | ⬜ |
| F21 | — (cl. a VIII-a) | Rezistorul, curentul în mA, potențiometrul ca variator | 💡 | Pregătire pentru legea lui Ohm | Multimetru, potențiometru, rezistoare | Piesele există, fără multimetru; era planificat drept capitolele 2 și 4 | ⬜ |

**Ce lipsește ca să începem:** piesele **bec**, **siguranță fuzibilă** și **obiect de testat** în catalogul de circuite. Acum avem baterie, LED, rezistor, întrerupător, motor DC, potențiometru și nod de legătură. Programa vorbește de becuri, iar LED-ul se comportă altfel (are sens și prag de tensiune), deci nu îl poate înlocui la F4.

### Ce motor de circuite folosim

Dan are, într-un proiect separat, un motor de circuite mai riguros decât cel de aici: modele realiste, multimetru, defecte, rezultate comparate cu ngspice. Testele lui trec și compilate pentru browser (WebAssembly), dar nu există încă legătura cu JavaScript.

Am rulat două circuite simple cu LED în simulatorul ColabMe și am comparat curentul cu referințele acelui proiect:

| Circuit | ColabMe | Referința | Diferența |
|---|---|---|---|
| LED + rezistor de 330 Ω, la 9,6 V (în referință, cu potențiometrul la capăt) | 21,9 mA | 22,9 mA | 4% |
| LED + rezistor de 100 Ω, la 3,2 V | 10,4 mA | 12,7 mA | 18% |

Concluzia: **pentru clasa a VI-a păstrăm simulatorul de aici.** Lecțiile sunt calitative (se aprinde, se stinge, luminează mai slab), iar piesele lipsă (bec, siguranță) nu există ca piese gata făcute nici dincolo. Celălalt motor devine interesant la F21 și la **clasa a VIII-a**, unde elevul măsoară cu multimetrul și verifică legea lui Ohm.

Până atunci, fără legătură între coduri:
- folosim referințele lui ca să verificăm valorile noastre;
- preluăm **ideea de fișă cu măsurători verificate** (valoarea notată de elev, cu toleranță, în condiții date). E bună și la chimie, și la fasole.

**De decis înainte de orice integrare:** repo-ul acesta e public, iar celălalt proiect e privat. Codul sursă nu poate fi copiat aici, iar un fișier WebAssembly pus pe site poate fi descărcat de oricine.

---

## Biologie — clasa a V-a

Programa are 8 lucrări practice și trei teme mari: laboratorul, viețuitoarele în mediul lor, grupele de viețuitoare ([conținuturi și lucrări practice][b83]).

| # | Tema din programă | Experimentul | Tip | Ce înțelege elevul | Materiale și echipamente virtuale | Ce refolosim | Stare |
|---|---|---|---|---|---|---|---|
| B1 | [Influența factorilor de mediu asupra creșterii][b83] (lucr. 5) | **Fasolea: Lumina.** Dulap vs. pervaz | 📘 | Fără lumină planta crește lungă, palidă și firavă | 2 ghivece cu perete de sticlă, lampă, riglă, luxmetru | Motorul v2 al grădinii (cu teste, nelegat de interfață) | 🔨 |
| B2 | [Influența factorilor de mediu][b83] (lucr. 5), [îngrijirea plantelor][b83] (lucr. 7) | **Fasolea: Apa.** Puțin / normal / prea mult | 📘 | Și prea multă apă strică: rădăcina are nevoie de aer | 3 ghivece, stropitoare, umidometru | Motorul v2 | 🔨 |
| B3 | [Microscopul și lupa][b83] (lucr. 1) | Înveți microscopul: alegi obiectivul, faci claritate, muți lama | 📘 | Cum ajungi de la „nu văd nimic” la o imagine clară | Microscop optic, lupă, lame, lamele | Lentila 2D din planul grădinii | ⬜ |
| B4 | [Bacterii fixatoare de azot din nodozități][b83] (lucr. 4) | **Fasolea: Solul.** Compari rădăcinile, apoi te uiți într-o nodozitate | 📘 | O plantă și o bacterie se pot ajuta | Microscop, preparat din nodozitate, hârtie de pH | B3 + motorul v2 (`nodulation`) | 🔨 |
| B5 | [Grupe de viețuitoare: bacterii][b83] | Formele bacteriilor, în 3D | 📘 | Bacteriile sunt vii, mici și de multe forme | Microscop, 5 modele 3D | `BacteriaViewerTemplate`: pagina e publicată, dar **modelele 3D lipsesc** | 🔨 |
| B6 | [Protiste, alge, mucegaiuri la microscop][b83] (lucr. 4) | O picătură de baltă; mucegaiul de pe pâine | 📘 | Într-o picătură trăiește o lume întreagă | Microscop, probe de apă, pâine cu mucegai | B3 | ⬜ |
| B7 | [Factorii de mediu dintr-un ecosistem][b83] (lucr. 2) | Stația meteo a grădinii: măsori temperatura, lumina și umezeala dimineața și la prânz | 📘 | Mediul se schimbă în timpul zilei, iar viețuitoarele se adaptează | Termometru, luxmetru, umidometru, pluviometru | `sun.ts` și instrumentele de la fasole | ⬜ |
| B8 | [Relații de hrănire, lanțuri trofice][b83] + [ce se întâmplă dacă dispare o specie][b81] | Construiești rețeaua trofică a unei grădini, apoi scoți o specie | 📘 | Dispariția unei specii le afectează și pe celelalte | Cartonașe cu viețuitoare: fasole, râmă, albină, buburuză, vrabie | — | ⬜ |
| B9 | [Compararea grupelor de viețuitoare][b83] (lucr. 3) | „Cine sunt eu?”: găsești viețuitoarea după întrebări cu da / nu | 📘 | Cum se clasifică viețuitoarele | Fișe cu caracteristici, cheie de determinare | Întrebările pot merge și în quiz | ⬜ |
| B10 | [Cultivarea și îngrijirea plantelor][b83] (lucr. 7) | **Grădina mea**: îngrijești o plantă în timp real | 📘 | Răbdare și îngrijire constantă | Ghiveci, stropitoare, plante din 6 specii | `PlantTamagotchiTemplate`: publicat, dar aproape toate etapele sunt emoji; de verificat cu un cont că salvarea încă merge | ✅ |
| B11 | — | Buruieni sau mulci? | 💡 | Plantele concurează pentru apă și lumină | Paie, buruieni | Ideea din planul grădinii, încă deschisă | ⬜ |
| B12 | — (cl. a VII-a) | **Fasolea: Sămânța și Germinarea.** Uscat / înmuiat, rece / cald, întuneric / lumină | 💡 | Sămânța are hrana ei; germinează și la întuneric | Borcan, vată, termometru, microscop (amidon) | Motorul v2 | 🔨 |
| B13 | — (cl. a VI-a) | Floarea albă în apă colorată | 💡 | Pe unde urcă apa prin plantă | Floare albă, pahar, colorant alimentar | — | ⬜ |
| B14 | — (cl. a VII-a) | **Fasolea: Flori și păstăi.** Ciclul complet | 💡 | De la sămânță la sămânță | Planta matură | Motorul v2 | 🔨 |
| B15 | — | **Detectivul de plante**: găsești de ce suferă planta | 💡 | Cum folosești măsurători ca să afli o cauză | Toate instrumentele | Pasul `diagnose` din planul grădinii | ⬜ |

**Ce nu simulăm:** colecțiile de semințe, frunze și cochilii (lucr. 6) și vizitele la grădini botanice sau ferme (lucr. 8). Se fac mai bine în realitate; putem oferi cel mult o fișă de observație de tipărit.

### Fasolea și programa: ce lecție ține de ce clasă

| Mini-lecția din `garden-lab-plan.md` | Clasa din programă | Observații |
|---|---|---|
| 1 Sămânța | [a VII-a][b91] | Amidonul ca rezervă: lucrare practică în [a VI-a][b87], pe cartof |
| 2 Germinarea | [a VII-a][b91] (lucr. 10, cu fasolea dată ca exemplu) | Programa cere **apa, temperatura și oxigenul**. Planul nostru are temperatura și lumina: **merită adăugat oxigenul** (sămânță acoperită complet cu apă) |
| 3 Lumina | **a V-a** ([lucr. 5][b83]) și [a VI-a][b87] (fotosinteza) | În a V-a vedem efectul; explicația cu fotosinteza vine în a VI-a |
| 4 Apa | **a V-a** ([lucr. 5][b83]) și [a VI-a][b87] (perișori absorbanți, transpirație) | La fel: stomatele țin de a VI-a |
| 5 Solul | **a V-a** pentru nodozități ([lucr. 4][b83]) | pH-ul se studiază la chimie, în [a VII-a][c68] |
| 6 Flori și păstăi | [a VII-a][b91] | |
| 7 Detectivul de plante | complementar | |

Concluzia: capitolul rămâne util **pentru trei ani la rând**. Propunerea mea e să păstrăm o singură simulare și să marcăm pe fiecare mini-lecție clasa. Decizia de a începe cu „Lumina” se confirmă și din programă.

---

## Chimie — clasa a VII-a

Programa dă 16 experimente ([lista][c73]); toate apar mai jos, împreună cu ideile din discuția despre laboratorul virtual (18–19 decembrie 2026). Temele: substanțe și amestecuri, aer / apă / sol, laboratorul, atomul, tabelul periodic, ioni și molecule, acizi și baze ([conținuturi][c68]).

Construim de la zero: nu pornim de la `ChemistrySimTemplate.tsx`.

| # | Tema din programă | Experimentul | Tip | Ce înțelege elevul | Materiale și echipamente virtuale | Ce refolosim | Stare |
|---|---|---|---|---|---|---|---|
| C1 | [Element chimic, simbol, tabelul periodic][c68] ([tabel interactiv][c65]) | **Cunoaște elementele**: hidrogen, carbon, oxigen, fier, sulf, aur. Le iei din tabel, le vezi, le încerci | 📘 | Totul e făcut din elemente; locul din tabel spune ceva despre ele | Tabel periodic interactiv, mostre, lupă, magnet | Pașii `concept` / `predict` din capitole | ⬜ |
| C2 | [Substanțe și amestecuri. Fenomen fizic și chimic][c68] ([exp. 2, 3][c73]) | **Fier și sulf**: le amesteci și le separi cu magnetul; apoi le încălzești și magnetul nu mai ajută | 📘 | Diferența dintre un amestec și o substanță nouă | Pilitură de fier, sulf, magnet, eprubetă, spirtieră | Fierul și sulful de la C1 | ⬜ |
| C3 | [Acizi, baze, indicatori, scala de pH][c68] ([exp. 13, 14][c73]) | Pui indicator în soluții cunoscute și le așezi pe scala de pH | 📘 | Acid, neutru, bazic: se vede din culoare | Eprubete, pipetă, hârtie de pH, turnesol, fenolftaleină | Scala de pH, comună cu fasolea | ⬜ |
| C4 | — (variantă la C3) | **Indicatorul din varză roșie**: îl prepari și faci curcubeul de culori | 💡 | Natura are indicatorii ei; se poate repeta în bucătărie | Varză roșie, apă caldă, pahare, oțet, lămâie, bicarbonat, săpun | C3 | ⬜ |
| C5 | [Concentrația soluțiilor][c68] ([exp. 10, 11][c73]) | Cântărești, măsori volumul la menisc și faci o saramură de 10%; apoi o diluezi și o concentrezi. Citirea greșită strică rezultatul | 📘 | Ce înseamnă „la sută” la o soluție | Balanță, cilindru gradat, sare, apă | Balanța și cilindrul de la F9 | ⬜ |
| C6 | [Reacții cu degajare de gaze][c73] (exp. 5) | Carbonat + acid, metal + acid, sodiu + apă | 📘 | Bulele arată că a apărut o substanță nouă, un gaz | Eprubete, balon cu tub, acid clorhidric, zinc, carbonat de calciu, sodiu, clește | Efectul din prototip (clipul „Sodiu + apă”), de confirmat cu Dan | ⬜ |
| C7 | — (cl. a VIII-a) | **Ce gaz e?** Testezi gazele cu o așchie aprinsă | 💡 | Oxigenul, hidrogenul și dioxidul de carbon se recunosc după cum se comportă | Eprubete cu gaz, așchie de lemn, apă de var | C6 | ⬜ |
| C8 | [Dizolvarea și factorii ei][c68] ([exp. 15][c73]) | Zahăr cubic sau pudră, apă rece sau caldă, cu sau fără amestecare; ce nu se dizolvă deloc | 📘 | Dizolvarea nu e topire și se poate grăbi | Pahare Berzelius, baghetă, termometru, zahăr, sare, cretă, sulfat de cupru, aspirină | Modelul de particule (comun cu F12, F13) | ⬜ |
| C9 | [Separarea amestecurilor][c68] ([exp. 7, 8, 9][c73]) | **Curăță apa**: decantezi, filtrezi, separi uleiul | 📘 | Alegi metoda după amestec | Pâlnie, hârtie de filtru, pâlnie de separare, nisip, pietriș, ulei | — | ⬜ |
| C10 | — (provocare pe C9) | **Desfă amestecul**: nisip, sare și pilitură de fier. Nu primești pașii; alegi tu ordinea | 💡 | Planul contează: magnet, dizolvare, filtrare, evaporare | Magnet, pahare, pâlnie cu filtru, sursă de căldură, balanță | C2, C9, C11 | ⬜ |
| C11 | [Cristalizarea și distilarea][c68] ([exp. 6][c73]) | Scoți sarea din apa de mare, apoi recuperezi și apa | 📘 | Ce e dizolvat nu a dispărut | Cristalizor, balon de distilare, refrigerent, sursă de căldură | C8, C9 | ⬜ |
| C12 | [Conductibilitatea soluțiilor][c73] (exp. 12) | Bagi doi electrozi în apă cu sare, apoi în apă cu zahăr | 📘 | Ionii duc curentul, moleculele de zahăr nu | Baterie, bec, electrozi, pahare | **Circuitele** + piesa „obiect de testat” de la F3 | ⬜ |
| C13 | [Arderea, fenomen chimic. Aerul][c68] ([exp. 4][c73]) | Arzi lemn și zahăr; stingi lumânarea sub un pahar | 📘 | Arderea are nevoie de oxigen și lasă substanțe noi | Spirtieră, creuzet, lumânare, pahar | Flacăra de la C2 | ⬜ |
| C14 | [Colorarea flăcării][c73] (exp. 16) | **Focul de artificii**: ghicești metalul după culoare | 📘 | Fiecare metal are culoarea lui | Arzător, ansă, săruri de sodiu, potasiu, calciu, bariu, cupru | Flacăra de la C2 | ⬜ |
| C15 | [Atomul, ioni, molecule][c68] | Construiești atomi (primele 20 de elemente), ionii din programă (Na⁺, Mg²⁺, Cl⁻, O²⁻…) și moleculele H₂, Cl₂, HCl, H₂O, NH₃, CH₄; le clasifici în oxid, acid, bază, sare | 📘 | De ce se leagă atomii | Protoni, neutroni, electroni, straturi | C1, electronii de la circuite ca stil | ⬜ |
| C16 | [Laboratorul, protecția, măsurarea][c68] ([exp. 1][c73]) | Îți alegi echipamentul; încalci o regulă o dată, ca să vezi urmarea | 📘 | Regulile au un motiv | Ochelari, mănuși, halat, nișă, vase gradate | Se pot pune ca pași scurți în C2–C6, nu ca lecție separată | ⬜ |
| C17 | [Apa în natură, apa potabilă][c68] (extindem C3) | **Masa de probe**: compari apa de ploaie, de la robinet și din lac; alegi unde arunci resturile | 💡 | Chimia măsoară lucruri din jurul tău; nu totul se toarnă la chiuvetă | Probe de apă, hârtie de pH, filtru, recipiente pentru deșeuri | C3, C9 | ⬜ |
| C18 | — | **Detectivul de substanțe**: patru prafuri albe fără etichetă | 💡 | Combini dizolvarea, pH-ul, reacția cu oțetul și conductibilitatea | Sare, zahăr, bicarbonat, cretă (în a VIII-a: săruri și reactivi ca azotatul de argint) + instrumentele de la C3, C6, C8, C12 | Toate cele de mai sus | ⬜ |
| C19 | — (cl. a VIII-a) | Cuiul care se „cuprează”; apa oxigenată care spumează | 💡 | Metalele se pot înlocui între ele; catalizatorul grăbește | Cui, sulfat de cupru, apă oxigenată, drojdie | Efectele de la C6 | ⬜ |

**Despre aur:** e un exemplu bun de metal care nu ruginește, iar simbolul lui (Au) apare deja în quiz. Nu e însă între primele 20 de elemente, pentru care programa cere așezarea electronilor; la C15 nu îl folosim.

**Despre siguranță:** sodiul, acizii și arderile rămân **doar virtuale**, cu o etichetă clară. Doar experimentele cu etichetă „se poate și acasă” (C4, B13, parte din C8) primesc instrucțiuni pentru realitate, cu un adult alături.

### Cum ar funcționa laboratorul (pe scurt, de detaliat înainte de cod)

Același principiu ca la circuite: **date simple + funcții pure, testate**. Cinci piese:

1. **Dulapul:** un catalog închis de substanțe, cu aspect, stare, masă molară, solubilitate, pH și densitate.
2. **Ustensilele și gesturile:** cântărești, citești meniscul, torni, pui picături, încălzești, filtrezi. Instrumentele dau valori pe care elevul le citește și le notează.
3. **Calculul:** pentru a VII-a ajung masa, volumul, concentrația procentuală și un **tabel de reacții** (ce pui + în ce condiții → ce rezultă). Combinațiile care nu sunt în tabel răspund cinstit „nu se întâmplă nimic vizibil”.
4. **Ce se vede:** culoare, bule, precipitat, flacără, nivelul lichidului, căldură. O bancă 2D cu sticlărie desenată ajunge pentru început.
5. **Fișa:** ce crezi că se întâmplă, ce ai măsurat, ce ai observat, concluzia. Ea deosebește laboratorul de o animație.

Nu e un simulator de chimie general. Tabelul crește odată cu lecțiile, iar testele verifică faptul că fiecare lecție se poate rezolva. Valorile se verifică prin calcul de mână; uneltele de cercetare (de exemplu PHREEQC, pentru pH) rămân cel mult referință, nu intră în produs.

**Reperul vizual: clipurile publice cu prototipul din Unreal.** Descrierile vin din notițele echipei, făcute pe cadre din clipuri, fără sunet:

| Lecția de aici | Clipul | Ce se vede |
|---|---|---|
| C6 | [Sodiu + apă](https://www.youtube.com/watch?v=TFW_SKX_suo) | Flacără, abur, soluția devine roz; apoi aceeași reacție la nivel de atomi |
| C14 | [Identificarea ionilor pozitivi](https://www.youtube.com/watch?v=BpeE0LbWGGY) | Proba la flacără, cu un tabel care se completează; în plus față de noi: litiu și stronțiu |
| C1 | [Tabel periodic](https://www.youtube.com/watch?v=izz2JhDNR5M) | Colorat după mai multe criterii; pentru fiecare element: atomul, datele, o imagine |
| F3 | [Conductibilitatea materialelor](https://www.youtube.com/watch?v=qSUoDbpWXlc) | Închizi circuitul cu diverse obiecte; becul arată dacă materialul conduce |
| B3, B5, F19 | [Biologie și fizică](https://www.youtube.com/watch?v=endXjbl4XY0) | Microscop cu reglaje, formele bacteriilor, măsurarea unei lungimi cu tabel și medie |

Prototipul lega deja reacția văzută de cea la nivel de atomi, adică exact ideea de mai jos.

**Trei reprezentări legate de același gest:** ce vezi în pahar, ce fac particulele, cum se scrie. În a VII-a, „cum se scrie” înseamnă numele și formula substanțelor; ecuația vine în a VIII-a. Particulele și straturile de electroni poartă eticheta „model”, ca elevul să nu creadă că atomul chiar arată așa.

**Dulapul pentru primul an** (aproximativ 35 de substanțe și materiale, cât cer rândurile de mai sus):

| Grupă | Ce conține |
|---|---|
| Elemente | hidrogen, oxigen, carbon (grafit), sulf, fier, zinc, sodiu, aur |
| Solide | sare, zahăr, carbonat de calciu (cretă), bicarbonat, sulfat de cupru, aspirină |
| Acizi și baze | acid clorhidric, oțet, suc de lămâie, hidroxid de sodiu, apă de var, săpun |
| Indicatori | turnesol, fenolftaleină, hârtie de pH, varză roșie |
| Pentru flacără | săruri de potasiu, calciu și bariu (plus sarea și sulfatul de cupru) |
| Altele | apă, ulei, nisip, pietriș, lemn, apă oxigenată, drojdie |

---

## Inventarul comun de echipamente

Ce construim o dată și folosim în mai multe locuri. Ordinea e după câte lecții deblochează.

| Echipament | Fizică | Biologie | Chimie | Stare |
|---|---|---|---|---|
| Player de mini-lecții (concept, prezice, încearcă, construiește, repară) + progres și XP | toate | toate | toate | ✅ la circuite; de scos din `circuit/` ca să fie comun |
| Fișa de laborator: predicție, măsurători verificate cu toleranță, concluzie | F9, F11, F18, F19, F21 | B1, B2, B7 | C3, C5, C8, C10, C18 | ⬜ (o bază comună cu jurnalul grădinii) |
| Masa de circuite | F1–F5, F7, F8, F21 | — | C12 | ✅ |
| Piesa bec | F3–F5 | — | C12 | ⬜ |
| Piesa „obiect de testat” | F3 | — | C12 | ⬜ |
| Termometru | F11–F13 | B7, B12 | C8, C11 | ⬜ (valorile există în motorul grădinii) |
| Balanță și cilindru gradat | F9, F10 | — | C5, C16 | ⬜ |
| Riglă | F18, F19 | B1, B2 | — | ⬜ |
| Scala de pH / hârtie indicatoare | — | B4 | C3, C4, C18 | ⬜ |
| Magnet | F6 | — | C1, C2 | ⬜ |
| Sursă de căldură și flacără | F12, F13 | — | C2, C11, C13, C14 | ⬜ |
| Vase cu lichid (nivel, culoare, bule, turnare) | F9, F13, F17 | B13 | C2–C12 | ⬜ |
| Model de particule | F12, F13 | — | C8, C11 | ⬜ |
| Microscop (lentilă 2D) | — | B3–B6, B12 | (cristale, opțional) | ⬜ |
| Grafic și jurnal de măsurători | F11, F13, F18 | B1, B2, B7 | C5, C8 | ⬜ |
| Ghiveci cu perete de sticlă, fasolea pe etape | — | B1, B2, B4, B10, B12, B14, B15 | — | 🔨 (un singur model 3D gata, sămânța) |

**Echipamentul care merită făcut bine e vasul cu lichid**: de el depind aproape toate lecțiile de chimie și tot el trebuie să arate ca în prototipul original.

---

## Legături între materii

| Povestea | Biologie | Fizică | Chimie |
|---|---|---|---|
| **Fasolea** | Creșterea, nodozitățile (B1, B2, B4) | Temperatura, lumina, măsurarea (F11, F15, F19) | pH-ul solului (C3) |
| **Apa** | Cum bea planta (B2, B13) | Stările apei, circuitul apei (F13) | Dizolvare, filtrare, distilare (C8–C11) |
| **Varza roșie** | Pigmenții din plante | Culoarea | Indicator acid–bază (C4) |
| **Sarea și curentul** | De ce au viețuitoarele nevoie de săruri | Circuitul (F3) | Ionii (C12) |
| **Aurul** | — | Densitatea (F9, F10) | Elementul, metalul care nu ruginește (C1) |
| **Arderea și respirația** | Respirația (cl. a VI-a) | Căldura (F11) | Oxigenul, arderea (C13) |

Cel mai ușor de făcut prima: **fasolea + pH**. Hârtia de pH din lecția „Solul” e aceeași cu cea de la C3, iar elevul care vine de la chimie o recunoaște.

### Meniul de pilot (ciornă)

| Tema | Lecțiile de aici | Se poate și în realitate, cu materiale ieftine |
|---|---|---|
| Fasolea | B1, B2, B4 | Da, dar durează 1–2 săptămâni; varianta virtuală arată finalul din prima zi |
| Apa | C8, C9, F13 | Da |
| Circuitele | F1, F3, F4 | Da, cu baterii și becuri mici |
| Indicatorul din varză roșie | C4 | Da, cu un adult |
| Energia | F5, F8 | Parțial. **Atenție:** „energia” nu e temă de sine stătătoare în primul an. Energia mecanică e în [a VII-a][f51], iar formele și sursele de energie în [a VIII-a][f55]. Aici ar fi complementară |

---

## Pași de adăugat în lecții (idei, 2026-12-20)

Azi o mini-lecție are pașii: concept → prezice → încearcă → repară / construiește. Lipsesc trei lucruri, utile la toate materiile:

| Pas | Ce vede elevul | De ce | Cât de greu |
|---|---|---|---|
| **Privește** (exemplu rezolvat) | soluția se construiește singură, mișcare cu mișcare, cu o explicație scurtă la fiecare; apoi face el una asemănătoare | începătorii învață mai bine din exemple rezolvate ([van Gog și Rummel, 2010](https://doi.org/10.1007/s10648-010-9134-7)) | la circuite, mesele de început și soluțiile există deja în date; lipsesc ordinea mișcărilor și animația |
| **Spune de ce** | alege sau scrie explicația, înainte s-o primească | reflecția din ciclul lui Kolb | mic, dacă e alegere dintre variante |
| **Ce se întâmplă dacă…?** | alege el ce schimbă | curiozitatea: propria întrebare | potrivit întâi la fasole: apă, lumină, temperatură |

- „Privește” se pune doar la o noțiune nouă, mai ales la a V-a și a VI-a. Apoi ajutorul se retrage: exemplu întreg → exemplu cu ultimul pas lipsă → singur.
- Nu e același lucru cu „Arată-mi cum”, care apare la cerere, când elevul s-a blocat.
- **Lumea Online** ajută altfel: quiz-ul te pune să-ți amintești, ceea ce fixează ce ai învățat deja. Ca să devină și învățare prin exemplu: un „de ce” scurt lângă răspunsul corect, iar la viitoare întreceri cu circuite, reluarea soluției adversarului.

---

## Ordinea propusă, pe toate materiile

1. **Fizică: F3, F4, F5.** Motorul există, lipsesc trei piese. Rezultat vizibil cel mai repede.
2. **Biologie: B1, B2**, apoi microscopul cu B3 și B4. Motorul v2 e scris, urmează interfața (pașii din `garden-lab-plan.md`).
3. **Chimie: C1, C2, C3 + C4**, apoi C5. Întâi confirmăm reperul vizual, apoi facem vasul cu lichid, apoi lecțiile. C5 (soluția de sare) e proba adevărată pentru bancă: folosește balanța, volumul, diluarea și fișa.

Înainte de 2 și 3 merită scos playerul de mini-lecții din folderul `circuit/`, ca să nu-l scriem de trei ori.

### Două pagini goale care sunt publicate acum

- **„Reacții chimice”** apare blocată pentru vizitatori, dar duce la o pagină pe care scrie „în dezvoltare”. În seed se deschide la 100 XP, adică exact cât dă capitolul 1 de circuite: un elev care îl termină primește drept recompensă o pagină goală.
- **„Morfologia bacteriilor”** e deschisă, dar în loc de modele 3D are mesajul „Asset 3D în pregătire”.

Propunere: le trecem la „în curând” până au conținut.

---

## Cum ar arăta în pagina fiecărei materii

Propunere, **fără cod până confirmă Dan**. Pagina `/lectii` rămâne cum e; traseul apare când intri într-o materie (`/lectii?m=fizica`).

```
 Biologie   [ Fizică ]   Chimie
 Traseul clasei a VI-a                 2 din 21 gata
 [Toate]  [📘 Din programă]  [💡 Complementar]

 ELECTRICITATE
 ┌────────────┐ ┌────────────┐ ┌────────────┐
 │ 📘 Primul  │ │ 📘 Conduce │ │ 📘 Serie   │
 │  circuit ✓ │ │  sau nu?   │ │  și paralel│
 │            │ │  în curând │ │  în curând │
 └────────────┘ └────────────┘ └────────────┘
 ┌────────────┐
 │ 💡 Motorul │   ← contur punctat: complementar
 │  în curând │
 └────────────┘
 CĂLDURA · LUMINA · MIȘCAREA     (pliate)
```

- Aceleași pătrate ca acum (`TileGrid`), care au deja starea „în curând”. Lecțiile viitoare se văd estompate.
- 📘 și 💡 se disting prin etichetă, text și contur, nu doar prin culoare.
- Când apeși pe un pătrat, panoul arată ce înveți, ce instrumente folosești și linkul la programă, util pentru profesori.
- Elevul vede cel mult următoarele 3 lecții „în curând” din fiecare temă, ca pagina să nu pară goală. Lista completă rămâne aici.
- Tehnic: câteva câmpuri noi în `src/content/lessonTree.ts` (clasa, tipul, sursa) și noduri fără lecție pentru ce urmează. Fără tabele noi în baza de date.

---

## Întrebări pentru Dan

1. **Chimia, cât de departe:** rămânem la primul an (a VII-a) și lăsăm titrarea și liceul pentru mai târziu?
2. **Efectul vizual al reacțiilor:** clipul [Sodiu + apă](https://www.youtube.com/watch?v=TFW_SKX_suo) e reperul bun? Și ajunge o bancă 2D la început, cum recomandă discuția, dacă efectul seamănă?
3. **Elementele de început:** propun hidrogen, carbon, oxigen, fier, sulf și aur. Fierul și sulful sunt adăugate de mine, fiindcă lecția următoare se face cu ele. E bine așa?
4. **Circuitele:** mutăm „Serie și paralel” înaintea „Rezistenței”, ca să urmăm programa?
5. **Fasolea:** o lăsăm un singur capitol cu clasa marcată pe fiecare mini-lecție, sau o împărțim pe ani?
6. **Paginile goale** (reacții chimice, bacterii): le trecem la „în curând”?
7. **Motorul de circuite:** la clasa a VIII-a vrei să încercăm motorul din celălalt proiect? Ține și de ce accepți să fie descărcabil de pe un site public.
8. **Revizia:** există câte un profesor de fiecare materie care poate citi tabelele, inclusiv față de manuale?

<!-- Surse: PDF-ul oficial al programelor (OMEN 3393/2017). Numărul din etichetă = pagina din PDF. -->
[prog]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf
[cnee]: https://rocnee.eu/index.php/en/dcee-oriz/curriculum-oriz/programe-scolare-front/planuri-cadru-de-invatamant-si-programe-scolare-invatamant-gimnazial-2023
[plan]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/2024/PCI_in_vigoare/OMENCS%203590_5%20apr%202016_gimnaziu.pdf#page=6
[mate]: https://matepolis.ro/plan-cadru-gimnaziu/
[std]: https://www.edupedu.ro/oficial-standardele-nationale-de-evaluare-pentru-clasele-i-viii-care-se-aplica-din-anul-scolar-2026-2027-pentru-evaluarea-la-clasa-si-examenele-nationale/
[f44]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=44
[f46]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=46
[f47]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=47
[f51]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=51
[f55]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=55
[f57]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=57
[f58]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=58
[c65]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=65
[c68]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=68
[c73]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=73
[b81]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=81
[b83]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=83
[b87]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=87
[b91]: https://rocnee.eu/images/rocnee/fisiere/planuri-cadru/gimnazial/21102024/OMEN%203393_MATEMATICA%20SI%20STIINTE%20ALE%20NATURII.pdf#page=91
