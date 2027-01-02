import type { MoverId } from "./arriveModel";

/** Cât e de lung oricare dintre ele; vârful din față e în (0, 0), pe sol */
export const MOVER_LENGTH = 34;

const INK = "#1d1730";
const Wheel = ({ x, r = 5 }: { x: number; r?: number }) => (
  <g transform={`translate(${x} ${-r})`}><circle r={r} fill={INK} /><circle r={r * 0.4} fill="#c9d1dc" /></g>
);

/** Cine merge pe pistă, spre dreapta. Poziția lui se citește la vârful din față. */
export default function MoverDrawing({ mover }: { mover: MoverId }) {
  switch (mover) {
    case "car":
      return (
        <g>
          <path d="M-33 -5V-13Q-33 -15 -30 -15H-27L-22 -23H-11L-6 -15L-2 -13.5Q0 -13 0 -10V-5Z" fill="#d5432f" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-24 -15.5L-20.5 -21H-17.5V-15.5ZM-15.5 -15.5V-21H-12L-8.5 -15.5Z" fill="#cfe8f7" />
          <Wheel x={-26} /><Wheel x={-7} />
        </g>
      );
    case "ant":
      return (
        <g fill="#6b2f1a" stroke="#6b2f1a" strokeLinecap="round" strokeWidth="1.6">
          <path d="M-20 -8L-26 0M-17 -8L-17 0M-14 -8L-9 0M-4 -11L0 -15M-6 -12L-4 -18" fill="none" />
          <ellipse cx="-27" cy="-9" rx="7" ry="5.5" stroke="none" />
          <ellipse cx="-16.5" cy="-8.5" rx="5" ry="3.6" stroke="none" />
          <circle cx="-7" cy="-9.5" r="5" stroke="none" />
          <circle cx="-5" cy="-10.5" r="1.1" fill="#fff" stroke="none" />
        </g>
      );
    case "bike":
      return (
        <g fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="-26" cy="-7" r="6.5" /><circle cx="-7" cy="-7" r="6.5" />
          <path d="M-26 -7L-21 -15H-11L-17 -7ZM-7 -7L-11 -18H-7M-17 -7L-21 -15" stroke="#1f5fa8" />
          <path d="M-21 -17L-15 -27L-8 -18M-20 -16L-14 -13L-17 -5" stroke="#d5432f" strokeWidth="3" />
          <circle cx="-12.5" cy="-31" r="3.8" fill="#e9b48d" />
        </g>
      );
    case "bus":
      return (
        <g>
          <path d="M-34 -5V-25Q-34 -28 -31 -28H-5Q-1 -28 -0.5 -24L0 -14V-5Z" fill="#f0a91e" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-31 -24H-25V-16H-31ZM-22.5 -24H-16.5V-16H-22.5ZM-14 -24H-8V-16H-14ZM-5.5 -24H-3L-2.2 -14H-5.5Z" fill="#cfe8f7" />
          <Wheel x={-26} /><Wheel x={-7} />
        </g>
      );
    case "snail":
      return (
        <g>
          <path d="M-34 0Q-28 -5 -20 -5H-10Q-7 -6 -7 -12Q-6 -16 -2 -15Q1 -13 0 -9Q-1 -1 -8 0Z" fill="#d9b98a" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M-5 -15L-6 -22M-2 -15L0 -21" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="-18" cy="-13" r="9.5" fill="#a9653a" stroke={INK} strokeWidth="1.2" />
          <path d="M-18 -13Q-15 -16 -14 -12Q-15 -7 -20 -8Q-25 -11 -22 -17Q-17 -21 -12 -17" fill="none" stroke={INK} strokeWidth="1.3" />
        </g>
      );
  }
}
