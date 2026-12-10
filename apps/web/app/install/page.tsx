import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shell/AppShell";
import { InstallPrompt, StoragePersistenceCheck } from "@/components/InstallPrompt";

export const metadata: Metadata = {
  title: "Install Sva · Sva",
};

const LIST_STYLE = { margin: 0, paddingLeft: 20, display: "grid", gap: 8 } as const;

export default function InstallPage() {
  return (
    <>
      <PageHeader eyebrow={<p className="eyebrow">Use Sva like an app</p>} title="Install Sva" />

      <div className="stack">
        <section className="card glass-strong" aria-label="Install Sva">
          <p>Adding Sva to your home screen opens it full screen, the way a native app would open.</p>
          <InstallPrompt />
        </section>

        <div className="settings-grid">
          <section className="card glass" aria-labelledby="iphone-heading">
            <h2 id="iphone-heading" className="section-heading">
              iPhone (Safari)
            </h2>
            <ol style={LIST_STYLE}>
              <li>Open this site in Safari. Use Safari for the most reliable install.</li>
              <li>Tap the Share button, then choose Add to Home Screen.</li>
              <li>Tap Add. Open Sva from its new Home Screen icon.</li>
              <li>Open Sva from the Home Screen icon before you create any records. Records made in a Safari tab and records made in the Home Screen app are kept in separate storage.</li>
            </ol>
          </section>

          <section className="card glass" aria-labelledby="android-heading">
            <h2 id="android-heading" className="section-heading">
              Android (Chrome)
            </h2>
            <ol style={LIST_STYLE}>
              <li>Open this site in Chrome.</li>
              <li>Tap the menu (three dots), then Install app or Add to Home screen.</li>
              <li>Confirm. Open Sva from its new icon.</li>
            </ol>
          </section>

          <section className="card glass" aria-labelledby="desktop-heading">
            <h2 id="desktop-heading" className="section-heading">
              Desktop (Chrome or Edge)
            </h2>
            <ol style={LIST_STYLE}>
              <li>Open this site in Chrome or Edge.</li>
              <li>Click the install icon at the right of the address bar, or open the browser menu and choose Install Sva.</li>
              <li>Confirm. Sva opens in its own window.</li>
            </ol>
          </section>

          <section className="card glass" aria-labelledby="reminders-heading">
            <h2 id="reminders-heading" className="section-heading">
              Reminders
            </h2>
            <p>
              Web install cannot guarantee closed-app alarms. Reminders work while Sva is open. Android APK adds them later.
            </p>
          </section>
        </div>

        <div className="card glass">
          <StoragePersistenceCheck />
        </div>

        <div className="actions">
          <Link href="/" className="button button-glass">
            Back to Sva
          </Link>
        </div>
      </div>
    </>
  );
}
