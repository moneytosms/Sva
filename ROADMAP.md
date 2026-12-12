# Roadmap

What to do next, in order. Milestones and features: `SPEC.md` sections 3 and 4. Live status: GitHub milestones and issues (the source of truth for who is doing what). How to pick up a ticket: `AGENTS.md` section 2.

## How ordering works

- Each ticket's "Blocked by" links say when it can start. **Any unblocked ticket may be taken**, in any milestone; prefer the lowest milestone, then the lowest key.
- Milestones group features so each one ships complete. Unfinished features sit behind a flag, never as a broken screen.
- Waves below are computed from the dependency graph: everything in a wave can run in parallel once the earlier waves it depends on are merged.

## Right now: wave 0 (no blockers, 15 tickets)

| Ticket | Who fits | Why first |
| --- | --- | --- |
| M0-11 Provision Azure with the CLI runbook | Akshay (human) | Region and SKU policy is the biggest unknown; everything deploys here |
| M0-01 Remove Hugging Face and hosted-demo paths | any agent | Unblocks the static build and copy rewrite |
| M0-05 Full server schema (Drizzle) | any agent | Freezes the data model so server tickets run in parallel |
| M0-08 Freeze v1 API contracts | any agent | Lets UI and server work in parallel against one contract |
| M0-14 Sync-ready IndexedDB, all 1.0 stores | any agent | Freezes the local data model; avoids repeated DB version bumps |
| M0-15 i18n catalog system | any agent | Every UI ticket after it writes strings into catalogs |
| M1-03 Piper voices | backend agent | Independent; big quality win for the showcase |
| M1-04 Sentence-by-sentence speech | web agent | Independent; faster first word |
| M1-08 Animated Ayu states | design-minded agent | Independent; showcase delight |
| M1-21 DESIGN.md for 1.0 | lead or design agent | UI tickets from M1 on follow it |
| M3-01 OCR bake-off | research agent | Decides the OCR default |
| M4-02 Blood compatibility table | research agent | Needed by background matching |
| M4-08 Cited guide corpus | content agent | Feeds scam, scheme and Q&A features |
| M5-05 Gemma Indic eval | research agent | Decides whether on-device understanding ships |
| M6-01 Asset pipeline and icons | design-minded agent | Feeds manifest icons, landing, Blender |

## Waves after that

| Wave | Tickets |
| --- | --- |
| 1 | M0-02, M0-03, M0-06, M1-05, M1-06, M1-10, M1-11, M1-12, M1-13, M1-16, M1-19, M3-02, M3-04, M4-01, M4-09, M4-11, M4-12, M5-06, M6-02 |
| 2 | M0-04, M0-07, M0-16, M0-17, M1-18, M1-20, M2-06, M2-12, M3-03, M3-06, M3-07, M4-07, M6-03 |
| 3 | M0-09, M0-18, M1-01, M2-01, M2-16, M2-17, M3-05, M3-08, M4-03, M4-10, M5-01 |
| 4 | M0-10, M0-12, M1-02, M1-07, M2-02, M2-03, M2-04, M2-14, M4-04, M4-05, M5-02, M5-03, M5-07 |
| 5 | M0-13, M1-09, M1-15, M2-05, M2-08, M2-18 |
| 6 | M0-19, M1-14, M2-07, M2-09, M5-04, M6-07 |
| 7 | M1-17, M2-10, M2-11, M2-13 |
| 8 | M2-15, M4-06, M6-06 |
| 9 | M6-04, M6-05 |
| 10 | M6-08 |

Critical path to a deployed product: M0-01 -> M0-03 -> M0-04 -> M0-09 -> M0-10 -> M0-13 (plus M0-11 and M0-12 in parallel). Critical path to the full showcase story: M0-05 -> M0-06 -> M0-07 -> M2-01 -> M2-04 -> M2-05 and M2-06 -> M2-09 -> M2-10, joined by M2-13 -> M2-15 and M4-04 -> M4-06, ending at M6-04.

## M6 Ayu (M6-AYU)

Milestone 9 is the launch gate: full offline speech and consultation review, health-only voice and chat, emergency help, admin-managed providers, care-access integrations, Telegram, native quick access and the comparative evaluation. #270 is the epic and #407 to #410 are its trackers. Waves come only from the GitHub blocked-by links: a ticket with no blockers is wave 1, otherwise one more than its latest blocker. The table lists all 141 issues in the milestone, checked on 2026-12-13.

