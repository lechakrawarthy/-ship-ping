# Shipping Interview · Sarvam Voice Agents

On December 28 we built a private English agent with Shubh and ran **Test Agent → Chat** inside Sarvam Voice Agents. We used scripted builder responses about the translation regression. No telephone or microphone call was made. [Replay the exchange](https://ship-ping.vercel.app/studio?demo=1) under **Try the Voice Agents interview**. [Selected transcript and returned Call summary](../app/studio/interview.json).

## Reproduce

In [Voice Agents](https://indus.sarvam.ai/samvaad/home), create a private agent with the following brief.

> Interview a developer for a short build journal. Ask permission first and stop if declined. Ask one question at a time. What changed today? What evidence supports it? What is still planned? Close with a short recap separating shipped changes from plans. Never ask for personal details. No outbound calls, external tools or publishing.

Use Test Agent → Chat. Copy the final Call summary into Studio, check it against the interview and press **Add reviewed interview**. Alternatively use **Import an interview** for transcript JSON or the optional [workspace client](../scripts/interview.mjs). Only use permitted transcripts. The saved example excludes consent when adding builder answers. A new transcript may contain a consent turn, so remove it in preview.

Check that declining ends the interview and that uncertain answers remain uncertain before using with real people. The website does not require or expose a workspace credential for paste or file import.
