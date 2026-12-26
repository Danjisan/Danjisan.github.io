/**
 * Stelele la un caz rezolvat: 3, minus una pentru fiecare cauză greșită și una dacă a terminat toate măsurătorile
 * sau dacă n-a verificat nimic, nici cu aparatele, nici la microscop.
 * Așa ghicitul la nimereală nu merită, dar nici nu e pedepsit mai rău de atât.
 */
export default function SceneStars({ used, budget, wrong, checked }: { used: number; budget: number; wrong: number; checked: boolean }) {
  const stars = Math.max(1, 3 - wrong - (used >= budget || !checked ? 1 : 0));
  const mistakes = wrong === 0 ? "Fără greșeli" : wrong === 1 ? "O greșeală" : `${wrong} greșeli`;
  const measured =
    used >= budget ? "toate măsurătorile" : used === 0 ? "nicio măsurătoare" : used === 1 ? "o măsurătoare" : `${used} măsurători`;
  const summary = checked ? `${mistakes}, ${measured}` : `${mistakes}, ${wrong === 0 ? "dar" : "și"} n-ai verificat nimic`;
  return (
    <div className="scene-award scene-stars">
      <span role="img" aria-label={stars === 1 ? "O stea din trei" : `${stars} stele din trei`}>
        {[0, 1, 2].map((i) => (
          <svg key={i} viewBox="0 0 24 24" width="30" height="30" className={i < stars ? "is-won" : ""} aria-hidden="true">
            <path d="M12 2L15 8.6L22.2 9.4L16.8 14.2L18.3 21.3L12 17.7L5.7 21.3L7.2 14.2L1.8 9.4L9 8.6Z" />
          </svg>
        ))}
      </span>
      <span>
        {summary}
      </span>
    </div>
  );
}
