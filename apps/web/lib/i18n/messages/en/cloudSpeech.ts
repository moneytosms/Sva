export const en = {
  "cloudSpeech.title": "Cloud speech ({provider})",
  "cloudSpeech.provider.sarvam": "Sarvam AI",
  "cloudSpeech.provider.azure": "Microsoft Azure Speech",
  "cloudSpeech.place": "Processing place: {provider}, outside the Sva server. Sva's server only passes your request on and does not store it.",
  "cloudSpeech.record.title": "Use {provider} for transcription",
  "cloudSpeech.record.body": "Sends your recorded audio to {provider} for transcription. Better Malayalam and Hindi recognition. Off by default and turns off again when you reload. If {provider} fails, local speech is used and the transcript says so.",
  "cloudSpeech.play.title": "Natural playback with {provider}",
  "cloudSpeech.play.body": "Sends the text Ayu speaks to {provider} to generate the voice. Needs internet. Off by default and turns off again when you reload. If {provider} fails, local speech is used and the voice label says so.",
  "cloudSpeech.key.label": "Your Sarvam API key (optional)",
  "cloudSpeech.key.clear": "Clear",
  "cloudSpeech.key.note": "Kept only in this tab's memory. Sent with each cloud request to Sva's server, which passes it to Sarvam and never stores it. Without it, the server's key is used if it has one.",
  "cloudSpeech.key.error": "Use up to {max} plain ASCII characters, without line breaks.",
} as const;

export type K = keyof typeof en;
