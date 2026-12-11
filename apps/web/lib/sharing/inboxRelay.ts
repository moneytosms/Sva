import { InboxRelayItem, ListInboxRelayResponse } from "@sva/contracts";
import { z } from "zod";
import { accountFetch } from "@/lib/account/client";
import type { InboxInput, InboxRepository } from "@/lib/db/inbox";
import type { Session, SessionManager } from "@/lib/session/session";
import type { LocaleCode } from "@/lib/i18n/types";

type Item = z.infer<typeof InboxRelayItem>;
type PullDeps = {
  list(signal: AbortSignal): Promise<Item[]>;
  store(profileId: string, item: InboxInput): Promise<boolean>;
  ack(id: string, signal: AbortSignal): Promise<boolean>;
  locale?: LocaleCode;
  signal?: AbortSignal;
};

export function inboxRelayDeps(inbox: InboxRepository, locale: LocaleCode, signal: AbortSignal): PullDeps {
  return {
    locale, signal,
    async list(signal) {
      const result = await accountFetch("/api/v1/inbox-relay", ListInboxRelayResponse, { signal });
      return result.ok ? result.data.items : [];
    },
    async store(profileId, item) {
      return (await inbox.add(profileId, item)).created;
    },
    async ack(id, signal) {
      return (await accountFetch(`/api/v1/inbox-relay/${encodeURIComponent(id)}`, z.undefined(), { method: "DELETE", signal })).ok;
    },
  };
}

export async function pullInboxRelay(manager: SessionManager, session: Session, deps: PullDeps): Promise<{ added: number }> {
  const signal = deps.signal ? AbortSignal.any([session.signal, deps.signal]) : session.signal;
  let added = 0;
  if (signal.aborted || !session.profileId || !manager.isCurrent(session)) return { added };
  const items = await deps.list(signal);
  for (const item of items) {
    if (signal.aborted || !manager.isCurrent(session)) break;
    try {
      const created = await manager.commit(session, (profileId) => deps.store(profileId, {
        source: "telegram", text: item.body, externalRef: item.id,
        processingPlace: item.kind === "voice_transcript" ? "local" : "device",
        locale: item.locale ?? deps.locale ?? "en-IN",
      }));
      if (signal.aborted || !manager.isCurrent(session)) break;
      if (created) added += 1;
      // A previous successful local commit is safe to acknowledge after a retried download.
      if (!await deps.ack(item.id, signal)) break;
    } catch {
      // Keep the remote row for retry if the local write or download acknowledgement fails.
      break;
    }
  }
  return { added };
}
