import type { ToolId } from "../../../../../../content/garden/chapters/types";

const DRAWINGS: Record<ToolId, React.ReactNode> = {
  luxmeter: (
    <>
      <circle cx="24" cy="13" r="10" fill="#ffcb3d" stroke="currentColor" strokeWidth="2.5" />
      <rect x="11" y="23" width="26" height="22" rx="5" fill="currentColor" />
      <rect x="15" y="28" width="18" height="8" rx="2" fill="#fff" />
    </>
  ),
  moisture: (
    <>
      <rect x="13" y="3" width="22" height="19" rx="5" fill="currentColor" />
      <path d="M24 7c3 4 4 5 4 7a4 4 0 0 1-8 0c0-2 1-3 4-7Z" fill="#fff" />
      <path d="M19 22v20l2 4 2-4V22M27 22v20l2 4 2-4V22" fill="currentColor" />
    </>
  ),
  ph: (
    <>
      <path d="M17 4h14M20 4v13L9 38a5 5 0 0 0 4 7h22a5 5 0 0 0 4-7L28 17V4" fill="#fff" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 30h16l5 10H11Z" fill="currentColor" />
    </>
  ),
  thermometer: (
    <>
      <path d="M19 8a5 5 0 0 1 10 0v20a9 9 0 1 1-10 0Z" fill="#fff" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="24" cy="35" r="5" fill="#c8402b" />
      <path d="M24 34V16" stroke="#c8402b" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  microscope: (
    <path
      d="M20 5l9 4-7 17-9-4ZM12 43h26M18 43c-1-4 1-6 4-6h6a12 12 0 0 0 2-19"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
};

export default function ToolIcon({ tool, size = 32 }: { tool: ToolId; size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      {DRAWINGS[tool]}
    </svg>
  );
}
