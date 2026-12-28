# [ship]ping

**You ship the code. We ping the world.**

[Watch the 26-second walkthrough](https://ship-ping.vercel.app/day4.mp4) · [Open the build story](https://ship-ping.vercel.app/story) · [Try the recorded review](https://ship-ping.vercel.app/studio?demo=proof) · [Set up locally](#local-setup)

I don't have an x.com account. I don't like posting on LinkedIn. I picked **Post More Online** for the Sarvam AI Year-End Hackathon because I wanted to build something I'd actually use.

The idea behind **[ship]ping** is simple. Tell a teammate what finally worked, in whatever mix of languages comes naturally. Pick the commits that go with the story. Get an editable post that sounds like you, with a way to check what it says before you share it.

[Open the Studio](https://ship-ping.vercel.app/studio) · [Try a sample](https://ship-ping.vercel.app/studio?demo=1) · [Ping Radar](https://ship-ping.vercel.app/radar) · [Read our build journal](https://ship-ping.vercel.app/journal?repo=lechakrawarthy/-ship-ping)

## Day 4 · Ten languages and a broken second click

A friend tried Hindi and then Malayalam on the same draft. Ten separate single-language checks had missed the bug. The editor treated the latest translation as English. Now each translation starts from the English original, and you can return to an edited version without spending more credits. Changing the English source marks earlier versions for review. [Inspect the fix](https://github.com/lechakrawarthy/-ship-ping/commit/e95c446) · [Run the regression](tests/switch.spec.ts)

### A one-minute walkthrough

1. [Watch the live run](https://ship-ping.vercel.app/day4.mp4). A synthetic voice describes the fix in local Studio. We add an unsupported claim about 500 languages, check and correct it, then switch languages and copy the result. The website uses a visitor key for live calls.
2. [Open the no-key example](https://ship-ping.vercel.app/studio?demo=proof). Open a sentence, compare it to the author-selected evidence, choose **Use recorded edit**, and copy or undo. This separate example uses the earlier replay feature. Editing invalidates recorded scores.
3. Under **Share a claim with its commit**, select one line and one commit. Write a short before description and preview the exact public payload. A shared URL includes these fields in its fragment. Anyone with the link can keep it. It excludes the rest of the note, other commits and audio.

[Watch a first-time user](https://ship-ping.vercel.app/checkpoint-3.mp4#t=96) ask if checking sources means plagiarism detection. We changed the label to **Check my draft against my note and commits**. A separate live test confirmed Hindi and Malayalam in one session. Native-speaker quality review is pending.

### Workspace workflows

| Product | Input and output | Try it |
| --- | --- | --- |
| Sarvam Voice Agents | A private Shubh agent asks for consent, changes, evidence and plans. We tested it in Sarvam's Chat simulator with scripted answers. Studio can import the answers or its Call summary. | [Test instructions](docs/voice-agent.md) · [Redacted exchange](app/studio/interview.json) · [Open Studio](https://ship-ping.vercel.app/studio?demo=1) and choose **Try the Voice Agents interview** |
| Indus Cowork | Two public journal entries become a recap with original links, pending work and a question. Radar validates URLs against the selection before opening the editable result. | [Open Radar](https://ship-ping.vercel.app/radar#cowork) and choose **Try Cowork example** · [Response](app/radar/cowork.json) · [Validator and reusable brief](lib/cowork.ts) |

Both workflows are user-mediated imports. Studio does not place calls and Radar does not control a Cowork account. To run a new recap, select entries in Radar, inspect the public preview, copy the brief to Indus Cowork, then paste the JSON back. The validator checks links and shape. Review the wording yourself. A missing, duplicate or substituted source is rejected.

## Day 3 · Can you spot the invented claim?

[Interactive demo](https://ship-ping.vercel.app/demo) · [English recording](https://ship-ping.vercel.app/demo-15s.mp4) · [Telugu dub](https://ship-ping.vercel.app/demo-15s-te-IN.mp4)

Watch the 15-second recording. Then compare six lines against the note and commit. We deliberately planted three mistakes in a sample draft. Reveal the Prism scores and see what Gemma changed. The demo replays [saved responses](app/demo/session.json) without spending credits. Six examples illustrate the workflow without establishing accuracy on other posts.

| Task | How it works |
| --- | --- |
| Capture | [Saaras and Dictate](app/studio/provider.ts) transcribe voice notes. Dictate accepts developer vocabulary. [Document AI](lib/document.ts) reads cropped English screenshots for review. |
| Draft | Sarvam 105B turns a note and selected changes into editable Markdown. |
| Verify | [Prism](lib/review.ts) scores support for each line against supplied evidence. A low score invites review. A high score cannot prove the underlying note is true. |
| Revise | Token Factory runs Gemma 4 to suggest a rewrite. Compare, accept or undo before copying. |
| Share | [Mayura](lib/translation.ts) translates prose. [Bulbul](lib/replay.ts) narrates chapters. [Content Studio](scripts/dub.mjs) dubbed the demo using the Ishita preset. |

### Optional author tools

- [Managed Agents](scripts/recap.mjs) generated a private recap from our public journal. Run `node --experimental-strip-types scripts/recap.mjs --brief` offline to inspect up to seven entries. To create an agent, run `node --experimental-strip-types --env-file=.env.local scripts/recap.mjs --setup` once, save the printed ID assignment in .env.local, then repeat without --setup to request a digest. Check dates and links before sharing. This CLI is separate from the Indus Cowork workflow above.
- **Import an interview** in Studio previews speaker answers from Voice Agents JSON locally. Only import interviews with permission. Remove personal details before adding answers to a saved note. With a separate workspace key in SARVAM_VOICE_API_KEY, `node --experimental-strip-types --env-file=.env.local scripts/interview.mjs ORG WORKSPACE APP INTERACTION` prints filtered JSON for an existing interview. We tested the import with [synthetic English and Telugu answers](tests/interview.spec.ts). The separate workspace transcript API client has not been run with a workspace key.

## Studio access

The public site works without an account for recording, playback, GitHub inspection, Markdown formatting, preview, tracking and journal links. For live AI, choose **Connect Sarvam** and use your own key. Requests go directly from the browser to Sarvam with the key in memory. Refresh or disconnect to clear it. Never paste a key into the draft.

Drafting for social networks also needs no account: edit and preview versions for LinkedIn, x.com, x.com thread and Threads, copy them or open the platform composer. Direct publishing from your own connected account is optional and only appears when the server is configured with social app credentials (see [Enable direct social publishing](#enable-direct-social-publishing-optional)). Drafts stay in this browser when you connect an account.

We verified the live flow in Chrome with a synthetic English recording and the first public commit. The transcript matched the spoken words and the editable draft included the selected commit link and all three event tags. Mixed-language testing with real speakers is next.

![The landing page with the orange envelope courier](docs/landing.png)

## What a ping looks like

Imagine saying this after a long debugging session.

> Inniku finally login work aagudhu. Oru chinna typo dhaan!

You select two commits, `Fix OAuth callback URL` and `Add sign-in regression test`. Here's an example of the draft we'd like to produce.

> Login finally works. The culprit? One typo in the OAuth callback URL. I added a sign-in test so I can catch it next time.

The voice note captures the relief. The commits supply the technical detail. You can remove a commit, check a claim, edit the wording and decide where the story goes.

## What works today

| Experience | What you can do |
| --- | --- |
| **Send a Ping** | Record up to a minute, correct the transcript and select recent changes. |
| **Ping Rules** | Toggle the hackathon tags. Catch missing mentions, overlong posts and unsupported claims before sharing. |
| **DEV and Journal** | Copy ready-to-publish Markdown or share one public build journal with no social account required. |
| **Ping Radar** | See what you've shipped, which links you submitted and what's still awaiting review. |
| **Social drafts and publishing** | Edit and preview LinkedIn, x.com, x.com thread and Threads versions, copy them or open the composer, and optionally publish from a connected account after a confirmation dialog. LinkedIn has its own connect and publish flow; x.com and Threads use the shared flow. |
| **Journey Replay** | Turn the milestones you choose into a timeline and a narrated build story. |

The Studio shows ten recent public commits on the default branch. Inspect a selected commit to see up to twelve files and changed declarations. Choose whether to include file and symbol names. Raw patches stay out of model prompts.

**Translation.** Generate or write an English draft, select a target language, then use **Translate**. Mayura processes up to eight short passages, each up to 1,000 characters. Use **Restore English** to return to the source. The Studio keeps the commit footer, URLs, code spans and event tags outside the translation. We tested one short sentence in each of ten languages. Check the translation against the original before sharing.

**Radar.** Log a public post URL and manually record its review status. The tracker uses publication dates in India and estimates social points only. It does not submit anything to the organizer. History stays in this browser on this origin.

**Journal.** Select only the summaries you want to share. Radar scans again before export and displays the public text, dates and links. Check for names and private details that pattern matching cannot detect. A snapshot carries its data in the URL fragment. Anyone who gets a copy can keep reading it. For an editable, stable link, download the selected entries as [ship-ping.json](ship-ping.json) and commit the file at the root of your public repository. Open `https://ship-ping.vercel.app/journal?repo=OWNER/REPO` and replace the placeholders. Update that file to change the timeline.

**[Journey Replay](https://ship-ping.vercel.app/journal?repo=lechakrawarthy/-ship-ping).** Play the five recorded Bulbul chapters without a key. Other journals use device speech when available. To make your own WAV, open a draft with Sarvam connected, review the English narration script and choose **Generate audio**. This uses Sarvam credits.

**Platform drafts and previews.** The Studio puts Your update and GitHub changes on the left and Review your post on the right. Select x.com, LinkedIn or Threads to change the preview. Use Edit draft and copy below the cards to edit or copy the text.

- **LinkedIn** stays one plain-text post up to 3,000 characters. Its preview is a feed: a background with a top bar (author avatar and an inactive search box), then the post card. The post folds after three rendered lines behind a **…more** button that expands the rest; the fold is measured against the selected desktop or phone width.
- **x.com** counts with x.com's weighted rules via `twitter-text` (URLs count as 23, most emoji as 2). A single x.com post is never split automatically; if it is over 280 weighted characters, the x.com tab is blocked while **x.com thread** offers numbered replies. **x.com thread** splits the draft into connected parts of at most 280 weighted characters each.
- **Threads** allows 500 characters per post, counted as visible graphemes with emoji sequences charged their UTF-8 byte length (up to 4 each). Longer drafts split into a numbered **Threads** chain of up to 25 parts.
- **Edit draft and copy** below the cards contains the Markdown editor, platform text fields, copy and composer actions. Select x.com and enable **Split into an x.com thread** for connected replies.
- Each preview is labeled **Approximate preview** and offers Desktop/Mobile and Light/Dark controls. Appearance stays selected when switching platforms. Desktop previews include illustrative navigation and side widgets. **Expand preview** opens a larger view. **Preview as** in the draft tools lets you set a name, handle, headline and optional avatar URL.
- **Copy text** copies the edited version. **Open in x.com** and **Open in Threads** open the composer with part 1 prefilled. **Open in LinkedIn** copies the text first and opens the feed composer for you to paste it. Paste later thread parts as replies.

Copying never publishes anything. Without social app credentials on the server, Connect and Publish buttons are absent and the copy/composer buttons work as before. Drafting, previews and copy also work without connecting any account.

**Direct publishing (optional).** When the server has social environment variables set, the **Social accounts** panel can connect x.com, LinkedIn or Threads through OAuth.

- **LinkedIn** uses its own connection card and publish component. Connect LinkedIn → **Connected as `<name>`** (with headline and picture when LinkedIn returns them) → edit the LinkedIn draft → **Post to LinkedIn** → confirm → **View post** link, plus **Disconnect LinkedIn**. Drafts, previews and copy keep working when LinkedIn is not connected. Connecting works once the LinkedIn credentials are configured; **Post to LinkedIn** appears only when `LINKEDIN_PUBLISHING=on` as well. LinkedIn posts one plain-text post to your personal profile; there is no thread/chain resume flow for LinkedIn.
- **x.com and Threads** use the shared generic flow. A connected account adds a **Publish to …** button on that platform's preview tab. Publishing opens a confirmation dialog showing the platform, account, final text and, for x.com, an estimated API cost. Posts go out as replies/chain parts in order; if a later part fails, earlier parts stay published and the dialog offers to resume only the remaining parts. Returned post URLs can be logged in [Ping Radar](/radar?log=1) with one click.

For every platform, if the provider's answer is unclear, the studio says so, shows whatever was posted and never retries automatically. Nothing is scheduled and nothing posts without the confirmation dialog.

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
3. Choose **Format draft** or **Generate with Sarvam 105B**. Review the editable Markdown, check event mentions and copy it. Copying Markdown never publishes anything. Select a platform in Review your post and use Edit draft and copy to prepare its version and copy or open a composer; direct publishing only becomes available after you connect your own account and confirm the dialog. LinkedIn's connect/publish flow and current privacy details are below and on the site's `/privacy` page.

### Enable live Sarvam requests

Copy `.env.example` to `.env.local` if the local file is missing. Set `SARVAM_API_KEY` using [Indus](https://indus.sarvam.ai/), restart the server and refresh the studio. Never prefix the key with `NEXT_PUBLIC_`. Keep it out of screenshots, issues and commits.

Transcription sends audio to [Saaras](https://docs.sarvam.ai/api/api-guides-tutorials/models/saaras) in one or two WAV clips. Generation sends the note and selected commit subjects to [Sarvam 105B](https://docs.sarvam.ai/api/token-factory/chat-completions). These actions consume credits. Drafts and selected changes are saved in browser storage. Raw recordings are temporary. Avoid entering secrets.

### Enable direct social publishing (optional)

Everything in this section is optional. With these variables missing, the Studio hides the Connect controls, keeps the copy and composer buttons working, and shows that direct publishing is not configured. The social tests use mocked providers; no real post was published while building this.

1. Generate a server-only cookie key: `openssl rand -base64 32`. Put it in `SOCIAL_TOKEN_KEY` in `.env.local`. It must decode to exactly 32 bytes (64 hex characters or base64/base64url). Never prefix it with `NEXT_PUBLIC_` and never commit it.
2. Create a developer app for each platform you want. Register the redirect URL `https://YOUR-ORIGIN/api/auth/<platform>/callback` (for local development `http://127.0.0.1:3123/api/auth/<platform>/callback` or `http://localhost:3123/api/auth/<platform>/callback`, matching the `*_REDIRECT_URI` you set):
   - **x.com** — OAuth 2.0 client with scopes `tweet.read`, `tweet.write`, `users.read`, `offline.access`. PKCE is always used, so `X_CLIENT_SECRET` is optional. Set `X_CLIENT_ID` (and `X_CLIENT_SECRET` for a confidential client). Publishing uses `POST /2/tweets`; threads chain replies with `reply.in_reply_to_tweet_id`. x.com's API is pay-per-use: the studio estimates **$0.015 per post** and **$0.200 per post that contains a link** (rates checked 2026-12-26 at [x.com API pricing](https://docs.x.com/x-api/getting-started/pricing); x.com can change them and may require a funded developer plan). The estimate is shown before you confirm and during the publish dialog.
   - **LinkedIn** — an app with **Sign In with LinkedIn using OpenID Connect** (scopes `openid`, `profile`) and the **Share on LinkedIn** product (`w_member_social`). Set `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_REDIRECT_URI` and the shared `SOCIAL_TOKEN_KEY`. Set `LINKEDIN_PUBLISHING=on` when you want the **Post to LinkedIn** button and the publish endpoint enabled; leaving it unset or empty allows connecting and showing **Connected as `<name>`**, but hides the post button and makes `POST /api/publish/linkedin` return 503. `LINKEDIN_VERSION` defaults to `202611` and is sent as the `LinkedIn-Version` header to `POST /rest/posts`. Posts go to your personal member profile only (no company pages). Text is sent as `little` format with reserved characters escaped. Refresh tokens are only issued to apps approved for programmatic refresh; without one, the session lasts until the token expires (about 60 days) and the Studio asks you to reconnect. The composer URL copied before opening (`https://www.linkedin.com/feed/?shareActive=true`) and the returned post URL format (`https://www.linkedin.com/feed/update/<id>/`) are best-known values and were not verified against a live LinkedIn account.
   - **Threads** — a Threads app with scopes `threads_basic` and `threads_content_publish`. Set `THREADS_APP_ID` and `THREADS_APP_SECRET`. The Studio exchanges the authorization code for a long-lived token, refreshes it before expiry, publishes each part with a text container then `threads_publish`, and resolves the post permalink. Connected reply chains use `reply_to_id`, which requires the extra `threads_manage_replies` scope. That scope is only requested when you set `THREADS_MANAGE_REPLIES=true`; enable it only if your Threads app has that permission. Without it, single posts publish; a chain may stop after part 1 with a clear error while manual copy/composer still works.
3. Restart the local server, or redeploy to Vercel with the variables set in the project settings. On the live site `LINKEDIN_REDIRECT_URI` must be `https://ship-ping.vercel.app/api/auth/linkedin/callback`, matching the redirect URL registered in the LinkedIn app. Connect from **Social accounts** in the Studio.

The LinkedIn Studio flow is:

1. Choose **Connect LinkedIn** in **Social accounts**. If you open the local Studio on `127.0.0.1` while the registered redirect host is `localhost`, the start route moves you to the registered host first.
2. LinkedIn returns to `/studio?linkedin=connected`; the Studio restores the draft from this browser, shows **Connected as `<name>`** with the profile headline, and offers **Disconnect LinkedIn**.
3. Edit the LinkedIn version under **Review your post** and press **Post to LinkedIn**. The confirmation dialog shows the account and final text. **Post now** publishes; **Cancel** or Escape sends nothing.
4. Success shows **Posted 1 post to LinkedIn.** with a **View post** link. If the result is unclear, the Studio asks you to check your LinkedIn profile and does not retry automatically. A 401 asks you to reconnect and refreshes the connection status.

### For the Vercel deployment

Set these environment variable names in the Vercel project (values are not checked into this repository):

- `LINKEDIN_CLIENT_ID`
- `LINKEDIN_CLIENT_SECRET`
- `LINKEDIN_REDIRECT_URI`
- `SOCIAL_TOKEN_KEY`
- `LINKEDIN_PUBLISHING` (set to `on` to enable the **Post to LinkedIn** button and publish endpoint)

`LINKEDIN_VERSION` is optional and defaults to `202611`. The privacy page at `/privacy` documents LinkedIn profile data, tokens, cookies, local drafts and Sarvam requests; replace `[CONTACT EMAIL]` there with a monitored contact address before relying on it.

How publishing behaves:

- **Sessions.** Generic provider tokens and profiles live in encrypted cookies (`ping_x`, `ping_threads`) with `HttpOnly`, `Secure` and `SameSite=Lax`, AES-256-GCM encrypted with `SOCIAL_TOKEN_KEY`. LinkedIn uses its own AES-256-GCM encrypted `li_session` cookie (`HttpOnly`, `SameSite=Lax`, and `Secure` when `LINKEDIN_REDIRECT_URI` is HTTPS) whose lifetime follows the LinkedIn token expiry (about 60 days), plus a 10-minute `li_state` cookie for the OAuth handshake. The generic OAuth `state` (and x.com PKCE verifier) travels in a short-lived `ping_oauth_<platform>` cookie scoped to `/api/auth/<platform>`. A signed `ping_sid` cookie only identifies a browser for rate limits and the in-flight lock. Cookie values are checked against the 4 KB browser budget before being set. No tokens are written to disk, logs, URLs or client code. For real OAuth use HTTPS, or `http://localhost` where the browser accepts the cookie settings.
- **Server checks.** Every publish request must be same-origin, JSON, from a browser session with a stored provider session. LinkedIn's publish handler checks the request origin against `LINKEDIN_REDIRECT_URI`'s origin, requires `LINKEDIN_PUBLISHING=on`, and enforces its own session, lock, rate limit and validation before calling LinkedIn. The generic route does the same for x.com and Threads. The server re-validates part count, per-part weighted/character limits, non-empty text, the absence of likely credentials and the presence of every event tag exactly once. These checks also run client-side before every copy, composer open and publish, but the server never trusts the client to have done them.
- **Limits.** In-memory, per-browser-session limits: 10 publish attempts per 10 minutes, 20 OAuth starts per 10 minutes, 30 disconnects per 10 minutes. A second publish for the same browser and platform while one is in flight is rejected with 409. These limits reset when the server restarts and are not shared across serverless instances.
- **Confirmation.** A publish always asks first in a modal showing the platform, account, final text and, for x.com, an estimated API cost. The publish button locks while the request is in flight. Nothing is scheduled, auto-posted or retried automatically.
- **Partial and unclear results.** For x.com and Threads, a thread publishes parts in order. If part N is clearly rejected, the response lists the parts already posted and returns an encrypted, 1-hour resume token bound to the exact text; **Resume remaining** sends only the remaining parts. If the provider response is unclear (timeout, dropped connection, ambiguous server error), the Studio lists any confirmed posts, reports that the outcome needs a manual check and offers no resume or retry. A 401 or rejected refresh clears the stored session and asks you to reconnect. LinkedIn publishes one post at a time, so there is no chain resume; an unclear result likewise needs a manual check and is never retried automatically.
- **Ping Radar.** On success the shared x.com/Threads result shows each returned post URL and a **Log in Ping Radar** link that prefills one Radar entry through a one-time `localStorage` value. The LinkedIn result shows the returned **View post** link and a Dismiss action.
- **Not built.** Engagement metrics, scheduled or timed publishing, company pages, team accounts, automatic retries, and server-side token storage are not part of this change. x.com may bill per request even when a call fails; the estimate is a pre-publish estimate, not a bill.

### Verification and deployment limits

- `npm test` runs the local unit and mocked provider tests, including format splitting and x.com weighted counting (`tests/formats.test.mjs`), OAuth/token/publish adapters (`tests/social.test.mjs`), the social API routes (`tests/social-api.test.mjs`) and LinkedIn's connect/publish handler (`tests/linkedin.test.mjs`).
- With Chrome installed and the dev server running, use `npx playwright test '.*spec.ts'` to check layout, recording, drafts, social previews, the LinkedIn connect/edit/confirm/disconnect flow and journal sharing. Social preview tests stub `/api/social/accounts`, `/api/auth/linkedin/status` and `/api/publish/...`; no provider is contacted. Set `PREVIEW_URL` to the public deployment to include key isolation and the hosted journal tests. AI calls in these browser tests are mocked.
- `npm run build` checks the production build. Stop the dev server before using `npm start` on the same port.
- Live OAuth connections and real publishing were **not** exercised against x.com, LinkedIn or Threads while building this change. The LinkedIn flow and its publish route are verified with mocked LinkedIn responses; confirm the LinkedIn app products, redirect URL and token behaviour with live credentials before relying on them. See `AUDIT.md` for the baseline audit and the list of unverified items.

The local server binds to loopback and limits paid requests in memory. The Vercel deployment does not use a shared Sarvam key. Use the browser session option for individual access. Do not expose a configured local instance through a public proxy; the social token key protects session cookies but the in-memory rate limits and publish lock are per instance.

**What would you leave out of your Git history before turning it into a public post?** Share an example with fictional data in [Issues](https://github.com/lechakrawarthy/-ship-ping/issues).

[@SarvamAI](https://x.com/SarvamAI) · [@SarvamForDevs](https://x.com/SarvamForDevs) · #SarvamYearEndHackathon
