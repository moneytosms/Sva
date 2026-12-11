import { z } from "zod";
import { AnyUuid, IndianMobile, Instant, NonNegInt, cpText } from "./common";
import { BloodRequestStatus, BloodRequestSummary } from "./bloodRequests";
import { BloodComponentSchema, BloodGroupSchema, KeralaDistrictSchema } from "./donors";

// Requester detail view. Phones appear only for donors who accepted.
export const RequesterBloodRequestView = z.strictObject({
  id: AnyUuid,
  bloodGroup: BloodGroupSchema,
  component: BloodComponentSchema,
  units: z.number().int().min(1).max(6),
  hospital: cpText(2, 120),
  district: KeralaDistrictSchema,
  neededBy: Instant,
  status: BloodRequestStatus,
  expiresAt: Instant,
  createdAt: Instant,
  myRole: z.literal("requester"),
  counts: z.strictObject({ notified: NonNegInt, accepted: NonNegInt, declined: NonNegInt }),
  acceptedDonors: z.array(z.strictObject({ firstName: cpText(1, 80), phone: IndianMobile })),
});

// Requester gets the detail view; a matched donor gets the summary (contact only after accept).
export const BloodRequestDetailResponse = z.union([RequesterBloodRequestView, BloodRequestSummary]);

export const BloodRequestListResponse = z.strictObject({ requests: z.array(BloodRequestSummary) });

// Optional body of POST /blood-requests/:id/close; empty means "closed".
export const CloseBloodRequest = z.strictObject({ fulfilled: z.boolean().optional() });
