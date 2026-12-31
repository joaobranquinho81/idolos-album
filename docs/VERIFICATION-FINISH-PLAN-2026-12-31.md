# Completion-plan verification — 31 December 2026

The current candidate passes the local build, service-worker and Node checks below. **Browser acceptance for this amended source is pending.** This record does not certify a production deployment or a physical phone.

## Current source and locally executed checks

Generated `app/index.html` SHA256:

`4e0c802223662723bfc11778fb4a5e4cb4cfce3127181706cdb055a49a5a54af`

| Check | Result | Local evidence |
|---|---:|---|
| Generated app matches source | Passed | `build-and-sw-final.log` |
| Service-worker checks | 12 passed | `build-and-sw-final.log` |
| Existing Node regressions | 123 passed | `regression-final.log` |
| Community and completion checks | 101 passed | `features-final.log` |

All three commands completed with exit code 0. The regression total includes five original synchronous-save/recovery checks and 118 Node test cases. The 101 new-feature checks comprise 12 Community model, 4 language, 15 completion model, 14 actual-parser sharing, 8 form/percentage guards, 8 save-state/UI, 18 reservation-read, 11 trust-status/parser and 11 full-backup-read checks. These tests execute actual source modules.

Original browser journeys **01–32 are byte-identical** to the existing PR 1 source. Test 02 remains unchanged, with SHA256:

`131c9fa787dfda91a9565cae7b7689a4f124ca7cc47808b35e0b9e02f109fdd6`

Journeys 33 and 35 retain their assertions and wait for observable persistence or visible results. Journeys 37 and 38 cover completion and recovery. Their presence is not a claim that they have passed against the current generated hash.

## R1–R6 changes in this candidate

| Review finding | Current behaviour | Local evidence |
|---|---|---|
| R1 / R1b: swap handover opened before discovering unreadable reservations; swap and text restore gave an incorrect or absent explanation | Swap initiation reads reservations before opening the handover checklist. Confirmation still revalidates. Swap and text-restore result areas show the reservation-read problem rather than a storage-space explanation. | Reservation-read tests exercise early refusal, a changed reservation list, recovery and confirmation without writes on failure. |
| R2: complete backup silently filtered unreadable reservations into an empty list | Export strictly reads reservations for every registered collection, including unopened collections. Missing keys and valid empty arrays are accepted; malformed JSON, null, wrong types, invalid entries and read exceptions refuse the entire export. Validation runs before settling taps and again under the existing writer lock. | Eleven full-backup-read checks cover exact valid output, no file or storage writes on refusal, delayed-lock changes and direct copy construction. A good earlier backup still restores into corrupt current reservation data; valid restore and undo retain their behaviour. |
| R3: unknown reservation state was presented as no duplicates | The album header and Portuguese/English swap text describe availability as unconfirmed. Known empty reservation data keeps its normal wording. | Trust-status checks distinguish unknown availability from a genuine empty list. |
| R4: strict refusal gave no recovery instruction | The warning explains that current data must be retained and that an earlier valid complete backup can be restored. Restoration returns the collections to that backup's state. | Recovery-message checks and full-backup restoration tests. |
| R5: removal remained blocked after a temporary reservation-read failure ended | The removal check reads reservations afresh. It recovers when access returns and also sees newly saved reservations before a storage event arrives. | Tests exercise both actual minus handlers, recovery without storage writes and continued refusal while data is unreadable. |
| R6: a decorated numeric title or greeting could become a card in a marked list | For a list with the canonical collection marker and a recognised list header, preamble lines before that header are excluded from card parsing. Unmarked input, a marker without a header and exact printed item codes retain their interpretation. | Actual-parser tests cover decorated titles, greetings, PT/EN headers, ordinary inputs, imported exact codes and catalogue revision identity. |

The general tolerant JSON reader and the complete-backup recovery capture were not made globally strict. Export refusal therefore does not remove the ability to recover from an earlier valid complete backup.

## Independent browser evidence: previous commit only

The received independent review `Collectibles-Claude-PR2-Review-76cb475.json` applies specifically to public commit:

`76cb4755de016f9b14f4c2dc1061228885cfd878`

Its generated public index SHA256 was:

`5dd06bebafefe1ad56b621aa4395f3790bf8bc6547d398d44ab210d0b35d27d5`

Claude reported Node 22.24.0, Playwright 1.63.0 and headless desktop Chromium 159.

| Independent execution at that commit | Reported result |
|---|---:|
| Build verification | Passed |
| Existing regressions / service worker / new-feature checks | 123 / 12 / 76 passed |
| Full public browser harness | 36 harness passes, 0 failures, 2 sharing skips |
| Public journeys with actual exercised coverage | 35 |
| Sharing-build journeys 16, 32, 35, 37 and 38 | 5 passed, 0 failures or skips |
| Journeys 02, 33, 35, 37 and 38, five runs each including the full run | All passed |

Journey 18 returned early because its photograph fixture was absent; it did not establish photo-reader coverage. Public journeys 16 and 32 were skipped because sharing was unavailable in that build, then passed in the focused sharing build. The sharing-build generated index SHA256 was `6566bcd7a25fb1e64a94e6472c5f3c402a5d66859dd518921e6d41296e28e7d0`.

That review confirmed the earlier D1–D4 corrections and identified R1–R6 during additional probes. **Those browser results do not certify the current source or its new index hash.**

## Remaining browser and release gate

Run journeys 02, 33, 35, 37 and 38 against the final amended commit and the current public index hash above. Include the affected swap handover/confirmation, text restore, both removal controls, malformed reservations in an unopened collection, full-backup refusal, good-backup recovery and decorated-title parsing. Record the exact tested commit, generated hash, environment, failures and skipped coverage with the result. Repeat the relevant sharing cases in a sharing-enabled build.

The implementation workspace has no usable automated Chromium executable. Its single normal official Playwright download attempt returned HTTP 403. No current automated browser pass is claimed from that environment.

Physical Android/Chrome and iPhone/Safari remain unverified, including immediate close/reload, offline use and upgrade over existing holdings. Photo-reader acceptance needs an appropriate test fixture. Any deployment to an existing private installation requires its current source/configuration and a separate preservation and rollback check.

## Runtime scope

Community currently contains **five existing event records: four GB and one PT**, with the existing source, date, language, filtering and calendar rules. The global-events pilot, event-candidate schema and trust/postal-swap documents are separate proposals; they do not add runtime countries, live matching, identity verification, payments, authentication services or automatic publishing.

Main-album translation, generic imported photographs, a reviewed catalogue installation directory and quantity-aware group swaps remain planned work. Existing QR size limits and the copy-text fallback remain relevant; Mundial's compact QR carries missing/spare flags rather than exact available-copy quantities.
