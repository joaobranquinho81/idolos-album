# Completion-plan candidate verification — 31 December 2026

This records a development candidate based on public PR 1 commit `1d5530bfd1b8ab48360774ec4f39cc0d5421fcb8`. It is not a production or physical-phone acceptance certificate.

## Executed in the implementation workspace

- Reproducible generated HTML/service worker: `python3 construir.py --verificar` passed.
- Existing Node regression suite: 123 checks passed.
- Service-worker suite: 12 checks passed.
- Community and completion suites: 50 test groups passed, including the actual existing list parsers and the promise-form handlers.
- Syntax checks for repaired browser tests 33/35 and new journey 37 passed.
- Test 02 is byte-identical to the PR 1 source, SHA256 `131c9fa787dfda91a9565cae7b7689a4f124ca7cc47808b35e0b9e02f109fdd6`.

## Independent review of the previous PR 1 head

Claude inspected public source at `1d5530bfd1b8ab48360774ec4f39cc0d5421fcb8` in the user's existing subscription session. Claude reported build, all 123 Node and all 12 service-worker checks passing. Its original browser run reported 32 passing, 2 failing (33 and 35), and 2 sharing cases skipped; a separate sharing build passed journeys 16, 17 and 32. These are results for the previous PR 1 head, not this candidate.

Claude reproduced overlapping promise submissions producing two reservations and a 251/252 section displaying 100%. Both have been independently reproduced and corrected in this candidate, with eight targeted tests. Tests 33/35 now wait for the completed persistence operation or visible result; all their original assertions are unchanged. Tests 01–32, including the immediate-reload test 02, are unchanged in this increment.

## Managed-browser observations of the current preview

A real browser at 390px iframe width showed the completion plan in English and Portuguese, correct counts for invented local data (6/314 unique, 10 copies, 3 available duplicate copies, 1 promised), the exact marked missing-list format, and the existing duplicate-selection swap mode. The dialog had no horizontal overflow. The main album remains Portuguese.

The copy button reported success, but a remote-browser keyboard paste inserted the session's previous native clipboard text. That does not establish a successful end-to-end system clipboard test. Journey 37 checks the browser clipboard or explicit manual selection fallback in a standard Playwright environment. No claim of physical-device validation is made.

## Full browser suite still required on this candidate

The local runner stops before tests execute because the installed Playwright browser executable is absent. The system Chromium path is only a launcher for a missing executable. One normal official Playwright download attempt received HTTP 403 and was stopped. No alternate network route was used. Therefore this workspace has executed zero automated browser journeys for this candidate, and does not claim all 37 passed.

Run in an environment with the declared Playwright browser installed:

```bash
npm test
node tests/navegador/apoio/run.mjs --only=02,33,35,37 --json=finish-browser-results.json
```

Journey 18 currently exits early because its `back-5.jpg` fixture is absent; do not count that as exercised photo-reader verification. Sharing journeys need a separate build created with `construir.py --partilha --para` and the existing local server harness. Real Android/iPhone use, offline upgrade and actual family-deployment preservation remain release checks.

## Scope

This increment adds a read-only completion view and reviewed Community snapshot, repairs the two reproduced correctness defects, and adjusts waits in two newer browser tests. It does not merge main, deploy the family page, introduce a global matching service, translate the entire app, or make imported image references render automatically. Private photograph assets are not in this public source change.
