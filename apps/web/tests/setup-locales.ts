import { loadLocale } from "@/lib/i18n/locales";

// The app loads ml/hi on demand; tests render those locales synchronously, so load both up front.
await Promise.all([loadLocale("ml"), loadLocale("hi")]);
