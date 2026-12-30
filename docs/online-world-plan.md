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

- Desen SVG cu 41 de județe și București. Nu folosește un serviciu extern de hărți.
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
- Lista școlilor: pagina ministerului trimite la harta SIIIR (`siiir.edu.ro/carto`), dar nu oferă o listă de descărcat. De căutat pe data.gov.ro, care nu răspundea pe 2026-12-30, sau de cerut ministerului.
- Conturul județelor: datele ANCPI, prelucrate de geo-spatial.org, apar ca având licență deschisă. De verificat licența la sursă. `civicnet/geojson-romania` nu afișează nicio licență, deci nu îl folosim așa.

## Pași

1. **Baza**: tabelele, lista școlilor și alegerea în profil. Se poate începe cu un județ sau două.
2. **Harta**: județe → localități → școli, cu totaluri.
3. **Meciuri live**: lobby și meci pe camerele Cloudflare din `realtime-architecture.md`, cu filtre, „cine poate juca” și puncte pe zonă.
4. **Opțional**: provocări pe rând.

**Separat, înainte de pasul 3: întrebări.** Setul inițial are 26. Cu atât de puține, se repetă de la primele meciuri.

## De decis

- [x] Serverul live se mută pe Cloudflare, fără Railway (2026-12-30). Lobby-ul și meciul sunt în `colabme-server/live` și `src/lib/live/`; urmează publicarea.
- [ ] Media pe jucător activ sau totalul?
- [ ] Meciurile din aceeași școală: fără puncte pe hartă?
- [ ] Toată țara de la început sau întâi câteva județe?
