import Link from "next/link";

export const metadata = { title: "Privacy | [ship]ping" };

export default function PrivacyPage() {
  return (
    <main className="wrap privacy-page">
      <p className="privacy-kicker">[ship]ping</p>
      <h1>Privacy</h1>
      <p>
        Last updated <time dateTime="2026-12-27">December 27, 2026</time>
      </p>

      <section>
        <h2>What you provide</h2>
        <p>
          In the Studio you may type or record a note, select public GitHub
          commits, edit a draft, choose a target language, and optionally enter
          preview details (name, handle, headline and avatar URL). The microphone
          is requested only when you choose to record. Raw recordings stay in
          page memory for playback and are not saved to browser storage.
        </p>
        <p>
          Ping Radar stores the post links and review details you enter. A
          journal snapshot carries the entries you select inside the part of the
          link after <code>#</code>. Browsers do not send that part to the site,
          but anyone who receives the link can read those entries.
        </p>
      </section>

      <section>
        <h2>Where information goes</h2>
        <p>
          <strong>GitHub.</strong> Repository names and selected commit IDs are
          sent from the site server to GitHub to load public commit lists,
          changed file names and symbols. Private repositories are not
          supported.
        </p>
        <p>
          <strong>Sarvam AI.</strong> Optional AI tools call Sarvam AI services:
          Saaras for transcription, Sarvam 105B for drafting, Mayura for
          translation and Bulbul for narration. The audio clip or text you
          submit for that tool is sent to Sarvam. If you use <em>Connect Sarvam</em>{" "}
          with your own API key, the key stays in page memory and requests go
          directly from your browser to Sarvam; the key is not saved or sent
          through this site. A local server configured with{" "}
          <code>SARVAM_API_KEY</code> instead sends those requests to Sarvam from
          the server. Sarvam processes the data under its own terms and privacy
          policy.
        </p>
        <p>
          <strong>Social platforms.</strong> Opening an x.com, LinkedIn or
          Threads composer opens that platform in a new tab. Direct publishing
          only happens when the server operator has configured that platform and
          you confirm the publish dialog.
        </p>
        <p>
          <strong>Hosting.</strong> The site is hosted on Vercel, which processes
          standard technical request data (such as IP address, browser details
          and requested URL) to serve and protect the site under its own
          policies. The site has no user-account database and does not store your
          drafts or recordings on its servers.
        </p>
      </section>

      <section>
        <h2>LinkedIn connection</h2>
        <p>
          Connecting LinkedIn redirects you to LinkedIn to authorize the{" "}
          <code>openid</code>, <code>profile</code> and{" "}
          <code>w_member_social</code> scopes. LinkedIn returns an authorization
          code to this site, which exchanges it directly with LinkedIn for an
          access token and reads your member ID, name, profile picture URL and
          headline from LinkedIn&rsquo;s userinfo endpoint.
        </p>
        <p>
          That information and the access token are stored only in an encrypted{" "}
          <code>li_session</code> cookie on this site. It is encrypted with
          AES-256-GCM using the server-side <code>SOCIAL_TOKEN_KEY</code> and is
          set <code>HttpOnly</code>, <code>SameSite=Lax</code>, and{" "}
          <code>Secure</code> over HTTPS. It expires when the LinkedIn access
          token expires (set by LinkedIn; typically around 60 days) or when you
          disconnect. A short-lived <code>li_state</code> cookie (10 minutes)
          protects the sign-in handshake. The access token is not exposed to
          page scripts, saved in browser storage, or placed in a URL.
        </p>
        <p>
          When direct posting is enabled and you press <em>Post to LinkedIn</em>{" "}
          and confirm, the site sends your final text and the access token to
          LinkedIn to publish on your personal profile. LinkedIn&rsquo;s own
          privacy policy governs LinkedIn&rsquo;s processing of that post. The
          site does not keep a copy of the published post on its servers.
        </p>
        <p>
          <strong>x.com connection.</strong> Connecting x.com redirects you to
          x.com to authorize the <code>tweet.read</code>, <code>tweet.write</code>{" "}
          and <code>users.read</code> scopes using OAuth 2.0 with PKCE. x.com
          returns an authorization code to this site, which exchanges it for an
          access token and reads your x.com user ID and username. That
          information and the token are stored only in an encrypted{" "}
          <code>x_session</code> cookie on this site, encrypted with AES-256-GCM
          using <code>SOCIAL_TOKEN_KEY</code> and set <code>HttpOnly</code>,{" "}
          <code>SameSite=Lax</code>, and <code>Secure</code> over HTTPS, until
          the x.com token expires or you disconnect. A short-lived{" "}
          <code>x_state</code> cookie (10 minutes) protects the sign-in
          handshake, and <code>x_last</code> (10 minutes) prevents sending the
          same post twice. When direct posting is enabled for your handle and you
          press <em>Post to x.com</em> and confirm, the site sends your final text
          and the access token to x.com. x.com&rsquo;s own privacy policy
          governs x.com&rsquo;s processing of that post.
        </p>
        <p>
          If the operator configures the generic Threads connection, it uses the
          same encrypted <code>HttpOnly</code> cookie approach (for example{" "}
          <code>ping_threads</code>, valid for up to 60 days, plus short-lived
          OAuth sign-in cookies). It is not configured unless the operator sets
          its credentials.
        </p>
        <p>
          A signed <code>ping_sid</code> cookie (random browser identifier, valid
          for up to 30 days) is used only for rate limits and preventing double
          publishes. It contains no account details.
        </p>
      </section>

      <section>
        <h2>Stored in your browser</h2>
        <p>
          The Studio keeps your working draft in this browser&rsquo;s{" "}
          <code>sessionStorage</code> for this site so it survives the sign-in
          redirect and a reload in the same tab; it is cleared when the tab or
          browser session ends. Older drafts saved in local storage can still
          be restored until you clear them. Platform-specific edits are
          temporary and can be lost on reload or sign-in.
        </p>
        <ul>
          <li>
            <code>ping-v1</code>: your note, draft, event-tag setting, repository
            name, selected commits, loaded changes, and previous draft version.
          </li>
        </ul>
        <p>
          The Studio previews, Ping Radar and prefill handoff keep data in this
          browser&rsquo;s <code>localStorage</code> for this site:
        </p>
        <ul>
          <li>
            <code>ping-post-v1:</code> entries contain the platform, edited post
            text, part order, time and tag setting when you choose Save on this
            device. They remain in this browser until deleted under Saved drafts
            or cleared with site data. Anyone using this browser profile can read them.
          </li>
          <li>
            <code>ping-preview-identity-v1</code>: optional preview name, handle,
            headline and avatar URL.
          </li>
          <li>
            <code>ping-preview-theme-v1</code>: preview light or dark appearance.
          </li>
          <li>
            <code>ship-radar-v1</code>: Ping Radar entries and review status.
          </li>
          <li>
            <code>ping-radar-prefill-v1</code>: a one-time link and summary from a
            successful publish, read and removed when you open Ping Radar to log
            it.
          </li>
        </ul>
        <p>
          These values stay on this device until you clear this site&rsquo;s
          browser data. The Sarvam API key entered under <em>Connect Sarvam</em>{" "}
          is kept in page memory only and is lost when you refresh or disconnect.
        </p>
      </section>

      <section>
        <h2>Disconnect and deletion</h2>
        <p>
          Use <em>Disconnect LinkedIn</em> or <em>Disconnect x.com</em> in the
          Studio&rsquo;s Social accounts panel to clear the <code>li_session</code>{" "}
          or <code>x_session</code> cookie on this browser. Disconnecting x.com
          also asks x.com to revoke the access token; disconnecting LinkedIn
          clears the cookie locally but does not revoke the app&rsquo;s access at
          LinkedIn, which you can manage in your LinkedIn account&rsquo;s
          permitted services settings. To remove drafts, preview details and
          Radar entries from this device, clear this site&rsquo;s data in your
          browser.
        </p>
        <p>
          For other privacy or deletion requests, contact{" "}
          <a href="https://github.com/lechakrawarthy">the maintainer on GitHub</a>.
          Please keep private details out of public issues.
        </p>
      </section>

      <p>
        <Link href="/studio">Return to Studio →</Link>
      </p>
    </main>
  );
}
