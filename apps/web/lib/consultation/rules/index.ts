// On-device extraction (#315): the same rules as backend/app/providers/rules.py, run in
// the browser when the Sva server is unreachable. The output is a contract ExtractResponse
// (proposals only). Nothing here verifies, applies or stores anything.
import { ExtractRequest, ExtractResponse } from "@sva/contracts";
import type { z } from "zod";
import { extractMedication } from "./medication";

/** Validate the request with the contract, run the rules and validate the reply. Throws ZodError on an invalid request. */
export function extractLocal(request: unknown): z.infer<typeof ExtractResponse> {
  return ExtractResponse.parse(extractMedication(ExtractRequest.parse(request)));
}
