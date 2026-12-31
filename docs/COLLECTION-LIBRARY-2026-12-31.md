# Optional collection library — 31 December 2026

This increment is based on PR2 commit `538a8b7b1a212ab7d2639d940af0f420031091cb`. It adds a curated directory separate from the collector's saved albums. It does not deploy to any private installation or publish new albums automatically.

## Behaviour

The directory opens from the main page and My Albums. A collector can browse, search, filter and inspect sources without writing an album, quantity, reservation or photograph. The existing two built-ins offer Open album. A new catalogue can offer Add to my albums only when a complete definition, exact edition and checklist are present and pass the existing importer. That action opens its existing review; explicit confirmation is the only installation path.

The existing transactional installer remains authoritative for duplicate revisions, compatible updates, stale reviews, conflicts, recovery and failed writes. Editorial release dates/statuses are separate from catalogue revision and swap identity. A corrected announcement date alone does not require a new catalogue revision.

The new directory and its review text support PT/EN. Since the next increment, so does the whole app. Imported image URLs remain metadata; the current app does not display generic imported images.

## Current curated snapshot

| Entry | Readiness | Action |
|---|---|---|
| Ídolos 2026–27 | Existing built-in, 314 codes | Open existing album |
| Mundial 2026 | Existing built-in, 980 codes | Open existing album |
| Panini FIFA 365 Official Sticker Collection 2027 | Officially marketed; exact edition and full checklist pending | Read details/source |
| Panini FIFA 365 Adrenalyn XL 2027 | Officially available; full checklist and edition pending | Read details/source |
| Topps The Red Devils Manchester United 2026/27 | Official indexed announcement for 27 January 2027; subject to change; checklist pending | Read details/source |

There are **zero new installable catalogues** in this snapshot. Do not derive printed codes from a total. Panini's official sticker listing states 586; a collector site states 496, with the edition/scope difference unresolved. Neither an English page nor a UK store establishes an exclusive UK edition. Packs, tins and multipacks do not create separate albums.

The snapshot is embedded in this app version. The existing release watch can prepare reviewed additions; it does not automatically publish them. A future published feed/editorial queue needs its own compatible schema, publication gate and correction process. No live global-catalogue or instant-release availability claim is made.

Official sources are retained per card in `src/dados/biblioteca.json`, including retrieval limitations and unknown fields. Existing photograph assets and their mapping belong to a separate private workflow; this public source does not contain them.

## Shared-list follow-ups

This increment also resolves PR2 follow-ups N2/N3. Recognised decorated headings in a correctly marked list retain their codes. Unconfirmed-availability wording is interpreted as status, not an imported code. Unreadable promises suppress list QR generation, clear prior displays and invalidate asynchronous draws that could otherwise restore stale availability. Valid list, receipt and link formats remain unchanged.

## Verification

Public generated index SHA256: `ebb49e0324200aa99d6bd8da5355e4697b930fe2799e528c272c808106042d97`.

- Reproducible build and 12 service-worker checks passed.
- All 123 existing Node regressions passed.
- All 162 Community/completion/library feature checks passed: the previous 104, plus 19 directory-model, 14 actual UI/importer-integration, 10 sharing-status, 10 edited-heading and 5 QR read-failure groups.
- All 39 browser test files parse. Original journeys 01–38 remain byte-identical to PR2; test02 remains `131c9fa787dfda91a9565cae7b7689a4f124ca7cc47808b35e0b9e02f109fdd6`.
- New journey39 uses the real five-entry seed and invented existing holdings. It checks both entry points, PT/EN, filters, source/details, absence of Add for pending entries, unchanged raw saved records, focus, mobile width and built-in opening.

Independent review at f1539d33287740e3b601ba613edc22575f900b77 passed journey39 once, all 12/123/147 Node checks at that head, and browser probes for PT/EN review/cancel/add/update, preservation, pending-state refusal, damaged registry, 320/360/390px widths and QR failures. The review found two low-severity issues. This increment reports suspicious skipped edited headings through the existing warning path and refreshes the header/copy/share/reservation status on a late QR read failure, without another QR redraw or storage write. Its 15 added Node checks pass. A bounded final L1/L2 browser check is pending; the earlier browser result is not transferred to this changed source. The local automated browser executable remains unavailable. Real-image, physical-phone and offline-upgrade coverage is not claimed.

Physical Android/iPhone, photo-reader fixture, final full public/sharing suites and offline upgrade remain production gates. Main and existing private deployments are outside this draft change. Capacity for millions of users has not been demonstrated or load-tested.
