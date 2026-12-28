import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/space-grotesk/index.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./global.css";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
export const metadata = {
  title: "[ship]ping | Voice to build log",
  description:
    "Speak in your own words. Turn your voice note and GitHub commits into an editable build update.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <nav className="wrap">
            <Link className="logo" href="/">
              <span>[</span>ship<span>]</span>ping
            </Link>
            <div className="navlinks">
              <Link href="/radar">Ping Radar</Link>
              <Link href="/demo">Demo</Link>
              <Link href="/journal?repo=lechakrawarthy/-ship-ping">
                Journey Replay
              </Link>
              <a
                href="https://github.com/lechakrawarthy/-ship-ping"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub <ArrowUpRight size={16} />
              </a>
            </div>
            <Link href="/studio" className="btn dark">
              Open studio <ArrowUpRight size={18} />
            </Link>
          </nav>
        </header>
        {children}
        <footer className="wrap">
          <b>[ship]ping</b>
          <span>Built with Sarvam AI</span>
          <Link href="/privacy">Privacy</Link>
        </footer>
      </body>
    </html>
  );
}
