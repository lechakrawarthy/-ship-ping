# [ship]ping

**You ship the code. We ping the world.**

I don't have an X account. I don't like posting on LinkedIn. I picked **Post More Online** for the Sarvam AI Year-End Hackathon because I wanted to build something I'd actually use.

The idea behind **[ship]ping** is simple. Tell a teammate what finally worked, in whatever mix of languages comes naturally. Pick the commits that go with the story. Get an editable post that sounds like you, with a way to check what it says before you share it.

**Day 1 · December 25, 2026 · Local prototype.** The landing page and studio run without a key. Record and replay a note, type an update, select public commits, check event tags and copy Markdown. With a server key, the studio uses Saaras v4 and Sarvam 105B Conversations.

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

The studio currently shows the ten most recent public commits on the default branch. You choose which subjects to include. The journal, Radar, Replay, translation, narration and automatic posting are roadmap features. Our first experiment will compare English and Tanglish recordings of the same update and measure how much editing each draft needs.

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
- With Chrome installed and the dev server running without a key, run `npx playwright test tests/studio.spec.ts` to check mobile layout and the studio with a simulated microphone.
- `npm run build` checks the production build. Stop the dev server before using `npm start` on the same port.

This prototype binds to loopback. The server checks the local origin and limits paid requests in memory. Do not expose a configured instance through a public proxy. Add authentication, durable usage limits and budget enforcement before a public AI launch.

**What would you leave out of your Git history before turning it into a public post?** Share an example with fictional data in [Issues](https://github.com/lechakrawarthy/-ship-ping/issues).

[@SarvamAI](https://x.com/SarvamAI) · [@SarvamForDevs](https://x.com/SarvamForDevs) · #SarvamYearEndHackathon
