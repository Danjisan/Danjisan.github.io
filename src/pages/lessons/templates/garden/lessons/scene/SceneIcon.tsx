const PATHS = {
  close: "M5 5l14 14M19 5L5 19",
  check: "M5 13l5 5L19 7",
  back: "M9 4L4 9l5 5M4 9h10a5.5 5.5 0 0 1 0 11h-4",
  /** Tot cadrul */
  all: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  play: "M7 4l12 8-12 8Z",
  pause: "M8 5v14M16 5v14",
  arrow: "M4 12h15M13 5l7 7-7 7",
};

/** Semnele simple din butoane, în culoarea textului. */
export default function SceneIcon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