The historical keys M6-01 to M6-09 are Launch keys and keep the meaning they have in the waves above; nothing renames them. #101 is the M7 Launch tracker. M8 is future scope.

| Key | Issue | Blocked by | Earliest wave | Human or agent |
| --- | --- | --- | --- | --- |
| M6-AYU (epic) | #270 | none | 1 | agent |
| M6-AYU (track) | #407 | none | 1 | agent |
| M6-AYU (track) | #408 | none | 1 | agent |
| M6-AYU (track) | #409 | none | 1 | agent |
| M6-AYU (track) | #410 | none | 1 | agent |
| M6-AYU-01 | #271 | none | 1 | agent |
| M6-AYU-02a | #272 | none | 1 | agent |
| M6-AYU-03a | #274 | none | 1 | agent |
| M6-AYU-04a | #278 | none | 1 | agent |
| M6-AYU-05a | #281 | none | 1 | agent |
| M6-AYU-06a | #284 | none | 1 | agent |
| M6-AYU-08a | #288 | none | 1 | agent |
| M6-AYU-08c | #290 | none | 1 | agent |
| M6-AYU-11a | #298 | none | 1 | agent |
| M6-AYU-12a | #304 | none | 1 | agent |
| M6-AYU-15a | #312 | none | 1 | agent |
| M6-AYU-15b | #313 | none | 1 | agent |
| M6-AYU-16a | #318 | none | 1 | agent |
| M6-AYU-16b | #319 | none | 1 | agent |
| M6-AYU-17a | #322 | none | 1 | agent |
| M6-AYU-19a | #326 | none | 1 | agent |
| M6-AYU-20a | #329 | none | 1 | agent |
| M6-AYU-21a | #332 | none | 1 | agent |
| M6-AYU-22a | #334 | none | 1 | agent |
| M6-AYU-23a | #336 | none | 1 | agent |
| M6-AYU-25a | #340 | none | 1 | agent |
| M6-AYU-27a | #344 | none | 1 | agent |
| M6-AYU-27b | #345 | none | 1 | agent |
| M6-AYU-28a | #349 | none | 1 | agent |
| M6-AYU-28b | #350 | none | 1 | agent |
| M6-AYU-28c | #351 | none | 1 | agent |
| M6-AYU-28d | #352 | none | 1 | agent |
| M6-AYU-28e | #353 | none | 1 | agent |
| M6-AYU-39a | #384 | none | 1 | agent |
| M6-AYU-39b | #385 | none | 1 | agent |
| M6-AYU-40a | #389 | none | 1 | agent |
| M6-AYU-43c | #399 | none | 1 | agent |
| M6-AYU-02h | #273 | M6-AYU-02a | 2 | human |
| M6-AYU-03b | #275 | M6-AYU-03a | 2 | agent |
| M6-AYU-04b | #279 | M6-AYU-04a | 2 | agent |
| M6-AYU-04c | #280 | M6-AYU-04a | 2 | agent |
| M6-AYU-05b | #282 | M6-AYU-05a | 2 | agent |
| M6-AYU-08b | #289 | M6-AYU-08a, M6-AYU-01 | 2 | agent |
| M6-AYU-12b | #305 | M6-AYU-12a | 2 | agent |
| M6-AYU-14a | #309 | M6-AYU-08c | 2 | agent |
| M6-AYU-15c | #314 | M6-AYU-15a, M6-AYU-15b | 2 | agent |
| M6-AYU-25b | #341 | M6-AYU-25a | 2 | agent |
| M6-AYU-26h | #343 | M6-AYU-25a | 2 | human |
| M6-AYU-28f | #354 | M6-AYU-28a, M6-AYU-28b, M6-AYU-28d, M6-AYU-28e | 2 | agent |
| M6-AYU-28h | #356 | M6-AYU-28c, M6-AYU-27a | 2 | agent |
| M6-AYU-38a | #382 | M6-AYU-28a | 2 | agent |
| M6-AYU-39c | #386 | M6-AYU-39a | 2 | agent |
| M6-AYU-43a | #397 | M6-AYU-39a, M6-AYU-40a | 2 | agent |
| M6-AYU-44a | #401 | M6-AYU-02a | 2 | agent |
| M6-AYU-45a | #403 | M6-AYU-01 | 2 | agent |
| M6-AYU-46a | #405 | M6-AYU-01 | 2 | agent |
| M6-AYU-03c | #276 | M6-AYU-03b | 3 | agent |
| M6-AYU-05c | #283 | M6-AYU-01, M6-AYU-05b | 3 | agent |
| M6-AYU-07a | #286 | M6-AYU-05b | 3 | agent |
| M6-AYU-08h | #291 | M6-AYU-08a, M6-AYU-02h | 3 | human |
| M6-AYU-09a | #292 | M6-AYU-08b | 3 | agent |
| M6-AYU-09b | #293 | M6-AYU-08b | 3 | agent |
| M6-AYU-11b | #299 | M6-AYU-08b, M6-AYU-08c, M6-AYU-11a | 3 | agent |
| M6-AYU-12c | #306 | M6-AYU-12b | 3 | agent |
| M6-AYU-13a | #307 | M6-AYU-12b | 3 | agent |
| M6-AYU-14b | #310 | M6-AYU-14a, M6-AYU-12b | 3 | agent |
| M6-AYU-15d | #315 | M6-AYU-15a, M6-AYU-15b, M6-AYU-15c | 3 | agent |
| M6-AYU-19b | #327 | M6-AYU-04b, M6-AYU-05b, M6-AYU-19a | 3 | agent |
| M6-AYU-25h | #342 | M6-AYU-25b | 3 | human |
| M6-AYU-28i | #357 | M6-AYU-28h | 3 | agent |
| M6-AYU-39d | #387 | M6-AYU-39b, M6-AYU-39c | 3 | agent |
| M6-AYU-39e | #388 | M6-AYU-39c, M6-AYU-04b | 3 | agent |
| M6-AYU-41a | #392 | M6-AYU-39c | 3 | agent |
| M6-AYU-42a | #394 | M6-AYU-39c | 3 | agent |
| M6-AYU-42b | #395 | M6-AYU-39c | 3 | agent |
| M6-AYU-03d | #277 | M6-AYU-01, M6-AYU-03c | 4 | agent |
| M6-AYU-06b | #285 | M6-AYU-05b, M6-AYU-06a, M6-AYU-03c | 4 | agent |
| M6-AYU-07h | #287 | M6-AYU-07a | 4 | human |
| M6-AYU-09c | #294 | M6-AYU-08c, M6-AYU-09a | 4 | agent |
| M6-AYU-11c | #300 | M6-AYU-11a, M6-AYU-11b | 4 | agent |
| M6-AYU-13b | #308 | M6-AYU-13a, M6-AYU-12c | 4 | agent |
| M6-AYU-15e | #316 | M6-AYU-15d, M6-AYU-03c | 4 | agent |
| M6-AYU-15f | #317 | M6-AYU-15d, M6-AYU-02a | 4 | agent |
| M6-AYU-19c | #328 | M6-AYU-19b, M6-AYU-20a, M6-AYU-21a, M6-AYU-22a, M6-AYU-23a | 4 | agent |
| M6-AYU-24a | #338 | M6-AYU-05a, M6-AYU-05b, M6-AYU-05c | 4 | agent |
| M6-AYU-28g | #355 | M6-AYU-28f, M6-AYU-28i | 4 | agent |
| M6-AYU-29a | #360 | M6-AYU-28i, M6-AYU-02a | 4 | agent |
| M6-AYU-30a | #362 | M6-AYU-28i, M6-AYU-04a, M6-AYU-04b, M6-AYU-04c | 4 | agent |
| M6-AYU-32 | #367 | M6-AYU-28i | 4 | agent |
| M6-AYU-33a | #369 | M6-AYU-28i | 4 | agent |
| M6-AYU-33b | #370 | M6-AYU-28i | 4 | agent |
| M6-AYU-34 | #373 | M6-AYU-28i | 4 | agent |
| M6-AYU-35 | #375 | M6-AYU-28i | 4 | agent |
| M6-AYU-37a | #379 | M6-AYU-28h, M6-AYU-28c, M6-AYU-28i | 4 | agent |
| M6-AYU-40b | #390 | M6-AYU-40a, M6-AYU-39d, M6-AYU-27b | 4 | agent |
| M6-AYU-41h | #393 | M6-AYU-41a, M6-AYU-39d | 4 | human |
| M6-AYU-42h | #396 | M6-AYU-42a, M6-AYU-42b, M6-AYU-39d | 4 | human |
| M6-AYU-10a | #296 | M6-AYU-08b, M6-AYU-09c | 5 | human |
| M6-AYU-11d | #301 | M6-AYU-08c, M6-AYU-09c, M6-AYU-11b, M6-AYU-03a | 5 | agent |
| M6-AYU-16c | #320 | M6-AYU-16a, M6-AYU-16b, M6-AYU-15e, M6-AYU-13b | 5 | agent |
| M6-AYU-20b | #330 | M6-AYU-19c | 5 | agent |
| M6-AYU-20c | #331 | M6-AYU-19c | 5 | agent |
| M6-AYU-21b | #333 | M6-AYU-19c | 5 | agent |
| M6-AYU-22b | #335 | M6-AYU-19c | 5 | agent |
| M6-AYU-23b | #337 | M6-AYU-19c, M6-AYU-03a | 5 | agent |
| M6-AYU-24b | #339 | M6-AYU-24a, M6-AYU-04a, M6-AYU-04b, M6-AYU-04c | 5 | agent |
| M6-AYU-27c | #346 | M6-AYU-27a, M6-AYU-27b, M6-AYU-03c, M6-AYU-19c | 5 | agent |
| M6-AYU-28j | #358 | M6-AYU-28f, M6-AYU-28g | 5 | agent |
| M6-AYU-28k | #359 | M6-AYU-28g | 5 | human |
| M6-AYU-31a | #365 | M6-AYU-30a, M6-AYU-15a, M6-AYU-15b, M6-AYU-15c, M6-AYU-15d, M6-AYU-15e, M6-AYU-15f | 5 | agent |
| M6-AYU-40h | #391 | M6-AYU-40b | 5 | human |
| M6-AYU-43b | #398 | M6-AYU-43a, M6-AYU-39c, M6-AYU-40b | 5 | agent |
| M6-AYU-11e | #302 | M6-AYU-11d, M6-AYU-03b, M6-AYU-19b, M6-AYU-05b, M6-AYU-27c, M6-AYU-19c | 6 | agent |
| M6-AYU-14c | #311 | M6-AYU-14b, M6-AYU-12c, M6-AYU-13a, M6-AYU-11d | 6 | agent |
| M6-AYU-17b | #323 | M6-AYU-17a, M6-AYU-16c | 6 | agent |
| M6-AYU-18a | #324 | M6-AYU-16c, M6-AYU-13b, M6-AYU-03c, M6-AYU-05b, M6-AYU-05c | 6 | agent |
| M6-AYU-27d | #347 | M6-AYU-27c | 6 | agent |
| M6-AYU-27e | #348 | M6-AYU-27c | 6 | agent |
| M6-AYU-29h | #361 | M6-AYU-29a, M6-AYU-28k | 6 | human |
| M6-AYU-30b | #363 | M6-AYU-30a, M6-AYU-27c | 6 | agent |
| M6-AYU-32h | #368 | M6-AYU-32, M6-AYU-28k | 6 | human |
| M6-AYU-33bh | #371 | M6-AYU-33b, M6-AYU-28k | 6 | human |
| M6-AYU-33h | #372 | M6-AYU-33a, M6-AYU-28k | 6 | human |
| M6-AYU-34h | #374 | M6-AYU-34, M6-AYU-28k | 6 | human |
| M6-AYU-35h | #376 | M6-AYU-35, M6-AYU-28k | 6 | human |
| M6-AYU-36 | #377 | M6-AYU-28i, M6-AYU-31a | 6 | agent |
| M6-AYU-37h | #381 | M6-AYU-37a, M6-AYU-28k | 6 | human |
| M6-AYU-38b | #383 | M6-AYU-38a, M6-AYU-24b, M6-AYU-27c | 6 | agent |
| M6-AYU-43h | #400 | M6-AYU-43b, M6-AYU-40h | 6 | human |
| M6-AYU-09h | #295 | M6-AYU-09a, M6-AYU-09b, M6-AYU-09c, M6-AYU-11e | 7 | human |
| M6-AYU-10h | #297 | M6-AYU-10a, M6-AYU-11e | 7 | human |
| M6-AYU-11h | #303 | M6-AYU-11c, M6-AYU-11e | 7 | human |
| M6-AYU-16d | #321 | M6-AYU-16c, M6-AYU-14c, M6-AYU-17b | 7 | agent |
| M6-AYU-30c | #364 | M6-AYU-30b, M6-AYU-27d, M6-AYU-19a, M6-AYU-19b, M6-AYU-19c, M6-AYU-11e | 7 | agent |
| M6-AYU-36h | #378 | M6-AYU-36, M6-AYU-28k | 7 | human |
| M6-AYU-45h | #404 | M6-AYU-45a, M6-AYU-06a, M6-AYU-06b, M6-AYU-17a, M6-AYU-17b, M6-AYU-20a, M6-AYU-20b, M6-AYU-20c, M6-AYU-21a, M6-AYU-21b, M6-AYU-22a, M6-AYU-22b, M6-AYU-23a, M6-AYU-23b, M6-AYU-25h, M6-AYU-26h, M6-AYU-38b, M6-AYU-40h, M6-AYU-41h, M6-AYU-42h, M6-AYU-43h, M5-10 (#266) | 7 | human |
| M6-AYU-18h | #325 | M6-AYU-18a, M6-AYU-09h, M6-AYU-10h, M6-AYU-11h, M6-AYU-14c, M6-AYU-16d, M6-AYU-17b, M6-AYU-02h | 8 | human |
| M6-AYU-31b | #366 | M6-AYU-31a, M6-AYU-27d, M6-AYU-16c, M6-AYU-30c | 8 | agent |
| M6-AYU-37b | #380 | M6-AYU-37a, M6-AYU-27d, M6-AYU-14a, M6-AYU-14b, M6-AYU-14c, M6-AYU-31b | 9 | agent |
| M6-AYU-44h | #402 | M6-AYU-44a, M6-AYU-02h, M6-AYU-18a, M6-AYU-18h, M6-AYU-29h, M6-AYU-31b, M6-AYU-32h, M6-AYU-33h, M6-AYU-33bh, M6-AYU-34h, M6-AYU-35h, M6-AYU-36h, M6-AYU-37h | 9 | human |
| M6-AYU-46h | #406 | M6-AYU-46a, M6-AYU-01, M6-AYU-07a, M6-AYU-07h, M6-AYU-44h, M6-AYU-45h | 10 | human |

