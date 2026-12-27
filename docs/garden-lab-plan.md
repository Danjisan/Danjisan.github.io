# Grădina — Laboratorul de fasole (plan v2)

Status: **beta pe site**: lecția cu fasolea (`/lectii/planta-tamagotchi`) are filele „Lecții (beta)”, „Laborator (beta)” și „Grădina mea (beta)” (fasolea în casă, fără cont; modulul vechi, dedesubt). Ce e gata și cum continui: secțiunea [„Stadiul și cum continui”](#stadiul-și-cum-continui). Pașii de implementare sunt la final.

Documente înrudite:
- Asset-uri 3D fasole: [`garden-fasole-assets.md`](./garden-fasole-assets.md)
- UX expand / dock (rămâne valabil pentru „Grădina mea”): [`garden-3d-ux-plan.md`](./garden-3d-ux-plan.md)
- Referințe foto: [`garden-reference-photos.md`](./garden-reference-photos.md)

---

## Decizii închise

| Subiect | Decizie |
|---|---|
| Timp | **Ambele moduri**: laborator cu timp accelerat (lecții, experimente) + „Grădina mea” în timp real (modul existent) |
| Vârstă | **Adaptiv**: nivel simplu la început, unități reale mai târziu (vezi „Niveluri”) |
| Microscop | **Ilustrații 2D generate din starea plantei**, într-o lentilă rotundă. 3D rămâne pentru plantă |
| Cont | Laboratorul merge **și fără cont**; progresul și XP se salvează pe cont doar dacă ești logat |
| Specii | Întâi **fasole**; restul se adaugă prin date, fără rescrierea simulării |
| Scena 3D | **O singură scenă** (un `<Canvas>`) cu toate ghivecele; swipe și „Compară” mută camera, nu deschid alte scene |
| Nivelul 2 | Îl deblochează **elevul**, după ce termină capitolul simplu |
| Locație (Grădina mea) | Elevul își **alege orașul / zona**; de aici vin latitudinea și longitudinea pentru soare |

---

## De ce schimbăm

Ce e live acum (`PlantTamagotchiTemplate` + `garden/*`):

- Timp real: fasolea se maturizează în 14 zile reale, cu recuperare de cel mult 72h. Într-o sesiune nu se vede nimic, iar asta omoară jucabilitatea.
- Variabile: umiditatea solului, buruienile și soarele. Soarele e calculat pentru Alexandria, deci nu se poate controla. Lipsesc temperatura, pH-ul și cantitatea de lumină.
- O singură parcelă, cu aceleași condiții pentru toate plantele, așa că nu poți compara.
- Un singur GLB (`fasole_seed.glb`); restul etapelor apar ca emoji.

Ideea de bază rămâne: **planta crește în funcție de cum e îngrijită și la ce e expusă.** Pe lângă ea adăugăm experimentul controlat (schimbi o singură variabilă și compari) și diagnosticul (măsori, te uiți la microscop și deduci cauza).

---

## Cele trei moduri

| Mod | Ce e | Timp | Cont |
|---|---|---|---|
| **Lecții** (capitolul „Fasolea”) | Mini-lecții ghidate, cu XP, ca la circuite | Accelerat, controlat de lecție | Opțional |
| **Laborator liber** | 2–4 ghivece, setezi orice condiții, compari | Accelerat, controlat de elev | Opțional |
| **Grădina mea** | Modul existent: plantele trăiesc în timp real pe cont | Real | Obligatoriu |

Până merge login-ul, toate lecțiile sunt deschise (`LESSONS_IN_ORDER` în `circuit/lessonStatus.ts`). Laboratorul liber și Grădina mea se deblochează după primele lecții. În Grădina mea primești uneltele câștigate în lecții (instrumente, microscop).

---

## Laboratorul

### Ghivecele

- 2–4 ghivece cu **un perete de sticlă** (ca experimentul cu fasolea în borcan): se văd rădăcinile, nodozitățile și sămânța.
- Fiecare ghiveci are **mediul lui**, setabil la început (sau fixat de lecție):
  - **Loc / lumină:** dulap (întuneric), cameră, pervaz, afară la soare, lampă de creștere
  - **Temperatura** aerului și a solului (cameră rece / cameră / cald / lângă calorifer)
  - **Udare:** manuală sau automată (puțin / normal / mult)
  - **Sol:** acid / neutru / bazic (pH)
- Eticheta ghiveciului arată ce variabilă diferă, de exemplu „A — întuneric”, „B — pervaz”.

### O singură scenă

Toate ghivecele stau într-o **singură scenă 3D**, pe un raft sau o masă de laborator:

- Mai multe `<Canvas>` = mai multe contexte WebGL, fiecare cu shaderele, texturile și GLB-urile lui și cu propria buclă de randare (browserele limitează și numărul de contexte). O scenă cu 2–4 plante de 1–5k triunghiuri e mult mai ieftină.
- GLB-ul se încarcă o dată și se clonează per ghiveci. **Materialele se clonează per plantă**, ca fiecare să aibă culoarea și morph target-urile ei.
- **Swipe** între ghivece = camera trece la ghiveciul următor. **„Compară”** = camera se depărtează până încap ghivecele alese.
- Luminile, pământul și fundalul sunt comune. Lumina diferită per ghiveci (dulap vs. pervaz) se arată prin elemente locale (ușă de dulap, lampă) și prin starea plantei, nu prin scene separate.

### Controlul timpului

- Play / pauză / viteză: ×1 (1 zi ≈ 20 s), ×4, „sari la ziua N”.
- **Cursor de zile** pentru derulare înapoi: simularea e deterministă, deci orice zi se poate recalcula. Nu stocăm fiecare cadru, ci doar evenimentele (udări, schimbări de mediu).
- Ciclul zi/noapte se vede în lumina scenei 3D.

### Instrumentele

| Instrument | Măsoară | Nivel 1 (simplu) | Nivel 2 (unități reale) |
|---|---|---|---|
| Ochiul (implicit) | Aspectul plantei | culoare, ofilire, înălțime aproximativă | — |
| Riglă | Înălțimea | „cât o palmă” / bare | cm |
| Umidometru | Umiditatea solului | uscat / bine / ud | % |
| Termometru (aer + sol) | Temperatura | rece / bine / cald | °C |
| Luxmetru | Lumina | puțină / potrivită / multă + ore de lumină | lux + ore/zi |
| pH-metru | Aciditatea solului | hârtie indicatoare: acru / neutru / bazic (culoare) | pH 4–9 |
| Microscop | Celule | vezi secțiunea „Microscopul” | aceleași imagini + etichete științifice |

Instrumentele **se deblochează din lecții**. Bara de jos (`GardenCareDock`) arată doar ce ai deblocat. O citire se poate **trece în jurnal** printr-un tap.

### Jurnalul de laborator

- Tabel pe zile × ghivece, cu citirile salvate de elev.
- Grafic: înălțimea în timp, câte o linie pe ghiveci, aceeași axă. Ăsta e momentul de „comparație”.
- La finalul unui experiment: întrebarea de concluzie (alegere multiplă) + rezumatul.

### Niveluri (adaptiv)

- **Nivel 1 — Explorator:** valori calitative, culori și pictograme, maximum o variabilă schimbată, lecții scurte.
- **Nivel 2 — Cercetător:** unități reale, mai multe ghivece, grafice cu axe numerotate, diagnostic cu cauze combinate.
- Nivelul 2 îl deblochează **elevul**, după ce termină capitolul de bază (comutator în laborator; alegerea se ține minte).
- Simularea e **aceeași** pe ambele niveluri; se schimbă doar cum afișăm valorile.

---

## Microscopul

### Principiu

Microscopul e **unealta de diagnostic**: planta arată ceva în neregulă, iar celulele spun de ce. Imaginea **depinde de starea simulată a plantei**, nu e o poză fixă.

### Interacțiune

1. Pe planta 3D apar puncte pe care poți apăsa (frunză, rădăcină, nodozitate, sămânță, floare), doar unde are sens la etapa curentă.
2. Tap → camera se apropie de zonă → se deschide o **lentilă rotundă** peste scenă (pe mobil aproape tot ecranul).
3. În lentilă: ilustrație 2D (SVG / canvas) generată din parametri; două niveluri de mărire (×100, ×400) și etichete la Nivel 2.
4. Butonul „Compară” arată aceeași zonă de la două ghivece, una lângă alta.

### Ce se vede

| Zonă | Ce se vede | Parametru din simulare | Ce înțelegi |
|---|---|---|---|
| Cotiledon / sămânță | Celule cu granule de amidon, care se golesc în timp | `starchReserve` | Până are frunze, planta trăiește din rezerva din sămânță |
| Vârful rădăcinii | Perișori absorbanți și celule care se divid | `rootVigor`, `soilMoisture` | Pe unde intră apa; rădăcina caută apa |
| Nodozitate | Celule cu bacterii *Rhizobium* (roz). Lipsesc la pH nepotrivit | `nodulation` | Fasolea își ia azotul cu ajutorul bacteriilor (legătură cu capitolul Microorganisme) |
| Frunză (secțiune) | Cloroplaste: multe la lumină, puține la întuneric | `chlorophyll` | De ce planta ținută la întuneric e palidă, înaltă și firavă |
| Frunză (epidermă) | Stomate deschise / închise | `stomataOpen` (apă + temperatură) | Planta se apără de uscăciune și căldură |
| Celule cu / fără apă | Turgescente / plasmolizate | `turgor` | De ce se ofilește planta |
| Tulpină | Vase conducătoare (xilem spiralat); încă nefăcut | — (static) | Pe unde urcă apa |
| Floare | ×100 ovarul cu ovulele fecundate, ×400 polenul care încolțește pe stigmat | `Bloom.quality` | De ce unele flori cad |
| Bobul din păstaie | Amidonul care se adună | `Bloom.fill` | Ciclul se închide |

**Sămânța nu arată la fel în toate condițiile, dar nici nu exagerăm.** Înainte de răsărire lumina și pH-ul nu schimbă nimic în ea (așa e la fasole). Contează apa: uscată are celulele strânse, cu apă se umflă și pornește (granule cu gropițe la ×400), înecată putrezește. Temperatura îi schimbă doar viteza. Apoi condițiile hotărăsc cât de repede se golește amidonul.

Desenele stau pe zone (`seedSlides.ts`, `rootSlides.ts`, `leafSlides.ts`, `flowerSlides.ts`), uneltele comune în `draw.ts`, iar textele în `slides.ts`. Zonele rădăcină, nodozitate, stomate, floare și bob apar când există partea aceea pe plantă (`microZonesOf` în `plantShape.ts`). În experimentele din lecții elevul alege doar între sămânță și frunză (`EXPERIMENT_MICROSCOPE`).

- **Fiecare plantă are celulele ei** (`SlideInput.plant`), mereu aceleași pentru aceeași plantă. Diferă așezarea, nu numărul: câte sunt și cum arată vine numai din starea plantei.
- **Textul comparației nu anunță ce nu se vede:** `looksAlike` spune „Aproape la fel” când diferența e prea mică pentru desen, iar `whoHasMore` spune cine are mai mult când amândouă au aceeași descriere.
- **Imaginea se trage** cu degetul, cu mouse-ul sau din săgeți; desenele merg până la `REACH`, iar `ROOM` din `slides.ts` ține imaginea între marginile lor. La „Compară” se mișcă amândouă jumătățile.

### Exemplu de diagnostic

Două plante au frunze galbene:
- Ghiveciul A: puține cloroplaste → **lumina** e problema.
- Ghiveciul B: cloroplaste normale, dar rădăcina nu are nodozități → **pH-ul / azotul** e problema.

Ăsta devine un tip de pas în lecții: „De ce suferă planta?”.

---

## Simularea (v2)

### Principii

- **Funcții pure**, testate cu vitest (ca logica circuitului).
- **Ceas virtual**: simularea primește timpul ca input și nu citește `new Date()`. Laboratorul folosește timp accelerat; Grădina mea dă timpul real.
- **Mediu explicit** per ghiveci. Soarele calculat pentru o locație (`sun.ts`) devine doar o sursă posibilă de lumină, folosită de Grădina mea și de „afară”.
- Valorile pe specie sunt **orientative și se calibrează** după cum se simte jocul, nu e o simulare agronomică.

### Forma datelor (schiță)

```ts
interface Environment {
  light: number;          // 0..1 (intensitate relativă); lux doar la afișare
  photoperiodH: number;   // ore de lumină pe zi
  airTempC: number;
  soilTempC: number;
  soilPH: number;
  watering: "manual" | "low" | "normal" | "high";
}

interface PlantState {
  stage: number;          // 0..1, ca growth_progress de acum
  germinated: boolean;
  heightCm: number;
  chlorophyll: number;    // 0..1 → culoare frunze + microscop
  turgor: number;         // 0..1 → ofilire
  stomataOpen: number;    // 0..1
  rootVigor: number;      // 0..1
  nodulation: number;     // 0..1
  starchReserve: number;  // 1 → 0 după germinare
  soilMoisture: number;   // 0..1 (stare, nu mediu)
  health: number;
  status: "growing" | "stressed" | "mature" | "harvested" | "dead";
}
```

### Curbe de răspuns (fasole, orientativ)

Creșterea pe oră = rata de bază × f(temperatură) × f(lumină) × f(apă) × f(pH) × sănătate. Fiecare `f` e o curbă trapez cu valori între 0 și 1, definite pe specie.

| Factor | Fasole (de calibrat) | Efect vizibil când e greșit |
|---|---|---|
| Temperatura solului (germinare) | nu germinează sub ~10°C; optim 20–30°C; peste ~35°C scade | sămânța stă, apoi putrezește dacă e și ud |
| Temperatura aerului | optim ~20–28°C | creștere lentă; peste ~32°C stomatele se închid |
| Lumină | germinarea nu are nevoie de lumină; după răsărire are nevoie de 6–8 h de soare | **etiolare**: înaltă, subțire, palidă |
| Apă | ideal în banda din `species.ts` | uscat: ofilire; prea ud: rădăcini fără aer → frunze galbene, rădăcini slabe |
| pH sol | optim 6.0–7.0; tolerat 5.5–7.5 | sub ~5.5: nodozități puține → azot puțin → frunze galbene |

În laborator buruienile sunt dezactivate implicit, ca să nu încurce experimentul (mai târziu pot deveni o variabilă: „cu / fără buruieni”). În Grădina mea rămân — vezi secțiunea „Grădina mea”.

### Ce ajunge la vizual

Din `PlantState` derivăm:
- etapa → GLB-ul (`visualAssets.ts`, ca acum)
- `heightCm` și etiolarea → scara tulpinii / morph target
- `chlorophyll` + azot → culoarea frunzelor (verde / palid / galben)
- `turgor` → morph target „ofilit”
- `nodulation` → nodozitățile arătate sau ascunse
- aceiași parametri → microscopul

### Compatibilitate cu ce există

- `garden_plants` din Supabase rămâne pentru Grădina mea. Coloanele noi (mediu, stare extinsă) se adaugă printr-o migrație în repo-ul de backend, ca JSON sau coloane separate (de decis la pasul respectiv).
- `simulatePlant` de acum se rescrie peste motorul nou. Grădina mea folosește un mediu derivat din soare + valori implicite (cameră, sol neutru).

---

## Lecțiile (capitolul „Fasolea”)

Refolosim modelul de la circuite: capitol → mini-lecții → pași, XP după dificultate, progres în `lesson_item_progress` prin `complete_lesson_item` (localStorage pentru vizitatori, sincronizat la logare — vezi `circuit/hooks/useChapterProgress.ts`, care se poate generaliza).

Conținutul stă ca date în `src/content/garden/chapters/` (ca `src/content/circuits/chapters/`).

### Tipuri de pași

| Pas | Ce face |
|---|---|
| `concept` | 1–2 fraze + „Știai că?”, eventual cu un ghiveci „viu” de privit |
| `predict` | Întrebare înainte de rulare („Care crește mai înalt?”), apoi rulăm timpul și explicăm |
| `experiment` | Setezi ghivecele (sau sunt deja setate), rulezi până la ziua N, notezi în jurnal; condiția de câștig se calculează din stare |
| `measure` | Folosești un instrument nou și notezi valoarea (așa introducem instrumentele) |
| `microscope` | Deschizi o zonă anume și răspunzi ce vezi |
| `diagnose` | O plantă suferă; găsești cauza cu instrumente + microscop și alegi remedierea |

### Capitolul de bază

| # | Mini-lecție | Experiment | Primești | Microscop |
|---|---|---|---|---|
| 1 | Sămânța | Sămânță uscată vs. înmuiată | stropitoarea, rigla | amidon în cotiledoane |
| 2 | Germinarea | Sol rece vs. cald; lumină vs. întuneric (surpriză: germinează la fel) | termometrul | vârful rădăcinii |
| 3 | Lumina | Dulap vs. pervaz | luxmetrul | cloroplaste |
| 4 | Apa | Puțin / normal / prea mult | umidometrul | stomate, turgescență |
| 5 | Solul | pH 5 vs. pH 7 | pH-metrul | nodozități (*Rhizobium*) |
| 6 | Flori și păstăi | Planta sănătoasă până la recoltă | (deblochezi laboratorul liber + Grădina mea) | polen, ovule |
| 7 | Detectivul de plante | `diagnose` cu cauze combinate (Nivel 2) | Nivelul 2 | toate |

Prima lecție implementată: **3 — Lumina** (cea mai spectaculoasă vizual și ușor de verificat).

---

## UX mobil (prioritar)

- Laboratorul pe mobil: camera arată **un ghiveci odată**, schimbi între ele cu swipe sau taburi (A / B / C). Butonul „Compară” depărtează camera ca să încapă 2 ghivece unul lângă altul, în aceeași scenă (vezi „O singură scenă”).
- Jos: dock-ul existent, cu controlul timpului (play / viteză / zi), instrumentele deblocate ca butoane rotunde (≥44px) și acțiunile (Udă, Mută, Notează).
- Citirea unui instrument: cip scurt deasupra dock-ului („Sol: 62% · bine”), cu tap pentru a o nota în jurnal.
- Lentila microscopului acoperă aproape tot ecranul pe mobil, cu ✕ sus-dreapta. Pe desktop e un panou rotund lângă plantă.
- Lecțiile: textul pasului e un card scurt sus sau în dock; 3D-ul rămâne zona de gesturi (aceleași reguli ca în `garden-3d-ux-plan.md`).

---

## Grădina mea

**Hotărât de Dan (2026-12-26/27):** întâi stabilim toate îngrijirile, fără cont și fără bază de date. Începem cu fasolea în casă; grădina (vreme, buruieni, dăunători) vine după. Timpul merge de 3 ori mai repede decât în realitate și se poate grăbi sau trage de cursor.

### În casă (beta pe site, 2026-12-27)

Codul e în `garden/home/`; modulul vechi, cu cont, a rămas sub butonul „Grădina veche, cu cont”.

- **Se salvează acțiunile, nu starea** (`homeGame.ts`): sămânța, pământul, locul, udările, mutările. Planta se recalculează din ele. Acum stau în `localStorage` (`homeStorage.ts`); aceeași formă ar merge și pe cont. Atenție: dacă se recalibrează motorul, plantele începute se schimbă și ele.
- **Timpul se oprește singur** când apare ceva la plantă (`nextAlert`), și la redare, și la tras. Bula spune ce se vede, nu cauza (`homeText.ts`).
- **Îngrijiri:** udat în pahare (100 / 200 / 400 ml), golit farfuria, mutat (pervaz / masă / lampă), cules verde sau uscat, plantat din boabele tale, mutat în alt pământ (butonul apare când pH-metrul arată că pământul nu e bun). Verificări: degetul în pământ și trusa: luxmetru, umidometru, pH-metru, termometru, microscop (zonele care există acum la plantă).
- **Gerul** ține 5 zile, pe la ziua 16–24, și răcește doar pervazul. Pierderea e mică: circa două zile de creștere.
- **Ritm** (simulat): încolțește în ziua 6, înflorește pe la 47, păstăi verzi pe la 56, uscate pe la 80. Cu două pahare la fiecare semn sunt circa 30 de opriri; un pahar pe zi o îneacă.
- **Plantatul** (`Planting.tsx`): încerci cu pH-metrul trei saci (de pădure pH 5, de grădină 6,5, de deal 8), alegi unul, umpli ghiveciul, faci gropița, lași bobul să cadă, îl acoperi, alegi locul. Pământul greșit nu e blocat: frunzele se îngălbenesc pe la ziua 28 (semnul `yellow`) și ies mai puține boabe.
- **Gesturile** (`useHand.ts`): iei obiectul din buton și el urmează degetul. Lopățica și stropitoarea (`HandLayer.tsx`) curg doar cu vârful peste gura ghiveciului. Gropița (`DigLayer.tsx`) iese din patru apăsări, cu degetul ridicat între ele; la final împingi pământul peste bob, stânga-dreapta. Bobul (`BeanLayer.tsx`) se lovește de pământ, cade când îi dai drumul și, dacă nu nimerește, îl iei de la capăt; calculele sunt în `lab/soilGround.ts`. Cât lucrezi în pământ, camera stă aproape și buza din față e tăiată. O atingere a butonului face gestul singură (la gropiță, câte o apăsare; la udat deschide paharele). Stropitoarea ține 400 ml. La cules treci cu degetul peste păstăi (`PodPicker.tsx`).
- **Desfăcutul păstăilor** (`Shelling.tsx`, `ShellingScene.tsx`), după culesul uscat: tragi cu degetul de la codiță spre vârf și păstaia crapă după el, treci peste boabe ca să cadă în castron, apoi atingi bobul pe care îl plantezi. Fiecare păstaie are boabele ei din simulare (`podsOf`). Merge și din butoane, iar „Desfă tot” sare peste restul. Bobul ales nu schimbă planta care crește din el.
- **Lipsesc:** dăunătorii de casă, răritul, vacanța.

### Pe cont (mai târziu)

Modulul vechi (timp real, salvat pe cont), mutat pe motorul v2.

### Locația

- Elevul își alege **orașul / zona** dintr-o listă (orașe din România, cu latitudine și longitudine). Implicit: Alexandria, Teleorman.
- Locația dă soarele (`sun.ts`, ca acum).
- Opțional, mai târziu: temperatura reală a orașului din [Open-Meteo](https://open-meteo.com/) (gratuit, fără cheie de API, un simplu `fetch`, fără pachet nou). Până atunci, temperatura vine dintr-o curbă zi/noapte pe sezon.

### Interacțiunea cu planta (direcție, Dan, 2026-12-26)

La anumite etape îngrijești planta cu mâna ta, nu dintr-un buton, cum se întâmplă în jocul *Schedule 1*. Împrumutăm **doar felul de a interacționa**, nu tema jocului, și nu îl pomenim elevilor.

- Camera se apropie de ghiveci, iar acțiunea e un gest cu un obiect din scenă. O greșeală se poate relua.
- **Plantatul:** torni pământul din sac, faci gropița, lași bobul să cadă, îl acoperi, uzi. Căderea bobului și pământul care se închide se refolosesc din intro (cadrul 1).
- **Udatul:** ții stropitoarea deasupra pământului uscat; se vede unde ai udat.
- **Recoltatul:** culegi fiecare păstaie, apoi o deschizi (cadrul 3 din intro). De aici alegi: gătești boabele sau le usuci și le plantezi iar.
- **Timpul:** real sau semi-real (accelerat, dar nu instant). Ritmul exact e de stabilit.
- Restul modulului de acum e versiunea veche și se reface pe motorul și scena laboratorului.

### Intro-ul (storyboard aprobat ca direcție, 2026-12-26)

Cinci cadre, circa 20 de secunde, cu „Sari peste”: https://claude.ai/artifact/GsqrwSuwL5Y4Y5oKtCcadf

- **Fără schimbări bruște de lumină:** când trece timpul repede, soarele se mișcă lin, o singură dată, iar lumina scenei rămâne constantă. Fără zi și noapte care alternează, fără flash-uri (fotosensibilitate). Regula e valabilă oriunde accelerăm timpul.
- **Făcut local** (`garden/intro/`), cinci cadre, 25 s: plantatul, grădina care crește, păstaia care se usucă și se desface, masa cu oala și ghiveciul, grădina cu roșii, morcovi și salată. Umbre adevărate (ales de Dan). Apare o dată, înainte de prima lecție, și din butonul „De la un bob la o grădină”.
- **Păstaia se refolosește la recoltare:** `OpeningPod` primește cât a crescut, cât e de uscată și cât e de desfăcută; în Grădina mea o deschide elevul.
- **La final** elevul mișcă singur camera prin grădină până apasă „Începe” (`LookAround`).
- **De fiecare dată**, la final sau după „Sari peste” întreabă „Cum vrei să începi?”: „Plantez o fasole acum” deschide plantatul din Grădina mea, „Învăț întâi despre ea” deschide prima lecție, „Aleg mai târziu” închide intro-ul. Cine are deja plantă sau lecții terminate vede „Merg la fasolea mea” și „Continui lecțiile”.
- **Plantatul se refolosește:** `PlantingSpot` primește cât a căzut bobul (`drop`) și cât e acoperit (`cover`); în intro vin din timp, în Grădina mea vor veni din gestul elevului.
- De potrivit cadrele: `/proba/gradina?t=8` arată secunda 8 pe loc (doar la `npm run dev`).

### Buruienile (propunere, de confirmat)

Afară, buruienile sunt normale și au rost la lecție: concurează cu planta pentru apă, lumină și hrană. Dar în timp real nu trebuie să devină o corvoadă (te întorci după 3 zile și găsești planta sufocată).

- Cresc **încet**, iar paguba lor are o **limită**: încetinesc creșterea, dar nu omoară planta singure.
- Două răspunsuri: **smulgi** (efect imediat, revin) sau pui **mulci** (paie pe sol: mai puține buruieni și mai puțină evaporare; dezavantaj de stabilit, ex. solul se încălzește mai încet primăvara). Așa buruienile devin o decizie, nu o sarcină repetitivă.

## Asset-uri (brief pentru Claude Code / Blender)

Convențiile tehnice rămân cele din [`garden-fasole-assets.md`](./garden-fasole-assets.md) (Y-up, origin la bază, 1 unitate = 1 m, low-poly stilizat, GLB). Pe lângă cele 6 etape:

1. **Etape în plus:** `fasole_seed_imbibed.glb` (umflată), `fasole_radicle.glb` (radiculă).
2. **Rădăcini modelate la fiecare etapă**, pentru că se văd prin sticlă.
3. **Ghiveci cu perete de sticlă** (`garden_pot_glass.glb`): pământ secționat, sticla ca material separat (transparență setată în web).
4. **Noduri cu nume pentru zonele de zoom** (empties), pe fiecare etapă unde există partea: `hotspot_seed`, `hotspot_root_tip`, `hotspot_nodule`, `hotspot_leaf`, `hotspot_stem`, `hotspot_flower`, `hotspot_pod`.
5. **Materiale separate**, cu nume fixe: `fasole_leaf`, `fasole_stem`, `fasole_root`, `fasole_pod`, ca să le colorăm din cod.
6. **Morph targets** (shape keys exportate în GLB): `wilt` (ofilit), `etiolated` (întins, subțire, frunze mici) — pe etapele de la răsad încolo.
7. **Nodozitățile ca obiect separat** (`fasole_nodules`), ca să le putem arăta sau ascunde.
8. Instrumentele **nu** se modelează în v1 (sunt pictograme 2D în UI).

Ordine recomandată: `garden_pot_glass` + `fasole_sprout` (cu rădăcini, hotspot-uri, `etiolated`), fiindcă deblochează lecția „Lumina”; apoi restul etapelor.

---

## Implementare — pași mici

1. ✅ **Verificare:** lecția de acum încă merge (login, tabelele `garden_*` în Supabase).
2. ✅ **Motorul v2:** `Environment` + `PlantState` + curbe pe specie + ceas virtual, cu teste vitest. UI-ul live nu s-a schimbat.
3. 🟡 **Laboratorul v1:** beta pe site, cu 2 ghivece, controlul timpului și citiri (loc, sol, udare, buton „Udă”). Lipsesc instrumentele pe niveluri și jurnalul.
4. 🟡 **Primul capitol:** schema de date + mini-lecțiile „Sămânța”, „Germinarea”, „Lumina”, „Apa”, „Solul” și „Flori și păstăi”, beta pe site, cu progres local. Lipsește XP-ul pe server.
5. 🟡 **Microscopul:** frunza și sămânța pe site; stomatele, vârful rădăcinii, nodozitatea, floarea și bobul din păstaie doar local, pe planta nod cu nod. ×100 / ×400, „Compară”, puncte de atins pe planta 3D, pasul `microscope` în „Lumina”. Lipsesc vasele din tulpină și etichetele de Nivel 2.
6. 🟡 **Asset-urile noi:** există modele de probă generate din script (vezi mai jos); cele finale nu sunt făcute.
7. ⬜ **Jurnalul + graficele**, restul lecțiilor.
8. ⬜ **Grădina mea** pe motorul v2 (migrație în repo-ul de backend) + alegerea orașului + uneltele câștigate + buruieni / mulci.

---

## Stadiul și cum continui

Actualizat la 2026-12-21. Lecțiile și laboratorul sunt pe site ca beta, cu modelele de probă (în repo, ~1,5 MB, necomprimate).

### Cum rulezi

- `npm run dev`, apoi `/lectii/planta-tamagotchi` (lecția trebuie să fie publicată în Supabase). Filele, în `PlantTamagotchiTemplate.tsx`:
  - **Lecții** (implicit) — capitolul „Fasolea” (merge și fără cont):
    - „Sămânța”, 5 pași: concept, predicție (pământ uscat vs. umed), sămânța la microscop în ziua 4 (A și B), apoi în ziua 10 (câtă rezervă a rămas), experiment (trezești sămânța uscată). `dry_soil` pune sămânța în pământ uscat;
    - „Germinarea”, 5 pași: concept (radicula iese prima), predicție (dulap vs. pervaz: încolțesc deodată), termometrul (sol rece 9 °C vs. 21 °C), vârful rădăcinii la microscop, experiment (încălzești pământul lui A). `warmth` (`WARMTH`: rece / normal / cald) schimbă temperatura solului și a aerului față de loc; pe „cald” ghiveciul stă pe un covoraș încălzit. Necomis.
    - „Detectivul de plante” (prototip, ultima din capitol): pasul nou `diagnose` = cercetezi cu toate instrumentele, alegi cauza dintre toate cele din `CAUSES` (greșeala spune ce instrument o exclude), apoi tratezi ca într-un experiment. Trei cazuri: lumină puțină (înaltă, palidă), prea multă apă (pare sete), frig (verde, dar nu crește). `hide_names` ascunde locul din etichetă, `later` schimbă udarea sau căldura dintr-o zi. Aparatele arată aici doar cifra (`rawReading`), fără verdict și culoare; „Carnetul de detectiv” are pragurile din lecțiile de dinainte, iar acolo aparatele arată de acum și cifra (lux, %). Fiecare caz are câteva măsurători (`measurements`; un aparat la un ghiveci = una, microscopul e liber); stelele scad cu fiecare cauză greșită și dacă ai terminat măsurătorile. Cazul 4 (pH acid, sub lampă) n-are plantă sănătoasă alături, iar lampa e pista falsă. Cazul 5 are două cauze (`causes`, `second_control`): pământ rece și îmbibat; dacă repari doar apa, nu crește, iar dacă repari doar căldura, putrezește. Necomis.
    - „Lumina”, 5 pași: concept, predicție, luxmetru, microscop, experiment (muți ghiveciul);
    - „Apa”, 5 pași: concept, stomatele la microscop (o plantă neudată de 4 zile lângă una udată), predicție (udare multă vs. normală), umidometru, experiment (schimbi udarea);
    - „Solul”, 5 pași: concept, predicție (sol acid vs. neutru), pH-metru, nodozitățile la microscop, experiment (schimbi solul). Până la măsurare, etichetele spun doar „Solul 1” și „Solul 2”;
    - „Flori și păstăi”, 5 pași: concept, predicție (apă puțină la înflorire), polenul la microscop, bobul la microscop, experiment (salvezi recolta). `count_blooms` numără florile, păstăile și boabele lângă ghiveci.
  - **Laborator** — ghivecele A (dulap) și B (pervaz): schimbi locul, solul, udarea, derulezi timpul, „Compară” sau un singur ghiveci (merge și fără cont).
  - **Grădina mea** — modul vechi în timp real, cu login; codul lui nu s-a schimbat (`MyGarden` în același fișier).
- Modelele de probă se regenerează cu Blender 5.x:
  `blender -b --factory-startup --python tools/blender/garden_drafts.py`
  Scriu în `public/garden/fasole/draft/` (în repo): `fasole_parts.glb` (piesele plantei) și `garden_pot_glass.glb`. Plantele întregi pe etape nu mai sunt în repo; scriptul le mai face doar cu `-- --stages`.
- `npm test` — testele motorului (`engine/__tests__`) și ale conținutului lecțiilor (`lessons/__tests__`).

### Harta fișierelor

| Unde | Ce e |
|---|---|
| `src/pages/lessons/templates/garden/engine/` | Simularea v2, funcții pure: `types.ts`, `curves.ts` (trapez), `fasoleCurves.ts` (valorile fasolei), `environment.ts` (`PLACES`, `SOILS`, condițiile pe oră), `step.ts` (o oră de simulare), `run.ts` (`runPot` cu evenimente: udat, schimbare de mediu) |
| `.../garden/lab/potTimeline.ts` | Un ghiveci = setări de start + schimbări pe ore; `simulatePot` recalculează de la zero (ieftin: ~1700 de pași) |
| `.../garden/lab/useLabClock.ts` | Ceasul virtual: viteză, oprire la o oră dată (`stopAt`), pornire de la o oră dată |
| `.../garden/lab/LabScene.tsx`, `PotPlant.tsx`, `labModels.ts` | Scena 3D unică: ghivecele, camera care se reîncadrează (butoanele A / B / Ambele, atingi un ghiveci, ↺), alegerea modelului pe etapă, culorile / deformările din starea plantei și punctele de microscop (`microZonesFor` spune ce zone are fiecare etapă) |
| `.../garden/lab/PlaceProps.tsx` | Recuzita locului, din forme simple: dulap cu ușa deschisă (ghiveciul se vede la umbră), fereastră (pervaz), lampă de creștere și raza de lumină, cu intensitatea luminii de acum (în lecție, cât timp rulează, lumina de zi a locului, ca să nu clipească) |
| `.../garden/microscope/` | `slides.ts` (imaginile din microscop ca forme SVG, generate din `chlorophyll` / `starchReserve`; funcții pure, testate), `MicroscopeLens.tsx` (lentila peste scenă: ×100 / ×400, „Compară” jumătate-jumătate, Escape închide doar lentila) |
| `.../garden/lessons/` | `GardenChapterView` (harta capitolului), `GardenLessonPlayer` (trece prin pași), `scene/` (ecranele pașilor, pe tot ecranul: `SceneShell` ține bula și butoanele, `SceneStage` ghivecele), `labSetup.ts` (condiții, citirile luxmetrului și umidometrului, controlul experimentului, mesaje de eșec) |
| `src/content/garden/chapters/` | Conținutul ca date: `types.ts` (schema pașilor), `fasole-lumina.ts`, `fasole-apa.ts`, `index.ts` (`CHAPTER_FASOLE`) |
| `.../garden/lab/BeanLab.tsx` | Laboratorul liber (fila „Laborator”) |
| `src/pages/lessons/templates/PlantTamagotchiTemplate.tsx` | Pagina lecției: filele Lecții / Laborator / Grădina mea |
| `tools/blender/garden_drafts.py` | Generatorul modelelor de probă |
| `tools/blender/leaf_texture.py` | Conturul frunzelor (inimă / foliolă) și textura lor generată: nervuri + normal map, incluse în GLB |

Lecțiile din grădină refolosesc de la circuite, fără să le modifice: clasele CSS `circuit-chapter-*` / `circuit-lesson-*`, `CircuitEditorFrame` (cadrul pe tot ecranul), `RichText` și hook-ul de progres `useChapterProgress`.

### Creșterea continuă

Laboratorul și lecțiile desenează aceeași plantă, crescută **nod cu nod**; modelele pe etape au fost scoase.

- **Semințele din lecții sunt fixe** (`LESSON_SEEDS` în `labSetup.ts`), ca toți elevii să vadă aceeași plantă. Sunt alese ca A și B să crească la fel de repede și de înalt în aceleași condiții, deci diferența vine din condiții; un test verifică asta. În laborator semințele sunt la întâmplare.
- `engine/structure.ts`: `stepHour` hotărăște, ca înainte, cât crește planta; structura împarte creșterea între internoduri și frunze. Fiecare nod ține minte lungimea, cât s-a lungit la întuneric, cât s-a curbat spre lumină și frunza lui (mărime, deschidere, clorofilă, urme de secetă). Suma internodurilor e mereu `heightCm`.
- `lab/plantShape.ts`: din structură în forme (funcții pure, testate); `lab/ProceduralPlant.tsx` le desenează. Frunzele sunt piese din `fasole_parts.glb` (`make_parts`, doar ele: `-- --parts` la comanda Blender).
- `Environment.lightSide`: 0 = lumină de sus, 1 = dintr-o parte. Fereastra stă în **spatele** ghiveciului, paralelă cu masa.
- **Cum se orientează frunzele** (`leafLightAt` în `potTimeline.ts`, `orient` în `plantShape.ts`): soarele trece de la stânga la dreapta, frunzele îl urmează cu o oră întârziere, iar noaptea se lasă puțin. Fiecare foliolă se întoarce singură, din articulația de la bază (pulvin); cele tinere mai mult, cele bătrâne mai puțin. La lumină dintr-o parte foliolele se întorc ca să prindă mai mult, la lumină puternică de sus se feresc (Wien și Wallace, 1973); feritul încă nu e făcut. La ×4 mișcarea e redusă, la ×16 e oprită.
- Văzute pe dos, cu soarele în spate, frunzele strălucesc (`leafMaterial` în `ProceduralPlant.tsx`).
- `lab/__tests__/leafOverlap.ts` găsește frunzele care trec una prin alta, pe piesele reale din GLB. Rulează testul după orice schimbare de formă sau orientare.
- **Fiecare plantă e altfel** (`engine/variation.ts`): toate abaterile (când apar frunzele, cât de lungi sunt internodurile, unghiuri, rădăcini, partea pe care stă bobul) ies din numărul `seed` al ghiveciului. Aceeași sămânță dă mereu aceeași plantă; „de la capăt” și reîncărcarea paginii pun semințe noi. Înălțimea (±9%), ritmul (±5%) și germinarea (±10%) diferă și ele puțin (`individualCurves`), mult mai puțin decât efectul condițiilor.
- **Frunzele de jur împrejur** (`leafYaw`, `stemKinks` în `plantShape.ts`): alternanța stânga-dreapta se rotește treptat în jurul tulpinii, iar tulpina face un mic cot la fiecare nod. Spre vârf frunzele și internodurile scad, iar ultimele rămân tinere. Orice schimbare de formă se verifică și din lateral, și de sus.
- **Germinarea:** cotiledoanele sunt primul nod și există din bob. Radicula iese spre sfârșitul germinării, apoi tulpina se arcuiește în cârlig și le trage afară din coajă; coaja rămâne în pământ și putrezește (`seedCoat`). Cârligul se îndreaptă abia după ce iese la lumină.
- **Tulpina și rădăcina principală** sunt un singur tub (`mainAxis`), cu aceeași grosime la colet.
- **Florile și păstăile** (`engine/blooms.ts`): de la al patrulea nod în sus, fiecare floare trece prin mugure → floare → păstaie sau cade. Cât leagă, cât cresc păstăile și câte boabe au depinde de apă, lumină, nopți calde, azot și sănătate; o secetă scurtă la înflorire costă păstăi chiar dacă planta își revine. Păstăile se usucă la final. Pragurile sunt orientative, nu măsurători. Că seta la înflorire taie mai ales numărul de păstăi e dovedit: cu 53% mai puține în stadiul cel mai sensibil, față de doar 13% mai puține boabe pe păstaie ([Mouhouche și alții, 1998](https://hal.inrae.fr/hal-02684987v1/document)); nopțile calde (peste ~21 °C) sunt cele dovedite ca dăunătoare, dar niciun loc de acum nu e destul de cald ca să conteze mult.
- **Floarea** (`bean_flower`) e roz-lila, ca să se vadă și pe fundalul deschis, și pe cel de noapte. Culorile petalelor stau pe vârfurile piesei (`COLOR_0`), nu în web; `ProceduralPlant.tsx` doar lasă lumina să treacă prin ele.
- **Solul acid** lasă puține nodozități: la fasole, coborârea de la pH 5,5 la 5,0 le-a redus de la circa 60 la 10 pe plantă ([Franco, 1982](https://acsess.onlinelibrary.wiley.com/doi/abs/10.2136/sssaj1982.03615995004600020016x)).
- **Solul bazic** îngălbenește mai ales frunzele noi (lipsă de fier), cel acid mai ales pe cele vechi (lipsă de azot).
- **Aranjarea lecțiilor:** scena 3D ocupă tot ecranul (pe calculator, lățimea site-ului). Textul scurt stă într-o bulă sus (în stânga pe ecran lat), răspunsurile și uneltele jos (`scene-lesson.css`); camera încadrează plantele în locul rămas liber (`useInsets`).
- **Frunzele fac loc păstăilor** (`makeRoom` în `plantShape.ts`, ideea lui Dan): frunza se întoarce treptat în jurul tulpinii pe măsură ce păstaia se apropie de ea. Partea în care se dă ține doar de sămânță, ca să nu sară. Rămân în jur de 5% dintre păstăi care ating o frunză (înainte 14%) și câteva care se ating între ele.
- **Lumina nu clipește** (`lab/calmLight.ts`, siguranță pentru epilepsie fotosensibilă): noaptea se vede doar pe pauză și la ×1; la ×4, ×16, în lecții și cât tragi de timp, scena stă pe lumină de zi. Orice trecere e lină (`glide`), iar noaptea e un amurg. Pământul își schimbă culoarea doar când se udă sau se usucă de-a binelea, nu la fiecare udare de dimineață (`useCalmMoisture`). `calmLight.test.ts` verifică regula; orice lumină nouă din scenă trece prin `potLight` / `sceneDaylight`.
- `racemeYaw` pune ciorchinele în golul dintre frunzele de dedesubt; `blooms.test.ts` numără păstăile care trec prin ceva.
- **Frunzele îmbătrânesc și cad** (`agingPressure` în `structure.ts`, `fallenLeaf` în `plantShape.ts`): de jos în sus, când se coc păstăile, la întuneric, fără azot sau după o secetă. Frunza se îngălbenește, apoi foliolele cad pe rând și rămân pe masă, iar din codiță rămâne un ciot. O frunză trecută de un prag nu mai înverzește. La o plantă sănătoasă nu cade nimic cât timp păstăile sunt verzi, iar sus rămân frunze verzi și la final. Durata (circa 6 zile) e orientativă.
- **Planta moartă se usucă în circa 7 zile** (`PlantStructure.dry`); frunzele uscate rămân pe ea. Ofilirea dinainte vine din sănătate, deci moartea nu se mai vede ca un salt (`aging.test.ts`).
- **Nodozitățile au nevoie de lumină** (`step.ts`): bacteriile trăiesc din zahărul plantei. La fasole, o zi de întuneric taie activitatea lor cu 95%, iar după patru zile cedează ([Gogorcena și colab., 1997](https://pmc.ncbi.nlm.nih.gov/articles/PMC158242)). La noi scad mai lent, cu ritmuri orientative. Contează și în lecții.
- **Pământul îmbibat** (`uptake` în `step.ts`): rădăcinile fără aer nu mai trag bine apa și azotul, deci planta se ofilește și se îngălbenește deși stă în apă, apoi moare. „Udare multă” omoară o plantă crescută în circa 20 de zile și rămâne așa: în realitate fasolea e mai sensibilă, iar la înflorire și la păstăi aproape nicio plantă n-a rezistat la peste 24 de ore de inundare ([studiu în seră](https://agris.fao.org/search/en/records/65df12344c5aef494fdf6d08)).
- **Udarea în ml** (`Watering` ca număr, `POT_WATER_ML` în `step.ts`): aceeași cantitate în fiecare dimineață, oricât de ud e pământul; regimurile puțină / normală / multă completează doar până la o țintă. Pe pervaz, o plantă mare pierde cam 150 ml pe zi. Lecțiile „Sămânța” și „Apa” folosesc regimurile, „Flori” și „Detectivul” cantități. Mărimea ghiveciului (1200 ml de apă la 100%) e orientativă.
- **În dulap** planta e umbrită mai puțin decât ghiveciul (`PLANT_SHADING` în `PotPlant.tsx`), ca să se vadă că e palidă.
- **Lipsește:** excesul de lumină.

### Ghiveciul și geamul

Ghiveciul (`make_pot`, doar el: `-- --pot`) e rotund, cu geam bombat în față: pământul e secționat în planul rădăcinilor (z = 0), iar deasupra are un strat subțire și în față, ca de sus să pară plin. Geamul de la pervaz pleacă de la masă și e lat cât locul unui ghiveci (`POT_SPACING` în `PlaceProps.tsx`), deci două alăturate se ating. Amândouă apar și în lecții.

### Convenții care nu se văd din cod

- **Simularea e deterministă.** Un pas de lecție care pornește din ziua N arată exact ca și cum ai fi rulat de la zero, așa că pașii nu își transmit starea între ei.
- **Pașii de lecție pornesc și se opresc la prânz** (`dayToHour` = ziua × 24 + 4; ora 0 a experimentului e 08:00), ca scena să fie luminată. Cât timp ceasul rulează în lecție, scena rămâne luminată, ca ziua și noaptea să nu clipească.
- **Conținutul e verificat prin simulare** (`lessons/__tests__/chapters.test.ts`): varianta corectă de la `predict` trebuie să iasă (câmpul `truth`), `solution` de la `experiment` trebuie să câștige, iar „nu fac nimic” să piardă. Dacă recalibrezi motorul și un test pică, textul lecției nu mai e adevărat.
- **Punctele de microscop** vin din forma plantei (`micro` în `plantShape` și `rootShape`), deci urmează frunza când planta se ofilește sau crește. Pe plantă apare un singur punct odată (zona aleasă), ca să nu se suprapună.
- **Culoarea frunzei** (`leafColor` în `labModels.ts`) e cea a nervurilor: textura din GLB e aproape gri și întunecă restul frunzei. Dacă schimbi textura, reverifici și verdele, și palidul de la întuneric.
- **Modelele finale** (făcute de Claude Code în Blender) trebuie să păstreze contractul celor de probă: numele materialelor (`fasole_leaf`, `fasole_stem`, `fasole_cotyledon`, `fasole_root`, `fasole_nodule`, `pot_glass`, `soil` etc.), numele pieselor (`part_*` în `fasole_parts.glb`) și shape keys ale lor. Sursa de adevăr pentru detalii e scriptul `garden_drafts.py`.

### O mini-lecție nouă

1. Fișier nou în `src/content/garden/chapters/` (vezi `fasole-lumina.ts`), adăugat în `CHAPTER_FASOLE.lessons` în ordinea din „Capitolul de bază”.
2. Experimentul schimbă o singură setare a unui ghiveci (`control`: `place`, `watering` sau `soil`). Pentru o setare nouă adaugi un tip în `ExperimentControl` și cazul lui în `controlChange` / `controlLabel` (`labSetup.ts`); pentru un instrument de măsură nou, o intrare în `METERS` (`labSetup.ts`). Testele de conținut acoperă automat pașii `predict`, `microscope` și `experiment`.
3. Explorezi întâi în simulare ce iese de fapt (înălțimi, ziua în care moare planta), apoi scrii textul.
4. Pentru XP pe cont: id-ul mini-lecției și XP-ul trebuie adăugate în lista albă din migrația `lesson_item_progress` din `colabme-server` (vezi testul `circuit/logic/__tests__/serverItems.test.ts`).

### Ce urmează (în ordine)

1. **XP pe server** (amânat de Dan până are capitolul mai multe mini-lecții): migrație în `colabme-server` care adaugă mini-lecțiile în `lesson_items` pentru lecția `planta-tamagotchi`. Atenție: `complete_lesson_item` marchează lecția „completată” când sunt gata toate itemii ei, deci trebuie adăugate toate mini-lecțiile existente („Sămânța”, „Germinarea”, „Lumina”, „Apa”, „Solul”, „Flori și păstăi”), altfel una singură ar marca toată lecția fasolei. Până atunci, la cei logați serverul respinge itemul („Mini-lecție necunoscută”) și progresul rămâne local, fără erori vizibile.
2. **Modelele finale** la aceleași căi (`public/garden/fasole/draft/` sau altă cale schimbată în `labModels.ts`), comprimate.
3. **Microscopul în lecții:** stomatele sunt în „Apa” (`dry_from_day` lasă un ghiveci neudat dintr-o zi anume). Nodozitățile sunt în „Solul”. Urmează vasele din tulpină.
4. **Luxmetrul ca obiect în scenă**; acum e doar o etichetă.
5. **Ecranul de final la vizitatori:** arată „+20 XP” deși nu primesc XP (la fel ca la circuite).
6. **Deblocarea:** în plan, laboratorul liber se deschide după primele lecții; în beta toate filele sunt deschise.
7. **Componentele comune** (cadru, text, hook de progres, stiluri) mutate din `circuit/` într-un loc comun, când apare al treilea tip de lecții.

## Întrebări deschise

- Buruienile din Grădina mea: confirmăm varianta „cresc încet, pagubă limitată, smulgi sau mulci”?
- Mulciul: ce dezavantaj îi dăm, ca să rămână o alegere și nu o soluție universală?
