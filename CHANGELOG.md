# Changelog

## 0.1.2

- **Post → Create**: turning on Random Post Text hides Post Text, so you no longer have to fill in text that isn't used
- **Errors about keys** say which field to fix in n8n, instead of naming the request header. This covers the API Key, the Profile Key and the X app keys, and the test n8n runs when you save the credential
- **Post → Create** with a Profile Key: a failed post now shows each network's error. Before, the error said only that the API returned HTTP 400
- **Credential**: the X/Twitter key fields are labeled OAuth 2.0 or OAuth 1.0a, with a note above them that explains which pair to fill in. Saved credentials keep working
- **Linked Account ID** help text says that it is always needed when multi-account linking is on

## 0.1.1

- **Message → React** (new): add or remove an emoji reaction on a WhatsApp message
- **Message → Send**: Message can be left empty when Media URLs are set, so you can send a photo or file on its own. A send with neither, or to X/Twitter without text, stops before it is sent. On X/Twitter, Send To can reply in an existing conversation
- **Message → Get Many**: new Direction (sent or received) and Status (active or archived) filters
- **Linked Account ID** on Message → Get Many, React, Send and Update Status, for profiles with several accounts on one network
- Recipient ID and Conversation ID explain what to use for people who hide their WhatsApp number
- README: how to install the node before n8n verifies it, and what WhatsApp needs

108 operations across 23 resources.

## 0.1.0

Initial release: 107 operations across 23 resources.

### Resources

- **Post**: Copy, Create, Delete, Get, Get Instagram Collaborators, Get Reddit Flair, Get YouTube Categories, Remove YouTube Watermark, Retry, Set YouTube Watermark, Update. Create has YouTube title and visibility, Reddit title and subreddit, Platform Options (JSON) for any other documented `/post` option, and random post text and image for testing. A YouTube or Reddit post without its required fields is stopped before it is sent. A Media URLs field added and left empty is not sent, and an entry that is empty or not text stops the post before it is sent
- **History**: Get, Get by Platform, Get by Social ID, Get Many (date and status filters)
- **Analytics**: Get Instagram Online Followers, Get Post Analytics, Get Social Analytics, Get YouTube Playlists
- **Comment**: Create, Delete, Get Many, Reply
- **Media**: Get Instagram Audio, Get Many, Get Metadata, Get Upload URL, Resize, Search Instagram Audio, Upload, Verify URL
- **Profile**: Create, Create Link Session, Delete, Generate JWT URL (deprecated), Get Link Session, Get Many, Revoke Link Session, Unlink Social Network, Update
- **User**: Get, Get Details for All Profiles, Get Lookups, Get Pinterest Boards, Get WhatsApp Profile, Update Google Business Profile, Update WhatsApp Profile. The Google Business Profile's Additional Phones and Labels, and the WhatsApp profile's Websites, are cleaned the same way as Post Create's Media URLs
- **Auto-Schedule**: Delete, Get Pending, List, Set. Set cleans Exclude Dates the same way as Post Create's Media URLs
- **Automation**: Create, Delete, Get, Get Activity, Get Many, Update, on Instagram and Facebook Pages
- **Brand**: Get by User, Search Keyword, Search Pages
- **Generation**: Alt Text, Post Text, Rewrite, Sentiment, Transcribe Video, Translate
- **Hashtag**: Auto Add, Check Banned, Recommend, Search
- **Link**: Create, Get Analytics, Update
- **Message**: Get Auto Response, Get Many, Send, Set Auto Response, Update Status (Facebook, Instagram, WhatsApp, X). Send cleans Media URLs the same way as Post Create
- **RSS Feed**: Add, Delete, Get Many, Update
- **Review**: Delete Reply, Get, Get Many, Reply
- **Validation**: Check Post Length, Check Subreddit, Moderate Content, Validate Post
- **Webhook**: Get History, List, Register, Rotate Signing Secret, Unregister
- **Ad**: Get Ad Accounts, Get Ad History, Get Boosted Ads, Get Campaigns, Get Insights (Facebook, Instagram, Google Ads, Reddit, Snapchat, TikTok, YouTube)
- **Ad Audience**: Get Many
- **Ad Delegation**: Get Many
- **Ad Targeting**: Get DSA Recommendations, Search Cities, Search Interests, Search Regions
- **Google Ads Campaign**: Get

### Lists

- List operations output one item per result, and an empty list outputs no items and no error. This includes History Get Many, Auto-Schedule List and Webhook List, where the API answers "nothing found" with an error
- Return All and Limit on list operations. Searches and Ads lists that return one capped page take Limit only. Return All follows the API's page cursor on History Get by Platform, Message Get Many, Automation Get Activity, Profile Get Many and the Ads lists that page. It waits when Facebook or Instagram asks for a pause
- Comment Get Many joins every network's comments into one list, with a `platform` field on each. A network that failed is output as an error item

### Errors

- A failed request shows the API's message, its `details` and the Ayrshare error code, for every operation
- A request that fails on several networks lists each network's error, and its title is the first network's error with a count of the others
- With On Error set to Continue, the failed item's `error` holds the details and error code too, not only the title
- Comment Delete shows why each comment could not be deleted, not only the HTTP status
- API keys, Profile Keys, X keys and secrets, bearer tokens and fields with secret names are removed from error text

### Credential

- Ayrshare API key (Bearer authentication) with built-in credential test
- Optional Profile Key for acting on behalf of a User Profile (Business plan)
- Optional X/Twitter OAuth 2.0 Client ID and Client Secret (BYO keys, sent as `X-Twitter-OAuth2-Client-Id` / `X-Twitter-OAuth2-Client-Secret`)
- Deprecated X/Twitter API Key and API Secret (OAuth 1.0a, sent as `X-Twitter-OAuth1-Api-Key` / `X-Twitter-OAuth1-Api-Secret`), working until X turns OAuth 1.0a off on March 31, 2027
- Empty optional fields are never sent as headers
- Usable from n8n's HTTP Request node for endpoints not covered by an operation. By default the HTTP Request node may send the credential only to `api.ayrshare.com`
- The API key and Profile Key are trimmed, so a pasted trailing newline does not break requests

### Safety

- IDs placed in a request path are trimmed and URL-encoded. An empty, `.` or `..` ID is rejected before the request is sent, so it can't reach another endpoint
- The Ads operations only read data. None of them boost, create or change an ad, so none spend money
