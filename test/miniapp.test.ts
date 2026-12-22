import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MINI_APP_SCRIPT } from '../src/miniapp/client';
import { renderMiniAppHtml } from '../src/miniapp/index';

// The client is a string, so the type checker cannot see mistakes inside it.
test('mini app client script parses', () => {
  assert.doesNotThrow(() => new Function(MINI_APP_SCRIPT));
});

test('every element and icon the client uses exists in the page once', () => {
  const html = renderMiniAppHtml();
  const markup = html.replace(MINI_APP_SCRIPT, '');
  const ids = [...markup.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');

  for (const [, id] of MINI_APP_SCRIPT.matchAll(/\$\('([^']+)'\)/g)) {
    assert.ok(ids.includes(id), `missing element #${id}`);
  }
  for (const [, name] of markup.matchAll(/href="#(i-[a-z]+)"/g)) {
    assert.ok(ids.includes(name), `missing icon #${name}`);
  }
});
