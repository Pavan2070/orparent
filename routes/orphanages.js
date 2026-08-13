const express = require('express');
const db = require('../db/database');
const { requireLogin, requireRole, logAudit } = require('../middleware/auth');

const router = express.Router();

// List + search/filter
router.get('/orphanages', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const q = (req.query.q || '').trim();
  let orphanages;
  if (q) {
    orphanages = db.prepare(`
      SELECT * FROM orphanages WHERE name LIKE ? OR location LIKE ? ORDER BY name
    `).all(`%${q}%`, `%${q}%`);
  } else {
    orphanages = db.prepare('SELECT * FROM orphanages ORDER BY name').all();
  }
  // attach child counts
  const childCountStmt = db.prepare("SELECT COUNT(*) AS c FROM children WHERE orphanage_id = ? AND current_status='active'");
  orphanages = orphanages.map(o => ({ ...o, childCount: childCountStmt.get(o.id).c }));

  res.render('orphanages/list', { title: 'Orphanages', orphanages, q });
});

router.get('/orphanages/new', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  res.render('orphanages/form', { title: 'Add Orphanage', orphanage: {}, error: null });
});

router.post('/orphanages/new', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const { name, location, contact_person, contact_phone, contact_email, capacity, responsible_staff, notes } = req.body;
  if (!name || !location) {
    return res.status(400).render('orphanages/form', { title: 'Add Orphanage', orphanage: req.body, error: 'Name and location are required.' });
  }
  const result = db.prepare(`
    INSERT INTO orphanages (name, location, contact_person, contact_phone, contact_email, capacity, responsible_staff, notes, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, location, contact_person || null, contact_phone || null, contact_email || null,
    capacity ? parseInt(capacity, 10) : null, responsible_staff || null, notes || null, req.session.user.id);

  logAudit(req.session.user.id, 'CREATE_ORPHANAGE', 'orphanage', result.lastInsertRowid, `Created orphanage "${name}"`);
  res.redirect('/orphanages');
});

router.get('/orphanages/:id', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const orphanage = db.prepare('SELECT * FROM orphanages WHERE id = ?').get(req.params.id);
  if (!orphanage) return res.status(404).render('error', { title: 'Not Found', message: 'Orphanage not found.' });

  const children = db.prepare("SELECT * FROM children WHERE orphanage_id = ? ORDER BY full_name").all(req.params.id);
  const funds = db.prepare('SELECT * FROM funds WHERE orphanage_id = ? ORDER BY transfer_date DESC').all(req.params.id);
  const documents = db.prepare('SELECT * FROM documents WHERE orphanage_id = ? ORDER BY created_at DESC').all(req.params.id);
  const totalFunds = funds.reduce((s, f) => s + f.amount, 0);

  res.render('orphanages/detail', { title: orphanage.name, orphanage, children, funds, documents, totalFunds });
});

router.get('/orphanages/:id/edit', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const orphanage = db.prepare('SELECT * FROM orphanages WHERE id = ?').get(req.params.id);
  if (!orphanage) return res.status(404).render('error', { title: 'Not Found', message: 'Orphanage not found.' });
  res.render('orphanages/form', { title: 'Edit Orphanage', orphanage, error: null });
});

router.post('/orphanages/:id/edit', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const { name, location, contact_person, contact_phone, contact_email, capacity, responsible_staff, notes } = req.body;
  if (!name || !location) {
    return res.status(400).render('orphanages/form', { title: 'Edit Orphanage', orphanage: { ...req.body, id: req.params.id }, error: 'Name and location are required.' });
  }
  db.prepare(`
    UPDATE orphanages SET name=?, location=?, contact_person=?, contact_phone=?, contact_email=?, capacity=?, responsible_staff=?, notes=?
    WHERE id=?
  `).run(name, location, contact_person || null, contact_phone || null, contact_email || null,
    capacity ? parseInt(capacity, 10) : null, responsible_staff || null, notes || null, req.params.id);

  logAudit(req.session.user.id, 'UPDATE_ORPHANAGE', 'orphanage', req.params.id, `Updated orphanage "${name}"`);
  res.redirect(`/orphanages/${req.params.id}`);
});

router.post('/orphanages/:id/delete', requireLogin, requireRole('admin'), (req, res) => {
  const orphanage = db.prepare('SELECT * FROM orphanages WHERE id = ?').get(req.params.id);
  if (orphanage) {
    db.prepare('DELETE FROM orphanages WHERE id = ?').run(req.params.id);
    logAudit(req.session.user.id, 'DELETE_ORPHANAGE', 'orphanage', req.params.id, `Deleted orphanage "${orphanage.name}"`);
  }
  res.redirect('/orphanages');
});

module.exports = router;
