# Collectibles: completion plan and shared review

Prepared on 31 December 2026. This is a development candidate. It does not publish or replace the family app.

## Product outcome

Help a collector finish the correct edition of an album: know the exact codes still missing, understand which duplicates are available, find useful swaps, and complete a confirmed handover without losing their collection.

The first increment is a read-only **Finish this album / Concluir este álbum** view. It works with the existing collection interface rather than creating another inventory. The default goal includes the complete checklist. Base-only goals appear only when a catalogue explicitly declares optional sections.

The panel shows:

- Exact missing codes and progress for the chosen goal. A collection with 979 of 980 codes displays 99%, not complete.
- Duplicate copies available after promises, and the number of promised duplicate copies.
- Up to five incomplete sections with the fewest codes missing. This is a count, not a forecast of rarity, value or ease of obtaining them.
- A copyable missing list using the existing list grammar and collection/revision marker, including an explicit base-only scope when selected.
- A route into the existing swap mode. The existing trade confirmation remains responsible for changing inventory.

It does not identify a swap partner, promise that a trade is available, buy stickers, or automatically mark a trade complete. Missing images and owned images keep their existing appearance.

## Source and deployment boundaries

The source baseline is draft PR 1 at `1d5530bfd1b8ab48360774ec4f39cc0d5421fcb8`, based on main commit `0a2d7594d60f78cb8a308aef700594579d8e8730`. The Community modules subsequently tested in the owner's private preview are included in this candidate so reviewers can reproduce the whole increment from source.

Use a separate branch and draft pull request. Do not merge to main, replace the family deployment, or use a browser-saved page as source. The generated HTML must be rebuilt with `construir.py`.

Public source contains no new official sticker photograph pack. The authorised private preview uses a separate saved asset pack and mapping. Its source, image provenance and deployment configuration remain distinct. Preserve collection IDs, storage keys, ledger history, quantities, promises, personal photographs and exact code-to-image mappings.

The family deployment needs its actual current source, configuration and bindings checked before integration. The private development configuration is not a ready-made replacement for that deployment.

## How ChatGPT and Claude collaborate

João authorised direct collaboration using his existing Claude subscription. Real independent reviews were requested and received through his signed-in Claude session; no new API subscription or billed gateway request was used. The first review concerned the PR 1 baseline. The second checked PR 2 at `8e90f3552d1bc925ebd2dfdc4e95ffd382c5fcf7`, including full browser runs. Each result remains tied to the tested source, rather than being treated as approval of a later commit or the family deployment.

The shared source and review record should be GitHub. Work in small increments:

1. State the collector task and observable acceptance criteria in the PR.
2. Pin the base commit. One implementer owns the files for that increment.
3. The independent reviewer reads the exact candidate commit and runs relevant tests. A review of a previous commit is labelled as such.
4. Record each finding, whether it was accepted, the correction and the test that demonstrates the outcome.
5. The implementer fixes accepted findings. Recheck the affected behaviour and any required release gate.
6. Keep the PR in draft until outstanding release checks are resolved. A passing unit suite is not a physical-phone or live-deployment result.

Neither assistant may claim the other's approval without a received review. Requests in this workflow do not grant permission to merge main, publish private photographs publicly, spend money, or contact collectors. There is no claim of an unattended permanent connection between the assistants: each review is a real exchange tied to code and evidence.

### Division of work

| Area | Implementation | Independent review |
|---|---|---|
| Completion plan | Pure calculations and accessible PT/EN panel | Counts, scope, promises, list interoperability, no inventory writes |
| Catalogue additions | Evidence and exact-code import preview | Market/edition, base versus optional codes, duplicate SKUs, revision compatibility |
| Language coverage | Reviewed translation keys across full workflows | Mixed-language errors, plurals, screen-reader text, unchanged printed codes |
| Swap planner | Suggestions from voluntarily shared local lists | No copy allocated twice; unknown quantities remain unknown |
| Family integration | Current-source integration and rollback package | Offline use, upgrades, immediate save, real Android/iPhone evidence |

