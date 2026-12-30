# Arhitectura live: Cloudflare Durable Objects + Supabase

> Propunere din 2026-11-16. Status: **de discutat**. Decizia și research-ul din spate: [`realtime-research.md`](realtime-research.md).
>
> **2026-12-30:** fără chat și fără mesaje de niciun fel; secțiunea „Mesaje” și `quick_message` nu se mai fac. Lobby-ul și meciul sunt scrise (pașii 1–3), nepublicate; meciul trimite starea întreagă la fiecare schimbare, nu evenimente separate. Zonele, harta și provocările: [`online-world-plan.md`](online-world-plan.md).

## Imaginea de ansamblu

```
 Browser (colabme.eu, GitHub Pages)
   │  supabase-js ─────────────────────────────►  Supabase (DB, Auth) — sursa de adevăr
   │                                                 ▲   conturi, întrebări, rezultate, XP
   │  WebSocket (partysocket)                        │   (Worker-ul scrie doar la final)
   ▼                                                 │
 Cloudflare Worker  „colabme-live”  ── verifică ──►  JWKS Supabase (ES256, cheie publică)
   │  rutează /parties/<tip>/<cameră>
   ├─► Lobby          (un obiect: „global”, mai târziu per școală)
   ├─► QuizDuel       (un obiect per meci 1 la 1)
   ├─► ClassQuiz      (mai târziu: un obiect per lecție live)
   └─► Garden         (mai târziu: un obiect per grădină a clasei)
        toate cu jurisdiction: "eu" → rulează și salvează doar în UE
```

Fiecare **cameră** e un Durable Object: o instanță unică, în care se conectează toți participanții, cu stare în memorie, SQLite propriu și alarme. Când nu se întâmplă nimic, hibernează (conexiunile rămân deschise, nu se plătește).

## Unde stă codul

**În `colabme-server`**, înlocuind serverul Node (numele repo-ului se potrivește, iar migrațiile Supabase rămân acolo):

```
colabme-server/
  supabase/migrations/        (rămâne)
  live/
    wrangler.jsonc            Worker + Durable Objects, jurisdiction eu
    src/
      index.ts                fetch: routePartykitRequest + verificare token
      auth.ts                 verificare JWT Supabase (jose + JWKS) + citire profil
      supabase.ts             apeluri REST cu cheia de service (secret Worker)
      protocol.ts             tipurile mesajelor (sursa unică, copiată în client)
      rooms/
        Lobby.ts
        QuizDuel.ts
      logic/
        quizScoring.ts        din gameLogic.ts actual (funcții pure, testate)
    test/                     vitest (logica pură) + @cloudflare/vitest-pool-workers (camere)
  src/  (serverul Node vechi — se șterge la final)
```

Biblioteci: **`partyserver`** (pe server: rutare `/parties/<tip>/<cameră>`, `onConnect` / `onMessage` / `onAlarm`, `broadcast`, hibernare, opțiunea `jurisdiction`), **`partysocket`** (în client: WebSocket cu reconectare automată), **`jose`** (verificare JWT).

Deploy: `wrangler deploy` din GitHub Actions la push pe `main` în `colabme-server` (secretul `CLOUDFLARE_API_TOKEN` în GitHub; cheia de service Supabase ca secret în Worker, `wrangler secret put`).

## Autentificare

1. Clientul se conectează la `wss://<host>/parties/lobby/global` **fără token în URL** (URL-urile ajung în loguri).
2. Primul mesaj: `{ t: "auth", token: <access_token Supabase>, v: <versiune protocol> }`.
3. Camera verifică token-ul local: semnătură ES256 față de `https://<proiect>.supabase.co/auth/v1/.well-known/jwks.json` (proiectul folosește deja chei asimetrice — verificat), plus `iss` și `exp`. Fără apel la Supabase la fiecare conectare.
4. Rolul aplicației (`elev` / `profesor` / `admin`) și numele **nu** sunt în token: camera le citește din `user_profiles` cu token-ul utilizatorului (politica `user_profiles_select_own` permite deja), o singură dată, și le ține în `connection.setState()`.
5. Până la `auth` reușit, conexiunea nu primește nimic și orice alt mesaj o închide. Versiune de protocol diferită → mesaj „Reîncarcă pagina”.
6. Token-ul expiră (implicit ~1 h): clientul retrimite `auth` când `supabase-js` îl reîmprospătează (`onAuthStateChange` → `TOKEN_REFRESHED`).

Conturile anonime: prototipul vechi lăsa și utilizatori nelogați în lobby. **Decis: doar utilizatori logați.**

## Protocolul de mesaje

JSON, cu un câmp `t` (tip) — tipuri TypeScript în `protocol.ts`, copiate în client (`src/lib/live/protocol.ts`) cu o constantă `PROTOCOL_VERSION`.

