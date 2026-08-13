const express = require('express');
const db = require('../db/database');
const { requireLogin, requireRole, logAudit } = require('../middleware/auth');

const router = express.Router();

const CATEGORIES = ['education', 'food', 'healthcare', 'infrastructure', 'other'];

router.post('/orphanages/:orphanageId/funds/new', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const orphanage = db.prepare('SELECT * FROM orphanages WHERE id = ?').get(req.params.orphanageId);
  if (!orphanage) return res.status(404).render('error', { title: 'Not Found', message: 'Orphanage not found.' });

  const { amount, category, purpose_notes, transfer_date } = req.body;
  const amt = parseFloat(amount);
  if (!amt || amt <= 0 || !CATEGORIES.includes(category) || !transfer_date) {
    return res.status(400).render('error', { title: 'Invalid Input', message: 'Please provide a valid amount, category, and date.' });
  }

  const result = db.prepare(`
    INSERT INTO funds (orphanage_id, amount, category, purpose_notes, transfer_date, created_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(req.params.orphanageId, amt, category, purpose_notes || null, transfer_date, req.session.user.id);

  logAudit(req.session.user.id, 'ADD_FUND', 'orphanage', req.params.orphanageId, `Allocated ₹${amt} (${category}) to "${orphanage.name}"`);
  res.redirect(`/orphanages/${req.params.orphanageId}`);
});

module.exports = router;
