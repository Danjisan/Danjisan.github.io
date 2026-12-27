# Realtime: înlocuirea serverului de pe Railway

> Research din 2026-11-16. Cifrele sunt din documentația Supabase / Cloudflare de la acea dată — se schimbă, verificați înainte de decizii de cost.
> Context: prototipul `colabme-server` (Node + socket.io) de pe Railway nu mai există („Application not found”), deci lobby-ul, chatul și quiz-ul 1 la 1 sunt oprite pe site.

## Decizie (2026-11-16)

**Tot ce e live (lobby, chat, quiz, jocuri, grădina comună) merge pe Cloudflare Durable Objects, cu `jurisdiction: "eu"`. Supabase rămâne baza de date (conturi, întrebări, rezultate, progres).** Arhitectura: [`realtime-architecture.md`](realtime-architecture.md).

De ce nu Supabase Realtime, deși ar fi mers pentru quiz:
- vor urma și alte jocuri / experiențe live (grădina comună, mini-jocuri); ar fi însemnat două sisteme — Supabase pentru lobby și altceva pentru jocuri;
- Supabase nu are un „server de joc”: nici stare în memorie, nici alarme per cameră; logica s-ar fi împrăștiat prin funcții SQL;
- facturarea „1 trimis + 1 per destinatar” și limita de mesaje pe secundă pe proiect.

Principiu de lucru, indiferent de tehnologie: **puține mesaje, nu sincronizare la milisecundă** — clientul trimite acțiuni rare, camera decide și trimite starea nouă; cronometrele sunt ore-limită (`deadline`), numărătoarea o face clientul; starea care se schimbă cu timpul (ex. planta) se calculează din timp, nu se actualizează în buclă.

## Analiza inițială

- **Supabase Realtime e potrivit pentru tot ce avem acum** (lobby, chat de profesor, quiz pe ture) și pentru jocuri **pe ture sau cu actualizări rare** (lecții colaborative, votări, quiz pe clasă). Nu adaugă niciun procesator nou în textele GDPR.
- **Nu e potrivit pentru jocuri de acțiune rapidă** (mișcare continuă, multe actualizări pe secundă de la fiecare jucător): limitele de mesaje pe secundă și facturarea „1 trimis + 1 pentru fiecare destinatar” le fac imposibile sau scumpe, și nu există un „server de joc” care să ruleze o buclă.

## Ce făcea prototipul

| Funcție | Cum mergea | Pe Supabase |
|---|---|---|
| Cine e online în lobby | socket.io, în memorie | Presence |
| Sesiuni deschise | în memorie | tabel `quiz_sessions` (există) + Postgres Changes sau Broadcast din DB |
| Chat în lobby (doar profesori/admini scriu, nu se salvează) | `io.emit` | Broadcast pe canal privat, politica de `insert` doar pentru profesori/admini |
| Quiz 1 la 1: întrebări, răspunsuri, punctaj | serverul, cu cheia de service | funcții SQL `security definer` (ca `approve_teacher`) + Broadcast trimis din baza de date |

## Supabase Realtime — ce oferă

Trei lucruri, toate pe WebSocket, prin același `supabase-js` pe care îl folosim deja:

- **Broadcast** — mesaje între clienți pe un canal (ex. `game:<id>`). Se pot trimite și **din baza de date** (`realtime.send()` din funcții / trigger-e), deci logica de încredere stă în SQL și doar anunță clienții.
- **Presence** — cine e conectat pe canal, cu o stare mică per utilizator.
- **Postgres Changes** — clientul primește rândurile modificate dintr-un tabel, cu RLS aplicat.

**Autorizare:** canalele private sunt controlate prin politici RLS pe `realtime.messages` (`select` = poate primi, `insert` = poate trimite; `realtime.topic()` dă numele canalului). Trebuie oprit „Allow public access” în setările Realtime.

## Limite pe plan

| Limită | Free | Pro | Pro fără plafon / Team |
|---|---|---|---|
| Conexiuni simultane | 200 | 500 | 10.000 |
| Mesaje pe secundă (tot proiectul) | 100 | 500 | 2.500 |
| Intrări pe canale pe secundă | 100 | 500 | 2.500 |
| Canale pe conexiune | 100 | 100 | 100 |
| Mesaje Presence pe secundă | 20 | 50 | 1.000 |
| Apeluri Presence per client | 5 / 30 s | 5 / 30 s | 5 / 30 s |
| Mărime mesaj Broadcast | 256 KB | 3.000 KB | 3.000 KB |
| Mesaje pe lună incluse | 2 mil. | 5 mil. | 5 mil. |
| Peste cotă | — (se oprește) | 2,5 $ / mil. mesaje; 10 $ / 1.000 conexiuni de vârf | idem |