Reguli ca să trimitem puțin:
- **Clientul trimite doar acțiuni** (`answer`, `chat`, `create_duel`, `water_plant`…), niciodată stare.
- **Camera trimite starea**: la intrare un `snapshot` complet, apoi doar evenimente mici (`player_joined`, `round_result`…). La reconectare primește din nou `snapshot` — nu trebuie să recuperăm mesaje pierdute.
- **Cronometre = oră-limită.** Camera trimite `deadline` (timestamp); clientul afișează numărătoarea; camera pune o **alarmă** la `deadline` și închide runda singură, chiar dacă nu mai răspunde nimeni.
- **Fără bătăi de inimă scrise de noi:** Cloudflare răspunde la ping fără să trezească obiectul (auto-response), deci camerele care așteaptă nu costă nimic.

## Camerele din prima etapă

### `Lobby` (o cameră: `global`)

Ce era în prototip, fără schimbări de comportament:
- cine e online (ID + nume, doar celor logați);
- meciurile 1 la 1 deschise (cine așteaptă adversar);
- **mesaje rapide** (vezi „Mesaje” mai jos): elevii aleg din fraze predefinite; nu se salvează, ultimele ~20 stau doar în memorie ca să le vadă cine intră.

Mesaje client → cameră: `auth`, `quick_message { id }`, `create_duel { category, difficulty, count }`, `join_duel { id }`.
Cameră → client: `snapshot { online, duels, messages }`, `online_changed`, `duels_changed`, `message`, `duel_ready { id }` (→ clientul trece pe camera `quiz-duel/<id>`).

### Mesaje (decis 2026-11-16)

Nu există chat liber între elevi. Două feluri de mesaje, cu un singur format (`Message { from, kind, body, at }`), ca să putem adăuga ușor alte surse:

1. **Mesaje rapide** — oricine logat, doar din fraze predefinite („Bună!”, „Cine vrea un quiz cu mine?”, „Încă unul?”, „Bravo!”, emoji). Clientul trimite doar ID-ul frazei; camera refuză ID-uri necunoscute → nu se poate scrie text liber, nimic de moderat. Lista de fraze e în `protocol.ts` (mai târziu, eventual editabilă de admin în Supabase). Limită: un mesaj la câteva secunde per utilizator.
2. **Anunțuri de la profesor** — text liber, scris doar de profesori / admini, care ajunge **la clasele lui** sau **în camera creată de el** (ex. un `ClassQuiz`), nu în lobby-ul tuturor. Pentru „clasele lui” avem nevoie de un model de clase care **nu există încă** în baza de date (vezi mai jos). Până atunci: anunțuri doar în camerele create de profesor.

Anunțurile pentru o clasă se salvează în Supabase (tabel `class_announcements`), ca elevii să le vadă și dacă n-au fost conectați atunci; camera clasei doar le trimite live celor conectați. Mesajele rapide nu se salvează.

**Precondiție: clase.** Propunere separată, înainte de anunțurile pe clasă: tabelele `classes` (profesor, școală, nume, cod de intrare) și `class_members` (elev ↔ clasă), elevul intră cu un cod dat de profesor. Asta deschide și `ClassQuiz`, grădina clasei și progresul pe clasă.

Mai târziu: un lobby per școală (`lobby/<school_id>`) — se schimbă doar numele camerei.

### `QuizDuel` (o cameră per meci, nume = UUID-ul din `quiz_sessions`)

1. `create_duel` din lobby → Worker-ul creează rândul în `quiz_sessions` (cheia de service) și trimite ambii jucători în camera cu acel ID.
2. Când sunt 2 jucători: camera ia întrebările din Supabase (cu cheia de service — elevii nu pot citi `questions`, conform migrației de securitate), le ține în SQLite-ul camerei (supraviețuiește hibernării).
3. Rundă: trimite întrebarea **fără** `correct_answer` + `deadline`; alarmă la `deadline`.
4. `answer` → camera calculează punctele (`calcPoints` din `gameLogic.ts`), anunță doar „adversarul a răspuns”.
5. Ambii au răspuns sau a sosit alarma → `round_result` (acum cu răspunsul corect și explicația) → după 3 s, următoarea rundă.
6. Final: scrie o singură dată în Supabase (`session_answers`, `quiz_sessions.status`, XP) și trimite `game_over`. Camera își șterge datele.
7. Jucător deconectat: perioadă de grație (alarmă), apoi meciul se termină.

Scrierea XP: trigger-ul `guard_user_profile_privileged_columns` blochează `xp` din client; de verificat că lasă rolul de service. Variantă mai curată: o funcție `finish_duel(...)` apelabilă doar de `service_role`.

### Mai târziu: `ClassQuiz`, `Garden`

