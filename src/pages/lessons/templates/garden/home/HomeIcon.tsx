const DRAWINGS = {
  water: (
    <>
      <path d="M12 18h22v20a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4Z" fill="#7cc4f5" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M34 26l10-10M12 24H7a3 3 0 0 0-3 3v5a3 3 0 0 0 3 3h5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M40 12l7 7" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  move: (
    <>
      <path d="M14 14h20l-3 18H17Z" fill="#d98755" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M4 41h40M10 36l-6 5 6 5M38 36l6 5-6 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  drain: (
    <>
      <path d="M6 14h36l-6 10H12Z" fill="#d98755" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 30c5 6 6 8 6 10a6 6 0 0 1-12 0c0-2 1-4 6-10Z" fill="#7cc4f5" stroke="currentColor" strokeWidth="2.5" />
    </>
  ),
  harvest: (
    <path
      d="M7 11c4 18 14 28 33 29 2 0 3-3 1-4C28 32 19 24 13 9c-1-3-6-2-6 2Z"
      fill="#7fb64a"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinejoin="round"
    />
  ),
  trowel: (
    <g transform="rotate(45 24 24)" stroke="currentColor" strokeWidth="3" strokeLinejoin="round">
      <rect x="20.5" y="-4" width="7" height="17" rx="3.5" fill="#e0a13c" />
      <path d="M13 18h22v12c0 8-5 14-11 18-6-4-11-10-11-18Z" fill="#c3ccd4" />
      <path d="M18 27c3-4 9-4 12 0 0 6-3 10-6 12-3-2-6-6-6-12Z" fill="#7c573a" strokeWidth="0" />
    </g>
  ),
  bean: (
    <path
      d="M8 27C6 15 16 8 24 13c5 3 8 2 11 4 9 5 6 19-6 21-11 2-20-3-21-11Z"
      fill="#c98f63"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinejoin="round"
    />
  ),
  soil: (
    <>
      <path d="M12 14h24c5 9 6 19 3 28H9c-3-9-2-19 3-28Z" fill="#d6b27c" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M12 14c2-8 22-8 24 0Z" fill="#7c573a" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    </>
  ),
  tools: (
    <>
      <path d="M17 15v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4" fill="none" stroke="currentColor" strokeWidth="3" />
      <rect x="5" y="15" width="38" height="26" rx="4" fill="#e4695a" stroke="currentColor" strokeWidth="3" />
      <path d="M5 27h14M29 27h14M20 23h8v8h-8Z" fill="#fff" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    </>
  ),
  finger: (
    <>
      <path d="M19 30V8a5 5 0 0 1 10 0v22" fill="#f0c19c" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M4 30h40v13H4Z" fill="#7c573a" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    </>
  ),
};

export type HomeIconName = keyof typeof DRAWINGS;

export default function HomeIcon({ name, size = 32 }: { name: HomeIconName; size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      {DRAWINGS[name]}
    </svg>
  );
}
