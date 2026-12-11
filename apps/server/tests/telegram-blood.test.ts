import { describe, expect, it, vi } from "vitest";
import { buildBloodTelegram, handleBloodCallback, sendBloodRequestTelegram, type BloodCallbackDeps } from "../src/telegram/blood";

const requestId = "7dfdb9d4-90f0-4f88-8d11-541f1e5d96b0";
const params = { requestId, group: "O+", component: "whole blood", district: "ernakulam", units: 2 };
const secret = "synthetic-test-callback-key";
const chat = "12345";

function build() {
  const message = buildBloodTelegram(params, "en", chat, secret);
  if (!message) throw new Error("fixture message was rejected");
  return message;
}

function fixture() {
  const send = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
  const identity = { id: "account", email: "test@example.test", name: "Donor", role: "user" as const, locale: "en-IN", timezone: null };
  const deps = {
    actor: vi.fn(async () => identity as typeof identity | null),
    update: vi.fn(async () => ({ outcome: "accepted" as const, contact: { name: "Meera", phone: "+91 90000 00000" } })),
    reply: send,
  } satisfies BloodCallbackDeps;
  return { deps, send };
}

describe("blood request Telegram notification", () => {
  it("delivers only the request fields allowed before acceptance", async () => {
    const send = vi.fn(async () => ({ ok: true as const }));
    expect((await sendBloodRequestTelegram(send, { ...params, hospital: "Private hospital", phone: "+91 90000 00000" }, "en", chat, secret)).ok).toBe(true);
    expect(send).toHaveBeenCalledOnce();
    const data = build();
    expect(data.text).toMatch(/O\+.*2.*ernakulam/is);
    expect(data.text).toContain("Never pay for blood");
    expect(data.text).not.toContain("Private hospital");
    expect(data.text).not.toContain("+91");
    expect(data.buttons[0]).toHaveLength(2);
    for (const button of data.buttons[0]!) {
      expect("callback_data" in button && Buffer.byteLength(button.callback_data)).toBeLessThanOrEqual(64);
    }
  });

  it("binds the callback to the intended Telegram sender and rejects a tampered token", async () => {
    const { deps } = fixture();
    const data = build().buttons[0]![0]!;
    if (!("callback_data" in data)) throw new Error("expected a callback");
    await handleBloodCallback(deps, { data: data.callback_data, chatId: "45678", fromId: "45678", secret });
    await handleBloodCallback(deps, { data: data.callback_data.replace(":a:", ":d:"), chatId: chat, fromId: chat, secret });
    expect(deps.actor).not.toHaveBeenCalled();
    expect(deps.update).not.toHaveBeenCalled();
  });

  it("ignores an unlinked account and only reveals the requester contact after accept", async () => {
    const { deps, send } = fixture();
    const data = build().buttons[0]![0]!;
    if (!("callback_data" in data)) throw new Error("expected a callback");
    const input = { data: data.callback_data, chatId: chat, fromId: chat, secret };
    deps.actor.mockResolvedValueOnce(null);
    await handleBloodCallback(deps, input);
    expect(send).not.toHaveBeenCalled();
    expect(deps.update).not.toHaveBeenCalled();
    await handleBloodCallback(deps, input);
    expect(deps.update).toHaveBeenCalledWith(expect.objectContaining({ id: "account" }), requestId, "accepted");
    expect(send.mock.calls[0]?.[0]).toContain("Meera");
  });
});
