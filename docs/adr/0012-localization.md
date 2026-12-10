---
status: accepted
date: 2026-12-10
---

# Typed message catalogs per feature, chosen language stored per profile

Every user-visible string moves into typed TypeScript catalogs (`apps/web/lib/i18n/messages/<feature>.ts`, one object per locale: `en`, `ml`, `hi`) with a small `t()` built on `Intl` (plural rules, dates, numbers). One file per feature lets parallel tickets add strings without merge conflicts. The interface language is chosen at onboarding, stored on the profile and changeable in Settings; Ayu's spoken language follows it. Machine-drafted strings (build-time Sarvam Translate or an LLM) ship marked `reviewed: false` until a fluent reviewer approves them; medicine names and source text are never translated.

## Considered options

- **next-intl or i18next**: rejected; routing-based locale handling does not fit a static export with per-profile language, and the app needs only three locales.

## Amendment 2026-12-11: locale files split for bundle size

Keeping en, ml and hi in one module per feature put all three languages (about 590 KB raw, 118 KB gzipped, about 30 % of first-load JavaScript) into every page, because the bundler cannot drop part of a module. Strings now live in `messages/en/<feature>.ts`, `messages/ml/<feature>.ts` and `messages/hi/<feature>.ts`; `messages/<feature>.ts` still exports the typed `{ en, ml, hi }` catalog that `check-i18n` and tests read. The app bundles English and loads Malayalam or Hindi on first use (English shows meanwhile; the service worker keeps the loaded chunk for offline use). Parallel tickets still avoid conflicts: one file per feature per locale.

