"use client";

import "@/lib/zodConfig";
import { AudioLines, CalendarDays, CircleHelp, FolderHeart, House, Info, Mic, Pill, Settings } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import type { AyuNavigation } from "@/lib/ayu/navigation";
import { LocaleProvider, useLocaleState, useT } from "@/lib/i18n/context";
import { useCapability } from "@/lib/status/useCapability";
import { useCanSwitchProfiles, useProfiles, useSession } from "../ProfileProvider";
import styles from "./ShellExtras.module.css";
import { SharingSync } from "@/components/circle/SharingSync";
import { ProcessingModeLoader } from "@/components/processing/ProcessingModeLoader";
import { QuickActionHandler } from "./QuickActionHandler";
import { openVoiceMode, VoiceModeHost } from "../voice-mode/VoiceModeToggle";
import { ModeSwitch } from "../voice-mode/ModeSwitch";

const AskAyu = dynamic(() => import("../ayu/AskAyu").then((m) => m.AskAyu), { ssr: false });
const VisitWalkthroughSheet = dynamic(
  () => import("../ayu/VisitWalkthrough").then((m) => m.VisitWalkthroughSheet),
  { ssr: false },
);
const ReportLinkSheet = dynamic(() => import("../ayu/ReportLinkSheet").then((m) => m.ReportLinkSheet), { ssr: false });
const ProfileSwitcherSheet = dynamic(
  () => import("./ProfileSwitcherSheet").then((m) => m.ProfileSwitcherSheet),
  { ssr: false },
);
const DoseActionSheet = dynamic(
  () => import("@/components/native/DoseActionSheet").then((m) => m.DoseActionSheet),
  { ssr: false },
);
const ReminderSync = dynamic(
  () => import("@/components/native/ReminderSync").then((m) => m.ReminderSync),
  { ssr: false },
);

const NAV = [
  { href: "/", label: "shell.nav.today", icon: House },
  { href: "/medicines", label: "shell.nav.medicines", icon: Pill },
  { href: "/appointments", label: "shell.nav.visits", icon: CalendarDays },
  { href: "/history", label: "shell.nav.history", icon: FolderHeart },
] as const;

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

type ShellOverlayState = {
  ayuOpen: boolean;
  setAyuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  profileOpen: boolean;
  setProfileOpen: React.Dispatch<React.SetStateAction<boolean>>;
};

const ShellOverlayContext = createContext<ShellOverlayState | null>(null);

function useShellOverlays(): ShellOverlayState {
  const ctx = useContext(ShellOverlayContext);
  if (!ctx) throw new Error("ShellOverlayContext missing");
  return ctx;
}