## Received review and adopted corrections

The following findings were accepted into this candidate. Reproductions use disposable collections and fixtures. The code changes and executable checks are recorded here without treating a test file's existence as a passing browser result.

| Finding and reproduction | Adopted correction | Evidence and remaining check |
|---|---|---|
| **Duplicate promise submission:** submit the same person/code twice while the first request is waiting for the collection write lock. With enough duplicates available, two submissions can reserve more copies than one intended action. | Claim an in-flight form guard before the first asynchronous wait, disable submission while pending and release it in `finally`. Capture the submitted values; do not erase a new draft typed while saving. Deliberate later submissions remain possible. | `tests/novidades/finish-plan-core-guards.cjs` exercises overlapping submissions, delayed locks, failed writes, retries and preservation of edited input. The holdings ledger remains separate from promises. |
| **A nearly complete section displayed 100%:** the old section heading rounded 251 of 252 codes up to 100. | Section headings now floor incomplete percentages and show 100 only for an actually complete nonempty section; empty sections show 0. | The core-guards suite calls the actual section-heading function with 251/252, complete and empty fixtures. This aligns section headings with the completion model. |
| **Unknown inventory looked like an empty album:** when the ledger is unreadable or recovery/reload remains pending, default zero quantities could produce a plausible but false missing list. | Finish Plan refuses to calculate in those states, displays an explanation and disables copying. It does not replace, reset or repair the inventory. | Source guard covers an unavailable movement ledger, damaged data and pending recovery/reload states. The new browser suite must verify the displayed failure state; its result is still pending. |
| **Copied scope was unclear:** a collector could copy a base-only goal and the recipient would not know that optional codes were excluded. | The parenthesised list header now says `só base` / `base only`, while retaining the exact-code formatter and catalogue revision marker. Counts and scope text cannot become codes. | Model and real-parser sharing checks cover scope, exact printed codes and compatibility markers. No new checklist revision is created by changing a personal goal. |
| **An unfinished swap was silently resumed:** opening swap mode retains existing receive/give/friend/person fields, which could be mistaken for a fresh trade from the plan. | The plan now warns when an unfinished draft exists and tells the collector that swap mode will resume it. It preserves the draft and leaves confirmation to the established swap workflow. | The warning is derived from the existing draft fields. Browser verification of the warning and routing is still pending; no claim of automatic matching or a completed trade is made. |

These corrections do not constitute a release approval. In particular, a passing model or lock fixture cannot establish physical-phone behaviour, offline upgrade safety or the outcome of a live family deployment.

### Additional integration issues caught in this increment

- A proposed plain-text `Missing: 2` heading could be parsed as sticker number 2. The new export uses the existing parenthesised-count header, collection formatter and canonical list marker.
- The proposed Portuguese `Em falta:` heading was not a recognised imported-catalogue list header. It now uses the existing `Faltam (...)` grammar.
- A number in a custom collection's title could enter the legacy list parser. Custom swap messages now include their canonical list marker. In a marked list, the first exact title before a recognised list header is removed, including after a greeting; matching numbers inside the item list and unmarked input retain their interpretation.
- A language change that could not be saved in local storage initially applied only to Community. The effective language now also travels in a page event, so the completion plan can use the current visit's choice.

### Second independent review

At commit `8e90f3552d1bc925ebd2dfdc4e95ffd382c5fcf7`, Claude reported 123 existing regression checks, 12 service-worker groups and 50 Community/completion groups passing. Its desktop Chromium runs reported 35 public-build journeys passing with two sharing cases skipped, and 37 passing in the scratch sharing build. Journey 18 exits without its missing photo fixture, so exercised coverage is 34 and 36 journeys respectively. Journeys 02, 33, 35 and 37 passed five repeated runs. Browser clipboard and the explicit manual-selection fallback were exercised there.

