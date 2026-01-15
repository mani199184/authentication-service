const jwt = require('jsonwebtoken');
const config = require('../lib/config');

function verifyJwt(req, res, next) {
  const auth = req.get('authorization');
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'unauthorized' });
  const token = auth.slice(7);
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = payload;
    return next();
  } catch (e) {
    return res.status(401).json({ error: 'unauthorized' });
  }
}

module.exports = { verifyJwt };
