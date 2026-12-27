import { MathUtils, Plane, Vector3 } from "three";
import type { Phase } from "./labSteps";

/** Unde stă fiecare lucru pe masa de laborator și de unde îl privește camera, la fiecare pas. */

export const TILE = { x: 0.4, y: 0.4, z: 9.8, width: 9.6, depth: 6 };
/** Vârful bucății mari, culcată pe hârtie */
export const LUMP_AT = new Vector3(TILE.x - 1.9, TILE.y + 0.05, TILE.z);
export const JAR = { x: 8.2, z: 3.2, radius: 2.3, height: 6.2, oil: 5.3 };
/** Vârful bucății mari cât stă în borcan, în picioare */
export const LUMP_IN_JAR = new Vector3(JAR.x - 1.1, 4.5, JAR.z);
export const BOTTLE = new Vector3(-6.4, 0, 1.6);
export const SPOUT_Y = 12.4;
/** De la coloana robinetului până la gura lui, care ajunge fix deasupra paharului */
export const TAP_REACH = 6.6;
export const TAP_AT = new Vector3(-5.2, 0, -Math.sqrt(TAP_REACH ** 2 - 5.2 ** 2));
export const TONGS_REST = { at: new Vector3(-4.6, 0.25, 14.1), tilt: -Math.PI / 2 };
export const TONGS_TILT = -0.5;
export const TONGS_TWIST = 1.15;
export const KNIFE_REST = new Vector3(7, 0.12, 9);
/** Cât de sus stă cuțitul până apeși */
export const KNIFE_UP = 3.3;
/** Fața tăiată se întoarce spre tine */
export const PIECE_YAW = -0.95;
/** Planul vertical al cuțitului */
export const KNIFE_PLANE = new Plane(new Vector3(0, 0, 1), -TILE.z);
/** Planul vertical prin mijlocul paharului */
export const BEAKER_PLANE = new Plane(new Vector3(0, 0, 1), 0);

export interface View {
  look: Vector3;
  /** Cât trebuie să încapă pe ecran, în cm */
  width: number;
  height: number;
  elevation: number;
  azimuth: number;
}

const view = (look: [number, number, number], width: number, height: number, elevation: number, azimuth = 0): View => ({
  look: new Vector3(...look),
  width,
  height,
  elevation: MathUtils.degToRad(elevation),
  azimuth: MathUtils.degToRad(azimuth),
});

const REACTION = view([0, 4.7, 0], 9.6, 12.6, 29);
const WATER = view([-1.8, 5.6, 0], 12.6, 15, 22);
const JAR_VIEW = view([3.3, 4.4, 7.1], 15.8, 17.5, 40);
const CUT_VIEW = view([0.5, 1.5, 10], 9, 8, 33, -16);
const CARRY = view([0.8, 4.4, 5.8], 12.6, 19, 36);

export const VIEWS: Record<Phase, View> = {
  show: REACTION,
  goggles: view([0, 3.6, 4.8], 11, 15, 32),
  water: WATER,
  drops: WATER,
  wet: WATER,
  jar: JAR_VIEW,
  cut: CUT_VIEW,
  carry: CARRY,
  react: REACTION,
  atoms: REACTION,
  burnt: JAR_VIEW,
};
