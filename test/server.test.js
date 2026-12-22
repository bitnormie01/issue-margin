import assert from 'node:assert/strict';
import { request } from 'node:http';
import { after, before, test } from 'node:test';
import { createStaticServer } from '../server.js';

const server = createStaticServer();
let port;

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});
after(() => server.close());

const get = (path, method = 'GET') =>
  new Promise((resolve, reject) => {
    request({ host: '127.0.0.1', port, path, method }, (response) => {
      response.resume();
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers }));
    })
      .on('error', reject)
      .end();
  });

test('serves the worksheet and its modules', async () => {
  for (const path of ['/', '/app.js', '/lib/verify.js', '/styles.css', '/examples.json', '/sample-lesson.md']) {
    assert.equal((await get(path)).status, 200, path);
  }
  assert.match((await get('/')).headers['content-type'], /text\/html/);
});

test('serves nothing outside web/', async () => {
  for (const path of ['/../package.json', '/..%2fpackage.json', '/%2e%2e%5cserver.js', '/lib/../../server.js']) {
    assert.equal((await get(path)).status, 404, path);
  }
});

test('accepts reads only', async () => {
  assert.equal((await get('/', 'POST')).status, 405);
});