// Holds modal open state above AppShell's children without re-rendering <main> when overlays toggle.
function ShellOverlayProvider({ children }: { children: React.ReactNode }) {
  const [ayuOpen, setAyuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const value = useMemo(
    () => ({ ayuOpen, setAyuOpen, profileOpen, setProfileOpen }),
    [ayuOpen, profileOpen],
  );
  return <ShellOverlayContext.Provider value={value}>{children}</ShellOverlayContext.Provider>;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function Wordmark() {
  const t = useT();
  return (
    <Link href="/" className="wordmark" aria-label={t("shell.wordmark.aria")}>
      sva<span className="wordmark-dot" aria-hidden="true">.</span>
    </Link>
  );
}

// The older Ayu sheet (report links, visit tasks by voice), opened from the consultation mascot.
export function AyuButton({ className, children, disabled = false }: {
  className: string;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const { active } = useProfiles();
  const t = useT();
  const { ayuOpen, setAyuOpen } = useShellOverlays();
  return (
    <button
      type="button"
      className={className}
      disabled={disabled || !active}
      aria-label={t("shell.ayu.talk")}
      aria-expanded={ayuOpen}
      aria-haspopup="dialog"
      aria-controls="ayu-sheet"
      onClick={(event) => {
        event.currentTarget.focus();
        setAyuOpen((open) => !open);
      }}
    >
      {children}
    </button>
  );
}

// The one way into voice mode from the shell: the header and sidebar pill, and the bottom bar's mic.
function VoiceButton({ className, mic = false }: { className: string; mic?: boolean }) {
  const { active } = useProfiles();
  const t = useT();
  return (
    <button
      type="button"
      className={className}
      disabled={!active}
      aria-label={t("shell.ayu.talk")}
      aria-haspopup="dialog"
      onClick={(event) => {
        event.currentTarget.focus();
        openVoiceMode();
      }}
    >
      {mic ? (
        <Mic size={22} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <>
          <AudioLines size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{t("shell.ayu.talk")}</span>
        </>
      )}
    </button>
  );
}

// The header's App | Voice split. The pill and the mic stay as they are.
function HeaderModeSwitch() {
  const { active } = useProfiles();
  return <ModeSwitch mode="app" disabled={!active} onSelect={openVoiceMode} />;
}

function ProfileButton() {
  const { active, status } = useProfiles();
  const t = useT();
  const { profileOpen, setProfileOpen } = useShellOverlays();
  const canSwitch = useCanSwitchProfiles();
  if (!canSwitch) return null;
  const label = active ? active.displayName : status === "loading" ? t("shell.profile.loading") : t("shell.profile.default");
  return (
    <button
      type="button"
      className={`profile-button ${styles.profileBtn}`}
      aria-label={t("shell.profile.aria", { name: label })}
      aria-expanded={profileOpen}
      onClick={() => setProfileOpen(true)}
    >
      <span className="avatar" aria-hidden="true">
        {active ? initials(active.displayName) : <Settings size={16} strokeWidth={1.75} />}
      </span>
      <span className="profile-button-name">{label}</span>
    </button>
  );
}

// Isolates capability polling and modal sheets from {children} so /api/health ticks never re-render page content.
function ShellOverlays() {
  const router = useRouter();
  const { active, voiceLocale } = useProfiles();
  const session = useSession();
  const cap = useCapability();
  const t = useT();
  const { ayuOpen, setAyuOpen, profileOpen, setProfileOpen } = useShellOverlays();
  const canSwitch = useCanSwitchProfiles();
  const [walkthroughSession, setWalkthroughSession] = useState<string | null>(null);
  const [report, setReport] = useState<{ sessionId: string; request: Extract<AyuNavigation, { kind: "reportLink" }>["request"] } | null>(null);
  const ayuDialog = useRef<HTMLDivElement>(null);
  const walkthroughOpen = !!active && walkthroughSession === session.id;
  const reportOpen = !!active && report?.sessionId === session.id;
  useReturnFocus((ayuOpen && !!active) || walkthroughOpen || reportOpen);

  useEffect(() => {
    if (!ayuOpen) return;
    ayuDialog.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setAyuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ayuOpen, setAyuOpen]);

  return (
    <>
      <QuickActionHandler onTalk={openVoiceMode} />
      {ayuOpen && active && (
        <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && setAyuOpen(false)}>
          <div id="ayu-sheet" ref={ayuDialog} tabIndex={-1} className="sheet glass-strong" role="dialog" aria-modal="true" aria-label={t("shell.ayu.sheetAria")}>
            {/* Keyed by session and language: a profile switch remounts the panel, which stops capture, requests and speech. */}
            <AskAyu
              key={`${session.id}:${active.locale}:${voiceLocale}`}
              sttReady={cap.stt}
              ttsReady={cap.tts}
              onClose={() => setAyuOpen(false)}
              onNavigate={(navigation) => {
                setAyuOpen(false);
                if (navigation.kind === "visitTasks") setWalkthroughSession(session.id);
                else if (navigation.kind === "reportLink") setReport({ sessionId: session.id, request: navigation.request });
                else router.push(navigation.href.endsWith("/") || navigation.href.includes("?") ? navigation.href : `${navigation.href}/`);
              }}
            />
          </div>
        </div>
      )}
      {walkthroughOpen && <VisitWalkthroughSheet readOnOpen onClose={() => setWalkthroughSession(null)} />}
      {reportOpen && <ReportLinkSheet request={report.request} onClose={() => setReport(null)} />}
      {profileOpen && canSwitch && <ProfileSwitcherSheet onClose={() => setProfileOpen(false)} />}
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "/";
  const i18n = useLocaleState();
  const { t } = i18n;

  // html lang follows the screen language, including the onboarding override, not the saved profile alone.
  useEffect(() => {
    document.documentElement.lang = i18n.locale;
  }, [i18n.locale]);

  return (
    <LocaleProvider value={i18n}>
      <ShellOverlayProvider>
        <div className="app">
          <a href="#main" className="skip-link">
            {t("shell.skipLink")}
          </a>
          <div className="ambient" aria-hidden="true" />
          <aside className="sidebar glass" aria-label={t("shell.nav.ariaMain")}>
            <Wordmark />
            <HeaderModeSwitch />
            <nav className="side-nav">
              {NAV.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} transitionTypes={["nav-tab"]} className="nav-item" aria-current={isActive(path, href) ? "page" : undefined}>
                  <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                  {t(label)}
                </Link>
              ))}
            </nav>
            <div className="side-actions">
              <Link href="/consultation" className="button button-primary button-block button-wrap" aria-current={path.startsWith("/consultation") ? "page" : undefined}>
                <Mic size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{t("shell.nav.record")}</span>
              </Link>
              <VoiceButton className={`${styles.ayuPill} ${styles.ayuSide}`} />
            </div>
            <div className="side-foot">
              <ProfileButton />
              <Link href="/help" className="nav-item nav-item-small" aria-current={isActive(path, "/help") ? "page" : undefined}>
                <CircleHelp size={16} strokeWidth={1.75} aria-hidden="true" />
                {t("civic.hub.title")}
              </Link>
              <Link href="/settings" className="nav-item nav-item-small" aria-current={isActive(path, "/settings") ? "page" : undefined}>
                <Settings size={16} strokeWidth={1.75} aria-hidden="true" />
                {t("account.settings.title")}
              </Link>
              <Link href="/about" className="nav-item nav-item-small" aria-current={path.startsWith("/about") ? "page" : undefined}>
                <Info size={16} strokeWidth={1.75} aria-hidden="true" />
                {t("shell.nav.about")}
              </Link>
              <span className="demo-tag">{t("shell.badge.earlyAccessFull")}</span>
            </div>
          </aside>

          <header className="mobile-bar glass">
            <Wordmark />
            <span className="spacer" />
            <HeaderModeSwitch />
            <Link href="/settings" className="icon-button" aria-label={t("account.settings.title")}
              aria-current={isActive(path, "/settings") ? "page" : undefined}>
              <Settings size={20} strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <ProfileButton />
          </header>

          <main className="content" id="main" tabIndex={-1}>
            {children}
          </main>
          <ProcessingModeLoader />
          <SharingSync />
          <ReminderSync />
          <DoseActionSheet />

          <nav className="tab-bar glass" aria-label={t("shell.nav.ariaMain")}>
            {NAV.slice(0, 2).map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} transitionTypes={["nav-tab"]} className="tab" aria-current={isActive(path, href) ? "page" : undefined}>
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>{t(label)}</span>
              </Link>
            ))}
            <VoiceButton className="tab-record" mic />
            {NAV.slice(2).map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} transitionTypes={["nav-tab"]} className="tab" aria-current={isActive(path, href) ? "page" : undefined}>
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>{t(label)}</span>
              </Link>
            ))}
          </nav>

          <ShellOverlays />
          <VoiceModeHost />
        </div>
      </ShellOverlayProvider>
    </LocaleProvider>
  );
}

export function PageHeader({
  eyebrow,
  title,
  children,
  headingRef,
}: {
  eyebrow?: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  headingRef?: React.Ref<HTMLHeadingElement>;
}) {
  return (
    <div className="page-head">
      <div>
        {eyebrow}
        <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="page-heading">
          {title}
        </h1>
      </div>
      {children && <div className="page-head-actions">{children}</div>}
    </div>
  );
}
