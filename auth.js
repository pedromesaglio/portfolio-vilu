const crypto = require('crypto');

const digest = (value) => crypto.createHash('sha256').update(value).digest();

function requireAdmin(req, res, next) {
    const expected = process.env.ADMIN_TOKEN;
    if (!expected) {
        return res.status(503).json({ error: 'Administración no configurada' });
    }

    const authorization = req.get('authorization') || '';
    const provided = authorization.startsWith('Bearer ')
        ? authorization.slice(7)
        : req.get('x-admin-token') || '';

    // Se comparan los hashes porque timingSafeEqual exige el mismo largo
    if (!crypto.timingSafeEqual(digest(provided), digest(expected))) {
        res.set('WWW-Authenticate', 'Bearer');
        return res.status(401).json({ error: 'No autorizado' });
    }

    next();
}

module.exports = { requireAdmin };
