# [ship]ping

**You ship the code. We ping the world.**

[Watch the 37-second demo](https://ship-ping.vercel.app/demo.mp4) · A synthetic English voice note goes through the local Studio with live Sarvam requests. The public replay works without a key.

I don't have an X account. I don't like posting on LinkedIn. I picked **Post More Online** for the Sarvam AI Year-End Hackathon because I wanted to build something I'd actually use.

The idea behind **[ship]ping** is simple. Tell a teammate what finally worked, in whatever mix of languages comes naturally. Pick the commits that go with the story. Get an editable post that sounds like you, with a way to check what it says before you share it.

[Open the Studio](https://ship-ping.vercel.app/studio) · [Try a sample](https://ship-ping.vercel.app/studio?demo=1) · [Ping Radar](https://ship-ping.vercel.app/radar) · [Read our build journal](https://ship-ping.vercel.app/journal?repo=lechakrawarthy/-ship-ping)

**Day 2 · December 26, 2026.** The public site works without an account for recording, playback, GitHub inspection, Markdown formatting, preview, tracking and journal links. For live AI, choose **Connect Sarvam** and use your own key. Requests go directly from the browser to Sarvam with the key in memory. Refresh or disconnect to clear it. Never paste a key into the draft.

Drafting for social networks also needs no account: edit and preview versions for LinkedIn, X, X thread and Threads, copy them or open the platform composer. Direct publishing from your own connected account is optional and only appears when the server is configured with social app credentials (see [Enable direct social publishing](#enable-direct-social-publishing-optional)).

We verified the live flow in Chrome with a synthetic English recording and the first public commit. The transcript matched the spoken words and the editable draft included the selected commit link and all three event tags. Mixed-language testing with real speakers is next.

![The landing page with the orange envelope courier](docs/landing.png)

## What a ping looks like

Imagine saying this after a long debugging session.

> Inniku finally login work aagudhu. Oru chinna typo dhaan!

You select two commits, `Fix OAuth callback URL` and `Add sign-in regression test`. Here's an example of the draft we'd like to produce.

> Login finally works. The culprit? One typo in the OAuth callback URL. I added a sign-in test so I can catch it next time.

The voice note captures the relief. The commits supply the technical detail. You'll be able to remove a commit, check a claim, edit the wording and decide where the story goes.

## What we're building

| Experience | What you'll be able to do |
| --- | --- |
| **Send a Ping** | Record up to a minute, correct the transcript and select changes since your last update. |
| **Ping Rules** | Save event requirements once. Catch missing mentions, overlong posts and unsupported claims before sharing. |
| **DEV and Journal** | Copy ready-to-publish Markdown or share one public build journal with no social account required. |
| **Ping Radar** | See what you've shipped, which links you submitted and what's still awaiting review. |
| **Social drafts and publishing** | Edit and preview LinkedIn, X, X thread and Threads versions, copy them or open the composer, and optionally publish from a connected account after a confirmation dialog. |
| **Journey Replay** | Turn the milestones you choose into a timeline and a narrated build story. |

The Studio shows ten recent public commits on the default branch. Inspect a selected commit to see up to twelve files and changed declarations. Choose whether to include file and symbol names. Raw patches stay out of model prompts.

**Translation.** Generate or write an English draft, select a target language, then use **Translate**. Mayura processes up to eight short passages, each up to 1,000 characters. The Studio keeps the commit footer, URLs, code spans and event tags outside the translation. We tested one short sentence in each of ten languages. Check the translation against the original before sharing.

**Radar.** Log a public post URL and manually record its review status. The tracker uses publication dates in India and estimates social points only. It does not submit anything to the organizer. History stays in this browser on this origin.

**Journal.** Check only the summaries you want to share. A snapshot carries its data in the URL fragment. Anyone who gets a copy can keep reading it. For an editable, stable link, download the selected entries as [ship-ping.json](ship-ping.json) and commit the file at the root of your public repository. Open `https://ship-ping.vercel.app/journal?repo=OWNER/REPO` and replace the placeholders. Update that file to change the timeline.

**[Journey Replay](https://ship-ping.vercel.app/journal?repo=lechakrawarthy/-ship-ping).** Play the three recorded Bulbul chapters without a key. Other journals use device speech when available. To make your own WAV, open a draft with Sarvam connected, review the English narration script and choose **Generate audio**. This uses Sarvam credits.

**Platform drafts and previews.** Open **Adapt for each network** to edit and preview four versions of the same draft: **LinkedIn**, **X**, **X thread** and **Threads**.

- **LinkedIn** stays one plain-text post up to 3,000 characters. Its preview is a feed: a background with a top bar (author avatar and an inactive search box), then the post card. The post folds after three rendered lines behind a **…more** button that expands the rest; the fold is measured against the selected desktop or phone width.
- **X** counts with X's weighted rules via `twitter-text` (URLs count as 23, most emoji as 2). A single X post is never split automatically; if it is over 280 weighted characters, the X tab is blocked while **X thread** offers numbered replies. **X thread** splits the draft into connected parts of at most 280 weighted characters each.
- **Threads** allows 500 characters per post, counted as visible graphemes with emoji sequences charged their UTF-8 byte length (up to 4 each). Longer drafts split into a numbered **Threads** chain of up to 25 parts.
- Each tab has its own editable text area, live preview and status line. Threads show a **Copy part N** button per part. Every copy, composer and publish action re-checks event tags and possible credentials first, and length limits are checked before sending.
- Previews are approximate styling, not screenshots, and each is labeled **Approximate preview**. They render full width below the editor and review cards, not inside the narrow review card. They show an avatar (or initial), name, handle or headline, timestamp, an inactive action row and highlighted links, hashtags and mentions, with no platform logos, left menus, trends, ads or invented engagement counts. **LinkedIn**, **X** and **X thread** share `app/studio/PostPreviewPanel.tsx`, fed the exact strings copy and publish use (one string per X thread part; long link labels are shortened for display on X). **X** and **X thread** show a 600px timeline column with **For you / Following** tabs, a composer displaying the draft with a character ring and an inactive **Post** button, then the finished post(s), with **Light/Dim/Dark** and **Desktop/Phone** settings in a side panel that moves above the column on narrow screens; **LinkedIn** keeps **Desktop/Phone** and **Light/Dim/Dark** switches above its feed. **Threads** keeps its chain preview with **Light/Dark**. **Preview as** stores a display name, handle and optional avatar URL only in this browser's `localStorage`; blank fields fall back to the connected account when available, otherwise to placeholders.
- **Copy text** copies the edited version. **Open X composer** and **Open Threads composer** open the official intent URLs with part 1 prefilled. LinkedIn has no documented text-prefill intent, so **Open LinkedIn composer** copies the text first and then opens the feed composer — paste it there. Threads composers open with part 1 only; paste later parts as replies, or publish the whole chain when connected.

Copying never publishes anything. Without social app credentials on the server, Connect and Publish buttons are absent and the copy/composer buttons work as before.

**Direct publishing (optional).** When the server has the social environment variables set, the **Social accounts** panel can connect X, LinkedIn or Threads through OAuth. A connected account adds a **Publish to …** button on that platform's preview tab. Publishing always opens a confirmation dialog showing the platform, account, final text and, for X, an estimated API cost. Posts go out as replies/chain parts in order; if a later part fails, earlier parts stay published and the dialog offers to resume only the remaining parts. If the provider's answer is unclear, the studio says so, shows whatever was posted and never retries automatically. Returned post URLs can be logged in [Ping Radar](/radar?log=1) with one click. Sessions last up to 60 days in encrypted cookies; nothing is scheduled and nothing posts without the confirmation dialog.

## Follow the build

- Read the [product requirements and acceptance tests](PRD.md).
- See the [original Day 1 notes](prd.txt). They use the early working name. The current name is **[ship]ping**.
- Follow the [Sarvam AI Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) and its [FAQ](https://www.sarvam.ai/year-end-hackathon/faq). Our track is Resolution 07, Post More Online.

## Local setup

Use Node.js 24 and npm. From a fresh checkout, run the following commands.

```sh
git clone https://github.com/lechakrawarthy/-ship-ping.git
cd ./-ship-ping
npm ci
npm run dev
```

Open [the landing page](http://127.0.0.1:3123) or [try the sample](http://127.0.0.1:3123/studio?demo=1). The sample is isolated from your own drafts and always uses local formatting.

1. In [the studio](http://127.0.0.1:3123/studio), record up to 60 seconds. Without a key, play it back and type a note. With a key, choose **Transcribe with Saaras** and review the transcript.
2. Enter `lechakrawarthy/-ship-ping` or another public GitHub repository. Click **Fetch** and choose relevant commits. Skip this step for a note-only draft.
3. Choose **Format draft** or **Generate with Sarvam 105B**. Review the editable Markdown, check event mentions and copy it. Copying Markdown never publishes anything. Open **Adapt for each network** to prepare per-network versions and copy or open a composer; direct publishing only becomes available after you connect your own account and confirm the dialog.

### Enable live Sarvam requests

Copy `.env.example` to `.env.local` if the local file is missing. Set `SARVAM_API_KEY` using [Indus](https://indus.sarvam.ai/), restart the server and refresh the studio. Never prefix the key with `NEXT_PUBLIC_`. Keep it out of screenshots, issues and commits.

Transcription sends audio to [Saaras](https://docs.sarvam.ai/api/api-guides-tutorials/models/saaras) in one or two WAV clips. Generation sends the note and selected commit subjects to [Sarvam 105B](https://docs.sarvam.ai/api/token-factory/chat-completions). These actions consume credits. Drafts and selected changes are saved in browser storage. Raw recordings are temporary. Avoid entering secrets.

### Enable direct social publishing (optional)

Everything in this section is optional. With these variables missing, the Studio hides every Connect button, keeps the copy and composer buttons working, and shows that direct publishing is not configured. The social tests use mocked providers; no real post was published while building this.

1. Generate a server-only cookie key: `openssl rand -base64 32`. Put it in `SOCIAL_TOKEN_KEY` in `.env.local`. It must decode to exactly 32 bytes (64 hex characters or base64/base64url). Never prefix it with `NEXT_PUBLIC_` and never commit it.
2. Create a developer app for each platform you want. Register the redirect URL `https://YOUR-ORIGIN/api/auth/<platform>/callback` (for local development `http://127.0.0.1:3123/api/auth/<platform>/callback`, or whatever `*_REDIRECT_URI` you set):
   - **X** — OAuth 2.0 client with scopes `tweet.read`, `tweet.write`, `users.read`, `offline.access`. PKCE is always used, so `X_CLIENT_SECRET` is optional. Set `X_CLIENT_ID` (and `X_CLIENT_SECRET` for a confidential client). Publishing uses `POST /2/tweets`; threads chain replies with `reply.in_reply_to_tweet_id`. X's API is pay-per-use: the studio estimates **$0.015 per post** and **$0.200 per post that contains a link** (rates checked 2026-12-26 at [X API pricing](https://docs.x.com/x-api/getting-started/pricing); X can change them and may require a funded developer plan). The estimate is shown before you confirm and during the publish dialog.
   - **LinkedIn** — an app with **Sign In with LinkedIn using OpenID Connect** (scopes `openid`, `profile`) and the **Share on LinkedIn** product (`w_member_social`). Set `LINKEDIN_CLIENT_ID` and `LINKEDIN_CLIENT_SECRET`; `LINKEDIN_VERSION` defaults to `202611` and is sent as the `LinkedIn-Version` header to `POST /rest/posts`. Posts go to your personal member profile only (no company pages). Text is sent as `little` format with reserved characters escaped. Refresh tokens are only issued to apps approved for programmatic refresh; without one, the session lasts until the token expires (about 60 days) and the Studio asks you to reconnect. The composer URL copied before opening (`https://www.linkedin.com/feed/?shareActive=true`) and the returned post URL format (`https://www.linkedin.com/feed/update/<id>/`) are best-known values and were not verified against a live LinkedIn account.
   - **Threads** — a Threads app with scopes `threads_basic` and `threads_content_publish`. Set `THREADS_APP_ID` and `THREADS_APP_SECRET`. The Studio exchanges the authorization code for a long-lived token, refreshes it before expiry, publishes each part with a text container then `threads_publish`, and resolves the post permalink. Connected reply chains use `reply_to_id`, which requires the extra `threads_manage_replies` scope. That scope is only requested when you set `THREADS_MANAGE_REPLIES=true`; enable it only if your Threads app has that permission. Without it, single posts publish; a chain may stop after part 1 with a clear error while manual copy/composer still works.
3. Restart the local server. Connect from **Social accounts** in the Studio.

How publishing behaves:

- **Sessions.** Tokens and the connected profile live in encrypted cookies (`ping_x`, `ping_linkedin`, `ping_threads`) with `HttpOnly`, `Secure` and `SameSite=Lax`, AES-256-GCM encrypted with `SOCIAL_TOKEN_KEY`. The OAuth `state` (and X PKCE verifier) travels in a short-lived cookie scoped to `/api/auth/<platform>`. A signed `ping_sid` cookie only identifies a browser for rate limits and the in-flight lock. Cookie values are checked against the 4 KB browser budget before being set. No tokens are written to disk, logs, URLs or client code. Cookies are always marked `Secure`; use HTTPS or `http://localhost` when testing real OAuth in a browser.
- **Server checks.** Every publish request must be same-origin, JSON, from a browser session with a stored provider session. The server re-validates part count, per-part weighted/character limits, non-empty text, the absence of likely credentials and the presence of every event tag exactly once. These checks also run client-side before every copy, composer open and publish, but the server never trusts the client to have done them.
- **Limits.** In-memory, per-browser-session limits: 10 publish attempts per 10 minutes, 20 OAuth starts per 10 minutes, 30 disconnects per 10 minutes. A second publish for the same browser and platform while one is in flight is rejected with 409. These limits reset when the server restarts and are not shared across serverless instances.
- **Confirmation.** A publish always asks first in a modal showing the platform, account, final text and X cost estimate. The publish button locks while the request is in flight. Nothing is scheduled, auto-posted or retried automatically.
- **Partial and unclear results.** A thread publishes parts in order. If part N is clearly rejected, the response lists the parts already posted and returns an encrypted, 1-hour resume token bound to the exact text; **Resume remaining** sends only the remaining parts. If the provider response is unclear (timeout, dropped connection, ambiguous server error), the Studio lists any confirmed posts, reports that the outcome needs a manual check and offers no resume or retry. A 401 or rejected refresh clears the stored session and asks you to reconnect.
- **Ping Radar.** On success the Studio shows each returned post URL and a **Log in Ping Radar** link that prefills one Radar entry through a one-time `localStorage` value.
- **Not built.** Engagement metrics, scheduled or timed publishing, company pages, team accounts, automatic retries, and server-side token storage are not part of this change. X may bill per request even when a call fails; the estimate is a pre-publish estimate, not a bill.

### Verification and deployment limits

- `npm test` runs the local unit and mocked provider tests, including format splitting and X weighted counting (`tests/formats.test.mjs`), OAuth/token/publish adapters (`tests/social.test.mjs`) and the social API routes (`tests/social-api.test.mjs`).
- With Chrome installed and the dev server running, use `npx playwright test '.*spec.ts'` to check layout, recording, drafts, social previews and journal sharing. Social preview tests stub `/api/social/accounts` and `/api/publish/...`; no provider is contacted. Set `PREVIEW_URL` to the public deployment to include key isolation and the hosted journal tests. AI calls in these browser tests are mocked.
- `npm run build` checks the production build. Stop the dev server before using `npm start` on the same port.
- Live OAuth connections and real publishing were **not** exercised against X, LinkedIn or Threads while building this change. See `AUDIT.md` for the baseline audit and the list of unverified items.

The local server binds to loopback and limits paid requests in memory. The Vercel deployment does not use a shared Sarvam key. Use the browser session option for individual access. Do not expose a configured local instance through a public proxy; the social token key protects session cookies but the in-memory rate limits and publish lock are per instance.

**What would you leave out of your Git history before turning it into a public post?** Share an example with fictional data in [Issues](https://github.com/lechakrawarthy/-ship-ping/issues).

[@SarvamAI](https://x.com/SarvamAI) · [@SarvamForDevs](https://x.com/SarvamForDevs) · #SarvamYearEndHackathon
