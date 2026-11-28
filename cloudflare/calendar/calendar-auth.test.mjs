import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {timingSafeEqual, webcrypto} from 'node:crypto';

// Node's standards-based Web Crypto lacks Cloudflare's timingSafeEqual
// extension. This test-only adapter supplies that exact buffer comparison.
// These are isolated Node contract tests, not a claim of workerd execution.
Object.defineProperty(webcrypto.subtle, 'timingSafeEqual', {
  configurable: true,
  writable: true,
  value: (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b)),
});
Object.defineProperty(globalThis, 'crypto', {
  configurable: true,
  value: webcrypto,
});
const source = await readFile(new URL('./index.js', import.meta.url), 'utf8');
const worker = (await import(
  'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
)).default;

const TOKENS = {
  IPHONE_WRITE_TOKEN: 'fixture-writer-token-only',
  TRMNL_READ_TOKEN: 'fixture-trmnl-reader-only',
  SMARTYNOTE_READ_TOKEN: 'fixture-smartynote-reader-only',
};
const endpoint = 'https://fixture.workers.dev/calendar';
const fixtureEvent = (summary = 'Fixture event', day = '2026-11-23') => ({
  summary,
  start: day + 'T10:00:00-05:00',
  end: day + 'T11:00:00-05:00',
  all_day: false,
  calendar: 'Fixture',
});
function harness(overrides = {}, stored = {events: [fixtureEvent()], updated_at: '2026-11-22T12:00:00Z'}) {
  const calls = {reads: 0, writes: 0, bodyReads: 0, saved: null};
  const env = {
    ...TOKENS,
    CALENDAR_DATA: {
      async get(key, type) {
        assert.equal(key, 'calendar');
        assert.equal(type, 'json');
        calls.reads++;
        return stored;
      },
      async put(key, value) {
        assert.equal(key, 'calendar');
        calls.writes++;
        calls.saved = JSON.parse(value);
      },
    },
    ...overrides,
  };
  async function request(method, authorization, {
    url = endpoint, body = '{"events":[]}', extraHeaders = {},
  } = {}) {
    const headers = new Headers(extraHeaders);
    if (authorization !== undefined) headers.set('Authorization', authorization);
    const req = new Request(url, {
      method,
      headers,
      ...(!['GET', 'HEAD'].includes(method) ? {body} : {}),
    });
    const read = req.text.bind(req);
    req.text = async () => {calls.bodyReads++; return read();};
    const response = await worker.fetch(req, env);
    assert.match(response.headers.get('Cache-Control') ?? '', /no-store/);
    return {response, json: await response.json()};
  }
  return {calls, env, request};
}
function untouched(h) {
  assert.equal(h.calls.reads, 0, 'denied request must not read KV');
  assert.equal(h.calls.writes, 0, 'denied request must not write KV');
  assert.equal(h.calls.bodyReads, 0, 'denied request must not read its body');
}
function bearer(token) {return 'Bearer ' + token;}

test('each client has exactly its assigned HTTP permission', async t => {
  for (const [name, token] of Object.entries(TOKENS)) {
    for (const method of ['GET', 'POST']) {
      await t.test(name + ' ' + method, async () => {
        const h = harness();
        const {response} = await h.request(method, bearer(token));
        const allowed = name === 'IPHONE_WRITE_TOKEN' ? method === 'POST' : method === 'GET';
        assert.equal(response.status, allowed ? 200 : 401);
        if (!allowed) {
          untouched(h);
          assert.equal(response.headers.get('WWW-Authenticate'), 'Bearer realm="calendar"');
        } else if (method === 'GET') {
          assert.equal(h.calls.reads, 1);
          assert.equal(h.calls.writes, 0);
          assert.equal(h.calls.bodyReads, 0);
        } else {
          assert.equal(h.calls.reads, 0);
          assert.equal(h.calls.writes, 1);
          assert.equal(h.calls.bodyReads, 1);
        }
      });
    }
  }
});

test('missing, malformed and unknown credentials never read body or KV', async t => {
  const headers = [
    undefined, '', 'Bearer', 'Bearer ', 'Basic abc', 'Bearer unknown',
    'Bearer ' + TOKENS.TRMNL_READ_TOKEN + ',Bearer ' + TOKENS.IPHONE_WRITE_TOKEN,
    'Bearer ' + 'a'.repeat(4200),
    bearer(TOKENS.IPHONE_WRITE_TOKEN + '!'),
  ];
  for (const [index, header] of headers.entries()) {
    for (const method of ['GET', 'POST']) {
      await t.test('case ' + index + ' ' + method, async () => {
        const h = harness();
        const {response, json} = await h.request(method, header, {
          body: 'THIS PRIVATE FIXTURE MUST NOT BE PARSED',
        });
        assert.equal(response.status, 401);
        assert.deepEqual(json, {ok: false, error: 'Unauthorized'});
        untouched(h);
      });
    }
  }
});

