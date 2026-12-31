# Lumea Online pe harta României

> Propunere din 2026-12-30, după cererea lui Dan. Status: **de discutat**, nimic construit.
> Partea tehnică pentru meciurile live rămâne în [`realtime-architecture.md`](realtime-architecture.md).

## Ideea

Fiecare jucător are o **bază**: școala lui. Punctele din quizuri le câștigă și pentru școală, localitate și județ.
Harta arată unde se joacă și cine conduce. De pe hartă sau din listă intri în quizuri din toată țara ori provoci altă școală.

## Baza

- Alegi pe rând: județ → localitate → școală.
- Nu îți găsești școala? Rămâi pe județ sau localitate și ceri adăugarea ei.
- Pe hartă, baza e un punct pe **localitate**, nu pe adresă, și reprezintă școala, niciodată un elev.
- Schimbarea școlii: cel mult o dată la 30 de zile. Punctele câștigate rămân la școala veche.

## Harta

- **Probă locală (2026-12-30), cu date de exemplu:** `/proba/harta`, doar la `npm run dev`. Cod în `src/pages/online/map/`.
- 3D: 41 de județe și București, fără serviciu extern de hărți. Camera e cea din lecții, dar fără rotire (Dan, 2026-12-30): doar deplasare și zoom, până la nivel de cartier. Sunt marcate orașele cu cel puțin trei școli, dintre care una cu liceu, și sectoarele Bucureștiului; atingerea numelui duce acolo. Au și contur, din limitele oficiale (ANCPI, CC BY 4.0), iar granița Bucureștiului e făcută din sectoarele lui.
- **Influența** (cererea lui Dan): județele jucate se umplu cu XP-ul, fără să iasă din graniță; cele nejucate rămân estompate. Bulele lipite între ele au fost încercate și scoase: acopereau vecinii. Dan a ales perdeaua de lumină de pe graniță, cu niveluri: 6, de la 1, 150, 400, 1000, 2500 și 5000 XP în județ (`LEVELS`; un meci câștigat dă cam 50). Primele vin repede, lumina puternică se câștigă greu. Forma: văl neted, fără linii (aurora și razele au fost încercate și scoase), camera la 76°. Prima atingere alege județul, a doua îl deschide: școlile sunt puncte, cu numele la hover sau atingere și o dâră subtilă de lumină dacă ai jucat cu cineva de acolo. Școlile sunt reale; atingerea pe o grămadă din oraș apropie harta.
- **Regula, de confirmat după ce o încearcă Dan:** XP-ul din meci crește influența în județul **adversarului**. Bați pe cineva din Cluj, crește influența ta la Cluj. Fără bază la adversar, XP-ul intră doar în cont.
- **Legată de conturi, publicată (2026-12-30):** harta e în lobby (`src/pages/online/LobbyMap.tsx`), cu baza aleasă pe județ, influența din meciuri și quizurile deschise; județul ales filtrează lista. Migrația: `colabme-server/supabase/migrations/20261231_county_xp.sql` (`user_profiles.county_code`, `county_xp`, `finish_duel`). Ordinea la publicare: migrația, apoi serverul live, apoi site-ul.
- A doua vedere, „Toată țara”, adună influența tuturor.
- Atingi județul → localitățile cu școli active → școala, cu punctajul și provocările ei deschise.
- Culoarea județului arată punctajul. Un semn separat arată unde sunt quizuri deschise acum.
- Pe telefon, lista județelor stă sub hartă: județele mici sunt greu de atins cu degetul.

## Quizurile

Două filtre diferite:

| | Variante |
|---|---|
| **Ce văd** | toată țara · județul meu · școala mea · un județ sau o școală aleasă |
| **Cine poate juca** (alege cel care creează) | oricine · doar școala mea · orice altă școală · o școală anume |

Quizurile la care nu poți intra se văd, cu motivul („doar pentru Școala X”). Regula se verifică pe server.

### Meciul live

Rămâne ca în prototip (Dan, 2026-12-30): aceeași întrebare la amândoi, cu cronometru. Răspunsul corect ia 10 puncte, plus până la 5 pentru viteză.
După primul răspuns, celălalt mai are 5 secunde.
La victorie sau egalitate, toate punctele devin XP; la înfrângere, jumătate. Cine iese din meci pierde, ca la șah. Sesiunile deschise apar live în lobby.

- Bonusul are trepte mari (la 30 s, una la 6 s), deci doi jucători cu timpi apropiați pot primi la fel. La egalitate între două răspunsuri corecte, primul ia acum un punct în plus.
- În prototip, sesiunea dispare din lobby când începe meciul. Pe hartă pot apărea și cele în desfășurare.

**Opțional, mai târziu: provocarea pe rând**, pentru când nu e nimeni online: joci acum, cealaltă școală răspunde în 48 de ore.

## Punctele

