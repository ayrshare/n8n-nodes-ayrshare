# n8n-nodes-ayrshare

This is an n8n community node for [Ayrshare](https://www.ayrshare.com), the Social Media API. It lets you publish, schedule, and manage social media posts across 13+ networks (Facebook, Instagram, LinkedIn, X/Twitter, TikTok, YouTube, Pinterest, Reddit, Threads, Bluesky, Telegram, Google Business Profile, and Snapchat) from your n8n workflows with a single node. You can also send and receive direct messages on WhatsApp, Facebook, Instagram, and X/Twitter.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation)
[Operations](#operations)
[Credentials](#credentials)
[Compatibility](#compatibility)
[Usage](#usage)
[Resources](#resources)
[Version history](#version-history)

## Installation

n8n has verified this node, so you can install it from the nodes panel, on n8n Cloud or self-hosted. This needs n8n 1.94.0 or later. An instance Owner or Admin installs it once for everyone.

1. Open a workflow that has a trigger, then click **+** after the trigger. In an empty workflow, add a trigger first, such as **Trigger manually**.
2. Search for **Ayrshare** and select it.
3. Click **Install node**.
4. Pick an operation, such as **Create a post**, and add your [credential](#credentials).

If Ayrshare doesn't appear, check that the workflow has a trigger and that verified community nodes are turned on. They are on by default. See n8n's [guide to verified community nodes](https://docs.n8n.io/integrations/community-nodes/installation-and-management/install-verified-community-nodes).

On a self-hosted n8n older than 1.94.0, [install it from npm](https://docs.n8n.io/integrations/community-nodes/installation-and-management/gui-installation) instead: go to **Settings → Community nodes** and enter the package name, `n8n-nodes-ayrshare`.

## Operations

108 operations across 23 resources:

| Resource | Operations |
|---|---|
| **Post** | Copy, Create (publish or schedule, with media and per-network options), Delete, Get, Get Instagram Collaborators, Get Reddit Flair, Get YouTube Categories, Remove YouTube Watermark, Retry, Set YouTube Watermark, Update (scheduled posts) |
| **History** | Get, Get by Platform, Get by Social ID (Business plan), Get Many (with date and status filters) |
| **Analytics** | Get Instagram Online Followers, Get Post Analytics (Ayrshare or native post ID), Get Social Analytics, Get YouTube Playlists |
| **Comment** | Create, Delete, Get Many, Reply |
| **Media** | Get Instagram Audio, Get Many, Get Metadata, Get Upload URL, Resize (Max Pack), Search Instagram Audio, Upload (Base64), Verify URL |
| **Profile** | Create, Create Link Session, Delete, Generate JWT URL (Deprecated), Get Link Session, Get Many, Revoke Link Session, Unlink Social Network, Update (Business plan) |
| **User** | Get, Get Details for All Profiles (Business plan), Get Lookups, Get Pinterest Boards, Get WhatsApp Profile, Update Google Business Profile, Update WhatsApp Profile |
| **Auto-Schedule** | Delete, Get Pending, List, Set |
| **Automation** | Create, Delete, Get, Get Activity, Get Many, Update (Instagram and Facebook Page DM automations, Business plan) |
| **Brand** | Get by User, Search Keyword (X), Search Pages (Facebook/LinkedIn) |
| **Generation** | Alt Text, Post Text, Rewrite, Sentiment, Transcribe Video, Translate (Max Pack) |
| **Hashtag** | Auto Add (Max Pack), Check Banned, Recommend, Search |
| **Link** | Create (with UTM parameters), Get Analytics, Update |
| **Message** | Get Auto Response, Get Many, React (WhatsApp), Send, Set Auto Response, Update Status (Facebook, Instagram, WhatsApp and X DMs) |
| **RSS Feed** | Add, Delete, Get Many, Update (RSS, Substack and YouTube feeds) |
| **Review** | Delete Reply, Get, Get Many, Reply (Facebook Pages / Google Business Profile) |
| **Validation** | Check Post Length, Check Subreddit, Moderate Content, Validate Post |
| **Webhook** | Get History, List, Register, Rotate Signing Secret, Unregister |
| **Ad** | Get Ad Accounts, Get Ad History, Get Boosted Ads, Get Campaigns (Facebook/Instagram), Get Insights |
| **Ad Audience** | Get Many |
| **Ad Delegation** | Get Many (boost delegations) |
| **Ad Targeting** | Get DSA Recommendations (Facebook/Instagram), Search Cities, Search Interests, Search Regions |
| **Google Ads Campaign** | Get |

**Ads:** the five Ads resources only read data. None of them boost a post, create a campaign or change an ad, so none of them spend money. Every operation that works on several networks has a **Network** field listing the ones its endpoint supports: Facebook, Instagram, Google Ads, Reddit, Snapchat, TikTok or YouTube. Ad Delegation → Get Many and Google Ads Campaign → Get have no Network field. The Ads API needs a Launch, Business or Enterprise plan. Run **Ad Delegation → Get Many** with a credential that has no Profile Key.

Anything not covered by an operation can be called with the same stored credential via
n8n's **HTTP Request** node (choose *Predefined Credential Type → Ayrshare API*). By default the
credential's **Allowed HTTP Request Domains** is set to `api.ayrshare.com`, so the HTTP Request
node can't send your API key to another host. Change it in the credential only if you need to.

## Credentials

You need an Ayrshare account and API key.

1. Sign up at [ayrshare.com](https://www.ayrshare.com) (free trial available).
2. Link at least one social account in the Ayrshare dashboard ([Social Accounts](https://app.ayrshare.com/social-accounts)); the node can only publish to networks you have connected.
3. Copy your API key from **Dashboard → Settings → API Key**.
4. In n8n, create an **Ayrshare API** credential and paste the API key.

**Tip: name your credentials.** n8n names a new credential "Ayrshare account". If you add more than one, for example one per Ayrshare account or client profile, open the credential and click its name at the top to rename it, such as "Ayrshare: Client A". The new name shows in each node's credential list.

**Acting on behalf of a client (Business plan):** set the optional **Profile Key** field in the credential to a User Profile's Profile-Key. All operations then target that profile. Leave it empty to act on the primary profile.

**Posting to X/Twitter:** X operations need your own X Developer App. Create it and copy its keys with the [X API setup guide](https://www.ayrshare.com/docs/dashboard/connect-social-accounts/x-twitter-byo-keys), then fill in one pair of fields in the credential:

| Credential fields | Header sent | Use |
|---|---|---|
| **X/Twitter OAuth 2.0 Client ID**, **X/Twitter OAuth 2.0 Client Secret** | `X-Twitter-OAuth2-Client-Id`, `X-Twitter-OAuth2-Client-Secret` | Your app's OAuth 2.0 Client ID and Client Secret. Use this pair. Apps created on or after December 1, 2026 can only use this one. |
| **X/Twitter OAuth 1.0a API Key (Deprecated)**, **X/Twitter OAuth 1.0a API Secret (Deprecated)** | `X-Twitter-OAuth1-Api-Key`, `X-Twitter-OAuth1-Api-Secret` | The older OAuth 1.0a API Key (Consumer Key) and API Secret. For posting, works until March 31, 2027, when X turns OAuth 1.0a off, and only for apps created before December 1, 2026. Keyword search still needs it. |

Empty fields are never sent. Fill in one full pair to use X. If your X account is linked with OAuth 2.0, use the OAuth 2.0 pair. With no pair, X requests fail with error 419. With only half of a pair, every request fails with error 419, not only X requests. If you don't use X, leave all four fields empty.

If both pairs are set, both are sent. X accounts linked with the Client ID and Secret use them, but X accounts still on the API Key pair keep using it and do not move to OAuth 2.0.

**Moving an existing X app to OAuth 2.0:** add the Client ID and Client Secret to the credential and clear the API Key pair. Ayrshare then moves each X account linked with your app to OAuth 2.0, and your users do not reconnect. Try one X request first. If it fails with error 419 or 556, add the API Key pair back so posting keeps working, and check the Client ID and Secret. If you rotate the Client Secret later, put the new one in every Ayrshare credential that uses it, and anywhere else you send it to Ayrshare, as soon as you have it. Then run one X request, so Ayrshare gets the new secret. Your X accounts stay connected, but until a request with the new Client Secret arrives, a scheduled X post may fail. See [Move an Existing X App to OAuth 2.0](https://www.ayrshare.com/docs/dashboard/connect-social-accounts/x-twitter-byo-keys#move-an-existing-x-app-to-oauth-20).

**Keyword search:** **Brand → Search Keyword** still needs the API Key pair. After you move to OAuth 2.0, put that pair in a second Ayrshare credential and use it only on that node, so your other requests send just the OAuth 2.0 pair.

**Linking URLs:** use **Profile → Create Link Session** to make the URL a client opens to link their social accounts. It returns a `url` and a `sessionId`. Use the `sessionId` with **Get Link Session** to see whether the client opened the URL, and with **Revoke Link Session** to stop a URL you sent to the wrong person. **Generate JWT URL** is deprecated but still works, and needs no private key.

- The URL signs the client in, so treat it like a password. n8n saves it in the execution data of each run, so think about who can see your executions.
- The **Target Profile Key** is sent as the `Profile-Key` header for that request, in place of the credential's Profile Key. For Create Link Session it must be a User Profile's key: the key of the primary profile or of a team member fails with error 552. For Get and Revoke Link Session it is optional, because the session is found by its ID within your account.
- Links use the credential's X keys, sent as headers. If you call `/profiles/link-sessions` or `/profiles/generateJWT` from the HTTP Request node with X keys in the body, use a credential without X keys: the same pair in both the body and the headers fails with error 434.
- **Expires In** and **Connect Accounts Email** need the Max Pack.

## Compatibility

Requires n8n version 1.0 or later. Installing it from the nodes panel needs 1.94.0 or later. Built and tested against the current n8n API (`n8nNodesApiVersion` 1).

## Usage

The typical flow: a trigger (Schedule, Webhook, RSS, Google Sheets, etc.) produces content, and the Ayrshare node publishes it. For example, to post the same announcement to LinkedIn, Facebook, and Instagram: add the Ayrshare node, select the **Post → Create** operation, enter the post text, and pick the three platforms.

For AI-agent workflows (drafting, validating, and publishing with an LLM in the loop), see the [Ayrshare MCP Server](https://www.ayrshare.com/docs/additional/mcp-action-server), which complements this node via n8n's built-in MCP Client Tool.

### Lists and Return All

Operations that return a list, such as Get Many, List, Get Activity and the search operations, output one n8n item per result. An empty list outputs no items and no error. Turn on the node's **Always Output Data** setting if the next step must run anyway.

Turn on **Return All** to get every result. On History → Get by Platform, Message → Get Many, Automation → Get Activity, Profile → Get Many, Ad Audience → Get Many, Ad Delegation → Get Many, and Ad → Get Ad Accounts, Get Campaigns and Get Insights, the node follows the API's page cursor where the network has one and sends one request per page. Ad Targeting → Search Interests does the same on Facebook and Instagram. If Facebook or Instagram asks for a pause of up to a minute, the node waits the time it is given and goes on. For a longer pause, or after 3 minutes of waiting in one run, it returns the results read so far. With Return All off, **Limit** sets the most results to return.

- History → Get Many has no page cursor, so Return All asks for the API's maximum of 1,000 posts. Without **Last Days** or a date range, it returns the newest posts of any age. With a Limit over 25 the API can return results up to a minute old, so set Limit to 25 or less to see a post made seconds ago.
- Media → Search Instagram Audio and Brand → Search Keyword take only Limit, up to 100, and make one request.
- Ad → Get Boosted Ads and Get Ad History take only Limit, up to 300, and Ad Targeting → Search Cities and Search Regions take only Limit, up to 100. Each makes one request, since the API returns one page with no cursor.
- Ad → Get Ad Accounts on Google and YouTube outputs the accounts it can't use too, with `unavailable: true` and the reason.
- Ad Targeting → Search Interests on TikTok asks for the API's maximum of 100 interests in one request. Reddit and Snapchat return one page, so Return All makes one request there.
- Comment → Get Many joins the comments of every network into one list and adds a `platform` field to each. A network that failed, such as an expired Instagram story, is output as an item with `status: "error"` and its `platform`. Limit counts comments only, so a failed network is always output. If every network failed, the node throws the error. Likewise, User → Get Lookups items get `platform`, Webhook → Get History items get `action`, and Auto-Schedule → List items get the schedule's `title`.
- Webhook → List outputs one item with the profile's webhook URLs, or one item per webhook with **All Webhooks** on.
- Summary fields of the response, such as `count`, `lastUpdated` and a review's `averageRating`, aren't output. For the raw response, call the endpoint with n8n's HTTP Request node and the Ayrshare credential.

### Rate limits

Each User Profile can make 300 API requests every 5 minutes. Your account also has a limit per minute, shared by all its profiles. The node sends one request per input item (more with **Return All**, one per page) and never retries on its own, so a workflow that feeds it hundreds of items in one run can go over the limit. Over the limit, the API returns HTTP 429 with code 105, and the node stops with that error. Repeatedly going over the limit can get the User Profile suspended.

For large batches, put a **Loop Over Items** node with a **Wait** node in front of the Ayrshare node. Don't rely on the node's **Retry On Fail** setting for this error: n8n waits at most 5 seconds between tries, which is too short for the limit to reset. See [Ayrshare rate limits](https://www.ayrshare.com/docs/errors/errors-http#429-rate-limit).

### WhatsApp messages

WhatsApp is for direct messages only: you can't publish posts to it. It needs the [Ayrshare Messaging](https://www.ayrshare.com/docs/apis/messages/overview) add-on and a [linked WhatsApp number](https://www.ayrshare.com/docs/dashboard/connect-social-accounts/whatsapp).

WhatsApp only delivers a message within 24 hours of the person's last message to you. Later than that, **Send** can still report success, and the failure arrives through your messages webhook. To start a flow when a message comes in, register a webhook with **Webhook → Register** and the messages action.

### Reading a post right after publishing

A post that publishes immediately takes a moment to appear on the social network, and video can take minutes to process on Instagram, TikTok and YouTube. Until then, comments, analytics and Get by Social ID can come back empty, and an update or delete can reach the post while it is still publishing. Put a **Wait** node between Post → Create and any step that reads or changes the same post. Scheduled posts aren't affected until their scheduled time.

## Troubleshooting

When a request fails, the node's error shows what the API sent back:

- **Title**: the API's error message. For an invalid API Key or Profile Key, the node says which field to fix instead. When a request fails on several networks, the title is the first network's error and says how many more there are.
- **Description**: for an error about a key, what to do in n8n. Then the API's `details`, when it sends them, and the Ayrshare error code and the HTTP status on a line of their own. For example, Post → Get Instagram Collaborators on a post that never published shows "Post ID not found…", with the description "The post has not been successfully posted. Current post status: …" and "Ayrshare error code 186, HTTP 404".
- **One line per network** when a request fails on several networks, such as a post that fails on Instagram and X. Comment → Delete shows the error of each comment it could not delete.

With the node's **Settings → On Error** set to **Continue** or **Continue (using error output)**, n8n outputs a failed item as `{ "error": "..." }` and keeps no description. So the node then puts everything in `error`, one part per line: the title, what to do about a key, the details, each network's error and the error code.

Look up a code in [Ayrshare error codes](https://www.ayrshare.com/docs/errors/errors-ayrshare). Common ones:

| Code | Meaning | What to do |
|---|---|---|
| 102, 144 | The API key or Profile Key isn't valid | Check the key in the credential |
| 105 | Rate limit | See [Rate limits](#rate-limits) |
| 156, 103 | The social network isn't linked to the profile | Link it in the Ayrshare dashboard |
| 101 | A parameter is missing or wrong | Check the node's fields |

API keys, Profile Keys, X keys and secrets, bearer tokens and fields with secret names such as `password` are removed from the error text, including from the response kept in the error's details. Other fields are kept, and an error can include your post text or other data you sent, so check an error before you share it.

## Development

Use Node 24 (see `.nvmrc`; run `nvm use` if you use nvm). On Node 26, `npm install` fails to
compile `isolated-vm`, a native addon pulled in by `n8n-workflow`.

```bash
npm install
npm test        # vitest — routing/metadata invariants
npm run lint    # n8n community lint preset (zero errors required)
npm run build   # compiles to dist/
```

To try the node in a local n8n (requires Docker):

```bash
npm run dev:docker   # builds, stages, and starts n8n at http://localhost:5678
```

See `docker-compose.dev.yml` for how the node is mounted into the container.
After code changes, run it again (or `npm run build` and restart the container).
Your local n8n account and credentials persist in a Docker volume between runs.

Note: a locally mounted node registers as `CUSTOM.ayrshare`, whereas an
installed package registers as `n8n-nodes-ayrshare.ayrshare`. Workflows exported
from this dev instance therefore need the Ayrshare node re-selected when opened
on an instance that installed the published package.

Alternatively, `npm run dev` launches a standalone n8n with the node hot-loaded —
but standalone npm installs of n8n occasionally break on floating transitive
dependencies; the Docker route is immune to that, which is why it's the default
recommendation here.

Conventions: one file per resource in `nodes/Ayrshare/resources/<resource>/`, declarative
routing only (no runtime dependencies), operations and options alphabetized, every new
operation gets a routing assertion in `tests/node-metadata.test.ts`.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)
- [Ayrshare API documentation](https://www.ayrshare.com/docs)
- [Ayrshare + n8n guide](https://www.ayrshare.com/docs/packages-guides/n8n)

## Version history

- **0.1.2**: Post Text is hidden when Random Post Text is on, errors about keys say which field to fix, and the X/Twitter key fields are labeled OAuth 2.0 or OAuth 1.0a.
- **0.1.1**: WhatsApp reactions, media without text, replies in an X conversation, a linked account for messages, and filters for Message Get Many. 108 operations across 23 resources.
- **0.1.0**: initial release. 107 operations across 23 resources (see [Operations](#operations)). Credential: API key, optional Profile Key, optional X/Twitter OAuth 2.0 Client ID and Client Secret, deprecated X/Twitter API Key and Secret (OAuth 1.0a, until March 31, 2027); usable from the HTTP Request node.
