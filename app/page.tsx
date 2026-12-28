import Link from "next/link";
import {
  ArrowRight,
  Mic,
  GitBranch,
  FilePenLine,
  Play,
  AudioLines,
} from "lucide-react";
const steps = [
  [
    Mic,
    "Speak freely",
    "Record a voice note in English, Hindi, Tamil or a mix. You can type it, too.",
  ],
  [
    GitBranch,
    "Pick your commits",
    "Choose the GitHub changes that tell the story behind your update.",
  ],
  [
    FilePenLine,
    "Review and share",
    "Edit your draft, check the details and copy it to DEV or your favorite platform.",
  ],
] as const;
export default function Home() {
  return (
    <main>
      <section className="wrap hero">
        <div className="intro">
          <div className="eyebrow">
            <AudioLines size={21} /> VOICE TO BUILD LOG
          </div>
          <h1>
            Ship the code.
            <br />
            <span>Ping the world.</span>
          </h1>
          <p>
            Turn a quick voice note and your GitHub commits into a
            ready-to-share build update. In your own words, in your own
            language.
          </p>
          <div className="actions">
            <Link href="/studio" className="btn primary">
              <Mic size={21} />
              Start a ping
              <ArrowRight size={19} />
            </Link>
            <Link className="demo" href="/studio?demo=1">
              <span>
                <Play size={13} fill="currentColor" />
              </span>
              Try a sample
            </Link>
          </div>
        </div>
        <div className="art">
          <img
            src="/courier.svg"
            width="600"
            height="500"
            alt="An orange envelope in headphones sprinting with a microphone"
          />
        </div>
      </section>
      <div className="wrap">
        <Link className="tour" href="/demo">
          <Play size={18} /> Watch 15 seconds in English or Telugu · Check the
          draft yourself <ArrowRight size={18} />
        </Link>
      </div>
      <div className="wrap">
        <Link className="tour" href="/story">
          <GitBranch size={18} /> Build story · How we fixed the second
          translation <ArrowRight size={18} />
        </Link>
      </div>
      <section id="how">
        <div className="wrap">
          <h2>
            How it works<span>.</span>
          </h2>
          <div className="steps">
            {steps.map(([Icon, title, copy], i) => (
              <article key={title}>
                <div className="stepicon">
                  <Icon size={25} />
                </div>
                <div>
                  <small>0{i + 1}</small>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
