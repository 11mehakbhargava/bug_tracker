import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fetchBugs } from '../src/api.js';

describe('client API client', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('targets http://localhost:3001 and forwards AbortSignal for filter requests', async () => {
    let calledUrl = '';
    let receivedSignal = null;
    globalThis.fetch = async (url, options) => {
      calledUrl = url;
      receivedSignal = options?.signal ?? null;
      return {
        ok: true,
        status: 200,
        json: async () => ({ bugs: [], stats: { total: 0 } })
      };
    };

    const controller = new AbortController();
    await fetchBugs({ status: 'Open', q: 'checkout' }, { signal: controller.signal });
    assert.equal(calledUrl, 'http://localhost:3001/api/bugs?status=Open&q=checkout');
    assert.equal(receivedSignal, controller.signal);
  });
});