test('query parameters alone never authenticate', async () => {
  for (const method of ['GET', 'POST']) {
    const h = harness();
    const {response} = await h.request(method, undefined, {
      url: endpoint + '?token=' + TOKENS.IPHONE_WRITE_TOKEN +
        '&api_key=' + TOKENS.SMARTYNOTE_READ_TOKEN,
    });
    assert.equal(response.status, 401);
    untouched(h);
  }
});

test('Bearer scheme is case insensitive; token value remains case sensitive', async () => {
  const valid = harness();
  assert.equal((await valid.request('GET',
    'bEaReR  ' + TOKENS.TRMNL_READ_TOKEN)).response.status, 200);
  const invalid = harness();
  assert.equal((await invalid.request('GET',
    bearer(TOKENS.TRMNL_READ_TOKEN.toUpperCase()))).response.status, 401);
  untouched(invalid);
});

test('missing, empty and invalid configured secrets fail closed', async t => {
  for (const name of Object.keys(TOKENS)) {
    for (const [index, value] of [undefined, '', 'has whitespace', 'bad!', 'x'.repeat(4200)].entries()) {
      await t.test(name + ' case ' + index, async () => {
        const h = harness({[name]: value});
        const {response, json} = await h.request('POST', bearer(TOKENS.IPHONE_WRITE_TOKEN));
        assert.equal(response.status, 503);
        assert.deepEqual(json, {ok: false, error: 'Calendar authentication is unavailable'});
        untouched(h);
      });
    }
  }
});

test('a shared reader/writer secret fails closed instead of joining permissions', async t => {
  const pairs = [
    ['IPHONE_WRITE_TOKEN', 'TRMNL_READ_TOKEN'],
    ['IPHONE_WRITE_TOKEN', 'SMARTYNOTE_READ_TOKEN'],
  ];
  for (const [first, second] of pairs) {
    await t.test(first + ' = ' + second, async () => {
      const h = harness({[second]: TOKENS[first]});
      const {response} = await h.request('POST', bearer(TOKENS.IPHONE_WRITE_TOKEN));
      assert.equal(response.status, 503);
      untouched(h);
    });
  }
});

test('readers may share a token while retaining read-only permissions', async () => {
  for (const method of ['GET', 'POST']) {
    const h = harness({SMARTYNOTE_READ_TOKEN: TOKENS.TRMNL_READ_TOKEN});
    const {response} = await h.request(method, bearer(TOKENS.TRMNL_READ_TOKEN));
    assert.equal(response.status, method === 'GET' ? 200 : 401);
    if (method === 'POST') untouched(h);
  }
});

test('HTTPS is required for data routes without redirecting credentials', async () => {
  const h = harness();
  const {response} = await h.request('GET', bearer(TOKENS.TRMNL_READ_TOKEN), {
    url: 'http://fixture.workers.dev/calendar',
  });
  assert.equal(response.status, 426);
  assert.equal(response.headers.get('Location'), null);
  untouched(h);
});

test('public health and unrelated routes expose no calendar data', async t => {
  for (const [method, path, status] of [
    ['GET', '/', 200], ['POST', '/', 404], ['GET', '/missing', 404],
    ['PUT', '/calendar', 404], ['OPTIONS', '/calendar', 404],
    ['GET', '/calendar/', 404],
  ]) {
    await t.test(method + ' ' + path, async () => {
      const h = harness();
      const {response, json} = await h.request(method, undefined, {
        url: 'https://fixture.workers.dev' + path,
      });
      assert.equal(response.status, status);
      assert.equal('events' in json, false);
      untouched(h);
    });
  }
});

test('valid writes preserve deduplication, birthdays and past/future event data', async () => {
  const historical = fixtureEvent('Historical fixture');
  const future = fixtureEvent('Future fixture', '2026-12-02');
  const events = [
    historical, {...historical}, future,
    {...fixtureEvent("Fixture Person's birthday"), all_day: true},
    {...fixtureEvent('BDAY|Fixture custom birthday'), all_day: true},
    {...fixtureEvent("Fixture Person's Birthday Party"), all_day: true, notes: 'not stored'},
  ];
  const h = harness();
  const {response, json} = await h.request('POST', bearer(TOKENS.IPHONE_WRITE_TOKEN), {
    body: JSON.stringify({events}),
  });
  assert.equal(response.status, 200);
  assert.equal(json.events_received, 6);
  assert.equal(json.events_saved, 4);
  assert.equal(json.duplicates_removed, 1);
  assert.equal(json.provider_birthdays_removed, 1);
  assert.deepEqual(h.calls.saved.events.slice(0, 2), [historical, future]);
  assert.equal(h.calls.saved.events[2].summary, '\u2665 Fixture custom birthday');
  assert.equal(h.calls.saved.events[3].summary, "Fixture Person's Birthday Party");
  for (const event of h.calls.saved.events) {
    assert.deepEqual(Object.keys(event), ['summary', 'start', 'end', 'all_day', 'calendar']);
  }
  assert.equal(h.calls.saved.updated_at, json.updated_at);
});

