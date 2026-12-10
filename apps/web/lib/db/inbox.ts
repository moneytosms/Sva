import { Locale } from "@sva/contracts";
import { z } from "zod";
import { getDeviceId, newId, request, StampFields, stamp, transact } from "./idb";
import { isActive } from "./profiles";

export const InboxSource = z.enum(["voice_note", "file", "text", "telegram"]);
export const InboxStatus = z.enum(["received", "transcribing", "ready", "routed", "failed"]);
export const InboxRouteTarget = z.enum(["consultation", "symptom", "ayu"]);
export type InboxRouteTargetValue = z.infer<typeof InboxRouteTarget>;

export const MAX_INBOX_CHARS = 20_000;

// A transcript or pasted message waiting for the user's choice (F-VOX-7). It is a proposal:
// nothing here is a medicine, symptom or consultation until the user confirms a route.
// Audio is never a field of this record; only the text survives transcription.
export const InboxItem = z.strictObject({
  ...StampFields,
  id: z.uuid(),
  profileId: z.uuid(),
  source: InboxSource,
  status: InboxStatus,
  text: z.string().trim().min(1).max(MAX_INBOX_CHARS),
  locale: Locale,
  processingPlace: z.enum(["device", "local", "cloud"]),
  receivedAt: z.iso.datetime(),
  routedTo: InboxRouteTarget.nullable(),
  externalRef: z.string().min(1).max(200).nullable(),
});
export type InboxItem = z.infer<typeof InboxItem>;

export type InboxInput = Pick<InboxItem, "source" | "text" | "locale" | "processingPlace" | "externalRef">;

export class InboxRejected extends Error {
  constructor(readonly reason: "profile" | "invalid" | "not_found") {
    super(reason);
    this.name = "InboxRejected";
  }
}

export class InboxRepository {
  constructor(
    private readonly db: IDBDatabase,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(profileId: string): Promise<InboxItem[]> {
    const rows = await transact(this.db, ["inbox"], "readonly", (t) =>
      request(t.objectStore("inbox").index("profileId").getAll(profileId) as IDBRequest<unknown[]>),
    );
    return rows
      .flatMap((r) => {
        const p = InboxItem.safeParse(r);
        return p.success && p.data.profileId === profileId ? [p.data] : [];
      })
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt) || b.id.localeCompare(a.id));
  }

  async get(profileId: string, id: string): Promise<InboxItem | null> {
    const row = await transact(this.db, ["inbox"], "readonly", (t) => request(t.objectStore("inbox").get(id) as IDBRequest<unknown>));
    const p = InboxItem.safeParse(row);
    return p.success && p.data.profileId === profileId ? p.data : null;
  }

  // A repeated non-null externalRef (a Telegram relay retry) returns the stored item and writes nothing.
  async add(activeProfileId: string, input: InboxInput): Promise<{ item: InboxItem; created: boolean }> {
    return transact(this.db, ["meta", "inbox"], "readwrite", async (t) => {
      if (!(await isActive(t, activeProfileId))) throw new InboxRejected("profile");
      const store = t.objectStore("inbox");
      if (input.externalRef !== null) {
        const rows = (await request(store.index("profileId").getAll(activeProfileId))) as unknown[];
        for (const r of rows) {
          const p = InboxItem.safeParse(r);
          if (p.success && p.data.profileId === activeProfileId && p.data.externalRef === input.externalRef) return { item: p.data, created: false };
        }
      }
      const now = this.now();
      const row = InboxItem.safeParse({
        ...stamp(null, { now, deviceId: await getDeviceId(t) }),
        id: newId(now.getTime()),
        profileId: activeProfileId,
        source: input.source,
        status: "ready",
        text: input.text,
        locale: input.locale,
        processingPlace: input.processingPlace,
        receivedAt: now.toISOString(),
        routedTo: null,
        externalRef: input.externalRef,
      });
      if (!row.success) throw new InboxRejected("invalid");
      await request(store.add(row.data));
      return { item: row.data, created: true };
    });
  }

  private async owned(t: IDBTransaction, profileId: string, id: string): Promise<InboxItem> {
    if (!(await isActive(t, profileId))) throw new InboxRejected("profile");
    const p = InboxItem.safeParse(await request(t.objectStore("inbox").get(id)));
    if (!p.success || p.data.profileId !== profileId) throw new InboxRejected("not_found");
    return p.data;
  }

  // Only records where the user sent the item. The target flow still asks for its own confirmation.
  async markRouted(activeProfileId: string, id: string, target: InboxRouteTargetValue): Promise<InboxItem> {
    const to = InboxRouteTarget.parse(target);
    return transact(this.db, ["meta", "inbox"], "readwrite", async (t) => {
      const prev = await this.owned(t, activeProfileId, id);
      const next = InboxItem.parse({ ...prev, ...stamp(prev, { now: this.now(), deviceId: await getDeviceId(t) }), status: "routed", routedTo: to });
      await request(t.objectStore("inbox").put(next));
      return next;
    });
  }

  async remove(activeProfileId: string, id: string): Promise<void> {
    await transact(this.db, ["meta", "inbox"], "readwrite", async (t) => {
      await this.owned(t, activeProfileId, id);
      await request(t.objectStore("inbox").delete(id));
    });
  }
}
