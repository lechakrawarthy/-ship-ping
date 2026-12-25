# [ship]ping

**You ship the code. We ping the world.**

I don't have an X account. I don't like posting on LinkedIn. I picked **Post More Online** for the Sarvam AI Year-End Hackathon because I wanted to build something I'd actually use.

The idea behind **[ship]ping** is simple. Tell a teammate what finally worked, in whatever mix of languages comes naturally. Pick the commits that go with the story. Get an editable post that sounds like you, with a way to check what it says before you share it.

**Day 1 · December 25, 2026 · Planning stage.** This repository contains the product design. There's no runnable app yet. The first [DEV Community](https://dev.to/) build log was published manually and submitted to the hackathon wall. Review is pending.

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

We're starting with **Saaras** for mixed-language speech and **Sarvam 105B** for drafting from selected evidence. **Sarvam Translate** and **Bulbul** are planned for regional editions and narration. Our first experiment will compare English and Tanglish recordings of the same update and measure how much editing each draft needs.

## Follow the build

- Read the [product requirements and acceptance tests](PRD.md).
- See the [original Day 1 notes](prd.txt). They use the early working name. The current name is **[ship]ping**.
- Follow the [Sarvam AI Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) and its [FAQ](https://www.sarvam.ai/year-end-hackathon/faq). Our track is Resolution 07, Post More Online.

## Local setup

You can inspect the design with Git alone.

```sh
git clone https://github.com/lechakrawarthy/-ship-ping.git
cd ./-ship-ping
```

Open `PRD.md` in a Markdown viewer. No API key is needed for the documents. We'll add tested install, run and deployment steps with the first working app. Please keep credentials and private recordings out of commits and issues.

**What would you leave out of your Git history before turning it into a public post?** Share an example with fictional data in [Issues](https://github.com/lechakrawarthy/-ship-ping/issues).

[@SarvamAI](https://x.com/SarvamAI) · [@SarvamForDevs](https://x.com/SarvamForDevs) · #SarvamYearEndHackathon
