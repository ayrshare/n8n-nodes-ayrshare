# n8n-nodes-ayrshare

This is an n8n community node for [Ayrshare](https://www.ayrshare.com), the Social Media API. It lets you publish, schedule, and manage social media posts across 13+ networks (Facebook, Instagram, LinkedIn, X/Twitter, TikTok, YouTube, Pinterest, Reddit, Threads, Bluesky, Telegram, Google Business Profile, and Snapchat) from your n8n workflows with a single node.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation)
[Operations](#operations)
[Credentials](#credentials)
[Compatibility](#compatibility)
[Usage](#usage)
[Resources](#resources)
[Version history](#version-history)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation.

## Operations

77 operations across 17 resources:

| Resource | Operations |
|---|---|
| **Post** | Copy, Create (publish or schedule, with media), Delete, Get, Get Instagram Collaborators, Get Reddit Flair, Get YouTube Categories, Retry, Update (scheduled posts) |
| **History** | Get, Get by Platform, Get Many (with date/status/limit filters) |
| **Analytics** | Get Instagram Online Followers, Get Post Analytics (Ayrshare or native post ID), Get Social Analytics, Get YouTube Playlists |
| **Comment** | Create, Delete, Get Many, Reply |
| **Media** | Get Many, Get Metadata, Get Upload URL, Resize (Max Pack), Upload (Base64), Verify URL |
| **Profile** | Create, Delete, Generate JWT URL, Get Many, Unlink Social Network, Update (Business plan) |
| **User** | Get, Get Lookups, Get Pinterest Boards |
| **Auto-Schedule** | Delete, Get Pending, List, Set |
| **Automation** | Create, Delete, Get, Get Activity, Get Many, Update (Instagram DM automations, Business plan) |
| **Brand** | Get by User, Search Keyword (X), Search Pages (Facebook/LinkedIn) |
| **Generation** | Alt Text, Post Text, Rewrite, Sentiment, Transcribe Video, Translate (Max Pack) |
| **Hashtag** | Auto Add (Max Pack), Check Banned, Recommend, Search |
| **Link** | Create (with UTM parameters), Get Analytics, Update |
| **Message** | Get Auto Response, Get Many, Send, Set Auto Response, Update Status (Facebook/Instagram/X DMs) |
| **Review** | Delete Reply, Get, Get Many, Reply (Facebook Pages / Google Business Profile) |
| **Validation** | Check Post Length, Moderate Content, Validate Post |
| **Webhook** | Get History, List, Register, Unregister |

Anything not covered by an operation can be called with the same stored credential via
n8n's **HTTP Request** node (choose *Predefined Credential Type → Ayrshare*).

## Credentials

You need an Ayrshare account and API key.

1. Sign up at [ayrshare.com](https://www.ayrshare.com) (free plan available).
2. Link at least one social account in the Ayrshare dashboard ([Social Accounts](https://app.ayrshare.com/social-accounts)); the node can only publish to networks you have connected.
3. Copy your API key from **Dashboard → Settings → API Key**.
4. In n8n, create an **Ayrshare API** credential and paste the API key.

**Acting on behalf of a client (Business plan):** set the optional **Profile Key** field in the credential to a User Profile's Profile-Key. All operations then target that profile. Leave it empty to act on the primary profile.

**Posting to X/Twitter:** since March 31, 2026, X operations require your own X Developer App credentials. Set the optional **X/Twitter Consumer Key** and **X/Twitter Consumer Secret** fields in the credential; they are sent as the `X-Twitter-OAuth1-Api-Key` and `X-Twitter-OAuth1-Api-Secret` headers. See the [X/Twitter BYO keys guide](https://www.ayrshare.com/docs/dashboard/connect-social-accounts/x-twitter-byo-keys). Leave both empty if you don't target X.

## Compatibility

Requires n8n version 1.0 or later. Built and tested against the current n8n API (`n8nNodesApiVersion` 1).

## Usage

The typical flow: a trigger (Schedule, Webhook, RSS, Google Sheets, etc.) produces content, and the Ayrshare node publishes it. For example, to post the same announcement to LinkedIn, Facebook, and Instagram: add the Ayrshare node, select the **Post → Create** operation, enter the post text, and pick the three platforms.

For AI-agent workflows (drafting, validating, and publishing with an LLM in the loop), see the [Ayrshare MCP Server](https://www.ayrshare.com/docs/additional/mcp-action-server), which complements this node via n8n's built-in MCP Client Tool.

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

- **0.1.0**: initial release. 77 operations across 17 resources (see [Operations](#operations)). Credential: API key, optional Profile Key, optional X/Twitter consumer key and secret; usable from the HTTP Request node.