- **ClassQuiz**: profesorul conduce, elevii răspund; clasa primește doar un contor („18/30 au răspuns”), profesorul vede detaliile.
- **Garden** (grădina clasei): starea plantelor se **calculează din timp** (plantat la…, udat la…); camera ține cine e în grădină, primește acțiuni rare (udă, buruieni), folosește alarme pentru evenimente (floare, furtună, „însetată după 48 h”) și salvează istoricul acțiunilor în Supabase. Grădina personală, fără multiplayer, se poate face și doar cu Supabase.

## În client (`danjisan.github.io`)

```
src/lib/live/
  protocol.ts      copie din colabme-server/live/src/protocol.ts
  client.ts        connect(party, room) → { send, on, close }, cu auth automat și re-auth la TOKEN_REFRESHED
  useLiveRoom.ts   hook React: stare conexiune + snapshot + evenimente
```

- `socket.io-client` și `src/lib/socket.ts` se șterg; `LobbyPage` și `GamePage` trec pe `useLiveRoom`.
- `VITE_SOCKET_URL` → `VITE_LIVE_URL` (în `.env.local` și secretul GitHub).
- Paginile nu știu că e Cloudflare sau PartyKit — doar `src/lib/live/` știe.

## Domeniul

`colabme.eu` are DNS-ul la GoDaddy; un Worker poate primi un subdomeniu propriu (ex. `live.colabme.eu`) doar dacă zona DNS e mutată în Cloudflare.

- **Acum:** adresa gratuită `colabme-live.<cont>.workers.dev` — merge imediat. Utilizatorii nu o văd (e doar adresa la care se conectează pagina în fundal).
- **Risc de urmărit:** unele rețele (filtre de școală, antivirus) blochează `*.workers.dev`, pentru că e folosit și de site-uri de phishing. Dacă apare la teste în școli, trecem pe `live.colabme.eu`.
- **Pentru `live.colabme.eu`:** zona DNS a domeniului trebuie administrată de Cloudflare (gratuit). Cloudflare copiază automat înregistrările existente; le verificăm pe toate (GitHub Pages, Brevo — brevo-code, DKIM, DMARC, eventual MX) înainte să schimbăm nameserverele la GoDaddy. Domeniul rămâne înregistrat la GoDaddy. Pas separat, cu listă de verificare.

## GDPR

- Procesator: **Cloudflare** — deja în `/privacy` (Turnstile); extindem rândul: „găzduirea serverului pentru lobby, chat și jocuri (Cloudflare Workers / Durable Objects), cu rulare și stocare restrânse la UE”. Răspunde și punctului din audit „serverul WebSocket / chatul din lobby: host-ul real”.
- Ce trece prin camere: ID utilizator, nume afișat, rol, răspunsuri, mesaje de chat ale profesorilor (nesalvate).
- Logurile Worker-ului: fără token-uri sau conținut de chat; păstrare minimă (de setat în dashboard).
- Fără token în URL (vezi Autentificare).

## Cost

Planul gratuit Workers: 100.000 de cereri pe zi (conectarea = 1 cerere; mesajele primite se numără 20:1; cele trimise sunt gratuite), Durable Objects pe SQLite incluse. La ritmul nostru (câteva mesaje pe minut per elev) ajunge pentru mult timp. Planul plătit: 5 $/lună.

## Pași (fiecare testabil separat)

1. **Schelet**: `live/` în `colabme-server`, o cameră `Echo` cu `jurisdiction: "eu"`, verificarea token-ului, deploy pe `workers.dev`; test din consola site-ului local.
2. **Lobby**: camera `Lobby` + `src/lib/live/` în client + `LobbyPage` mutat. Pe site live, `/lobby` merge din nou (fără meciuri încă).
3. **QuizDuel**: camera + logica din `gameLogic.ts` (cu teste) + `GamePage` mutat + scrierea rezultatelor.
4. **Curățenie**: ștergem serverul Node, `socket.io-client`, `VITE_SOCKET_URL`; textul din `/privacy`; bifăm în audit.
5. **Mai târziu**: `ClassQuiz`, `Garden`; eventual `live.colabme.eu`.

Până la pasul 2, pe `/lobby` punem un mesaj „În lucru”, ca să nu pară stricat.

## Decis (2026-11-16)

- [x] Lobby doar pentru utilizatori logați
- [x] Fără chat liber: mesaje rapide predefinite pentru toți, anunțuri de la profesori către clasele lor / camerele lor (vezi „Mesaje”)
- [x] Mesaj „În lucru” pe `/lobby` până la pasul 2
- [x] Același cont Cloudflare ca pentru Turnstile

## De decis

- [ ] Domeniul: rămânem pe `workers.dev` sau mutăm DNS-ul în Cloudflare pentru `live.colabme.eu` (vezi „Domeniul”)
- [ ] Modelul de clase (propunere separată)
