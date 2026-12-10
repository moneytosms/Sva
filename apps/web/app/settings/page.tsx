import { ChevronRight, Info, ShieldAlert, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AyuWelcome } from "@/components/AyuWelcome";
import { ExportProfile } from "@/components/ExportProfile";
import { InstallPrompt } from "@/components/InstallPrompt";
import { ProfileSection } from "@/components/ProfileControls";
import { ServiceStatus } from "@/components/ServiceStatus";
import { PageHeader } from "@/components/shell/AppShell";
import { AccountSection } from "@/components/account/AccountSection";
import { LanguageSection } from "@/components/settings/LanguageSection";
import { RemindersSection } from "@/components/settings/RemindersSection";
import { VoiceSection } from "@/components/settings/VoiceSection";
import { CloudSpeechSection } from "./CloudSpeechSection";

export const metadata: Metadata = { title: "Settings · Sva" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Profile and settings" />

      <div className="link-cards">
        <Link href="/emergency" className="link-card glass">
          <span className="link-card-icon" aria-hidden="true">
            <ShieldAlert size={20} strokeWidth={1.75} />
          </span>
          <span className="link-card-text">
            <span className="row-title">Emergency card</span>
            <span className="row-meta">Offline card for first responders, printed or shared</span>
          </span>
          <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="link-card-chevron" />
        </Link>
        <Link href="/circle" className="link-card glass">
          <span className="link-card-icon" aria-hidden="true">
            <Users size={20} strokeWidth={1.75} />
          </span>
          <span className="link-card-text">
            <span className="row-title">Family circle</span>
            <span className="row-meta">Invite family to see your doses and follow-ups</span>
          </span>
          <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="link-card-chevron" />
        </Link>
      </div>

      <section className="section" aria-labelledby="settings-profile-heading">
        <h2 id="settings-profile-heading" className="section-heading">
          Profile and account
        </h2>
        <div className="settings-grid">
          <div className="card glass">
            <ProfileSection />
          </div>
          <div className="card glass">
            <AccountSection embedded />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="settings-voice-heading">
        <h2 id="settings-voice-heading" className="section-heading">
          Language, voice and reminders
        </h2>
        <div className="settings-grid">
          <div className="card glass">
            <LanguageSection />
          </div>
          <VoiceSection />
          <div className="card glass">
            <AyuWelcome />
          </div>
          <div className="card glass">
            <RemindersSection />
          </div>
          <CloudSpeechSection />
        </div>
      </section>

      <section className="section" aria-labelledby="settings-data-heading">
        <h2 id="settings-data-heading" className="section-heading">
          App, data and status
        </h2>
        <div className="settings-grid">
          <div className="card glass">
            <InstallPrompt />
          </div>
          <div className="card glass">
            <ExportProfile />
          </div>
          <div className="card glass">
            <ServiceStatus />
          </div>
          <div className="card glass">
            <h2 className="section-heading">Early access</h2>
            <p>Early access: do not rely on Sva for medical decisions.</p>
            <p className="hint">Use only made-up information. Sva has not been clinically validated.</p>
          </div>
        </div>
      </section>

      <div className="section">
        <Link href="/about" className="link-card glass">
          <span className="link-card-icon" aria-hidden="true">
            <Info size={20} strokeWidth={1.75} />
          </span>
          <span className="link-card-text">
            <span className="row-title">About Sva</span>
            <span className="row-meta">Who built this, and what it can and cannot do</span>
          </span>
          <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="link-card-chevron" />
        </Link>
      </div>
    </>
  );
}
