import { BLOOD_COMPONENTS as CONTRACT_COMPONENTS, BLOOD_GROUPS as CONTRACT_GROUPS, KERALA_DISTRICTS as CONTRACT_DISTRICTS } from "@sva/contracts";
import { describe, expect, it } from "vitest";
import { BLOOD_COMPONENTS, BLOOD_GROUPS, KERALA_DISTRICTS } from "@/lib/blood/constants";

describe("blood constants match the contract enums", () => {
  it("blood groups", () => expect([...BLOOD_GROUPS]).toEqual([...CONTRACT_GROUPS]));
  it("components", () => expect([...BLOOD_COMPONENTS]).toEqual([...CONTRACT_COMPONENTS]));
  it("district codes", () => expect(KERALA_DISTRICTS.map((d) => d.code)).toEqual([...CONTRACT_DISTRICTS]));
});
