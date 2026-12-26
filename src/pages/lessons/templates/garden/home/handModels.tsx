import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Object3D, type InstancedMesh } from "three";

/** Țeava e în stânga: stropitoarea se apleacă într-acolo. */
export function WateringCan() {
  const paint = <meshStandardMaterial color="#3f8fd0" roughness={0.45} />;
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[0.026, 0.03, 0.048, 28]} />
        {paint}
      </mesh>
      <mesh position={[-0.047, 0.006, 0]} rotation={[0, 0, 0.95]}>
        <cylinderGeometry args={[0.0045, 0.007, 0.06, 12]} />
        {paint}
      </mesh>
      <mesh position={[0.03, 0.004, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <torusGeometry args={[0.018, 0.0035, 10, 20, Math.PI]} />
        {paint}
      </mesh>
    </group>
  );
}

export function Trowel({ soil }: { soil: string }) {
  return (
    <group>
      <mesh scale={[0.034, 0.008, 0.019]}>
        <sphereGeometry args={[1, 20, 12]} />
        <meshStandardMaterial color="#9aa7b2" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[-0.004, 0.006, 0]} scale={[0.025, 0.013, 0.015]}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color={soil} roughness={1} flatShading />
      </mesh>
      <mesh position={[0.058, 0.004, 0]} rotation={[0, 0, Math.PI / 2 - 0.1]}>
        <capsuleGeometry args={[0.0062, 0.045, 6, 12]} />
        <meshStandardMaterial color="#e0a13c" roughness={0.6} />
      </mesh>
    </group>
  );
}

/** Originea e în vârful degetului. */
export function Finger() {
  return (
    <group rotation={[0.25, 0, -0.12]}>
      <mesh position={[0, 0.045, 0]}>
        <capsuleGeometry args={[0.009, 0.072, 8, 18]} />
        <meshStandardMaterial color="#eab48f" roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.012, 0.0066]} scale={[0.0055, 0.008, 0.003]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial color="#f8dccb" roughness={0.4} />
      </mesh>
    </group>
  );
}

/** Aparatul stă sus, iar tija intră în pământ. */
export function PhMeter() {
  return (
    <group>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.03, 0.036, 0.014]} />
        <meshStandardMaterial color="#1d1730" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.054, 0.0075]}>
        <boxGeometry args={[0.022, 0.014, 0.001]} />
        <meshStandardMaterial color="#d9f0c4" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.005, 0]}>
        <cylinderGeometry args={[0.0022, 0.0022, 0.056, 8]} />
        <meshStandardMaterial color="#c4ccd3" metalness={0.5} roughness={0.35} />
      </mesh>
    </group>
  );
}

const CRUMBS = 16;
const dummy = new Object3D();

/** Pământul care cade; `drop` = cât are de căzut (m) */
export function Crumbs({ color, drop }: { color: string; drop: () => number }) {
  const mesh = useRef<InstancedMesh>(null);
  useFrame(({ clock }) => {
    for (let i = 0; i < CRUMBS; i++) {
      const t = (clock.elapsedTime * 1.8 + i / CRUMBS) % 1;
      dummy.position.set(0.012 * Math.sin(i * 7.1), -drop() * t * t, 0.012 * Math.cos(i * 4.3));
      dummy.rotation.set(i + 3 * t, i * 2, 0);
      dummy.scale.setScalar(0.0022 + 0.0016 * ((i * 0.37) % 1));
      dummy.updateMatrix();
      mesh.current?.setMatrixAt(i, dummy.matrix);
    }
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, CRUMBS]} frustumCulled={false}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color={color} roughness={1} flatShading />
    </instancedMesh>
  );
}
