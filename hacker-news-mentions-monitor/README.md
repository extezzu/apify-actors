# Hacker News Scraper & Brand Mention Monitor (New-Only)

Find every **Hacker News story and comment** that mentions your brand, product, competitor or topic: text, points, comment count, author, date, a link to the discussion and the linked URL. Run it on a daily or weekly schedule in **new-only mode** and pay only for mentions you have not seen yet.

Built on the official public Hacker News search API (Algolia). No login, no browser, no proxies.

## What you can use it for
- **Founders and marketers:** get a feed of every time your product is discussed, including honest comments.
- **Competitor research:** see what people say about alternatives and what they complain about.
- **Lead and idea discovery:** search phrases like "looking for a tool" or "alternative to" plus your category.
- **Recruiting and DevRel:** watch topics and technologies you care about.
- **AI pipelines:** clean JSON for sentiment analysis, or call it from Claude/Cursor via the Apify MCP server.

## Why this one
- **New-only mode:** `onlyNew: true` stores a checkpoint per keyword, so each scheduled run returns only new mentions.
- **Filters before you pay:** story points filter, story/comment switches and a per-keyword cap are applied before results are saved and charged.
- Stories and comments in one dataset, with clean text (no HTML).

## Input example
```json
{
  "keywords": ["apify", "web scraping"],
  "includeStories": true,
  "includeComments": true,
  "onlyNew": true,
  "lookbackDays": 30,
  "minPoints": 5,
  "maxItemsPerKeyword": 100
}
```

## Output example
```json
{
  "keyword": "apify",
  "id": "50497235",
  "type": "comment",
  "title": "Apify Security Incident",
  "text": "Hi, sorry that you see it as low transparency...",
  "points": null,
  "numComments": null,
  "author": "mvolfik",
  "date": "2026-11-20T10:11:12.000Z",
  "hnUrl": "https://news.ycombinator.com/item?id=50497235",
  "url": "https://example.com/post",
  "storyId": "50490000"
}
```
A per-keyword summary is saved to the key-value store record `OUTPUT`.

## Pricing
Pay per result: **$0.50 per 1,000 mentions** saved (plus a tiny start fee). Filtered-out items are free. Set a maximum cost per run in the run options and the Actor stops at that limit.

## Limits (honest)
- Hacker News search returns at most 1,000 hits per query. If a run is cut by the cap, the checkpoint is not advanced, so the next run starts from the same point and nothing is skipped.
- Search is full-text and may match a word inside another context; use a specific phrase for precision.
- Content is public user content. Use it in line with the Hacker News terms and applicable privacy law.

## Related tools by the same author
- [App Store Reviews (multi-country)](https://apify.com/extezzu/app-store-reviews-multi-country)
- [Security Headers & SSL Audit](https://apify.com/extezzu/security-headers-ssl-audit)
- [Sitemap URL Validator](https://apify.com/extezzu/sitemap-url-validator)
