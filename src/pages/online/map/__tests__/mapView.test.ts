import { describe, expect, it } from "vitest";
import { COUNTIES } from "../../../../content/romania/counties";
import { countyView, holdMap, isWhole, MAP_START } from "../mapView";

describe("harta stă pe loc cât se vede toată țara", () => {
  it("la toată țara, trasă în orice parte, rămâne în mijloc", () => {
    expect(isWhole(MAP_START)).toBe(true);
    expect(holdMap({ ...MAP_START, x: 3, z: -2 })).toMatchObject({ x: expect.closeTo(0), z: expect.closeTo(0) });
  });

  it("după apropiere se poate muta", () => {
    const near = { ...MAP_START, zoom: 0.3, x: 3, z: -2 };
    expect(isWhole(near)).toBe(false);
    expect(holdMap(near)).toEqual(near);
  });

  it.each([{ width: 375, height: 288 }, { width: 688, height: 432 }])("niciun județ deschis nu sare la prima mișcare (%o)", (size) => {
    for (const { code } of COUNTIES) {
      const view = countyView(code, size);
      expect(holdMap(view), code).toEqual(view);
    }
  });
});
