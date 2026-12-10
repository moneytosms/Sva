import type { Db } from "@sva/db";
import type { ServerEnv } from "../env";
import type { Logger } from "../log";
import { registerChannel } from "./channels";
import { createPushChannel } from "./push";
import { createWhatsappChannel, isWhatsappEnabled } from "./whatsapp";

// Optional channels register only when their env is complete; otherwise nothing is added.
export function registerOptionalChannels(d: { db: Db; env: ServerEnv; logger: Logger }): () => void {
  const offs: (() => void)[] = [];
  if (isWhatsappEnabled(d.env)) offs.push(registerChannel(createWhatsappChannel(d)));
  offs.push(registerChannel(createPushChannel(d)));
  return () => offs.forEach((f) => f());
}
