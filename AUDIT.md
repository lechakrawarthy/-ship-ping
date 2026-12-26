# Audit — [ship]ping studio

Date: 2026-12-26 (IST)
Branch: `feat/social-preview-publish`
Scope: attached baseline (`fd86332`) and the deployed site `https://ship-ping.vercel.app/`.

## How this was checked

- Read the README, PRD, every file under `app/`, `lib/`, `tests/`, `package.json`, and `.env.example`.
- Browser pass with Ego Lite (Chromium) against the deployed site at 1366×900 and 390×844:
  `/`, `/radar`, `/journal?repo=lechakrawarthy/-ship-ping`, `/studio`, `/studio?demo=1`.
- Local checks: `npm ci`, `npm test`, `npm run build`, and Playwright later on this branch.
- No real post was published, no credits were spent, no real credential was typed, and no password was entered.

> The deployed site is ahead of the attached zip (for example the demo video and journal
> replay work is already live). Findings about the attached source are marked **[code]**;
> observations from the deployed site are marked **[live]**.

## What works

- **[live]** `/` loads cleanly at both widths. Header links, `/demo.mp4` (200, video/mp4,
  1,330,424 bytes), the GitHub link and `/studio` all resolve. No console errors or failed
  requests were seen on the pages visited.
- **[live]** `/studio?demo=1` shows the Sample chip, a prefilled draft from a voice note
  and one commit, Markdown/Preview switching, the Adapt panel, and Copy Markdown. Copy
  reports “Markdown copied. Nothing was published.”
- **[live]** `/studio` in local mode fetches commits for `lechakrawarthy/-ship-ping`,
  lets the user select and inspect a commit, appends related commits and hackathon tags,
  and formats locally with “Formatted locally. No AI request made.” The draft survives a
  reload through `localStorage` (`ping-v1`).
- **[live]** `/radar` keeps entries in this browser and builds a snapshot link;
  `/journal?repo=lechakrawarthy/-ship-ping` renders entries and replay without errors.
- **[live]** At 390×844 there is no horizontal overflow on `/`, `/studio`, `/studio?demo=1`
  (with the Adapt panel open), `/radar`, or `/journal`.

## Gaps found in the baseline

### High — required by this change

1. **No Threads variant.** **[code]** `lib/formats.ts` exposes only `LinkedIn`, `X post`
   and `X thread`; there is no 500-character format or numbered chain for Threads.
2. **X character counting is wrong for real posts.** **[code/live]** `app/studio/variants.tsx`
   counts with `Array.from(part).length`, splits at 255 plain characters, and never uses
   X's weighted counting. A URL counts as 23 in X, emoji/CJK are weighted, and the
   existing splitter can still overflow or under-fill. On the live sample, the X post
   variant measures 287/280 and disables Copy 1 even though the thread tab splits at 255.
3. **Commit evidence is dropped from X variants.** **[code/live]** `variants()` slices at
   `Related commits` for X; on the live sample the X variant had `hasCommitLink: false`.
   The thread loses the links that make the post verifiable.
4. **Variants are read-only.** **[code]** Textareas are `readOnly` and select-all on
   focus. There is no live preview, no social-card mock, no composer button, and no way
   to edit a thread part.
5. **No social identity or publishing exists.** **[code]** There is no login, OAuth,
   cookie vault, account endpoint, or publish route. Every route is stateless. Nothing in
   the codebase stores or transmits social tokens.

### Medium

6. **Copy status is shared across tabs.** **[code]** A single `message` state is reused by
   every tab/part, so “Copied version 2” can remain visible after switching tabs.
7. **The Adapt panel is hidden for the wrong reason when tags are off.** **[code]**
   `Variants` renders only when `draft.trim() && !unsafe && !issues.length`, while
   `issues` is empty when the hackathon-tag toggle is off. Turning the tag checkbox off
   after drafting does not update the draft itself; it only changes the next Format.
8. **Mobile header has no navigation.** **[live]** Below 760 px `.navlinks` is
   `display:none` and there is no menu. Radar, Demo, Journey Replay and GitHub are not
   reachable from the mobile header; Studio's Radar link is the only in-page route to
   `/radar`.

### Low / notes

9. **Markdown link text stays `[ship]ping` in rendered preview when no URL is present.**
   This is expected Markdown behaviour, not a bug, but it is worth knowing in the social
   text conversion: `[ship]ping` is kept literally rather than turned into “Ship Ping”.
10. **Clipboard read-back was not verified.** Ego Lite reported the UI success message
    after Copy, but reading the clipboard returned an empty string in the automation
    environment. The manual copy/select fallback path is implemented; real clipboard
    contents remain unverified in that environment.
11. **Real microphone, live Sarvam calls, OAuth and publishing were not exercised.**
    There were no keys and no social accounts in this audit. These are marked unverified
    and are covered by mocked tests only.

## API documentation checked for this change (2026-12-26)

- X: OAuth 2.0 Authorization Code + PKCE, scopes, token endpoint, `/2/tweets`,
  `/2/users/me`, reply shape, and pay-per-use pricing documentation.
- LinkedIn: OAuth 2.0 authorization code flow, Sign In with LinkedIn using OpenID Connect
  (`/v2/userinfo`), Posts API (`POST /rest/posts`) and `little` text format reserved
  characters.
- Threads: Authorization Window, short/long-lived token exchange and refresh, profile
  fields, text post container + publish, and reply creation (`reply_to_id`).
- `twitter-text` 3.1.0 (`parseTweet`) for X weighted length.

Details and caveats (including Threads reply permissions and LinkedIn API version
headers) are recorded in `README.md`.

## Outcome on branch `feat/social-preview-publish` (2026-12-26)

- Added the Threads format, four social tabs (LinkedIn, X, X thread, Threads) with
  editable per-tab text, approximate previews, copy/composer actions, optional OAuth
  connection and confirmed direct publishing for X, LinkedIn and Threads.
- Baseline gaps 1–7 above are addressed in code. Gap 8 (no mobile header navigation)
  was left unchanged. Gap 10's clipboard path is exercised by Playwright with granted
  permissions; gap 11 remains: no live OAuth or publishing was run.
- Verification: `npx tsc --noEmit` clean, `npm test` 68/68 passing, `npm run build`
  succeeds, Playwright 14 passed and 2 skipped (the skipped tests need `PREVIEW_URL`
  pointing at the deployed site). A local Ego Lite pass at 1366×900 and 390×844 across
  all four tabs found no horizontal overflow and no console errors.
- Still unverified against live providers: X/LinkedIn/Threads OAuth consent and
  callbacks, token refresh, real posting and billing, the LinkedIn composer URL and
  post URL format, and each provider's app-review requirements. Setup and caveats are
  documented in `README.md`.
