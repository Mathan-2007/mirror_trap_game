import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nativeServer } from '../server/http.mjs';

test('AdSense public pages receive fresh CSP nonces; admin stays isolated', async () => {
  const dist = await mkdtemp(join(tmpdir(), 'mirror-adsense-'));
  const server = nativeServer({}, { dist });
  try {
    await copyFile('index.html', join(dist, 'index.html'));
    for (const page of ['about', 'privacy', 'terms', 'admin']) {
      await copyFile(`public/${page}.html`, join(dist, `${page}.html`));
    }
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const nonces = new Set();
    for (const page of ['/', '/', '/about.html', '/privacy.html', '/terms.html']) {
      const response = await fetch(base + page);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-cache');
      const html = await response.text();
      const policy = response.headers.get('content-security-policy');
      const nonce = policy.match(/'nonce-([^']+)'/)[1];
      assert.ok(!nonces.has(nonce));
      nonces.add(nonce);
      assert.match(policy, /'strict-dynamic'/);
      assert.match(html, /client=ca-pub-9699976449272227/);
      for (const tag of html.matchAll(/<script\b[^>]*>/g)) {
        assert.ok(tag[0].includes(`nonce="${nonce}"`));
      }
      assert.equal((html.match(/adsbygoogle\.js/g) || []).length, 1);
    }
    for (const path of ['/partner-ads/desktop.html','/partner-ads/mobile.html','/partner-ads/left.html','/partner-ads/right.html','/partner-ads/native.html']) {
      const retired = await fetch(base + path);
      assert.equal(retired.status,404);
      assert.equal(retired.headers.get('x-frame-options'),'DENY');
      assert.match(retired.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    }
    const api = await fetch(base + '/api/admin/overview');
    assert.equal(api.status,404);
    assert.equal(api.headers.get('x-frame-options'),'DENY');
    assert.match(api.headers.get('content-security-policy'), /script-src 'self';/);
    const admin = await fetch(base + '/admin.html');
    assert.doesNotMatch(await admin.text(), /adsbygoogle/);
    assert.match(admin.headers.get('content-security-policy'), /script-src 'self';/);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await rm(dist, { recursive: true, force: true });
  }
});
