# Optional collection library — 31 December 2026

This increment is based on PR2 commit `538a8b7b1a212ab7d2639d940af0f420031091cb`. It adds a curated directory separate from the collector's saved albums. It does not deploy to the family installation or publish new albums automatically.

## Behaviour

The directory opens from the main page and My Albums. A collector can browse, search, filter and inspect sources without writing an album, quantity, reservation or photograph. The existing two built-ins offer Open album. A new catalogue can offer Add to my albums only when a complete definition, exact edition and checklist are present and pass the existing importer. That action opens its existing review; explicit confirmation is the only installation path.

The existing transactional installer remains authoritative for duplicate revisions, compatible updates, stale reviews, conflicts, recovery and failed writes. Editorial release dates/statuses are separate from catalogue revision and swap identity. A corrected announcement date alone does not require a new catalogue revision.

The new directory and its review text support PT/EN. The main album is still Portuguese. Imported image URLs remain metadata; the current app does not display generic imported images.

## Current curated snapshot

| Entry | Readiness | Action |
|---|---|---|
| Ídolos 2026–27 | Existing built-in, 314 codes | Open existing album |
| Mundial 2026 | Existing built-in, 980 codes | Open existing album |
| Panini FIFA 365 Official Sticker Collection 2027 | Officially marketed; exact edition and full checklist pending | Read details/source |
| Panini FIFA 365 Adrenalyn XL 2027 | Officially available; full checklist and edition pending | Read details/source |
| Topps The Red Devils Manchester United 2026/27 | Official indexed announcement for 27 January 2027; subject to change; checklist pending | Read details/source |

There are **zero new installable catalogues** in this snapshot. Do not derive printed codes from a total. Panini's official sticker listing states 586; the saved Cromos entry states 496, with the edition/scope difference unresolved. Neither an English page nor a UK store establishes an exclusive UK edition. Packs, tins and multipacks do not create separate albums.

The snapshot is embedded in this app version. The existing release watch can prepare reviewed additions; it does not automatically publish them. A future published feed/editorial queue needs its own compatible schema, publication gate and correction process. No live global-catalogue or instant-release availability claim is made.

Official sources are retained per card in `src/dados/biblioteca.json`, including retrieval limitations and unknown fields. Existing photograph assets and their mapping belong to a separate private workflow; this public source does not contain them.

## Shared-list follow-ups

This increment also resolves PR2 follow-ups N2/N3. Recognised decorated headings in a correctly marked list retain their codes. Unconfirmed-availability wording is interpreted as status, not an imported code. Unreadable promises suppress list QR generation, clear prior displays and invalidate asynchronous draws that could otherwise restore stale availability. Valid list, receipt and link formats remain unchanged.

## Verification

Public generated index SHA256: `cf36c48c925c085d07c1d8c84f588eded4c74210fe59e3c546f1b2ce6d0cc792`.

- Reproducible build and 12 service-worker checks passed.
- All 123 existing Node regressions passed.
- All 147 Community/completion/library feature checks passed: the previous 104, plus 19 directory-model, 14 actual UI/importer-integration and 10 sharing-status groups.
- All 39 browser test files parse. Original journeys 01–38 remain byte-identical to PR2; test02 remains `131c9fa787dfda91a9565cae7b7689a4f124ca7cc47808b35e0b9e02f109fdd6`.
- New journey39 uses the real five-entry seed and invented existing holdings. It checks both entry points, PT/EN, filters, source/details, absence of Add for pending entries, unchanged raw saved records, focus, mobile width and built-in opening.

At preparation time the local automated browser executable is unavailable. Journey39 is awaiting an independent run at the new exact commit; this document does not claim that result in advance. Node tests exercise the actual ready-catalogue installer with invented exact-code definitions, without presenting those examples as real publisher collections.

Physical Android/iPhone, photo-reader fixture, final full public/sharing suites and offline upgrade remain production gates. Main and existing family deployments are outside this draft change. Capacity for millions of users has not been demonstrated or load-tested.
