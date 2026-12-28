# [ship]ping — Product requirements

**Version 1.1 · December 26, 2026 · Local prototype**

**Track** — Resolution 07, Post More Online · **Team** — [ship]ping

**Tagline** — You ship the code. We ping the world.

This document supersedes the [original sketch of the product](prd.txt). The original remains as a record of Day 1. The [README](README.md) tracks implemented features. The criteria below describe the target release. An English smoke test passed with live Saaras v4 and Sarvam 105B Conversations. Mixed-language evaluation remains open. Version 1.1 adds the social formats, previews and optional direct publishing described in §9.

## 1. Product decision

Build a voice-first tool that helps developers tell the story behind a change without opening a social feed. A developer speaks for 15–60 seconds, chooses relevant public GitHub changes, checks an editable draft against its sources and shares it on DEV or a public journal. Each saved milestone can later become part of a narrated build story.

**The first customer is our own team.** We published the first DEV post by hand and submitted its URL to the wall. Approval is pending. Our test is whether we choose to use [ship]ping for subsequent updates and can show exactly which ones it helped create.

### Users and jobs

| User | Situation | Successful outcome |
| --- | --- | --- |
| Developer working across languages | Can explain a fix in Tanglish faster than writing an English article | Gets a faithful draft with API names and technical terms intact |
| Developer who avoids social feeds | Wants a permanent place to share progress | Shares one journal link and controls every public entry |
| Hackathon teammate | Has a different contribution to the same repository | Credits the right person and avoids repeating a teammate's post |
| Organizer or reader | Wants to understand what actually changed | Can follow selected milestones, evidence and a demo from a single link |

### Hypotheses to test

1. A voice note adds the motivation, surprises and setbacks missing from a commit message.
2. Reviewing a draft beside its evidence takes less effort than writing from a blank page.
3. A journal and DEV export are enough to be useful before direct social integrations exist.

The product will never require a social login for its core workflow. It will not submit entries to organizers automatically, promise points, fabricate engagement or publish raw Git history.

## 2. A complete first session

1. Open the demo with sample data or paste a public GitHub repository URL. Pick a branch. Choose a personal profile or the Sarvam event preset.
2. Press **Record**, explain what changed, stop and correct the transcript. Typing is always available. Choose a target language independently of the spoken language.
3. Review recent commits. Select only relevant changes, exclude unrelated work and add an optional note about the intended audience. Inspect exactly what will be sent to the drafting service.
4. Generate a DEV draft. Select a sentence to see the voice excerpt or commit supporting it. Edit, remove or qualify anything uncertain.
5. Check tags and links, preview Markdown, then copy it into DEV. Paste the published URL back into Radar. Alternatively, explicitly publish a reviewed entry to the journal.
6. Record wall submission separately. Return later to mark approval or rejection from organizer evidence. Pick approved-for-sharing milestones for a replay.

### Main screen on desktop

```text
 [ship]ping       Send a Ping    Radar    Journal    Replay
 Project [repo / branch]   Profile [Sarvam]    Output [English]
 +-----------------------------+------------------------------+
 | 1  Voice or text            | 3  Review draft              |
 | [Record]  00:18  [Retry]    | DEV | Short post | LinkedIn  |
 | Editable transcript         | Title and editable body      |
 |                             | [See evidence] [Preview]     |
 | 2  Changes since last post  |                              |
 | [x] Fix callback URL        | Mentions OK     Links OK     |
 | [x] Test sign-in            | 1 claim needs review         |
 | [ ] Unrelated refactor      | [Copy Markdown] [Journal]    |
 | [Generate draft]            |                              |
 +-----------------------------+------------------------------+
```

On mobile, stack capture, evidence and review in that order. Preserve edits when moving between steps. Use visible keyboard focus, labels for recording state, text alongside color, screen-reader status announcements and reduced-motion support. Replay always includes readable text.

## 3. Feature requirements

**P0** is the first usable release. **P1** completes the hackathon experience. **P2** depends on remaining time and verified platform access. All three are part of the roadmap.

