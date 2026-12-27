/** Cine se ascunde în pădure: ursulețul pierdut al Anei și o bufniță. Stau pe y = 0, cu fața spre elev. */

const FUR = { color: "#c08a54", roughness: 1 };
const PALE = { color: "#ecd0a4", roughness: 1 };
const DARK = { color: "#1d1512", roughness: 0.35 };
type At = [number, number, number];

function Ball({ at, size, look }: { at: At; size: At | number; look: { color: string; roughness: number } }) {
  return (
    <mesh position={at} scale={size}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial {...look} /></mesh>
  );
}

export function Teddy() {
  return (
    <group>
      <Ball at={[0, 0.3, 0]} size={[0.25, 0.29, 0.22]} look={FUR} />
      <Ball at={[0, 0.29, 0.1]} size={[0.17, 0.2, 0.14]} look={PALE} />
      <Ball at={[0, 0.72, 0.02]} size={[0.25, 0.23, 0.22]} look={FUR} />
      <Ball at={[0, 0.66, 0.2]} size={[0.11, 0.085, 0.08]} look={PALE} />
      <Ball at={[0, 0.69, 0.275]} size={[0.038, 0.028, 0.025]} look={DARK} />
      {[1, -1].map((side) => (
        <group key={side}>
          <Ball at={[side * 0.19, 0.91, 0]} size={[0.09, 0.09, 0.05]} look={FUR} />
          <Ball at={[side * 0.19, 0.91, 0.035]} size={[0.052, 0.052, 0.03]} look={PALE} />
          <Ball at={[side * 0.09, 0.77, 0.205]} size={0.028} look={DARK} />
          <Ball at={[side * 0.27, 0.38, 0.07]} size={[0.085, 0.18, 0.09]} look={FUR} />
          <Ball at={[side * 0.16, 0.09, 0.2]} size={[0.1, 0.1, 0.17]} look={FUR} />
          <Ball at={[side * 0.16, 0.1, 0.35]} size={[0.065, 0.065, 0.03]} look={PALE} />
          {/* Papionul */}
          <mesh position={[side * 0.075, 0.52, 0.2]} rotation={[0, 0, (side * Math.PI) / 2]}><coneGeometry args={[0.065, 0.13, 12]} /><meshStandardMaterial color="#d8402f" roughness={0.7} /></mesh>
        </group>
      ))}
      <Ball at={[0, 0.52, 0.215]} size={0.032} look={{ color: "#f0b429", roughness: 0.6 }} />
    </group>
  );
}

export function Owl() {
  const feather = { color: "#8a6b4e", roughness: 1 };
  return (
    <group>
      <Ball at={[0, 0.3, 0]} size={[0.23, 0.32, 0.2]} look={feather} />
      <Ball at={[0, 0.24, 0.09]} size={[0.16, 0.21, 0.13]} look={{ color: "#dcc49c", roughness: 1 }} />
      {[1, -1].map((side) => (
        <group key={side}>
          <Ball at={[side * 0.095, 0.47, 0.13]} size={[0.105, 0.105, 0.06]} look={{ color: "#f0e2c4", roughness: 1 }} />
          <Ball at={[side * 0.095, 0.47, 0.18]} size={[0.066, 0.066, 0.03]} look={{ color: "#ffc531", roughness: 0.3 }} />
          <Ball at={[side * 0.095, 0.47, 0.205]} size={[0.034, 0.034, 0.018]} look={DARK} />
          <mesh position={[side * 0.14, 0.64, 0.03]} rotation={[0, 0, -side * 0.45]}><coneGeometry args={[0.055, 0.15, 8]} /><meshStandardMaterial {...feather} /></mesh>
          <Ball at={[side * 0.22, 0.28, 0]} size={[0.06, 0.22, 0.14]} look={{ color: "#6b513a", roughness: 1 }} />
        </group>
      ))}
      <mesh position={[0, 0.41, 0.21]} rotation={[Math.PI * 0.8, 0, 0]}><coneGeometry args={[0.032, 0.09, 8]} /><meshStandardMaterial color="#e59a2c" roughness={0.5} /></mesh>
    </group>
  );
}
