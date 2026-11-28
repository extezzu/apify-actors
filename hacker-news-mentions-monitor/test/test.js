process.env.HN_NO_MAIN = '1';
const assert = (await import('node:assert')).default;
const { mapHit, buildUrl } = await import('../src/main.js');

const story = mapHit({ objectID: '1', _tags: ['story'], title: 'Show HN: X', url: 'https://x.dev', points: 12, num_comments: 3, author: 'a', created_at_i: 1700000000, story_text: '<p>Hi &amp; bye' }, 'x');
assert.equal(story.type, 'story'); assert.equal(story.points, 12); assert.equal(story.text, 'Hi & bye');
assert.equal(story.hnUrl, 'https://news.ycombinator.com/item?id=1');
const c = mapHit({ objectID: '2', _tags: ['comment'], story_title: 'T', story_id: 1, comment_text: 'a&#x2F;b <i>c</i>', author: 'b', created_at_i: 1700000100 }, 'x');
assert.equal(c.type, 'comment'); assert.equal(c.points, null); assert.equal(c.text, 'a/b c'); assert.equal(c.storyId, '1');
const u = new URL(buildUrl('web scraping', '(story,comment)', 5, 0));
assert.equal(u.searchParams.get('query'), 'web scraping'); assert.equal(u.searchParams.get('numericFilters'), 'created_at_i>5');

if (process.env.LIVE) {
    const res = await fetch(buildUrl('apify', '(story,comment)', Math.floor(Date.now() / 1000) - 90 * 86400, 0));
    const j = await res.json();
    assert.ok(j.hits.length > 0, 'live API returned hits');
    console.log('live hits:', j.hits.length, 'sample:', JSON.stringify(mapHit(j.hits[0], 'apify')).slice(0, 300));
}
console.log('ok');
