// "SOS" typed or spoken in Ayu only offers the SOS button; it never starts an alert. Not `isUrgent`: that is a
// substring match, and "sos" sits inside ordinary words. Here the word must stand alone (Latin, Malayalam, Devanagari).
const WORD = String.raw`(?<![\p{L}\p{M}\p{N}])(?:sos|s\.o\.s\.?|s o s|എസ്[\s.]*[ഒഓ][\s.]*എസ്|एस[\s.]*ओ[\s.]*एस)(?![\p{L}\p{M}\p{N}])`;
const SOS = new RegExp(WORD, "iu");

export const isSosCommand = (text: string): boolean => SOS.test(text.normalize("NFC"));