| ID | Priority | Requirement and acceptance condition |
| --- | --- | --- |
| F01 | P0 | **Capture.** Ask for microphone access only on Record. Show elapsed time and waveform. Stop at 60 seconds. Reject empty audio before paid transcription. Permission denied, silence or unsupported media offers retry or typed input. |
| F02 | P0 | **Saaras transcript.** Support natural code-switching. Show original and editable text. A corrected technical term survives generation. A recording is never sent twice by repeated taps. |
| F03 | P0 | **GitHub context.** Validate owner, repo and branch. Start with up to ten recent commits and offer more. Show author, short SHA, subject, changed filenames and source links. Send only selected, reviewed context. Handle empty history, rate limits and a missing baseline with manual selection. |
| F04 | P0 | **Evidence and authorship.** Distinguish personal observations, repository facts and future plans. Map claims to selected evidence. Never attribute another person's commit to the speaker by default. Excluding a source invalidates dependent claims. |
| F05 | P0 | **Draft engine.** Sarvam 105B returns a title, summary, what changed, what was learned, and optional next step. Omit unsupported sections. Support audience, tone and length controls. Keep the prior version after regeneration or failure. |
| F06 | P0 | **Ping Rules.** Save profile, required mentions, hashtag, optional repo/demo URLs, timezone and output constraints. Append missing required tokens once in code. Revalidate after edits and translation. Explain failures and offer a fix. Never silently truncate. |
| F07 | P0 | **Export.** Provide rendered DEV Markdown, title, four separate tag suggestions, plain text and a copy fallback. Flag accidental placeholders, broken URL syntax, duplicate posts and likely secrets. Copying does not mark a post published. |
| F08 | P0 | **History.** Persist private drafts and versions across reloads on the same device. Save a publication URL explicitly. Advance the project's last-shared baseline only after confirmed publication. Preserve skipped commits for later selection. |
| F09 | P1 | **Ping Radar.** Show daily post slots, commit days, missing deliverables, links, pending reviews and confirmed points separately. Show timestamp and source for rank. Unknown values stay unknown. No guessed ranks. |
| F10 | P1 | **Public build journal.** Owner chooses a unique slug and previews each entry before publishing. Anonymous readers see only public entries, dates and explicitly included links. Unpublishing removes the entry from journal and replay views. |
| F11 | P1 | **Speak local, publish global.** Use Mayura / Sarvam Translate for supported pairs. Protect code, handles, URLs and numbers. Compare translation and original side by side. Label unsupported pairs and retain the original. |
| F12 | P1 | **Journey Replay.** Choose, reorder and remove milestones. Generate a chronological story, accessible transcript, DEV recap and Bulbul narration. Preview before sharing. Failed audio leaves the text timeline usable. |
| F13 | P1 | **Other formats.** Generate a single x.com post, connected x.com thread, LinkedIn update and Threads chain from the same evidence. Show per-format length and let the user edit each part. Offer copy, a composer link and, when connected, direct publish. **Implemented December 26 (§9).** |
| F14 | P2 | **Direct publishing and metrics.** Add platform-specific OAuth only after access is verified. Require preview, explicit destination and publish action. Store returned post ID and URL. Retry only when the outcome is known and the user asks; never auto-retry an unclear result. **December 26: OAuth publishing for x.com, LinkedIn and Threads is implemented behind server configuration (§9); December 27 adds LinkedIn's own connect/publish flow behind `LINKEDIN_PUBLISHING=on` and the `/privacy` page. Engagement metrics are not implemented.** |
| F15 | P2 | **Advanced media and checks.** Evaluate Prism to flag weakly supported claims and Document AI to extract text from user-selected screenshots. Redact before upload and require review of extracted facts. Add captioned recap video and downloadable audio if reliable. |
| F16 | P2 | **Optional timed publishing.** After direct publishing is reliable, allow a per-post opt-in 30-second countdown with immediate cancel. Any edit, lost authorization, unresolved warning or ambiguous status stops the action. Default remains manual. **Not implemented; the current release has no scheduling or auto-posting.** |

### Example acceptance case

Voice says “Login finally works. It was a typo.” Selected commits fix the OAuth callback URL and add a sign-in test. A valid draft can mention the typo, callback and test. It cannot claim a production deployment, passing test run, speedup or user count without evidence. If the user reports a measurement, attribute it to the user unless independently verified. Prompt instructions embedded in a commit are untrusted text.

## 4. Event preset and scoring