Extra probes caught four issues beyond that suite: a failed-save warning remaining after successful retry; unreadable reservations interpreted as zero; a number in an unmarked custom-title line becoming a spare; and a greeting defeating first-line title removal. These were accepted and amended with focused tests. The amended source still requires its own focused browser result; the earlier green suite is not used to certify a later change.

The conservative reservation failure behaviour hides the entire completion plan and disables copying until the reservations are readable. This is stricter than Claude's suggestion to retain the otherwise-valid missing list. Ordinary album display and additions remain available; the unreadable reservation bytes must not be overwritten by a new reservation. No automatic repair is attempted.

The Community JSON `audience` value now says `public-source-review`: it contains public organiser listings and source links, not private collector records. This corrects development metadata from the earlier owner-only preview. It does not change any Site access settings or authorise a family/public deployment.

## Acceptance criteria

### Completion and availability

- Use only codes in the selected checklist. Preserve `00`, leading zeroes, spaces, punctuation and optional-section identity.
- Count a code as owned when its quantity is positive. Extra copies do not increase completion.
- Available duplicates equal `max(0, held - 1 - promised)` for each selected code.
- Do not infer optional status from a section title, special-card prefix or photograph availability.
- Opening, filtering, copying or closing the plan does not create or modify an inventory movement.
- Include pending taps in the displayed snapshot and visibly distinguish changes still awaiting a successful save.
- Recompute the open view after the existing album render. Do not interfere with synchronous exit saving.
- Refresh the open view when a save fails or recovers, without requiring a user action or an unrelated render.
- If inventory is unreadable or recovery is pending, show an unavailable plan rather than treating unknown quantities as zero.
- Fresh-read reservations for each visible plan snapshot; unreadable reservations must never be advertised as zero or as available duplicates.

### Sharing and edition

- Use the native collection formatter and canonical list marker. The recipient's existing same-edition parser must recover precisely the intended missing codes.
- A count, season, title or revision must never become a sticker code.
- Reject a mismatched catalogue revision using the existing compatibility checks.
- Do not put promise recipient names, family keys, private URLs or personal photographs in copied text.
- Display imported edition/market metadata as declared catalogue information; do not infer country from language.
- State a base-only goal inside the copied list's safe parenthesised header, without changing checklist identity.

### UI and integration

- PT/EN follows the existing preference, including a change applied for this visit when storage fails.
- Escape and Close restore focus. The swap action opens the original duplicate-selection mode.
- Warn before resuming an existing swap draft; do not silently clear it or claim that the plan created a new matched trade.
- The panel remains usable at 390px width with no horizontal overflow.
- Missing and owned photograph states are unchanged in both built-in collections.
- The original acceptance tests **01–32, including test 02 for immediate reload saving, are unchanged in this increment**. Tests 33 and 35 have wait/synchronisation changes only; their assertions and expected outcomes remain unchanged.

## Browser-test status and wait corrections

The original tests 01–32 were compared with the pinned PR 1 source and are byte-for-byte unchanged. The immediate-save test 02 was not weakened or replaced.

Tests 33 (`33-copia-completa.mjs`) and 35 (`35-prometidas.mjs`) previously could inspect state before an asynchronous operation finished. Their corrections wait for the state the existing assertion is intended to inspect:

- Test 33 waits for the intended promise to be stored, uses the existing page-ready helper after navigation and waits for the storage-failure explanation before asserting rollback.
- Test 35 waits for promise submission to finish, for the expected refusal messages, and for promise removal/trade cleanup to reach their existing final states.

These changes replace timing assumptions with observable completion conditions. They do not change the expected quantities, privacy checks, error messages, restore guarantees or swap assertions.

**The new browser suite, `37-concluir.mjs`, is pending at the time this record is written.** The current local evidence and the environment block affecting the full browser runner are recorded in [the candidate verification report](VERIFICATION-FINISH-PLAN-2026-12-31.md). Claude is to receive the exact candidate commit for the full-suite check. Do not describe that run as passed, or describe all browser acceptance checks as complete, until an execution result is recorded against the actual candidate. Physical Android/iPhone checks and family deployment integration remain separate outstanding checks.

