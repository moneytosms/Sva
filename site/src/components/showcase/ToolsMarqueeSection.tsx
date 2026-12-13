import {
  ClipboardList,
  Droplets,
  FolderHeart,
  IndianRupee,
  MapPin,
  MessageCircleHeart,
  PhoneIncoming,
} from "lucide-react";
import { GlassCard } from "./GlassCard";

interface ToolItem {
  id: string;
  tag: string;
  title: string;
  body: string;
  icon: typeof FolderHeart;
}

const TOOL_ITEMS: readonly ToolItem[] = [
  {
    id: "wallet",
    tag: "Saved on phone",
    title: "Prescription pocket",
    body: "Snap prescriptions and lab reports once. Find them fast at any clinic.",
    icon: FolderHeart,
  },
  {
    id: "spend",
    tag: "Family budget",
    title: "Yearly medical totals",
    body: "Keep lab and pharmacy bills organized for household totals and claims.",
    icon: IndianRupee,
  },
  {
    id: "visit",
    tag: "Visit prep",
    title: "Doctor visit recap",
    body: "Bring recent readings and your questions in one calm checklist.",
    icon: ClipboardList,
  },
  {
    id: "voice",
    tag: "Hands-free",
    title: "Talk with Ayu",
    body: "A live voice conversation with captions. Common questions are answered on the phone.",
    icon: MessageCircleHeart,
  },
  {
    id: "calls",
    tag: "Dose reminders",
    title: "Ayu calls you",
    body: "A dose reminder can ring like a call, so it is hard to miss.",
    icon: PhoneIncoming,
  },
  {
    id: "donors",
    tag: "Consent first",
    title: "Quiet donor circle",
    body: "Share a time-limited blood request. Phone numbers unlock only on accept.",
    icon: Droplets,
  },
  {
    id: "civic",
    tag: "Local directory",
    title: "Nearby care & 1930 help",
    body: "Kerala care centres with sourced access details, generic pharmacies, and calm scam protection.",
    icon: MapPin,
  },
];

function ToolCard({ item }: { item: ToolItem }) {
  const Icon = item.icon;
  return (
    <GlassCard tone="light" className="marquee-tile" as="article">
      <div className="marquee-tile__top">
        <span className="marquee-tile__icon" aria-hidden="true">
          <Icon size={17} strokeWidth={1.9} />
        </span>
        <span className="marquee-tile__tag">{item.tag}</span>
      </div>
      <h3>{item.title}</h3>
      <p>{item.body}</p>
    </GlassCard>
  );
}

export function ToolsMarqueeSection() {
  return (
    <section
      className="screen-compact screen--porcelain chapter"
      id="tools"
      data-nav-tone="porcelain"
      aria-labelledby="tools-heading"
    >
      <div className="screen__inner">
        <header className="section-head section-head--center">
          <p className="eyebrow">Everyday family tools</p>
          <h2 id="tools-heading">Bite-sized help for every visit and bill.</h2>
        </header>
      </div>

      <div className="marquee-shell" aria-label="Everyday family care tools">
        <div className="marquee-track">
          <div className="marquee-group">
            {TOOL_ITEMS.map((item) => (
              <ToolCard key={item.id} item={item} />
            ))}
          </div>
          <div className="marquee-group" aria-hidden="true">
            {TOOL_ITEMS.map((item) => (
              <ToolCard key={`${item.id}-dup`} item={item} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
