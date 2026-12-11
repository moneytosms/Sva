import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { createT } from "../lib/i18n/t";
import { TelegramViewBody, type TelegramViewProps } from "../components/settings/TelegramSection";

vi.mock("@/lib/i18n/context", () => ({ useT: () => createT("en-IN") }));

const base: TelegramViewProps = {
  view: "unlinked",
  linkedAt: null,
  deepLink: null,
  busy: false,
  notice: null,
  onConnect: () => {},
  onCheck: () => {},
  onDisconnect: () => {},
};

const html = (p: Partial<TelegramViewProps>) => renderToStaticMarkup(createElement(TelegramViewBody, { ...base, ...p }));

describe("telegram settings section", () => {
  it("asks for sign-in when signed out and shows the server notice when unconfigured", () => {
    expect(html({ view: "signedOut" })).toContain("Sign in to connect Telegram.");
    const off = html({ view: "notConfigured" });
    expect(off).toContain("Telegram is not set up on this server yet.");
    expect(off).not.toContain("Connect Telegram");
  });

  it("discloses that Telegram is not end-to-end encrypted before a link is made", () => {
    const out = html({ view: "unlinked" });
    expect(out).toContain("not end-to-end encrypted");
    expect(out).toContain("never your full records");
    const connect = out.indexOf("Connect Telegram");
    expect(connect).toBeGreaterThan(out.indexOf("not end-to-end encrypted"));
  });

  it("opens the deep link in a new tab with noopener", () => {
    const out = html({ view: "unlinked", deepLink: "https://t.me/SvaBotTest?start=abcdefghijklmnopqrstuv" });
    expect(out).toContain('href="https://t.me/SvaBotTest?start=abcdefghijklmnopqrstuv"');
    expect(out).toContain('target="_blank"');
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).toContain("Check again");
  });

  it("shows the connection date and a disconnect action when linked", () => {
    const out = html({ view: "linked", linkedAt: "2026-12-11T09:00:00.000Z" });
    expect(out).toContain("Telegram is connected.");
    expect(out).toContain("Connected on");
    expect(out).toContain("Disconnect Telegram");
  });

  it("announces a state change politely and never promises delivery or encryption", () => {
    const out = html({ view: "unlinked", notice: "telegram.disconnected" });
    expect(out).toContain('aria-live="polite"');
    expect(out).toContain("Telegram is disconnected.");
    expect(out).not.toMatch(/encrypted and safe|guaranteed|always arrives/i);
  });

  it("shows a retry line when the request failed", () => {
    expect(html({ view: "failed" })).toContain("That did not work. Try again.");
  });
});
