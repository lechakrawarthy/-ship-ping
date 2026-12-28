# [ship]ping

**You ship the code. We ping the world.**

[Watch the 26-second walkthrough](https://ship-ping.vercel.app/day4.mp4) · [Open the build story](https://ship-ping.vercel.app/story) · [Try the recorded review](https://ship-ping.vercel.app/studio?demo=proof) · [Set up locally](#local-setup)

I don't have an X account. I don't like posting on LinkedIn. I picked **Post More Online** for the Sarvam AI Year-End Hackathon because I wanted to build something I'd actually use.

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
| **Journey Replay** | Turn the milestones you choose into a timeline and a narrated build story. |

The Studio shows ten recent public commits on the default branch. Inspect a selected commit to see up to twelve files and changed declarations. Choose whether to include file and symbol names. Raw patches stay out of model prompts.

**Translation.** Generate or write an English draft, select a target language, then use **Translate**. Mayura processes up to eight short passages, each up to 1,000 characters. Use **Restore English** to return to the source. The Studio keeps the commit footer, URLs, code spans and event tags outside the translation. We tested one short sentence in each of ten languages. Check the translation against the original before sharing.

**Radar.** Log a public post URL and manually record its review status. The tracker uses publication dates in India and estimates social points only. It does not submit anything to the organizer. History stays in this browser on this origin.

**Journal.** Select only the summaries you want to share. Radar scans again before export and displays the public text, dates and links. Check for names and private details that pattern matching cannot detect. A snapshot carries its data in the URL fragment. Anyone who gets a copy can keep reading it. For an editable, stable link, download the selected entries as [ship-ping.json](ship-ping.json) and commit the file at the root of your public repository. Open `https://ship-ping.vercel.app/journal?repo=OWNER/REPO` and replace the placeholders. Update that file to change the timeline.

**[Journey Replay](https://ship-ping.vercel.app/journal?repo=lechakrawarthy/-ship-ping).** Play the five recorded Bulbul chapters without a key. Other journals use device speech when available. To make your own WAV, open a draft with Sarvam connected, review the English narration script and choose **Generate audio**. This uses Sarvam credits.

**Platform drafts.** Open **Adapt for LinkedIn or X** to review plain text, a single short post or a numbered thread. Check estimated lengths in the destination editor. Sharing is manual.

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
3. Choose **Format draft** or **Generate with Sarvam 105B**. Review the editable Markdown, check event mentions and copy it. The studio never publishes on your behalf.

### Enable live Sarvam requests

Copy `.env.example` to `.env.local` if the local file is missing. Set `SARVAM_API_KEY` using [Indus](https://indus.sarvam.ai/), restart the server and refresh the studio. Never prefix the key with `NEXT_PUBLIC_`. Keep it out of screenshots, issues and commits.

Transcription sends audio to [Saaras](https://docs.sarvam.ai/api/api-guides-tutorials/models/saaras) in one or two WAV clips. Generation sends the note and selected commit subjects to [Sarvam 105B](https://docs.sarvam.ai/api/token-factory/chat-completions). These actions consume credits. Drafts and selected changes are saved in browser storage. Raw recordings are temporary. Avoid entering secrets.

### Verification and deployment limits

- `npm test` runs the local unit and mocked provider tests.
- With Chrome installed and the dev server running, use `npx playwright test '.*spec.ts'` to check layout, recording, drafts and journal sharing. Set `PREVIEW_URL` to the public deployment to include key isolation and the hosted journal tests. AI calls in these browser tests are mocked.
- `npm run build` checks the production build. Stop the dev server before using `npm start` on the same port.

The local server binds to loopback and limits paid requests in memory. The Vercel deployment does not use a shared Sarvam key. Use the browser session option for individual access. Do not expose a configured local instance through a public proxy.

**What would you leave out of your Git history before turning it into a public post?** Share an example with fictional data in [Issues](https://github.com/lechakrawarthy/-ship-ping/issues).

[@SarvamAI](https://x.com/SarvamAI) · [@SarvamForDevs](https://x.com/SarvamForDevs) · #SarvamYearEndHackathon
