# Changelog

## 0.1.0

Initial release: 77 operations across 17 resources.

### Resources

- **Post**: Copy, Create, Delete, Get, Get Instagram Collaborators, Get Reddit Flair, Get YouTube Categories, Retry, Update
- **History**: Get, Get by Platform, Get Many (date/status/limit filters)
- **Analytics**: Get Instagram Online Followers, Get Post Analytics, Get Social Analytics, Get YouTube Playlists
- **Comment**: Create, Delete, Get Many, Reply
- **Media**: Get Many, Get Metadata, Get Upload URL, Resize, Upload, Verify URL
- **Profile**: Create, Delete, Generate JWT URL, Get Many, Unlink Social Network, Update
- **User**: Get, Get Lookups, Get Pinterest Boards
- **Auto-Schedule**: Delete, Get Pending, List, Set
- **Automation**: Create, Delete, Get, Get Activity, Get Many, Update
- **Brand**: Get by User, Search Keyword, Search Pages
- **Generation**: Alt Text, Post Text, Rewrite, Sentiment, Transcribe Video, Translate
- **Hashtag**: Auto Add, Check Banned, Recommend, Search
- **Link**: Create, Get Analytics, Update
- **Message**: Get Auto Response, Get Many, Send, Set Auto Response, Update Status
- **Review**: Delete Reply, Get, Get Many, Reply
- **Validation**: Check Post Length, Moderate Content, Validate Post
- **Webhook**: Get History, List, Register, Unregister

### Credential

- Ayrshare API key (Bearer authentication) with built-in credential test
- Optional Profile Key for acting on behalf of a User Profile (Business plan)
- Optional X/Twitter consumer key and secret (BYO keys, required for X operations since 2026-03-31)
- Usable from n8n's HTTP Request node for endpoints not covered by an operation
