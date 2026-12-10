import { z } from "zod";
import { AnyUuid, LocalDate } from "./common";
import { DonorProfileResponse } from "./donors";

// Self-reported donations; the date is date-only (Asia/Kolkata), never an instant.
export const LogDonationRequest = z.strictObject({ date: LocalDate });

export const DonationLogEntry = z.strictObject({ id: AnyUuid, date: LocalDate });

export const GetDonorResponse = z.strictObject({
  profile: DonorProfileResponse,
  nextEligibleDate: LocalDate.nullable(),
  donations: z.array(DonationLogEntry),
});
