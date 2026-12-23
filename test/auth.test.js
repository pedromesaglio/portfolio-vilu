const test = require('node:test');
const assert = require('node:assert');
const app = require('../server');

const TOKEN = 'token-de-prueba';
let server;
let base;

test.before(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => server.close());

const call = (method, path, headers = {}, body) => fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body && JSON.stringify(body)
});

const PROTECTED = [
    ['GET', '/api/contact'],
    ['GET', '/api/contact/1'],
    ['PATCH', '/api/contact/1/read'],
    ['DELETE', '/api/contact/1'],
    ['GET', '/api/testimonials'],
    ['GET', '/api/testimonials/1'],
    ['POST', '/api/testimonials'],
    ['DELETE', '/api/testimonials/1']
];

test('sin ADMIN_TOKEN las rutas quedan cerradas (503)', async () => {
    delete process.env.ADMIN_TOKEN;
    for (const [method, path] of PROTECTED) {
        const res = await call(method, path, { authorization: 'Bearer cualquiera' });
        assert.strictEqual(res.status, 503, `${method} ${path}`);
    }
});

test('sin token o con token equivocado responde 401', async () => {
    process.env.ADMIN_TOKEN = TOKEN;
    for (const [method, path] of PROTECTED) {
        for (const headers of [{}, { authorization: 'Bearer otro' }, { 'x-admin-token': 'otro' }]) {
            const res = await call(method, path, headers);
            assert.strictEqual(res.status, 401, `${method} ${path}`);
        }
    }
});

test('con el token correcto se puede leer', async () => {
    process.env.ADMIN_TOKEN = TOKEN;
    for (const headers of [{ authorization: `Bearer ${TOKEN}` }, { 'x-admin-token': TOKEN }]) {
        assert.strictEqual((await call('GET', '/api/contact', headers)).status, 200);
        assert.strictEqual((await call('GET', '/api/testimonials', headers)).status, 200);
    }
});

test('el formulario y el health siguen siendo públicos', async () => {
    process.env.ADMIN_TOKEN = TOKEN;
    const sent = await call('POST', '/api/contact', {}, {
        name: 'Prueba', email: 'prueba@example.com', message: 'Mensaje de test'
    });
    assert.strictEqual(sent.status, 201);
    const { data } = await sent.json();
    const removed = await call('DELETE', `/api/contact/${data.id}`, { 'x-admin-token': TOKEN });
    assert.strictEqual(removed.status, 200);
    assert.strictEqual((await call('GET', '/api/health')).status, 200);
});

test('la base de datos y el código no se sirven como archivos', async () => {
    for (const path of ['/portfolio.db', '/server.js', '/database.js', '/auth.js', '/package.json']) {
        assert.strictEqual((await call('GET', path)).status, 404, path);
    }
    for (const path of ['/', '/styles.css', '/script.js']) {
        assert.strictEqual((await call('GET', path)).status, 200, path);
    }
});