**Cum se numără mesajele:** un Broadcast către N abonați = **N + 1 mesaje** (1 trimis + câte unul pentru fiecare care îl primește). O modificare din Postgres Changes = 1 mesaj pentru fiecare client care ascultă.

**Ce se întâmplă la depășire:** intrarea pe canal e refuzată (`too_many_connections`, `too_many_joins`, `too_many_channels`) sau conexiunea e închisă (`tenant_events` — prea multe mesaje pe secundă; `supabase-js` se reconectează singur când scade traficul).

> Neclar în documentație: dacă limita de „mesaje pe secundă” numără și copiile către destinatari. Proiectăm ca și cum le numără.

### Ce înseamnă pentru noi (estimări)

**Quiz 1 la 1** (10 întrebări): pe întrebare ~10 mesaje (întrebarea către 2, „adversarul a răspuns”, rezultatul rundei) → ~100 de mesaje pe joc. Cu 2 mil./lună pe Free: ~20.000 de jocuri. Nicio problemă.

**Quiz pe toată clasa** (30 de elevi + profesor, 20 de întrebări):
- Dacă fiecare răspuns e trimis tuturor: 30 × 32 ≈ 960 de mesaje pe întrebare, adunate în aceeași secundă → **depășește 100/s pe Free și 500/s pe Pro**.
- Corect: răspunsul merge ca apel de funcție SQL (nu e mesaj Realtime), iar clasa primește doar un contor agregat („18/30 au răspuns”), trimis cel mult o dată pe secundă. → ~50–100 de mesaje pe întrebare, ~2.000 pe lecție. Ușor în cotă.
- Conexiuni: o clasă ≈ 31. Free (200) ≈ 6 clase deodată; Pro (500) ≈ 16 clase; peste, 10 $ / 1.000 de conexiuni de vârf.

**Joc de acțiune rapidă** (30 de jucători, poziție trimisă de 10 ori/s): 30 × 10 × 30 ≈ **9.000 de mesaje/s** — peste orice plan (maxim 2.500/s), și ~32 mil. de mesaje pe oră (≈ 80 $/oră peste cotă). **Nu se poate pe Supabase Realtime.**

## Ce nu poate Supabase (și cum ocolim)

1. **Nu există server de joc care rulează o buclă.** Supabase reacționează la cereri; nu are un proces care „bate” de N ori pe secundă.
   - Cronometru pe întrebare: baza de date notează `started_at`, funcția `submit_answer` refuză ce vine după termen; clientul arată doar numărătoarea. Trecerea la întrebarea următoare: o declanșează primul client care observă că a expirat timpul (funcția verifică ora, deci nu se poate trișa), sau profesorul.
   - `pg_cron` poate rula la fiecare 1–59 de secunde, dar e pentru curățenie (sesiuni abandonate), nu pentru ritmul jocului.
   - Edge Functions: maxim 150 s (Free) / 400 s (plătit) per rulare, 2 s CPU, nu țin conexiuni deschise — nu pot fi server de joc.
2. **Garanții de livrare nedocumentate.** Nu scrie dacă un Broadcast ajunge sigur, o singură dată, sau în ordine. Regula: **starea adevărată stă în tabele**, mesajele Realtime sunt doar „s-a schimbat ceva”; la reconectare clientul recitește starea din DB. Pentru canale private există și *replay* (ultimele 25 de mesaje trimise din DB, păstrate 72 h).
3. **Permisiunile se verifică la intrarea pe canal**, nu la fiecare mesaj, și rămân valabile până expiră JWT-ul. Un elev scos dintr-o clasă mai primește mesaje până la expirarea tokenului (implicit 1 h). Acceptabil pentru noi; se poate scurta durata JWT.
4. **Presence e limitat** (5 actualizări per client la 30 s) — doar pentru „cine e online”, nu pentru stare de joc.
5. **Proiectul Free se pune pe pauză** după o săptămână fără activitate în baza de date (conexiunile Realtime singure probabil nu contează). Se aplică deja întregului site; în vacanțe e un risc real. Soluții: plan Pro (25 $/lună) sau un job programat care face o interogare reală.

## GDPR și unde stau datele

- **Postgres Changes** pleacă din baza de date spre nodul Realtime cel mai apropiat de ea → rămân în regiunea proiectului.
- **Broadcast** circulă pe cea mai scurtă cale între nodurile unde sunt conectați clienții. Elevii din România se conectează la noduri din Europa, deci în practică rămâne în UE, dar nu e garantat.
- **Presence** se copiază pe **toate nodurile Realtime din lume** (e în memorie, nu se salvează). Deci ce punem în Presence poate trece prin noduri din afara UE.
- Nu există setare pentru a fixa Realtime într-o regiune.
- Juridic, e acoperit de DPA-ul și TIA-ul Supabase deja salvate (Supabase Inc., SUA — clauze contractuale standard / Data Privacy Framework). Minimizăm totuși:
  - în Presence punem **doar ID-ul utilizatorului** (fără nume, școală, rol); numele se citesc din DB, prin RLS, de cei care au voie;
  - în Broadcast: fără date personale în plus față de ce trebuie (ex. „18/30 au răspuns”, nu lista numelor), iar chatul nu se salvează.
