import ayushmanVayVandana from "../../content/guides/ayushman-vay-vandana.json";
import bloodDonationBasics from "../../content/guides/blood-donation-basics.json";
import esanjeevani from "../../content/guides/esanjeevani.json";
import kaspKarunya from "../../content/guides/kasp-karunya.json";
import pmJay from "../../content/guides/pm-jay.json";
import reportCyberFraud1930 from "../../content/guides/report-cyber-fraud-1930.json";
import scamWarningSigns from "../../content/guides/scam-warning-signs.json";
import { Guide, GuideBlock, GuideSource, GuideTopic } from "./guideSchema";

export const GUIDES: readonly Guide[] = [
  ayushmanVayVandana,
  bloodDonationBasics,
  esanjeevani,
  kaspKarunya,
  pmJay,
  reportCyberFraud1930,
  scamWarningSigns,
].map((raw) => Guide.parse(raw));

const byId = new Map<string, Guide>(GUIDES.map((g) => [g.id, g]));

export function getGuide(id: string): Guide | undefined {
  return byId.get(id);
}

export interface GuideBlockEntry {
  guideId: string;
  guideTitle: string;
  topic: GuideTopic;
  section: string;
  block: GuideBlock;
  sources: GuideSource[];
  lastVerified: string;
}

export function allBlocks(): GuideBlockEntry[] {
  const rows: GuideBlockEntry[] = [];
  for (const guide of GUIDES) {
    const sourceMap = new Map<string, GuideSource>(guide.sources.map((s) => [s.id, s]));
    for (const section of guide.sections) {
      for (const block of section.blocks) {
        const sources = block.sourceIds
          .map((sid) => sourceMap.get(sid))
          .filter((s): s is GuideSource => s !== undefined);
        rows.push({
          guideId: guide.id,
          guideTitle: guide.title,
          topic: guide.topic,
          section: section.heading,
          block,
          sources,
          lastVerified: guide.lastVerified,
        });
      }
    }
  }
  return rows;
}