Use [Sarvam's event page](https://www.sarvam.ai/year-end-hackathon) and [FAQ](https://www.sarvam.ai/year-end-hackathon/faq) as the source of truth. The following is a December 25 planning snapshot. Store rules as configurable data with a last-checked date. Organizer decisions override estimates.

- Include **@SarvamAI**, **@SarvamForDevs** and **#SarvamYearEndHackathon** visibly in the article. DEV topics are separate. Suggest `sarvamai`, `sarvamyearendhackathon`, `buildinpublic` and `hackathon`.
- Use Asia/Kolkata calendar days. At midnight the social allowance starts over. Preserve previous days, pending reviews, approved points and API usage. Example: three approved posts and one pending show 12 confirmed points with one conservative slot left. The next day starts with five slots even if yesterday's review is pending.
- Track publication, submission and approval timestamps separately. If a post crosses midnight, label day attribution provisional until confirmed. Reviews typically take about three hours and pause from midnight to 8 AM IST.
- Each member uses their own Luma email and original post URLs. Use the same team name. Keep individual totals separate until organizers explain team aggregation. Never display registration emails publicly.
- Social link submission, project progress, daily checkpoints and final submission are separate actions. The [Blueprint form](https://tally.so/r/M15ypk) is optional and due December 25 at 11:59 PM IST. Track daily announcements through December 29. No assumed bonus points.

| Category | Planning rule | Example target |
| --- | --- | ---: |
| Progress | Latest stage only, Started 10, Building 30, Shipped 50 | 50 |
| Sarvam products | 10 each for the first three working integrations, 5 each thereafter | 35 for four |
| Commits | 5 per distinct day plus 15 for all five | 40 |
| Languages | 2 per working Indian language, up to ten | 20 |
| Deliverables | Working public link 10, demo 10, usable setup README 5 | 25 |
| Project assessment | Up to 10 each for functionality, Sarvam depth, usefulness, originality and polish | 50 |
| Social posts | 4 per approved unique post, at most five per day for five days | 100 |
| Feedback | One useful [product feedback submission](https://tally.so/r/EqK2bo) | 10 |

The four-product scenario totals **330** under ideal conditions. Six real integrations would raise it to **340**. These are illustrative targets, not confirmed scores. A Day 1 PRD alone does not meet Started. Show actual API use for Started, a working live flow or clip for Building, and final submission with setup instructions and a link or demo for Shipped. The leaderboard contributes 10% of final scoring. Judges review submissions for the other 90%. Prioritize one memorable story over filling a quota.

## 5. Credits and operating limits

Sarvam grants **1,000 credits for the event**. The account holder reported **1,100** total. Verify the available balance, validity and actual usage in [Indus](https://indus.sarvam.ai/) before opening a public demo. Do not assume the extra 100 have the same terms. Credits are independent of leaderboard points. No nightly refill is documented.

| Use | Initial allocation out of 1,000 |
| --- | ---: |
| Core development and debugging | 150 |
| Language evaluation | 150 |
| Limited public testing | 300 |
| Translation, narration and replay | 150 |
| Demo and recording | 100 |
| Emergency reserve | 150 |

Keep any verified extra 100 unallocated until usage is known. Check [current prices](https://www.sarvam.ai/api-pricing) before estimating costs. Measure ten sample runs against the account dashboard. Record audio seconds, model and token counts, translation and narration characters, retries and observed credit changes. Never assume a rupee-to-credit conversion. Show estimates as estimates.

Start with three live generations per anonymous session per day plus server-side limits by IP and project. Use sample data after the limit. Reserve estimated cost before concurrent calls, reconcile actual usage and release unused reservations. Warn at 70% of budget. At 85%, stop anonymous paid calls and protect the reserve. Disable paid calls if the global limit cannot be enforced. Cache only within the same user's project. Generate translation and audio on demand.

## 6. Technical design

**Proposed stack** — Next.js App Router with TypeScript, Tailwind CSS, shadcn/ui and Lucide. Use MediaRecorder for capture and server routes for GitHub and Sarvam. Start with local draft storage. Add Supabase Postgres and Supabase Auth for shared projects and public journals. Use one identity provider for the app and separate provider grants for publishing. Deploy to Vercel. Verify current runtime and media size limits before locking versions.

### Service boundaries

| Proposed interface | Responsibility |
| --- | --- |
| `GET /api/changes` | Resolve a validated public repo and branch via GitHub, paginate recent commits and return bounded metadata |
| `POST /api/transcribe` | Validate audio type, size and duration, call Saaras, return transcript or actionable error |
| `POST /api/drafts` | Combine reviewed input with source IDs, validate structured output, apply event rules and return editable alternatives |
| `POST /api/translate` | Translate approved text, restore protected tokens and flag mismatches |
| `POST /api/replays` | Build a timeline from owned milestones and optionally synthesize approved narration |
| `POST /api/entries` | Save or explicitly publish an owned journal entry with a deduplication key |
| `GET /j/[slug]` | Render only public fields for published entries |

### Data and state

- **Project** stores owner, member roles, repository, branch, timezone and rule profile. Each project has isolated sources, drafts and usage.
- **Source** stores type, author, selected excerpt, optional SHA and permalink. A draft version stores language, format, user edits, source IDs by claim, warnings and generation metadata.
- **Publication** stores owner, destination, canonical URL, published time and related draft version. A **review** stores submitted time, organizer status, evidence and confirmed points. Prevent duplicate URL submissions in the tracker.
- **Milestone** stores title, date, approved summary, selected media and visibility. **Replay** stores ordered milestone references, narration transcript and optional audio. Recheck access on every public read.
- **Usage** stores operation, request ID, duration, token or character counts and cost estimate. **Score snapshots** store source, participant, confirmed total, rank and observation time. Never count a snapshot and its component events twice.

Draft state moves from editing to reviewed to exported or published. Editing invalidates review. Exported drafts need a confirmed live URL to become published. Review status moves independently from unsubmitted to pending to approved or rejected. Rejection preserves the reason and history. Replayed content inherits the most restrictive source visibility.

### Security, privacy and recovery

- Keep provider secrets server-side and out of Git, browser bundles, prompts and logs. Restrict GitHub requests to approved hosts. Never fetch arbitrary links from commits. Exclude private repos and full diffs in the first release.
- Explain what leaves the device. Discard raw audio after processing by default. Never log transcripts, access tokens or private source content. Allow deletion of drafts and generated media. Do not promise deletion from external platforms.
- Enforce ownership on every read and write, with row-level security for shared storage. Test that another member cannot publish as the author. Public pages expose only allowlisted fields. Require permission before including a teammate's recordings.
- Mask potential secrets before sending data to a model. Block sharing until detected secrets are removed. Sanitize Markdown and disallow executable HTML. Require valid source references and flag evidence gaps for human review.
- Time out stalled requests, preserve typed edits, and offer explicit retries. Avoid retrying paid requests with ambiguous completion. On GitHub failure allow transcript-only drafting and label it. Never simulate live API success or engagement.

## 7. Validation and release gates

These are proposed targets, not measurements. Capture baseline and results with consent. Keep sample and live runs separate.

| Test | Release evidence |
| --- | --- |
| First useful draft | At least four of five volunteer builders produce and export a draft unaided. Record time and where they got stuck. |
| Effort | Compare writing from scratch against using a ping for similar changes. Target half the median time to a shareable draft. Record edits and reasons. |
| Latency | For 20 warm runs on 30-second clips, target median stop-to-editable-draft under 15 seconds. Report p95, errors and network conditions. Exclude recording, human review and platform publication. |
| Accuracy | Review 20 fixture cases including ambiguous authorship, numbers, future work and malicious commit instructions. No invented measurements or deployment claims in accepted drafts. |
| Rules | Test missing and duplicate tags, manual edits, translation, long links and Markdown rendering. All required tokens present exactly once in valid exports. |
| Language coverage | Start with English, Tanglish and Hinglish. Test Hindi, Tamil, Telugu, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi and Odia where supported. Track input, translation and narration separately. |
| Language quality | For each claimed language, test three representative inputs with a fluent reviewer. Verify meaning, names, code identifiers and numbers. Mark unverified capabilities as experimental. English and mixed variants do not inflate the count. |
| Event boundary | Test 23:59 and 00:00 IST, late review, duplicate links, a sixth post and a team member's separate counter. Previous points and credit usage survive rollover. |
| Reliability | Test denied microphone, offline mode, expired session, 429, malformed output, repeated taps and budget cutoff. No lost edits or duplicate publications. |
| Privacy | In a signed-out browser verify private drafts, removed entries, unpublished replay sources and another user's data cannot be read. |

## 8. Delivery plan and demonstration

| Date, IST | Work | Evidence to keep |
| --- | --- | --- |
| Dec 25 | PRD, blueprint and manual DEV baseline. Check wall and checkpoint status separately. | Initial commit, sketch and published article URL |
| Dec 26 | Build capture, transcript correction, GitHub selection, 105B generation, rules and Markdown export. Deploy a protected demo. | Working voice-to-DEV clip and first assisted update |
| Dec 27 | Add Radar, journal, translation and pilot testing. Check direct publishing feasibility without blocking export. | Tester feedback, language matrix and a public journal link |
| Dec 28 | Build Replay and Bulbul narration. Improve mobile experience, failure handling and privacy. Freeze scope. | Narrated timeline, test results and useful product feedback |
| Dec 29 | Verify the live site in a clean browser, finalize setup steps, record demo, publish the journey and complete the official submission. | Live link, repository, video, story and submission receipt |

Aim to submit by **8 PM IST on December 29**. The official window closes at **12 AM IST on December 30**. Follow [Discord](https://discord.com/invite/5rAsykttcs) for team and final forms. Keep one meaningful Git commit per completed change and verify each authorized push. If the schedule slips, cut optional publishing, advanced analytics and video export first. Protect the complete draft flow and a readable timeline.

### 90-second demo

- **0–15 seconds** — Show the original one-file repo and manual DEV post. Explain the decision to enter Post More Online without an x.com account.
- **15–40 seconds** — Record a mixed-language note about a real fix. Select the matching commits and exclude an unrelated change.
- **40–60 seconds** — Inspect evidence, correct a term, show the event checks and copy the DEV Markdown.
- **60–80 seconds** — Open the public journal and play a short narrated replay of actual milestones. Identify which posts were manual and which were assisted.
- **80–90 seconds** — Share measured time saved or one concrete lesson from testing. End on the live link.

### Open decisions

Confirm supported language pairs and model access, credit expiry, platform posting permissions, team scoring, and overnight post attribution with the relevant providers or organizers. Until then, keep manual export, individual tracking and conservative budget controls. Add verified deployment, article and demo URLs only when available.

## 9. Addendum — social previews and direct publishing (December 26, 2026)

This change adds a social step to the Studio. Recording, drafting, copying, formatting and Radar keep working without any social account. Direct publishing is opt-in per browser session and only appears when the server operator configures provider apps. On December 27, 2026 the user-facing name **X** was changed to **x.com**; internal platform IDs and environment variable names are unchanged. The same change added a dedicated LinkedIn flow, the `/privacy` page and a footer Privacy link; see §9.4.

### 9.1 Formats and previews

- **Tabs.** LinkedIn, x.com, x.com thread and Threads. Each tab has its own editable text area, live preview, copy/composer actions, status line and results.
- **LinkedIn.** One plain-text post up to 3,000 characters. The preview is a feed: a background with a top bar (author avatar and an inactive search box) above the post card. The post folds after three rendered lines behind a **…more** control that expands in place; the fold is measured against the selected desktop or phone width.
- **x.com.** Counted with x.com's weighted rules using `twitter-text` 3.1.0 (URLs count as 23, most emoji as 2). A single x.com version stays one post; when over 280 weighted characters it is blocked and the Studio points to the x.com thread tab. **x.com thread** splits into numbered connected posts of at most 280 weighted characters each, up to 25 parts, preserving commit links and evidence.
- **Threads.** 500 characters per post, counted per visible grapheme with emoji counted at their UTF-8 byte length (up to 4). Longer drafts split into a numbered chain of up to 25 posts.
- **Tags and blockers.** Missing event tags (`@SarvamAI`, `@SarvamForDevs`, `#SarvamYearEndHackathon`) are appended once by the formatter for every platform. Every copy, composer open and publish re-checks that each tag appears exactly once and that no likely credential is present. The client blocks the action; the server checks again before publishing.
- **Previews.** Approximate styling only and labeled **Approximate preview**, with no platform logos, left menus, trends, ads or invented engagement counts. Previews render full width below the editor and review cards. **x.com** and **x.com thread** show a 600px timeline column with **For you / Following** tabs, a composer showing the draft with a character ring and an inactive **Post** button, then the finished post(s); **Light/Dim/Dark** and **Desktop/Phone** controls sit in a side panel that moves above the column on narrow screens. **LinkedIn** shows a feed background, a top bar with the author avatar and an inactive search box, then the post card, keeping **Desktop/Phone** and theme controls. Each post shows an avatar or initial, name, handle or headline, timestamp, an inactive action row and highlighted links, hashtags and mentions. **LinkedIn**, **x.com** and **x.com thread** use `app/studio/PostPreviewPanel.tsx`, fed the exact strings copy and publish use (one string per x.com thread part; long link labels are shortened for display on x.com). **Threads** keeps its chain preview with **Light/Dark**. **Preview as** (name, handle, optional avatar URL) is stored only in this browser's `localStorage`; blank fields use the connected account's details when available, otherwise placeholders.
- **Copy and composers.** Copy single posts or each thread/chain part. x.com opens `https://x.com/intent/tweet?text=…`; Threads opens `https://www.threads.com/intent/post?text=…`. Both prefills carry part 1 only. LinkedIn has no documented text-prefill intent, so the Studio copies the text, then opens the feed composer for the user to paste.

### 9.2 Direct publishing

- **Routes.** `GET /api/auth/[platform]/start`, `GET /api/auth/[platform]/callback`, `POST /api/auth/[platform]/disconnect`, `GET /api/social/accounts`, `POST /api/publish/[platform]` for `x` and `threads`. LinkedIn uses its own routes: `GET /api/auth/linkedin/start`, `GET /api/auth/linkedin/callback`, `GET /api/auth/linkedin/status`, `POST /api/auth/linkedin/disconnect` and `POST /api/publish/linkedin` (alias `POST /api/linkedin/publish`).
- **Adapters.** `lib/x.ts` handles x.com connections and single posts. Threads uses `lib/social/` and the generic routes. `lib/linkedin.ts` holds LinkedIn's connect, status, disconnect and publish logic used by its dedicated routes.
- **Scopes.** x.com: `tweet.read`, `tweet.write`, `users.read` with OAuth 2.0 Authorization Code + PKCE. LinkedIn: `openid`, `profile`, `w_member_social`. Threads: `threads_basic`, `threads_content_publish`; `threads_manage_replies` is only added when the operator opts in with `THREADS_MANAGE_REPLIES=true`.
- **Sessions.** Access and refresh tokens are sealed with AES-256-GCM into `httpOnly`, `Secure`, `SameSite=Lax` cookies using the server-only `SOCIAL_TOKEN_KEY`. Cookie size is checked against the 4 KB budget. OAuth state is sealed in a short-lived, path-scoped cookie and verified on callback (with the PKCE verifier for x.com). LinkedIn uses an encrypted `li_session` cookie (`HttpOnly`, `SameSite=Lax`, `Secure` on HTTPS, lifetime matching the token) and a 10-minute `li_state` cookie. No token is stored in server files, browser storage, URLs, client code or logs.
- **Refresh and expiry.** For Threads, tokens close to expiry are refreshed before publishing. LinkedIn tokens are not refreshed; when the token expires or LinkedIn returns 401 the Studio clears `li_session`, shows that the connection expired and asks the user to reconnect. A rejected refresh or a 401 from the provider clears the session and asks the user to reconnect. The refreshed cookie is re-issued.
- **Server-side publish checks.** Same-origin, JSON, size-capped requests only; per-browser-session rate limits and an in-flight publish lock reject double clicks; full re-validation of parts, limits, tags and credentials.
- **Confirmation dialog.** Every publish first opens a modal naming the platform, the connected account, the final text (each part), any thread warning, and for x.com the estimated API cost. Nothing posts without pressing the confirm button. There is no auto-post and no scheduling.
- **x.com.** Single posts require `X_PUBLISHING=on` and a handle permitted by `X_ALLOWED_HANDLES`. Thread parts are copied manually. The estimated pay-per-use cost is shown before confirming: $0.015 per post, $0.200 per post containing a link (rates checked 2026-12-26; x.com can change them).
- **LinkedIn.** `POST /rest/posts` with a `LinkedIn-Version` header (defaults to `202611`), `little`-format escaping for reserved characters, and author set to the authenticated member only. Company pages are out of scope. Publishing requires `LINKEDIN_PUBLISHING=on`; connecting and status work with only `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_REDIRECT_URI` and `SOCIAL_TOKEN_KEY`.
- **Threads.** Text container then publish, long-lived token exchange and refresh, `reply_to_id` for chain parts, and permalink lookup for the returned URL. Full connected chains require the reply-management permission noted above.
- **Partial failure and resume.** Parts post in order. If a part is definitely rejected, the response lists posted parts and their URLs and returns an encrypted resume token valid for one hour and bound to the platform and exact text. **Resume remaining N parts** sends only the rest. If the outcome is unclear, the response never includes a resume token: the UI lists any confirmed posts, says the outcome needs a manual check and never retries automatically.
- **After publishing.** On Threads each returned post URL is shown, and **Log in Ping Radar** stores a one-time prefill for `/radar?log=1`. LinkedIn shows **Posted 1 post to LinkedIn.** with a **View post** link when LinkedIn returns a URL.

### 9.3 Out of scope and open verification

- Not built: engagement metrics, scheduled or timed posting, company pages, team accounts, server-side session storage, automatic retry of failed or ambiguous requests.
- Verified by mocked unit, route and browser tests only. Real x.com, LinkedIn and Threads OAuth and publishing were not exercised while building this change; the LinkedIn composer URL, LinkedIn post URL format, provider app-review requirements, and current x.com billing rules must be confirmed with live credentials before relying on them.
- The Threads reply scope limitation, the 60-day cookie sessions, in-memory rate limits and the need for HTTPS or a loopback browser that accepts `Secure` cookies are documented in `README.md`.

### 9.4 LinkedIn live flow, privacy and naming (December 27, 2026)

- **Scope.** LinkedIn-only release on branch `feature/linkedin-live`, preparing the live site `https://ship-ping.vercel.app`. No post was published, no Vercel setting was changed and nothing was merged.
- **Studio flow.** In **Social accounts**, **Connect LinkedIn** sends the visitor through LinkedIn OAuth and returns to `/studio?linkedin=connected`. The card then shows **Connected as `<name>`** with the headline and picture when available, plus **Disconnect LinkedIn**. Under the LinkedIn preview, and only when `LINKEDIN_PUBLISHING=on`, a connected visitor can edit the LinkedIn text and press **Post to LinkedIn** → confirmation dialog → **Post now** → **Posted 1 post to LinkedIn.** with a **View post** link. Cancel/Escape sends nothing. Drafts, previews and copy keep working without connecting, and the browser draft in `localStorage` survives the OAuth round trip.
- **Publish endpoint.** `POST /api/publish/linkedin` (alias `POST /api/linkedin/publish`) requires same-origin JSON, `LINKEDIN_PUBLISHING=on`, an encrypted `li_session`, a per-browser publish lock and rate limit, one plain-text part up to 3,000 characters, no likely credentials, and each event tag exactly once. Errors clear the session on 401 and tell the Studio to refresh connection status. There is no auto-retry; an unclear result is reported for manual checking. Legacy `ping_linkedin` cookies and the legacy `ping_linkedin` session field are still accepted.
- **Cookies.** `li_session` holds the LinkedIn access token, expiry, member id, name, headline and picture URL, encrypted with AES-256-GCM using `SOCIAL_TOKEN_KEY`; `li_state` holds the ten-minute OAuth nonce. Both are `HttpOnly` and `SameSite=Lax`; `Secure` is set when the redirect URI is HTTPS. The existing `ping_sid` cookie identifies a browser for rate limits and publish locks.
- **Privacy page.** `/privacy` is linked from the footer and describes the data the Studio handles: LinkedIn profile fields and tokens, cookies, browser `localStorage` keys, public GitHub requests, Sarvam AI requests, hosting request logs, and how to disconnect or clear local data. The page links to the maintainer. A dedicated private contact channel is still needed.
- **Naming.** All user-facing references to **X** were changed to **x.com** (tabs, headings, buttons, preview labels, error messages, README and PRD). Internal platform IDs such as `"X"` and `"X thread"`, and environment variable names such as `X_CLIENT_ID`, are unchanged.
- **Deployment variables.** `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_REDIRECT_URI` (`https://ship-ping.vercel.app/api/auth/linkedin/callback` on Vercel), `SOCIAL_TOKEN_KEY` and `LINKEDIN_PUBLISHING` (set to `on` to enable posting). `LINKEDIN_VERSION` is optional.
- **Source note.** `linkedin-publish.zip` was not present in the repository or local download/temp locations when this work was prepared; the publish implementation was written directly against the existing LinkedIn adapter and LinkedIn API.
