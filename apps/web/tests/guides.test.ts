import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Guide, GuideBlock, GuideSection, GuideSource, SITUATION_TAGS } from "../lib/civic/guideSchema";
import { allBlocks, getGuide, GUIDES } from "../lib/civic/guides";

const DIR = join(__dirname, "../content/guides");
const BAD = join(__dirname, "fixtures/guides-bad");
const BANNED = ["you are eligible", "you will get", "guaranteed", "safe to", "this is a scam", "100%"];
const VERIFY = /verify|check with|confirm with|ask the/i;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function realDate(s: string): boolean {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function readJson(dir: string): { file: string; data: unknown }[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json") && f !== "guide.schema.json")
    .sort()
    .map((file) => ({ file, data: JSON.parse(readFileSync(join(dir, file), "utf8")) as unknown }));
}

function problems(files: { file: string; data: unknown }[]): string[] {
  const out: string[] = [];
  const guideIds = new Set<string>();
  const blockIds = new Set<string>();
  const now = today();
  for (const { file, data } of files) {
    const p = Guide.safeParse(data);
    if (!p.success) {
      out.push(`${file}: ${p.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
      continue;
    }
    const g = p.data;
    if (`${g.id}.json` !== file) out.push(`${file}: id ${g.id} does not match file name`);
    if (guideIds.has(g.id)) out.push(`${file}: duplicate guide id ${g.id}`);
    guideIds.add(g.id);
    const srcIds = new Set<string>();
    let newest = "";
    for (const s of g.sources) {
      if (srcIds.has(s.id)) out.push(`${file}: duplicate source id ${s.id}`);
      srcIds.add(s.id);
      if (!realDate(s.accessed) || s.accessed > now) out.push(`${file}: ${s.id} accessed is not a real past date`);
      if (s.accessed > newest) newest = s.accessed;
      let u: URL | null = null;
      try {
        u = new URL(s.url);
      } catch {
        u = null;
      }
      if (!u || u.protocol !== "https:") out.push(`${file}: ${s.id} url is not https`);
    }
    if (!realDate(g.lastVerified) || g.lastVerified > now) out.push(`${file}: lastVerified is not a real past date`);
    if (g.lastVerified < newest) out.push(`${file}: lastVerified is earlier than newest accessed ${newest}`);
    let caveats = 0;
    const tags = new Set<string>();
    let nextSteps = 0;
    for (const sec of g.sections) {
      for (const b of sec.blocks) {
        if (blockIds.has(b.id)) out.push(`${file}: duplicate block id ${b.id}`);
        blockIds.add(b.id);
        if (!b.id.startsWith(`${g.id}.${sec.id}.`)) out.push(`${file}: block ${b.id} not under ${g.id}.${sec.id}`);
        for (const sid of b.sourceIds) if (!srcIds.has(sid)) out.push(`${file}: ${b.id} cites unknown source ${sid}`);
        const lower = b.text.toLowerCase();
        for (const w of BANNED) if (lower.includes(w)) out.push(`${file}: ${b.id} contains "${w}"`);
        if (b.caveat && VERIFY.test(b.caveat)) caveats++;
        for (const t of b.tags) tags.add(t);
        if (b.tags.includes("next_step")) nextSteps++;
        if (g.id !== "scam-warning-signs" && b.tags.length > 0) out.push(`${file}: ${b.id} has tags outside scam-warning-signs`);
      }
    }
    if (g.topic === "scheme" && caveats === 0) out.push(`${file}: scheme guide has no verify-with-an-official-body caveat`);
    if (g.id === "scam-warning-signs") {
      for (const t of SITUATION_TAGS) if (!tags.has(t)) out.push(`${file}: missing situation tag ${t}`);
      for (const t of tags) {
        if (t !== "next_step" && !(SITUATION_TAGS as readonly string[]).includes(t)) out.push(`${file}: unknown tag ${t}`);
      }
      if (nextSteps === 0) out.push(`${file}: no next_step blocks`);
    }
  }
  return out;
}

describe("cited guide corpus", () => {
  const files = readJson(DIR);

  it("every guide file passes the validator", () => {
    expect(files.length).toBeGreaterThan(0);
    expect(problems(files)).toEqual([]);
  });

  it("GUIDES bundles exactly the files on disk", () => {
    expect(GUIDES.map((g) => g.id).sort()).toEqual(files.map((f) => f.file.replace(/\.json$/, "")));
    for (const g of GUIDES) expect(getGuide(g.id)).toBe(g);
    expect(getGuide("missing")).toBeUndefined();
  });

  it("allBlocks resolves each block to its sources", () => {
    const rows = allBlocks();
    expect(rows.length).toBe(GUIDES.reduce((n, g) => n + g.sections.reduce((m, s) => m + s.blocks.length, 0), 0));
    for (const r of rows) {
      expect(r.sources.map((s) => s.id)).toEqual(r.block.sourceIds);
      expect(r.lastVerified).toBe(getGuide(r.guideId)?.lastVerified);
    }
  });

  it("each bad fixture fails the validator", () => {
    const bad = readJson(BAD);
    expect(bad.length).toBeGreaterThanOrEqual(2);
    for (const f of bad) expect(problems([f]), f.file).not.toEqual([]);
  });

  it("the editor JSON Schema keeps the same required keys as the zod shape", () => {
    type Node = { required?: string[]; properties?: Record<string, Node>; items?: Node; additionalProperties?: boolean };
    const js = JSON.parse(readFileSync(join(DIR, "guide.schema.json"), "utf8")) as Node;
    const keys = (o: { shape: object }) => Object.keys(o.shape).sort();
    const at = (n: Node | undefined) => {
      expect(n?.additionalProperties).toBe(false);
      return [...(n?.required ?? [])].sort();
    };
    expect(at(js)).toEqual(keys(Guide));
    expect(Object.keys(js.properties ?? {}).sort()).toEqual(keys(Guide));
    expect(at(js.properties?.sources?.items)).toEqual(keys(GuideSource));
    const sec = js.properties?.sections?.items;
    expect(at(sec)).toEqual(keys(GuideSection));
    expect(at(sec?.properties?.blocks?.items)).toEqual(keys(GuideBlock));
  });
});
