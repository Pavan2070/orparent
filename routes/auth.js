const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db/database');
const { logAudit } = require('../middleware/auth');

const router = express.Router();

router.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/dashboard');
  res.render('login', { title: 'Login', error: null });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get((email || '').trim().toLowerCase());

  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    return res.status(401).render('login', { title: 'Login', error: 'Invalid email or password.' });
  }

  req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  logAudit(user.id, 'LOGIN', 'user', user.id, `${user.email} logged in`);
  res.redirect('/dashboard');
});

router.post('/logout', (req, res) => {
  const user = req.session.user;
  if (user) logAudit(user.id, 'LOGOUT', 'user', user.id, `${user.email} logged out`);
  req.session.destroy(() => res.redirect('/login'));
});

module.exports = router;
