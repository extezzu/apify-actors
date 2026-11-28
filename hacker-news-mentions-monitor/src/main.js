import { Actor, log } from 'apify';

const EVENT = 'mention';
const API = 'https://hn.algolia.com/api/v1/search_by_date';
const UA = 'hacker-news-mentions-monitor-apify-actor/1.0';
const PAGE = 100;
const STATE_KEY = 'STATE';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 4) {
    for (let i = 0; i < tries; i++) {
        try {
            const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
            if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return await res.json();
        } catch (e) {
            if (i === tries - 1) throw new Error(`${e.message} for ${url}`);
            await sleep(1000 * (i + 1) ** 2);
        }
    }
    return null;
}

const stripHtml = (s) => (s == null ? null : String(s)
    .replace(/<p>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&#x2F;/g, '/').replace(/&#x27;/g, "'").replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&').trim());

export function mapHit(h, keyword) {
    const isStory = (h._tags || []).includes('story');
    return {
        keyword,
        id: h.objectID,
        type: isStory ? 'story' : 'comment',
        title: h.title ?? h.story_title ?? null,
        text: stripHtml(isStory ? h.story_text : h.comment_text),
        points: isStory ? (h.points ?? 0) : null,
        numComments: isStory ? (h.num_comments ?? 0) : null,
        author: h.author ?? null,
        date: h.created_at_i ? new Date(h.created_at_i * 1000).toISOString() : null,
        hnUrl: `https://news.ycombinator.com/item?id=${h.objectID}`,
        url: isStory ? (h.url ?? null) : (h.story_url ?? null),
        storyId: isStory ? h.objectID : (h.story_id != null ? String(h.story_id) : null),
    };
}

export function buildUrl(keyword, tags, sinceSec, page) {
    const params = new URLSearchParams({
        query: keyword, tags, hitsPerPage: String(PAGE), page: String(page),
        numericFilters: `created_at_i>${sinceSec}`,
    });
    return `${API}?${params}`;
}

async function* search(keyword, tags, sinceSec) {
    for (let page = 0; page < 10; page++) {
        const j = await getJson(buildUrl(keyword, tags, sinceSec, page));
        const hits = j?.hits || [];
        for (const h of hits) yield h;
        if (hits.length < PAGE || page + 1 >= (j.nbPages ?? 1)) return;
        await sleep(200);
    }
}

async function main() {
    await Actor.init();
    const input = (await Actor.getInput()) || {};
    const keywords = [...new Set((input.keywords || []).map((k) => String(k).trim()).filter(Boolean))].slice(0, 50);
    if (!keywords.length) throw new Error('Input "keywords" must contain at least one word or phrase.');
    const includeStories = input.includeStories !== false;
    const includeComments = input.includeComments !== false;
    if (!includeStories && !includeComments) throw new Error('Enable at least one of includeStories / includeComments.');
    const lookback = Math.min(Math.max(Number(input.lookbackDays) || 30, 1), 3650);
    const minPoints = Number(input.minPoints || 0);
    const cap = Math.min(Math.max(Number(input.maxItemsPerKeyword) || 100, 1), 1000);
    const tags = includeStories && includeComments ? '(story,comment)' : includeStories ? 'story' : 'comment';

    const runStart = Math.floor(Date.now() / 1000);
    const state = input.onlyNew ? ((await Actor.getValue(STATE_KEY)) || {}) : {};
    const summary = { keywords: [], onlyNew: !!input.onlyNew };
    let stop = false;
    const seen = new Set();

    for (const kw of keywords) {
        if (stop) break;
        const since = input.onlyNew && state[kw] ? state[kw] : runStart - lookback * 86400;
        const s = { keyword: kw, since: new Date(since * 1000).toISOString(), mentions: 0, stories: 0, comments: 0 };
        let newest = since;
        let complete = true;
        for await (const h of search(kw, tags, since)) {
            const r = mapHit(h, kw);
            if (seen.has(`${kw}:${r.id}`)) continue;
            seen.add(`${kw}:${r.id}`);
            if (r.type === 'story' && r.points < minPoints) continue;
            if (s.mentions >= cap) { complete = false; break; }
            const res = await Actor.pushData(r, EVENT);
            s.mentions++;
            s[r.type === 'story' ? 'stories' : 'comments']++;
            if (r.date) newest = Math.max(newest, Math.floor(new Date(r.date).getTime() / 1000));
            if (res?.eventChargeLimitReached) { log.info('Max charge per run reached, stopping.'); stop = true; complete = false; break; }
        }
        // Results arrive newest first; if we cut the list short, keep the checkpoint where we started so nothing is skipped next time.
        state[kw] = complete ? runStart : since;
        summary.keywords.push(s);
    }
    if (input.onlyNew) await Actor.setValue(STATE_KEY, state);
    await Actor.setValue('OUTPUT', summary);
    log.info(`Done: ${summary.keywords.map((k) => `${k.keyword}=${k.mentions}`).join(', ')}`);
    await Actor.exit();
}

if (!process.env.HN_NO_MAIN) {
    main().catch(async (e) => { log.error(e.message); await Actor.fail(e.message); });
}
