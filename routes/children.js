const express = require('express');
const db = require('../db/database');
const { requireLogin, requireRole, logAudit } = require('../middleware/auth');

const router = express.Router();

// Search/filter across all children (staff only - internal view has sensitive fields)
router.get('/children', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const q = (req.query.q || '').trim();
  const orphanageId = req.query.orphanage_id || '';

  let sql = `SELECT c.*, o.name AS orphanage_name FROM children c JOIN orphanages o ON o.id = c.orphanage_id WHERE 1=1`;
  const params = [];
  if (q) {
    sql += ` AND (c.full_name LIKE ? OR c.display_name LIKE ?)`;
    params.push(`%${q}%`, `%${q}%`);
  }
  if (orphanageId) {
    sql += ` AND c.orphanage_id = ?`;
    params.push(orphanageId);
  }
  sql += ' ORDER BY c.full_name';

  const children = db.prepare(sql).all(...params);
  const orphanages = db.prepare('SELECT id, name FROM orphanages ORDER BY name').all();

  res.render('children/list', { title: 'Children', children, orphanages, q, orphanageId });
});

router.get('/orphanages/:orphanageId/children/new', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const orphanage = db.prepare('SELECT * FROM orphanages WHERE id = ?').get(req.params.orphanageId);
  if (!orphanage) return res.status(404).render('error', { title: 'Not Found', message: 'Orphanage not found.' });
  res.render('children/form', { title: 'Add Child', orphanage, child: {}, error: null });
});

router.post('/orphanages/:orphanageId/children/new', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const orphanage = db.prepare('SELECT * FROM orphanages WHERE id = ?').get(req.params.orphanageId);
  if (!orphanage) return res.status(404).render('error', { title: 'Not Found', message: 'Orphanage not found.' });

  const { full_name, display_name, date_of_birth, age, gender, date_of_joining, school_name, grade_level, health_notes, current_status } = req.body;
  if (!full_name || !display_name) {
    return res.status(400).render('children/form', { title: 'Add Child', orphanage, child: req.body, error: 'Full name and display name are required.' });
  }

  const result = db.prepare(`
    INSERT INTO children (orphanage_id, full_name, display_name, date_of_birth, age, gender, date_of_joining, school_name, grade_level, health_notes, current_status, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(req.params.orphanageId, full_name, display_name, date_of_birth || null, age ? parseInt(age, 10) : null,
    gender || null, date_of_joining || null, school_name || null, grade_level || null, health_notes || null,
    current_status || 'active', req.session.user.id);

  logAudit(req.session.user.id, 'CREATE_CHILD', 'child', result.lastInsertRowid, `Added child to "${orphanage.name}"`);
  res.redirect(`/orphanages/${req.params.orphanageId}`);
});

router.get('/children/:id', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const child = db.prepare('SELECT c.*, o.name AS orphanage_name FROM children c JOIN orphanages o ON o.id = c.orphanage_id WHERE c.id = ?').get(req.params.id);
  if (!child) return res.status(404).render('error', { title: 'Not Found', message: 'Child record not found.' });
  const educationEntries = db.prepare('SELECT * FROM education_progress WHERE child_id = ? ORDER BY entry_date DESC').all(req.params.id);
  res.render('children/detail', { title: child.display_name, child, educationEntries });
});

router.get('/children/:id/edit', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const child = db.prepare('SELECT * FROM children WHERE id = ?').get(req.params.id);
  if (!child) return res.status(404).render('error', { title: 'Not Found', message: 'Child record not found.' });
  const orphanage = db.prepare('SELECT * FROM orphanages WHERE id = ?').get(child.orphanage_id);
  res.render('children/form', { title: 'Edit Child', orphanage, child, error: null, editing: true });
});

router.post('/children/:id/edit', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const { full_name, display_name, date_of_birth, age, gender, date_of_joining, school_name, grade_level, health_notes, current_status } = req.body;
  db.prepare(`
    UPDATE children SET full_name=?, display_name=?, date_of_birth=?, age=?, gender=?, date_of_joining=?, school_name=?, grade_level=?, health_notes=?, current_status=?
    WHERE id=?
  `).run(full_name, display_name, date_of_birth || null, age ? parseInt(age, 10) : null, gender || null,
    date_of_joining || null, school_name || null, grade_level || null, health_notes || null,
    current_status || 'active', req.params.id);

  logAudit(req.session.user.id, 'UPDATE_CHILD', 'child', req.params.id, `Updated child #${req.params.id}`);
  res.redirect(`/children/${req.params.id}`);
});

// Education progress entries
router.post('/children/:id/education', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const { entry_date, title, description, is_donor_visible } = req.body;
  if (!entry_date || !title) {
    return res.redirect(`/children/${req.params.id}`);
  }
  db.prepare(`
    INSERT INTO education_progress (child_id, entry_date, title, description, is_donor_visible, created_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(req.params.id, entry_date, title, description || null, is_donor_visible ? 1 : 0, req.session.user.id);

  logAudit(req.session.user.id, 'ADD_EDUCATION_ENTRY', 'child', req.params.id, `Added education entry "${title}"`);
  res.redirect(`/children/${req.params.id}`);
});

module.exports = router;