- XP-ul personal rămâne ca acum. Punctele pentru zonă se scriu separat, la fiecare meci, cu școala și județul din acel moment.
- Meciurile **în aceeași școală** dau XP, dar nu puncte pe hartă. Altfel, doi colegi pot aduna puncte la nesfârșit.
- Din același motiv, contează cel mult 3 meciuri pe zi cu același adversar.
- Clasamentul folosește **media pe jucător activ**, ca o școală mare să nu câștige doar prin număr. Totalul se vede alături.
- O școală intră în clasament de la 5 jucători activi. Pragul ajută și la confidențialitate.
- Sezoane: clasamentul pornește de la zero în fiecare semestru, iar rezultatele vechi se păstrează.

## Confidențialitate

Numele unui copil lângă școala lui, văzute de oricine are cont, spun prea mult. Lista „online” din prototip face exact asta.

- Harta și clasamentele arată doar totaluri pe zone.
- În lista de quizuri: „un elev de la Școala X”. Numele afișat se vede doar adversarului, în meci.
- Lista „online” devine un număr pe zone.
- De actualizat `/privacy` înainte de publicare.

## Date

Acum: `schools` are 5 rânduri de test și un câmp text `region`. Lipsesc localitatea și codul oficial.

- `counties`: cod (CJ, IS…), nume.
- `schools`: în plus `county_code`, `locality`, `lat`, `lng` (ale localității), `official_code`.
- `user_profiles`: în plus `county_code`, `locality` (când nu ai școală) și `school_changed_at`.
- `zone_points`: meci, jucător, școală, județ, puncte, dată. Scris doar de server. Clientul citește doar totaluri.
- `challenges` (doar pentru provocările pe rând): categorie, întrebări fixate, cine poate juca, școala țintă, termen. Răspunsurile se verifică pe server.

**Surse de confirmat:**
- Lista școlilor: rezolvat. 8.241 de școli cu clasele 1–12, în `src/content/romania/schools/`, făcute de `tools/map/build_schools.py` din `https://gisco-services.ec.europa.eu/pub/education/last/csv/RO.csv` (rețeaua 2024-2025 a ministerului, CC BY 4.0; sursa trebuie menționată lângă hartă). 239 aveau coordonate în alt județ și stau la mijlocul localității sau comunei lor; 39 lipsesc, fără loc sigur (`--pierdute` le arată). O școală cu clădiri în mai multe sate are câte un punct în fiecare.
- Conturul județelor: rezolvat. Natural Earth, domeniu public; `tools/map/build_counties.py` face `src/content/romania/counties.json`.

## Pași

1. **Baza**: județul, făcut; prima dată se alege pe hartă, apoi se schimbă din Profil. Urmează școala, din lista de pe hartă.
2. **Harta**: județe → localități → școli, cu totaluri.
3. **Meciuri live**: lobby și meci pe camerele Cloudflare din `realtime-architecture.md`, cu filtre, „cine poate juca” și puncte pe zonă.
4. **Opțional**: provocări pe rând.

**Separat, înainte de pasul 3: întrebări.** Setul inițial are 26. Cu atât de puține, se repetă de la primele meciuri.

## De decis

- [x] Serverul live se mută pe Cloudflare, fără Railway (2026-12-30). Lobby-ul și meciul sunt în `colabme-server/live` și `src/lib/live/`; urmează publicarea.
- [ ] Media pe jucător activ sau totalul?
- [ ] Meciurile din aceeași școală: fără puncte pe hartă?
- [ ] Toată țara de la început sau întâi câteva județe?

## Întrebări din lecții, cu și fără scene (2026-12-30, scene în loc de poze din 2026-12-31)

- Nu păstrăm poze. O întrebare ține numele unei scene și valorile ei (`/scena/resort?gol=5&intinde=2&mase=0,200,300`), iar site-ul o desenează din piesele lecțiilor. După răspuns, aceeași scenă (`dupa=1`) arată ce s-a întâmplat. La final e legătura spre lecție.
- Scenele: `src/pages/online/scenes/`; lista lor e în `QuizScene.tsx`. Se încearcă la `/proba/scene`, cu `npm run dev` pornit.
- Textele și răspunsurile stau doar în `colabme-server` (coloana `questions.media`), fiindcă repo-ul acesta e public.
- Clientul pregătește ascuns scena următoare (`preload`, `SceneDeck.tsx`), ca un telefon lent să nu piardă din cronometru. Rezultatul cu scenă ține 6 secunde, nu 3.
- Publicare: întâi site-ul (merge și cu pozele vechi), apoi serverul de meciuri, la urmă migrațiile. O scenă nouă trebuie să fie pe site înainte de întrebările ei.
- O lecție nouă poate veni cu 3–5 întrebări de felul acesta când se publică.
- Amestecul dintr-un meci: cam 30% cu scene, restul doar cu text, și cel mult jumătate din scenele unei categorii.
