import { useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Droplets,
  FolderHeart,
  MapPin,
  MessageCircleHeart,
  IndianRupee,
} from "lucide-react";

interface ToolTile {
  id: string;
  tag: string;
  title: string;
  body: string;
  previewLabel: string;
  previewValue: string;
  icon: typeof FolderHeart;
}

const TOOL_TILES: readonly ToolTile[] = [
  {
    id: "wallet",
    tag: "Always handy",
    title: "Prescription & report wallet",
    body: "Snap photos of prescriptions, discharge papers, and lab reports once. Pull them up at any clinic without hunting through chats.",
    previewLabel: "Stored on your phone",
    previewValue: "Prescriptions · Lab reports · Bills",
    icon: FolderHeart,
  },
  {
    id: "spend",
    tag: "Family budget",
    title: "Yearly lab & medical totals",
    body: "Save pharmacy and lab bills in one place so you can see yearly totals clearly when planning family expenses or insurance.",
    previewLabel: "Simple yearly summary",
    previewValue: "Grouped by month & clinic",
    icon: IndianRupee,
  },
  {
    id: "visit",
    tag: "Before appointments",
    title: "Ready for your next clinic visit",
    body: "Bring a clean summary of recent readings, symptom notes in your own words, and questions you wanted to ask the doctor.",
    previewLabel: "One-page visit recap",
    previewValue: "Questions · Readings · Active medicines",
    icon: ClipboardList,
  },
  {
    id: "chat",
    tag: "When you sign in",
    title: "Updates on WhatsApp & Telegram",
    body: "Parents do not have to learn another app. Family caregivers can receive gentle daily summaries and nudges right inside chat.",
    previewLabel: "Amma · Updated 10 m ago",
    previewValue: "2 of 3 doses reported today",
    icon: MessageCircleHeart,
  },
  {
    id: "donors",
    tag: "Community help",
    title: "Quiet blood donor circle",
    body: "Ask nearby opted-in donors for a specific blood group when a family needs help. Your phone number stays hidden unless a donor accepts.",
    previewLabel: "Consent first",
    previewValue: "Withdraw a request in one tap",
    icon: Droplets,
  },
  {
    id: "civic",
    tag: "Trusted local info",
    title: "Hospitals, generic stores & 1930 shield",
    body: "Browse verified local hospitals, blood centres, and Jan Aushadhi stores, plus calm step-by-step help if someone faces an online scam.",
    previewLabel: "Included on device",
    previewValue: "1930 scam card · Public health schemes",
    icon: MapPin,
  },
];

export function HorizontalToolsStrip() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const scrollByCard = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".tool-slide");
    const step = (card?.offsetWidth ?? 340) + 20;
    track.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".tool-slide");
    const step = (card?.offsetWidth ?? 340) + 20;
    const idx = Math.round(track.scrollLeft / step);
    setActiveIdx(Math.max(0, Math.min(TOOL_TILES.length - 1, idx)));
  };

  const scrollToIdx = (idx: number) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".tool-slide");
    const step = (card?.offsetWidth ?? 340) + 20;
    track.scrollTo({ left: idx * step, behavior: "smooth" });
  };

  return (
    <section
      className="apple-band apple-band--porcelain chapter"
      id="tools"
      data-nav-tone="porcelain"
      aria-labelledby="tools-heading"
    >
      <div className="section-container">
        <div className="tools-header-row">
          <header className="apple-section-head">
            <p className="apple-eyebrow">More everyday helpers</p>
            <h2 id="tools-heading">Everything else a household actually needs.</h2>
          </header>

          <div className="carousel-controls" aria-label="Scroll tools">
            <button
              type="button"
              className="carousel-btn"
              onClick={() => scrollByCard(-1)}
              aria-label="Previous tool"
            >
              <ChevronLeft size={18} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="carousel-btn"
              onClick={() => scrollByCard(1)}
              aria-label="Next tool"
            >
              <ChevronRight size={18} strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={trackRef}
        className="tools-carousel"
        onScroll={handleScroll}
        tabIndex={0}
        aria-label="Everyday family care tools"
      >
        {TOOL_TILES.map((tile) => {
          const Icon = tile.icon;
          return (
            <article key={tile.id} className="tool-slide">
              <div className="tool-slide__top">
                <span className="tool-slide__icon" aria-hidden="true">
                  <Icon size={19} strokeWidth={1.9} />
                </span>
                <span className="tool-slide__tag">{tile.tag}</span>
              </div>
              <h3>{tile.title}</h3>
              <p className="tool-slide__body">{tile.body}</p>
              <div className="tool-slide__preview">
                <span>{tile.previewLabel}</span>
                <strong>{tile.previewValue}</strong>
              </div>
            </article>
          );
        })}
      </div>

      <div className="carousel-dots" role="tablist" aria-label="Tool pages">
        {TOOL_TILES.map((tile, idx) => (
          <button
            key={tile.id}
            type="button"
            role="tab"
            aria-selected={activeIdx === idx}
            aria-label={tile.title}
            className={`carousel-dot ${activeIdx === idx ? "is-active" : ""}`}
            onClick={() => scrollToIdx(idx)}
          />
        ))}
      </div>
    </section>
  );
}
