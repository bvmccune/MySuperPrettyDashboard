import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';

// Pin the runtime separately from Miniflare so the exact production
// compatibility date is exercised even when Miniflare bundles an older one.
const workerdModule = await import(process.env.CALENDAR_TEST_WORKERD || 'workerd');
const workerdPath = typeof workerdModule.default === 'string'
  ? workerdModule.default : workerdModule.default.default;
process.env.MINIFLARE_WORKERD_PATH = workerdPath;
const {Miniflare} = await import(process.env.CALENDAR_TEST_MINIFLARE || 'miniflare');
const script = await readFile(new URL('./index.js', import.meta.url), 'utf8');
const bindings = {
  IPHONE_WRITE_TOKEN: 'runtime-fixture-writer',
  TRMNL_READ_TOKEN: 'runtime-fixture-trmnl-reader',
  SMARTYNOTE_READ_TOKEN: 'runtime-fixture-smartynote-reader',
};
const options = {
  modules: true,
  script,
  compatibilityDate: '2026-08-14',
  bindings,
  kvNamespaces: ['CALENDAR_DATA'],
};
const endpoint = 'https://fixture.workers.dev/calendar';

test('actual workerd: authentication and existing feed behavior with local KV', async t => {
  const mf = new Miniflare(options);
  try {
    await mf.ready;
    let kv = await mf.getKVNamespace('CALENDAR_DATA');
    const stored = {
      events: [{
        summary: 'Runtime fixture',
        start: '2026-11-23T10:00:00-05:00',
        end: '2026-11-23T11:00:00-05:00',
        all_day: false,
        calendar: 'Fixture',
      }],
      updated_at: '2026-11-22T12:00:00Z',
    };
    await kv.put('calendar', JSON.stringify(stored));

    const call = (method, token, url = endpoint, body = JSON.stringify(stored)) =>
      mf.dispatchFetch(url, {
        method,
        ...(token === undefined ? {} : {headers: {Authorization: 'Bearer ' + token}}),
        ...(method === 'POST' ? {body} : {}),
      });

    await t.test('anonymous read/write blocked and stored data retained', async () => {
      for (const method of ['GET', 'POST']) {
        const response = await call(method, undefined);
        assert.equal(response.status, 401);
        assert.match(response.headers.get('Cache-Control'), /no-store/);
        assert.deepEqual(await response.json(), {ok: false, error: 'Unauthorized'});
      }
      assert.deepEqual(await kv.get('calendar', 'json'), stored);
    });

    for (const [name, token] of Object.entries(bindings)) {
      for (const method of ['GET', 'POST']) {
        await t.test(name + ' ' + method, async () => {
          const allowed = name === 'IPHONE_WRITE_TOKEN' ? method === 'POST' : method === 'GET';
          const response = await call(method, token);
          assert.equal(response.status, allowed ? 200 : 401);
          assert.match(response.headers.get('Cache-Control'), /no-store/);
          const json = await response.json();
          if (allowed && method === 'GET') {
            assert.deepEqual(json.events, stored.events);
            assert.equal(typeof json.polled_epoch, 'number');
          }
          if (allowed && method === 'POST') assert.equal(json.events_saved, 1);
        });
      }
    }

    await t.test('query-only credential and unknown header denied', async () => {
      assert.equal((await call('GET', undefined,
        endpoint + '?token=' + bindings.TRMNL_READ_TOKEN)).status, 401);
      assert.equal((await call('POST', 'unknown')).status, 401);
    });

    await t.test('historical/future dates, duplicates and birthday rules survive', async () => {
      const first = stored.events[0];
      const events = [
        first, {...first},
        {...first, summary: 'Future runtime fixture', start: '2026-12-02T10:00:00-05:00', end: '2026-12-02T11:00:00-05:00'},
        {...first, summary: "Fixture Person's birthday", all_day: true},
        {...first, summary: 'BDAY|Runtime custom birthday', all_day: true},
      ];
      const response = await call('POST', bindings.IPHONE_WRITE_TOKEN,
        endpoint, JSON.stringify({events}));
      assert.equal(response.status, 200);
      const result = await response.json();
      assert.equal(result.events_received, 5);
      assert.equal(result.events_saved, 3);
      assert.equal(result.duplicates_removed, 1);
      assert.equal(result.provider_birthdays_removed, 1);
      const read = await call('GET', bindings.SMARTYNOTE_READ_TOKEN);
      const feed = await read.json();
      assert.equal(feed.events[0].start, first.start);
      assert.equal(feed.events[1].start, '2026-12-02T10:00:00-05:00');
      assert.equal(feed.events[2].summary, '\u2665 Runtime custom birthday');
      assert.equal(feed.updated_at, result.updated_at);
      assert.equal(feed.polled_epoch, Math.floor(Date.parse(feed.polled_at) / 1000));
    });

    await t.test('rich fields remain private to the distinct SmartyNote reader', async () => {
      const base = stored.events[0];
      const rich = {...base, description:'Fixture agenda',location:'Room 4'};
      const response = await call('POST', bindings.IPHONE_WRITE_TOKEN, endpoint, JSON.stringify({events:[rich]}));
      assert.equal(response.status,200);
      assert.deepEqual((await (await call('GET',bindings.TRMNL_READ_TOKEN)).json()).events,[base]);
      assert.deepEqual((await (await call('GET',bindings.SMARTYNOTE_READ_TOKEN)).json()).events,[rich]);
    });

    await t.test('identical read-only credentials remain usable without write access', async () => {
      await mf.setOptions({
        ...options,
        bindings: {...bindings, SMARTYNOTE_READ_TOKEN: bindings.TRMNL_READ_TOKEN},
      });
      assert.equal((await call('GET', bindings.TRMNL_READ_TOKEN)).status, 200);
      assert.equal((await call('POST', bindings.TRMNL_READ_TOKEN)).status, 401);
    });

    await t.test('writer credential matching reader fails closed', async () => {
      await mf.setOptions({
        ...options,
        bindings: {...bindings, SMARTYNOTE_READ_TOKEN: bindings.IPHONE_WRITE_TOKEN},
      });
      for (const method of ['GET', 'POST']) {
        const response = await call(method, bindings.IPHONE_WRITE_TOKEN);
        assert.equal(response.status, 503);
        assert.match(response.headers.get('Cache-Control'), /no-store/);
      }
    });

    await t.test('missing secret fails closed', async () => {
      const incomplete = {...bindings};
      delete incomplete.TRMNL_READ_TOKEN;
      await mf.setOptions({...options, bindings: incomplete});
      const response = await call('POST', bindings.IPHONE_WRITE_TOKEN);
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), {
        ok: false, error: 'Calendar authentication is unavailable',
      });
    });
  } finally {
    await mf.dispose();
  }
});

