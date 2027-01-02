import LegalDocLayout from "../../components/LegalDocLayout";
import { LegalMailto, LegalValue } from "../../components/LegalValue";
import { LEGAL_ORG } from "../../content/legalOrg";

export default function CookiesPage() {
  return (
    <LegalDocLayout title="Politică cookies & stocare locală">
      <p className="legal-meta">
        Ultima actualizare: {LEGAL_ORG.policiesUpdatedAt} · Operator:{" "}
        <LegalValue value={LEGAL_ORG.legalName} />
      </p>

      <h2>1. Pe scurt</h2>
      <p>
        ColabMe <strong>nu</strong> folosește momentan cookies de marketing sau
        analytics (Google Analytics, Meta Pixel etc.). Folosim stocare locală{" "}
        <strong>strict necesară</strong> pentru autentificare și securitatea
        resetării parolei.
      </p>
      <p>
        De aceea nu afișăm un „cookie wall” de tip Accept all / Reject. Dacă în
        viitor adăugăm instrumente opționale, vom cere consimțământ înainte de
        activare și vom actualiza această pagină.
      </p>

      <h2>2. Ce folosim acum</h2>
      <div className="legal-table-wrap">
        <table className="legal-table">
          <thead>
            <tr>
              <th>Nume / tip</th>
              <th>Unde</th>
              <th>Scop</th>
              <th>Durată</th>
              <th>Necesar?</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Sesiune Supabase Auth</td>
              <td>localStorage</td>
              <td>Te ține logat, reînnoiește tokenul</td>
              <td>Până la logout / expirare</td>
              <td>Da</td>
            </tr>
            <tr>
              <td>Flag reset parolă</td>
              <td>sessionStorage</td>
              <td>Finalizează fluxul „am uitat parola” în siguranță</td>
              <td>Doar tab-ul curent</td>
              <td>Da</td>
            </tr>
            <tr>
              <td>Verificare anti-robot (Cloudflare Turnstile)</td>
              <td>iframe Cloudflare, doar pe paginile de cont</td>
              <td>
                Oprește crearea automată de conturi și trimiterea de emailuri
                în masă. Cloudflare declară că nu folosește cookie-uri pentru
                urmărire sau publicitate.
              </td>
              <td>Doar cât durează verificarea</td>
              <td>Da (securitate)</td>
            </tr>
            <tr>
              <td>Notițe din lecții, netrimise încă</td>
              <td>sessionStorage</td>
              <td>
                Ține notițele pe care le scrii pentru ColabMe până alegi să le
                trimiți sau să le ștergi
              </td>
              <td>Doar tab-ul curent</td>
              <td>Funcțional (doar dacă scrii o notiță)</td>
            </tr>
            <tr>
              <td>Unde ai rămas în Lumea Lecțiilor</td>
              <td>localStorage</td>
              <td>Materia, clasa și capitolul alese, ca să revii la ele</td>
              <td>Până ștergi datele site-ului</td>
              <td>Funcțional</td>
            </tr>
            <tr>
              <td>Ce ți-a explicat deja Colby</td>
              <td>localStorage, sessionStorage</td>
              <td>
                Ce explicații ai văzut și de câte ori ai intrat, ca să nu le
                repete
              </td>
              <td>Până ștergi datele site-ului</td>
              <td>Funcțional</td>
            </tr>
            <tr>
              <td>Preferințe UI minore</td>
              <td>local / memorie</td>
              <td>Stări de interfață (ex. player video pornit)</td>
              <td>Sesiune sau până la clear browser</td>
              <td>Funcțional</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>3. YouTube și Google Forms</h2>
      <p>
        Unele pagini pot include video prin{" "}
        <code>youtube-nocookie.com</code>. Pe toate paginile, inclusiv pe
        pagina de start, playerul se încarcă{" "}
        <strong>doar după ce apeși play</strong>. Până atunci nu se trimite
        nimic către YouTube. După ce apeși play, Google / YouTube primesc
        adresa ta IP și pot salva date în browser conform politicilor lor.
      </p>
      <p>
        La fel și formularul de feedback (Google Forms) de pe pagina{" "}
        <code>/feedback</code>: se deschide sau se încarcă{" "}
        <strong>doar după ce apeși pe el</strong>. Până atunci nu se trimite
        nimic către Google.
      </p>

      <h2>4. Cum controlezi</h2>
      <ul>
        <li>Logout din cont șterge sesiunea Auth din acest browser.</li>
        <li>
          Poți șterge datele site-ului din setările browserului (localStorage /
          cookies pentru colabme.eu).
        </li>
        <li>
          Întrebări: <LegalMailto email={LEGAL_ORG.privacyEmail} />.
        </li>
      </ul>

      <h2>5. Analytics și marketing (stare actuală)</h2>
      <p>
        <strong>Nu sunt active</strong> cookies sau scripturi de analytics /
        publicitate. Dacă vom introduce un astfel de instrument, vom:
      </p>
      <ul>
        <li>actualiza această pagină cu numele tool-ului, scopul și durata;</li>
        <li>
          afișa un banner de consimțământ înainte de încărcarea scripturilor
          non-esențiale;
        </li>
        <li>permite refuzul fără a bloca folosirea de bază a platformei.</li>
      </ul>
    </LegalDocLayout>
  );
}
