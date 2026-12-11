export const en = {
  "ocrExternal.try": "Try Azure reading (external)",
  "ocrExternal.title": "Read with Microsoft Azure",
  "ocrExternal.disclosure": "Your photo will be sent to Microsoft Azure for external processing. Sva does not keep a copy on its server.",
  "ocrExternal.limits": "Maximum file size: {size} MB. Up to {pages} pages can be read.",
  "ocrExternal.consent": "I agree to send this photo to Microsoft Azure for this reading.",
  "ocrExternal.send": "Send and read text",
  "ocrExternal.cancel": "Cancel",
  "ocrExternal.reading": "Sending and reading the photo…",
  "ocrExternal.limit": "The monthly reading limit has been reached. Try again later.",
  "ocrExternal.size": "This file is too large for external reading. Try a smaller file.",
  "ocrExternal.unavailable": "External reading is unavailable right now. Try again later.",
  "ocrExternal.error": "Could not read this photo. Please try again.",
  "ocrExternal.provider": "External provider: Microsoft Azure",
  "ocrExternal.pagesTruncated": "Only some pages were read. Check the full document.",
  "ocrExternal.linesTruncated": "Only some lines were read. Check the full document.",
} as const;

export type K = keyof typeof en;
