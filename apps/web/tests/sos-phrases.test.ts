import { describe, expect, it } from "vitest";
import { isSosCommand } from "@/lib/sos/phrases";

describe("isSosCommand", () => {
  it.each(["SOS", "sos", "  Sos!", "please SOS", "S.O.S", "s o s", "call sos now", "എസ്ഒഎസ്", "എസ് ഓ എസ്", "എസ്.ഒ.എസ്", "एसओएस", "एस ओ एस", "मदद एसओएस"])("matches %s", (text) => {
    expect(isSosCommand(text)).toBe(true);
  });
  it.each(["", "sosa", "cosos", "sauces", "his o s", "chest pain", "I need some sosa", "सोस"])("does not match %s", (text) => {
    expect(isSosCommand(text)).toBe(false);
  });
});
