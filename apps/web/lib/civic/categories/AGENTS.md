# Place category modules

Purpose: one module per place category, so categories can be added in parallel without editing one shared file.

- Each module owns one JSON file in `content/places/` and parses it with `PlacesDataset` through `parseCategoryPlaces` (`types.ts`), which throws if a place's category is not listed by its module.
- `registry.ts` lists `CATEGORY_MODULES`; `lib/civic/places.ts` builds `PLACES` from it. Add a category by adding a module, its data file and a registry entry.
- Evidence fields (`Claim`, `Accessibility`, `Accreditation`, `Cleanliness`) are optional on `Place`; absent means unknown. Never write a yes or no without `sourceUrl` and `checked`.
- Tests: `npx vitest run tests/civic-places.test.ts tests/civic-categories.test.ts` (run from `apps/web`).
