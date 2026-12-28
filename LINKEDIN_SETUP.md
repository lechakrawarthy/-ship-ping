# LinkedIn Page and app copy

## Suggested Page copy

**Page name**

ShipPing

**Tagline**

Turn voice notes into build updates, with Sarvam AI

**Description**

ShipPing helps developers turn voice notes and public GitHub commits into editable build updates. Review platform previews, copy your draft, and choose what to share.

## Suggested app listing values

| Field | Suggested value |
| --- | --- |
| App name | ShipPing |
| Associated Page | ShipPing, if you create or control that Page |
| Website | https://ship-ping.vercel.app |
| Privacy policy URL | https://ship-ping.vercel.app/privacy |
| Logo | public/ship-ping-logo.png |

Confirm the production domain and Page ownership before submitting these values. Verify the maintainer link on `/privacy` and provide a monitored private contact channel for deletion requests.

## App products, redirect and environment

Request these products for the LinkedIn app:

- **Sign In with LinkedIn using OpenID Connect** — supplies `openid` and `profile`.
- **Share on LinkedIn** — supplies `w_member_social` for publishing to the member's personal profile.

Add this authorized redirect URL to the LinkedIn app (it must match the live deployment exactly):

`https://ship-ping.vercel.app/api/auth/linkedin/callback`

For local development use `http://localhost:3123/api/auth/linkedin/callback` and set `LINKEDIN_REDIRECT_URI` to the same value. The redirect URI registered in LinkedIn, the `LINKEDIN_REDIRECT_URI` variable and the URL opened from `/studio` must agree; the Studio start route moves `127.0.0.1` traffic to the registered host when they differ.

Vercel environment variables (set values in the Vercel project settings, never in Git):

- `LINKEDIN_CLIENT_ID`
- `LINKEDIN_CLIENT_SECRET`
- `LINKEDIN_REDIRECT_URI` = `https://ship-ping.vercel.app/api/auth/linkedin/callback`
- `SOCIAL_TOKEN_KEY` = 32 random bytes, hex or base64/base64url
- `LINKEDIN_PUBLISHING` = `on` to show **Post to LinkedIn** and enable `POST /api/publish/linkedin`; leave unset/empty to allow connecting without posting

`LINKEDIN_VERSION` is optional (defaults to `202611`).

## Studio flow

1. Open the Studio and choose **Connect LinkedIn** below the editor. Open **Social previews** after returning from LinkedIn.
2. Approve the LinkedIn request; LinkedIn returns to `/studio?linkedin=connected`.
3. The card shows **Connected as `<name>`** (headline and picture when provided) and **Disconnect LinkedIn**.
4. Drafts, previews and copy continue to work whether or not LinkedIn is connected. The draft is kept in this browser's `localStorage`.
5. Select the LinkedIn preview, edit the LinkedIn text and press **Post to LinkedIn**. Review the confirmation dialog and press **Post now** (or **Cancel**/Escape to send nothing).
6. Success shows **Posted 1 post to LinkedIn.** with a **View post** link. An unclear result asks you to check LinkedIn and is never retried automatically.

The `/privacy` page documents the LinkedIn data, cookies and tokens used by this flow. No app or Page has been created by this repository.
