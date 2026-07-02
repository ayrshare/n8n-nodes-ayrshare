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

### Post

- **Create**: publish a post immediately or schedule it, to one or more social networks, with optional media attachments.
- **Get**: fetch the details and status of a post by its Ayrshare post ID.
- **Delete**: delete a post by its Ayrshare post ID.
- **Retry**: retry publishing a post whose status is `error`.

More resources (History, Analytics, Comments, Profiles, Media) are planned. See [Version history](#version-history).

## Credentials

You need an Ayrshare account and API key.

1. Sign up at [ayrshare.com](https://www.ayrshare.com) (free plan available).
2. Link at least one social account in the Ayrshare dashboard ([Social Accounts](https://app.ayrshare.com/social-accounts)); the node can only publish to networks you have connected.
3. Copy your API key from **Dashboard → Settings → API Key**.
4. In n8n, create an **Ayrshare API** credential and paste the API key.

**Acting on behalf of a client (Business plan):** set the optional **Profile Key** field in the credential to a User Profile's Profile-Key. All operations then target that profile. Leave it empty to act on the primary profile.

## Compatibility

Requires n8n version 1.0 or later. Built and tested against the current n8n API (`n8nNodesApiVersion` 1).

## Usage

The typical flow: a trigger (Schedule, Webhook, RSS, Google Sheets, etc.) produces content, and the Ayrshare node publishes it. For example, to post the same announcement to LinkedIn, Facebook, and Instagram: add the Ayrshare node, select the **Post → Create** operation, enter the post text, and pick the three platforms.

For AI-agent workflows (drafting, validating, and publishing with an LLM in the loop), see the [Ayrshare MCP Server](https://www.ayrshare.com/docs/additional/mcp-action-server), which complements this node via n8n's built-in MCP Client Tool.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)
- [Ayrshare API documentation](https://www.ayrshare.com/docs)
- [Ayrshare + n8n guide](https://www.ayrshare.com/docs/packages-guides/n8n)

## Version history

- **0.1.0**: initial release. Post resource: Create, Get, Delete, Retry.
