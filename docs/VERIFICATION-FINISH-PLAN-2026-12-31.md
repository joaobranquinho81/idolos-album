# Completion-plan candidate verification — 31 December 2026

This records draft PR 2, based on PR 1 commit `1d5530bfd1b8ab48360774ec4f39cc0d5421fcb8`. It is not a production or physical-phone acceptance certificate. Main and the family deployment are outside this change.

## Latest amended source: locally executed

Generated public app/index.html SHA256: `5dd06bebafefe1ad56b621aa4395f3790bf8bc6547d398d44ab210d0b35d27d5`.

| Check | Result |
|---|---:|
| Reproducible build verification | Passed |
| Existing Node regressions | 123 passed |
| Service-worker groups | 12 passed |
| Community and completion checks | 76 passed |
| New browser journey 38 syntax | Passed |

The 76 checks comprise 12 Community model, 4 language, 15 completion-model, 14 real-parser sharing, 8 core-form/percentage, 8 save-state/UI and 15 strict-reservation checks. Node tests call actual source functions, including the original synchronous tap write and the guarded undo, swap and reservation paths.

Browser journeys 01–32 remain byte-identical to the PR 1 source. Test 02 SHA256 remains `131c9fa787dfda91a9565cae7b7689a4f124ca7cc47808b35e0b9e02f109fdd6`. Journeys 33/35 retain all original assertions and now wait for persisted data or visible results. Journey 37 tests the completion workflow; new journey 38 covers review defects and their recovery.

## Independent execution at the previous PR 2 head

Claude used the user's existing paid subscription session to inspect and run public commit `8e90f3552d1bc925ebd2dfdc4e95ffd382c5fcf7` (generated index SHA256 `9f3d12d857b7e170105fe9e45539625da36fa4a3dc3584155910c10bb7c1cff6`). Its environment was Node 22.24.0, Playwright 1.63.0 and headless desktop Chromium 159.

| Reported execution | Result |
|---|---:|
| Build verification | Passed |
| Existing regressions / service worker / new-feature groups | 123 / 12 / 50 passed |
| Public build browser harness | 35 passed, 0 failed, 2 sharing cases skipped |
| Scratch sharing build browser harness | 37 passed, 0 failed, 0 skipped |
| Journeys 02, 33, 35, 37 repeated five times | All passed |

Journey 18 exits early because its back-5.jpg fixture is absent. Actual exercised coverage was therefore **34 public journeys and 36 sharing journeys**, not all harness-labelled passes. Claude also exercised exact browser clipboard contents and the explicit manual-selection fallback. Its extra probes found issues not covered by that green suite.

These are received independent results for the pinned previous head. They do not certify the amended source above, a real phone, the private photograph pack or Martim's deployment.

## Findings corrected after that review

| Finding | Amended behaviour | Focused evidence |
|---|---|---|
| D1: an open plan retained the failed-save warning after a successful automatic retry | Save-state transitions notify the plan after state and header changes. The movement write stays synchronous before the first await. | Actual-source status tests; browser journey 38 keeps the plan open throughout failure and retry. |
| D2: unreadable reservations appeared as zero promised and available duplicates | Strict reservation reads distinguish absent/empty data from corruption or denied reads. Each plan snapshot reads fresh data. Unknown data hides the plan and disables copying. Reservation changes, swap/text-restore callbacks, minus handlers and undo refuse unknown reservation state without overwriting it. | Strict-reservation and status suites; journey 38 covers damaged JSON, wrong types, invalid entries, read failures, second-tab changes and restoration. |
| D3: a numeric custom title became a spare in ordinary swap text | Custom swap messages include the canonical collection list marker. | Real-parser round trips in Portuguese/English and journey 38. |
| D4: a greeting before the title defeated title removal | In a marked list, remove the first exact title before the first recognised list header. Matching card numbers inside the list and unmarked inputs stay intact. | Real-parser greeting, numeric-title and ambiguity cases; journey 38. |

One older reservation regression was deliberately corrected: keeping the album readable after corrupt reservation data must not mean permitting a new reservation to overwrite those bytes. It still checks HTML-name escaping after a valid empty list is restored. No original browser journey 01–32 was changed.

Community JSON now labels its public organiser/source snapshot `public-source-review`. It contains no private collector records. This corrects metadata, not Site access permissions. The owner-private preview remains owner-private.

## Implementation-workspace browser limits

The local automated runner cannot launch: its Playwright browser executable is absent and the system Chromium path is only a launcher for a missing executable. One normal official Playwright download attempt returned HTTP 403; no alternate route or bypass was used. This workspace therefore does not claim an automated browser pass. The amended source is being sent for a focused independent run at its exact new commit.

The managed browser previously showed the candidate at 390px with correct invented holdings, Portuguese/English completion views, no horizontal overflow and the existing duplicate-selection swap mode. World Cup missing photographs remained faded and the owned photograph remained full-colour. The remote keyboard paste inserted the host session's old clipboard text despite the app reporting copy success; that observation remains separate from Claude's successful standard-browser clipboard test.

## Release checks and known follow-up

- Run the amended candidate's journeys 02, 33, 35, 37 and 38, plus affected reservation/swap paths, in a browser-equipped environment. Keep the exact tested commit and index hash with the results.
- Test real Android/Chrome and iPhone/Safari, including immediate close/reload, offline use and an upgrade with existing holdings.
- Supply an invented or authorised photo fixture for journey 18 before claiming photo-reader acceptance.
- Verify the actual current family source, storage key, sharing bindings and rollback before any Martim deployment. The preview configuration is not a replacement family bundle.
- Older full-backup extraction can filter corrupt reservation records. This bounded change does not repair that separate path; review it before treating a backup made from damaged reservation storage as complete.
- Long imported-catalogue QR payloads can exceed the QR capacity; the existing copy fallback remains necessary. The Mundial compact QR records missing/spare flags, not exact free-copy quantities.

Main-album translation, a verified catalogue installation directory, generic imported photographs and quantity-aware group swaps remain planned work. No global matching service, automatic publishing or permanent inter-assistant bridge is claimed.