- Regiunea proiectului: de confirmat în Supabase → Settings → General. Regiunile UE sunt Frankfurt, Irlanda, Paris, Stockholm (Londra și Zürich nu sunt în UE).

## Pe tipuri de joc

| Tip | Exemplu | Supabase Realtime |
|---|---|---|
| Pe ture, cu răspuns | quiz 1 la 1, quiz pe clasă, „cine știe câștigă” | ✅ |
| Colaborativ, actualizări rare (< ~1/s per elev) | circuit electric construit în echipă, grădina comună, vot în clasă | ✅ cu actualizări grupate și starea în DB |
| Cursor / desen în timp real | tablă comună | ⚠️ doar în grupuri mici, cu actualizări rărite (2–5/s) |
| Acțiune rapidă, mulți jucători | joc 3D cu mișcare | ❌ |

## Alternative pentru jocurile rapide (pentru mai târziu)

| | Cloudflare Durable Objects | Colyseus (self-host) | Node + socket.io pe VPS UE |
|---|---|---|---|
| Ce e | un mic „server” per cameră de joc, pornit la cerere | framework de jocuri multiplayer (Node) | ce aveam, mutat |
| Unde | `jurisdiction: "eu"` → rulează și stochează doar în UE (ID-urile apar în loguri și în afara UE) | unde îl găzduim (ex. Hetzner, DE) | idem |
| Procesator nou | Cloudflare — **îl avem deja** (Turnstile) | Hetzner (firmă UE, fără transfer) | Hetzner / Scaleway |
| Cost | Free: 100.000 cereri/zi; plătit 5 $/lună + 0,15 $/mil. cereri; mesajele primite se numără 20:1, cele trimise sunt gratuite | VPS ~5 €/lună + întreținere | idem |
| Buclă de joc / stare în memorie | ✅ (alarme, stare per cameră) | ✅ (creat pentru asta) | ✅ |
| Întreținere | aproape zero (fără server) | server de ținut la zi, monitorizat | idem |
| Autentificare | verificăm JWT-ul Supabase în Worker | idem | idem (ca înainte) |

Exemplul de mai sus (30 de jucători × 10/s): pe Durable Objects ≈ 300 de mesaje primite/s → ~15 cereri facturate/s → ~54.000/oră, cam 0,01 $/oră. Diferența față de Supabase vine din faptul că mesajele trimise către jucători nu se plătesc.

Colyseus Cloud (găzduit de ei, de la ~15 $/lună): nu am găsit confirmare oficială pentru o regiune în UE.

## Recomandarea inițială (înlocuită de decizia de sus)

Supabase Realtime pentru lobby / chat / quiz acum, Durable Objects doar pentru jocuri rapide mai târziu. Abandonată: am fi avut două sisteme live.

## De decis / de verificat

- [ ] Regiunea proiectului Supabase (Settings → General)
- [ ] Rămânem pe Free sau trecem pe Pro înainte de folosirea în școli (pauza după 7 zile — rămâne valabil și cu Durable Objects, baza de date e tot Supabase)
- [ ] Chat: rămâne doar pentru profesori/admini? Elevii scriu doar mesaje predefinite? (minori → moderare)
- [ ] Ce facem cu `/lobby` pe site până e gata (mesaj „În lucru”)

Restul deciziilor de arhitectură: [`realtime-architecture.md`](realtime-architecture.md).

## Surse

- Supabase: [Realtime limits](https://supabase.com/docs/guides/realtime/limits), [Realtime pricing](https://supabase.com/docs/guides/realtime/pricing), [Realtime messages usage](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages), [Authorization](https://supabase.com/docs/guides/realtime/authorization), [Broadcast](https://supabase.com/docs/guides/realtime/broadcast), [Architecture](https://supabase.com/docs/guides/realtime/architecture), [Edge Functions limits](https://supabase.com/docs/guides/functions/limits), [Regional invocations](https://supabase.com/docs/guides/functions/regional-invocation), [Cron](https://supabase.com/docs/guides/cron/quickstart), [Project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)
- Analiză terță despre rezidența datelor Supabase: [erfi.dev](https://erfi.dev/reference/supabase-data-residency/)
- Cloudflare: [Durable Objects data location](https://developers.cloudflare.com/durable-objects/reference/data-location/), [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- Colyseus: [pricing](https://colyseus.io/pricing), [deployment](https://docs.colyseus.io/deployment/)
