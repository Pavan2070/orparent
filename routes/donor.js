const express = require('express');
const db = require('../db/database');
const { requireLogin, requireRole } = require('../middleware/auth');

const router = express.Router();

function donorOrphanageIds(userId) {
  return db.prepare('SELECT orphanage_id FROM donor_orphanages WHERE donor_user_id = ?')
    .all(userId).map(r => r.orphanage_id);
}

router.get('/my/orphanages/:id', requireLogin, requireRole('donor'), (req, res) => {
  const allowedIds = donorOrphanageIds(req.session.user.id);
  const id = parseInt(req.params.id, 10);
  if (!allowedIds.includes(id)) {
    return res.status(403).render('error', { title: 'Access Denied', message: 'You do not have access to this orphanage.' });
  }

  const orphanage = db.prepare('SELECT id, name, location, capacity FROM orphanages WHERE id = ?').get(id);
  const funds = db.prepare('SELECT amount, category, transfer_date, purpose_notes FROM funds WHERE orphanage_id = ? ORDER BY transfer_date DESC').all(id);
  const totalFunds = funds.reduce((s, f) => s + f.amount, 0);

  // Donor-safe child view: only display_name, age, grade_level, current_status - NO full_name, school_name, health_notes
  const children = db.prepare(`
    SELECT id, display_name, age, grade_level, current_status FROM children
    WHERE orphanage_id = ? AND current_status = 'active'
  `).all(id);

  const updates = db.prepare(`
    SELECT ep.entry_date, ep.title, ep.description, c.display_name
    FROM education_progress ep JOIN children c ON c.id = ep.child_id
    WHERE c.orphanage_id = ? AND ep.is_donor_visible = 1
    ORDER BY ep.entry_date DESC
  `).all(id);

  const documents = db.prepare(`
    SELECT id, title, file_path, doc_type, created_at FROM documents
    WHERE orphanage_id = ? AND is_donor_visible = 1
    ORDER BY created_at DESC
  `).all(id);

  res.render('donor_orphanage_detail', { title: orphanage.name, orphanage, funds, totalFunds, children, updates, documents });
});

module.exports = router;