## Suggested lanes for four people (not reserved; any unblocked ticket is fair game)

- **Lead (@moneytosms):** review and merge continuously (the bottleneck at this scale), M1-21, M5-04, M6-08, approvals for deploy and releases, and M0-15/M0-14 if free.
- **Akshay (@Alchemist-10):** M0-11 now, then M0-04, M0-09, M0-12, M0-10, M0-13, M6-07; approves anything touching production.
- **@nidheerakesh:** server lane (M0-05, M0-06, M0-07, M2-01, M2-04, M2-06), and M1-17 native review when catalogs land.
- **Fourth contributor (and any free agent):** web lane (M0-01, M0-03, M1-04, M1-01, M1-10, M2-12, M2-13). Akshay also knows the consultation and voice code he merged, so web tickets suit him when the deploy lane is idle.

Research and content tickets (M3-01, M4-02, M4-08, M5-05) suit cheaper models; schema, auth and safety-critical tickets (M0-05, M0-07, M0-14, M2-01, M3-05, M4-04) deserve the strongest model available.

## Showcase-day minimum (if time runs short)

Ship in this priority, cutting from the bottom: M0 complete and deployed; the guided first run and premium polish on the screens in the story (M1-22, M1-23); M1 voice smoothness (M1-01, M1-02, M1-03, M1-04, M1-07, M1-08, M1-09) and Malayalam UI for the screens in the story; M2 status pill, Telegram nudges, emergency card v2 and SOS; M4 blood request with matching; M6-04 showcase seed and script; M6-03 landing. Documents (M3), native APK alarms (M5) and on-device models come next, and the story in `SPEC.md` section 1.5 still works without them (show the prescription photo as a document only).

## Next steps for the lead after this plan merges

1. Review and merge the planning PR (SPEC, AGENTS, ADRs, research, this roadmap).
2. Confirm the domain name and send it to Akshay (@Alchemist-10).
3. Ask each teammate to run their agent on wave-0 tickets using `AGENTS.md` section 2.
4. Review PRs at least twice a day; merging is what unblocks the next wave.
5. After M0-13, run the pre-showcase checklist in `docs/deploy/azure.md` once as a dry run.
