import { useLayoutEffect, useRef } from "react";
import { Object3D, type InstancedMesh } from "three";

/** Curtea din jurul grădinii: gard, casă, copaci, dealuri. Forme simple, fără umbre. */

const FENCE = { x: 6.4, back: -7, front: 4 };
const POST_GAP = 0.2;

/** Trei laturi: camera ocolește grădina, deci se vede și în lateral. */
const SIDES = [
  { length: 2 * FENCE.x, x: 0, z: FENCE.back, turn: 0 },
  { length: FENCE.front - FENCE.back, x: -FENCE.x, z: (FENCE.front + FENCE.back) / 2, turn: Math.PI / 2 },
  { length: FENCE.front - FENCE.back, x: FENCE.x, z: (FENCE.front + FENCE.back) / 2, turn: -Math.PI / 2 },
];
const POSTS = SIDES.flatMap(({ length, x, z, turn }) =>
  Array.from({ length: Math.floor(length / POST_GAP) }, (_, i) => {
    const along = (i + 0.5) * POST_GAP - length / 2;
    return { x: x + (turn ? 0 : along), z: z + (turn ? along : 0), turn };
  }),
);

function Fence() {
  const posts = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const o = new Object3D();
    POSTS.forEach(({ x, z, turn }, i) => {
      o.position.set(x, 0.36, z);
      o.rotation.y = turn;
      o.updateMatrix();
      posts.current?.setMatrixAt(i, o.matrix);
    });
    if (posts.current) posts.current.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <>
      <instancedMesh ref={posts} args={[undefined, undefined, POSTS.length]} frustumCulled={false}>
        <boxGeometry args={[0.13, 0.72, 0.03]} />
        <meshLambertMaterial color="#f0e4cf" />
      </instancedMesh>
      {SIDES.map(({ length, x, z, turn }) => (
        <group key={x} position={[x, 0, z]} rotation={[0, turn, 0]}>
          {[0.2, 0.52].map((y) => (
            <mesh key={y} position={[0, y, -0.03]}>
              <boxGeometry args={[length, 0.07, 0.03]} />
              <meshLambertMaterial color="#cdbb9d" />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

function House() {
  return (
    <group position={[1.3, 0, -13]}>
      <mesh position={[0, 0.8, 0]}>
        <boxGeometry args={[2.3, 1.6, 1.8]} />
        <meshLambertMaterial color="#f1e7d8" />
      </mesh>
      {/* Con cu patru laturi = acoperiș */}
      <mesh position={[0, 2.05, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.95, 0.95, 4]} />
        <meshLambertMaterial color="#b4573a" flatShading />
      </mesh>
      <mesh position={[-0.55, 0.95, 0.91]}>
        <planeGeometry args={[0.55, 0.55]} />
        <meshLambertMaterial color="#8fb3c9" />
      </mesh>
      <mesh position={[0.55, 0.6, 0.91]}>
        <planeGeometry args={[0.5, 1.2]} />
        <meshLambertMaterial color="#7a5236" />
      </mesh>
    </group>
  );
}

function Tree({ x, z, size }: { x: number; z: number; size: number }) {
  return (
    <group position={[x, 0, z]} scale={size}>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.09, 0.12, 1, 6]} />
        <meshLambertMaterial color="#8a6547" />
      </mesh>
      <mesh position={[0, 1.5, 0]}>
        <icosahedronGeometry args={[0.8, 1]} />
        <meshLambertMaterial color="#7fae6c" flatShading />
      </mesh>
    </group>
  );
}

export default function GardenBackdrop() {
  return (
    <>
      <Fence />
      <House />
      <Tree x={-2.3} z={-12} size={1.1} />
      <Tree x={5} z={-14} size={1.4} />
      <Tree x={9.5} z={-9} size={1.3} />
      <Tree x={11} z={-4} size={1.5} />
      <Tree x={-6.5} z={-15} size={1.5} />
      <Tree x={-10} z={-8} size={1.4} />
      {[[-6, -17, 9, 2], [7, -18, 11, 2.3], [19, -9, 7, 2.2], [-19, -8, 7, 2]].map(([x, z, rx, ry]) => (
        <mesh key={x} position={[x, -0.5, z]} scale={[rx, ry, 3]}>
          <sphereGeometry args={[1, 20, 10]} />
          <meshLambertMaterial color="#b9cfa9" />
        </mesh>
      ))}
    </>
  );
}
