# [ship]ping

**You ship the code. We ping the world.**

[Watch the 37-second demo](https://ship-ping.vercel.app/demo.mp4) · A synthetic English voice note goes through the local Studio with live Sarvam requests. The public replay works without a key.

I don't have an X account. I don't like posting on LinkedIn. I picked **Post More Online** for the Sarvam AI Year-End Hackathon because I wanted to build something I'd actually use.

The idea behind **[ship]ping** is simple. Tell a teammate what finally worked, in whatever mix of languages comes naturally. Pick the commits that go with the story. Get an editable post that sounds like you, with a way to check what it says before you share it.

[Open the Studio](https://ship-ping.vercel.app/studio) · [Try a sample](https://ship-ping.vercel.app/studio?demo=1) · [Ping Radar](https://ship-ping.vercel.app/radar) · [Read our build journal](https://ship-ping.vercel.app/journal?repo=lechakrawarthy/-ship-ping)

**Day 2 · December 26, 2026.** The public site works without an account for recording, playback, GitHub inspection, Markdown formatting, preview, tracking and journal links. For live AI, choose **Connect Sarvam** and use your own key. Requests go directly from the browser to Sarvam with the key in memory. Refresh or disconnect to clear it. Never paste a key into the draft.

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
| **Journey Replay** | Turn the milestones you choose into a timeline and a narrated build story. |

The Studio shows ten recent public commits on the default branch. Inspect a selected commit to see up to twelve files and changed declarations. Choose whether to include file and symbol names. Raw patches stay out of model prompts.

**Translation.** Generate or write an English draft, select a target language, then use **Translate**. Mayura processes up to eight short passages, each up to 1,000 characters. The Studio keeps the commit footer, URLs, code spans and event tags outside the translation. We tested one short sentence in each of ten languages. Check the translation against the original before sharing.

**Radar.** Log a public post URL and manually record its review status. The tracker uses publication dates in India and estimates social points only. It does not submit anything to the organizer. History stays in this browser on this origin.

**Journal.** Check only the summaries you want to share. A snapshot carries its data in the URL fragment. Anyone who gets a copy can keep reading it. For an editable, stable link, download the selected entries as [ship-ping.json](ship-ping.json) and commit the file at the root of your public repository. Open `https://ship-ping.vercel.app/journal?repo=OWNER/REPO` and replace the placeholders. Update that file to change the timeline.

**[Journey Replay](https://ship-ping.vercel.app/journal?repo=lechakrawarthy/-ship-ping).** Play the three recorded Bulbul chapters without a key. Other journals use device speech when available. To make your own WAV, open a draft with Sarvam connected, review the English narration script and choose **Generate audio**. This uses Sarvam credits.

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