test('existing Shortcuts array, wrapped-string and newline formats remain accepted', async t => {
  const events = [fixtureEvent('Parser fixture')];
  const variants = [
    JSON.stringify(events),
    JSON.stringify({events}),
    JSON.stringify({events: JSON.stringify(events)}),
    JSON.stringify(JSON.stringify(JSON.stringify({events}))),
    JSON.stringify(events[0]) + '\n' + JSON.stringify(fixtureEvent('Second fixture')),
  ];
  for (const [index, body] of variants.entries()) {
    await t.test('body shape ' + index, async () => {
      const h = harness();
      const {response} = await h.request('POST', bearer(TOKENS.IPHONE_WRITE_TOKEN), {body});
      assert.equal(response.status, 200);
      assert.deepEqual(h.calls.saved.events[0], events[0]);
      assert.equal(h.calls.saved.events.length, index === 4 ? 2 : 1);
    });
  }
});

test('authentication does not introduce a 50-event limit', async () => {
  const h = harness();
  const events = Array.from({length: 60}, (_, index) => fixtureEvent('Fixture ' + index));
  const {json} = await h.request('POST', bearer(TOKENS.IPHONE_WRITE_TOKEN), {
    body: JSON.stringify({events}),
  });
  assert.equal(json.events_saved, 60);
  assert.equal(h.calls.saved.events.length, 60);
});

test('GET retains stored update time while returning fresh poll timestamps and all dates', async () => {
  const stored = {
    events: [fixtureEvent('Past', '2026-11-23'), fixtureEvent('Future', '2026-12-02')],
    updated_at: '2026-11-22T12:00:00Z',
  };
  const h = harness({}, stored);
  const before = Date.now();
  const {response, json} = await h.request('GET', bearer(TOKENS.SMARTYNOTE_READ_TOKEN));
  const after = Date.now();
  assert.equal(response.status, 200);
  assert.deepEqual(json.events, stored.events);
  assert.equal(json.updated_at, stored.updated_at);
  assert.ok(Date.parse(json.polled_at) >= before && Date.parse(json.polled_at) <= after);
  assert.equal(json.polled_epoch, Math.floor(Date.parse(json.polled_at) / 1000));
  assert.equal(h.calls.writes, 0);
});

test('empty KV still returns the existing empty-feed contract after authentication', async () => {
  const h = harness({}, null);
  const {response, json} = await h.request('GET', bearer(TOKENS.TRMNL_READ_TOKEN));
  assert.equal(response.status, 200);
  assert.deepEqual(json.events, []);
  assert.equal(json.updated_at, null);
  assert.equal(typeof json.polled_epoch, 'number');
});

test('storage exceptions are generic and never expose sensitive values', async () => {
  const privateError = 'PRIVATE_FIXTURE_MUST_NOT_ESCAPE';
  for (const method of ['GET', 'POST']) {
    const h = harness({
      CALENDAR_DATA: {
        get: async () => {throw new Error(privateError);},
        put: async () => {throw new Error(privateError);},
      },
    });
    const {response, json} = await h.request(method, bearer(
      method === 'GET' ? TOKENS.TRMNL_READ_TOKEN : TOKENS.IPHONE_WRITE_TOKEN
    ));
    assert.equal(response.status, method === 'GET' ? 500 : 400);
    assert.equal(JSON.stringify(json).includes(privateError), false);
    for (const token of Object.values(TOKENS)) {
      assert.equal(JSON.stringify(json).includes(token), false);
    }
  }
});

test('crypto runtime failure returns generic 503 without reading body or KV', async () => {
  const original = webcrypto.subtle.timingSafeEqual;
  webcrypto.subtle.timingSafeEqual = () => {throw new Error('PRIVATE_CRYPTO_FAILURE');};
  try {
    const h = harness();
    const {response, json} = await h.request('POST', bearer(TOKENS.IPHONE_WRITE_TOKEN));
    assert.equal(response.status, 503);
    assert.deepEqual(json, {ok: false, error: 'Calendar authentication is unavailable'});
    untouched(h);
  } finally {
    webcrypto.subtle.timingSafeEqual = original;
  }
});


 test('rich details are retained and visible exclusively to the distinct SmartyNote reader', async () => {
  const base=fixtureEvent();
  const rich={...base,location:'Room 4',description:'Agenda\\nReview',url:'https://example.com/meeting',organizer:'Example',attendees:'A, B'};
  const writer=harness();
  const result=await writer.request('POST',bearer(TOKENS.IPHONE_WRITE_TOKEN),{body:JSON.stringify({events:[base,rich]})});
  assert.equal(result.response.status,200);
  assert.deepEqual(writer.calls.saved.events,[rich]);
  const reader=harness({},writer.calls.saved);
  assert.deepEqual((await reader.request('GET',bearer(TOKENS.TRMNL_READ_TOKEN))).json.events,[base]);
  assert.deepEqual((await reader.request('GET',bearer(TOKENS.SMARTYNOTE_READ_TOKEN))).json.events,[rich]);
  const shared=harness({SMARTYNOTE_READ_TOKEN:TOKENS.TRMNL_READ_TOKEN},writer.calls.saved);
  assert.deepEqual((await shared.request('GET',bearer(TOKENS.TRMNL_READ_TOKEN))).json.events,[base]);
});
