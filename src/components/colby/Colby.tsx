import "./colby.css";

const INK = "#0c1414";
const YELLOW = "#fbe10c";
const SHADE = "#fbc40a";
const TEAL = "#2aa6bd";

const HEAD = "M345 665Q350 580 440 572Q600 555 700 585Q755 600 752 640L735 860Q733 882 710 888Q560 915 400 897Q330 890 330 850Z";
const BODY = "M280 920Q282 892 310 888L350 880L735 872L790 888Q798 892 798 905L785 1140Q783 1160 765 1166L668 1196L290 1186Q250 1180 252 1145Z";
const PACK = "M792 882Q880 880 882 965L872 1075Q862 1130 788 1128Z";
const FLASK = "M782 832L836 832L832 898Q850 925 848 965L842 1050L786 1050Z";
/** Firele din spate: drumul și înclinarea mufei din capăt */
const CABLES = [
  { path: "M286 900Q300 720 190 655", x: 174, y: 649, turn: 32 },
  { path: "M276 905Q230 752 120 753", x: 101, y: 756, turn: -4 },
  { path: "M270 922Q150 785 82 895", x: 73, y: 915, turn: 18 },
];
const WHEELS = [
  { x: 447, y: 1222, rx: 40, ry: 36 },
  { x: 692, y: 1224, rx: 46, ry: 46 },
  { x: 326, y: 1235, rx: 60, ry: 70 },
  { x: 576, y: 1243, rx: 60, ry: 72 },
];

function Head() {
  return (
    <>
      <path d={HEAD} fill={YELLOW} />
      <path d="M668 686L750 628L735 860Q733 882 710 888L650 896Z" fill={SHADE} stroke="none" />
      <path d="M345 672Q500 655 668 686L750 626M668 686L655 810" fill="none" />
      <path d={HEAD} fill="none" />
      <path d="M350 672Q500 660 668 686L655 805Q648 852 600 853Q480 862 390 835Q342 815 342 765Z" fill="#fbf0c0" />
      <ellipse cx="714" cy="752" rx="20" ry="38" fill="#3c4146" />
      <g className="colby-eyes" fill="none" strokeWidth="15">
        <path d="M392 750Q420 668 452 745" />
        <path d="M542 763Q577 678 603 766" />
      </g>
      <path d="M443 784L547 788Q540 828 495 826Q450 822 443 784Z" fill={INK} />
      <ellipse cx="497" cy="812" rx="22" ry="9" fill="#70767a" stroke="none" />
    </>
  );
}

const ink = { stroke: INK, strokeWidth: 11, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Colby întreg, ca un abțibild. Decorativ: ce spune e scris lângă el. */
export function Colby({ className = "" }: { className?: string }) {
  return (
    <svg className={`colby ${className}`} viewBox="10 540 900 800" aria-hidden="true" {...ink}>
      {/* Marginea albă: aceleași forme, cu un contur gros dedesubt */}
      <g stroke="#f7f4ef" strokeWidth="62" fill="#f7f4ef">
        {[HEAD, BODY, PACK, FLASK].map((d) => <path key={d} d={d} />)}
        {CABLES.map((c) => <path key={c.path} d={c.path} fill="none" />)}
        {CABLES.map((c) => <rect key={c.path} x={c.x - 20} y={c.y - 20} width="40" height="40" transform={`rotate(${c.turn} ${c.x} ${c.y})`} />)}
        {WHEELS.map((w) => <ellipse key={w.x} cx={w.x} cy={w.y} rx={w.rx} ry={w.ry} />)}
      </g>
      <g className="colby-cables">
        {CABLES.map((c) => (
          <g key={c.path}>
            <path d={c.path} fill="none" />
            <rect x={c.x - 20} y={c.y - 20} width="40" height="40" fill="#3c4146" transform={`rotate(${c.turn} ${c.x} ${c.y})`} />
          </g>
        ))}
      </g>
      <path d={PACK} fill="#3c4146" />
      <path d={FLASK} fill="#c9cccd" />
      <path d="M788 965L848 965L842 1050L786 1050Z" fill={TEAL} />
      <circle cx="824" cy="1012" r="8" fill="none" strokeWidth="5" />
      {WHEELS.slice(0, 2).map((w) => <Wheel key={w.x} {...w} />)}
      <path d={BODY} fill={YELLOW} />
      <path d="M680 926L798 897L785 1140Q783 1160 765 1166L668 1196Z" fill={SHADE} />
      <g fill="none" strokeWidth="8">
        <path d="M268 1027L672 985M256 1118Q450 1155 668 1112L785 1083" />
        <path d="M709 967L761 956M708 1000L760 989M707 1033L759 1022M706 1066L758 1055" />
      </g>
      <g stroke="none" fill={INK}>
        <rect x="309" y="946" width="53" height="26" rx="11" />
        <circle cx="382" cy="962" r="11" />
        <circle cx="413" cy="964" r="11" />
      </g>
      {[455, 526, 597].map((x) => <circle key={x} cx={x} cy="1065" r="25" fill={TEAL} />)}
      {WHEELS.slice(2).map((w) => <Wheel key={w.x} {...w} />)}
      <Head />
    </svg>
  );
}

function Wheel({ x, y, rx, ry }: (typeof WHEELS)[number]) {
  return (
    <>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#2b3034" />
      <ellipse cx={x + rx * 0.25} cy={y} rx={rx * 0.5} ry={ry * 0.58} fill="#4a5055" strokeWidth="8" />
    </>
  );
}

/** Doar fața, pentru buton */
export function ColbyFace({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="315 550 455 365" aria-hidden="true" {...ink} strokeWidth="15">
      <Head />
    </svg>
  );
}