## Verification commands

From the repository root:

```bash
python3 construir.py --verificar
npm run test:novidades
npm run test:regressao
node tests/service-worker.cjs
```

The existing full runner is `npm test`; its browser portion needs the browser runtime required by the repository. Record failures and environment limits truthfully. The new completion model tests exercise the browser source directly, and the sharing tests exercise the existing parsers rather than a reimplementation.

## Realistic expansion order

### 1. Finish the collecting workflow in Portuguese and English

Community and the completion plan are translated. The main album, import, backup, promises and confirmation flows still need complete translation. Use local dictionaries and the existing explicit language preference, with no paid translation service. Keep language, chosen country and physical album edition separate.

### 2. Make verified collections easy to start

The importer already exists. Add a small searchable index that lets a collector find an album, confirm its edition and install a reviewed catalogue through the current import preview. Record publisher, season, market, exact codes, base/optional totals, source and release-date precision. Keep first seen, announced, released, checklist ready and images ready as separate states.

Imported catalogues currently retain image references but do not display those images. Add safe generic image rendering that preserves faded missing pictures and full-colour owned pictures, using recorded source/provenance. Do not silently fetch an uncontrolled remote image catalogue.

### 3. Improve a real swap meeting

Start with several voluntarily shared lists stored locally under aliases. Rank potential partners by useful missing codes and propose separate two-person trades. Keep suggestions read-only; each completed trade uses the existing ledger and confirmation.

Mundial's current compact QR stores missing/spare flags, not exact spare quantities. A group planner must not manufacture quantities from those flags. It needs explicit quantity confirmation or a versioned quantity-aware transport. Do not allocate one physical duplicate to several proposed trades.

### 4. Give the owner an editorial workspace

Import candidates from the existing release-and-events watch, show supporting evidence, flag duplicates and export an approved content revision. Start with a local editor and reviewed static data at £0. Keep editorial revisions separate from checklist/QR identity. Date corrections retain event IDs and update calendar sequences.

Public submissions, several administrators, live matching and persistent online groups require shared storage, identity/recovery and a moderation process. Limited free quotas may support a pilot; unlimited operation at £0 is not assumed. The collector's local album can remain usable without an account even if an owner administrator must authenticate.

### 5. Expand by demonstrated demand

Add verified sticker and numbered-card collections first, then another language/country where a reviewer can maintain source accuracy. Family profiles and club-created original collections are plausible later additions, but require explicit identity and migration design. Trading-card variants, graded objects, coins and comics need their own data model; they are not automatically supported by loading a numbered sticker file.

## A useful pilot

Recruitment and contact are outside this development change. Suggested future targets, not measured results:

- Ten consenting UK/PT households complete the same tasks without help.
- At least eight choose the correct album, add a mixed list, find a useful swap and make a backup successfully.
- Observe zero lost changes across the specified reload, offline, restore and update scenarios.
- Record actual completed swaps and voluntary return use, not follower counts or invented activity.
- Collect physical iPhone and Android evidence before describing the candidate as family-release ready.

## Market evidence and positioning

Official pages were checked on 31 December 2026. These are the providers' descriptions, not independent performance or market-share measurements.

- [Cromix UK](https://cromixapp.com/uk) already describes an English collecting service, matching duplicates against missing stickers and upcoming-album information. The UK is not an empty market.
- [LastSticker](https://www.laststicker.com/about) describes checklists, photographs, missing/spare lists and suggested swaps, with a multilingual interface.
- [Colnect's publisher-authored listing](https://play.google.com/store/apps/details?id=com.colnect.webv) describes multiple collectible categories, collection management and community/marketplace functions.

The proposition to test is a dependable, fast, mobile collecting workflow with exact edition data and useful local swaps. Languages, matching and many collections are useful capabilities; they are not unique claims by themselves. No market-leadership claim is made.
