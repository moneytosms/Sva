import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const lowerId = z.string().regex(/^[a-z0-9][a-z0-9_-]*$/);

export const TOPICS = ["scam", "report", "scheme", "blood", "health_id", "telehealth"] as const;

export const SITUATION_TAGS = [
  "otp_or_pin",
  "scheme_or_refund_fee",
  "blood_payment",
  "medicine_delivery_payment",
  "impersonation_kyc",
  "link_or_app",
  "threat_or_urgency",
] as const;

export const GuideSource = z.strictObject({
  id: lowerId,
  title: z.string().min(1),
  publisher: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  accessed: date,
  kind: z.enum(["primary", "secondary"]),
});

export const GuideBlock = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+\.[a-z0-9_-]+\.[0-9]+$/),
  text: z.string().min(20).max(600),
  sourceIds: z.array(lowerId).min(1),
  caveat: z.string().min(1).nullable(),
  tags: z.array(lowerId),
});

export const GuideSection = z.strictObject({
  id: lowerId,
  heading: z.string().min(1),
  blocks: z.array(GuideBlock).min(1),
});

export const Guide = z.strictObject({
  schema: z.literal(1),
  id: z.string().regex(/^[a-z0-9-]+$/),
  topic: z.enum(TOPICS),
  title: z.string().min(1),
  summary: z.string().min(1).max(300),
  lastVerified: date,
  sources: z.array(GuideSource).min(1),
  sections: z.array(GuideSection).min(1),
});

export type GuideSource = z.infer<typeof GuideSource>;
export type GuideBlock = z.infer<typeof GuideBlock>;
export type GuideSection = z.infer<typeof GuideSection>;
export type Guide = z.infer<typeof Guide>;
export type GuideTopic = Guide["topic"];
