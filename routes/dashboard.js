const express = require('express');
const db = require('../db/database');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', requireLogin, (req, res) => {
  const user = req.session.user;

  if (user.role === 'donor') {
    const orphanageIds = db.prepare('SELECT orphanage_id FROM donor_orphanages WHERE donor_user_id = ?')
      .all(user.id).map(r => r.orphanage_id);

    if (orphanageIds.length === 0) {
      return res.render('donor_dashboard', {
        title: 'My Dashboard', orphanages: [], totalFunds: 0, childCount: 0, recentUpdates: [],
      });
    }

    const placeholders = orphanageIds.map(() => '?').join(',');
    const orphanages = db.prepare(`SELECT * FROM orphanages WHERE id IN (${placeholders})`).all(...orphanageIds);
    const totalFunds = db.prepare(`SELECT COALESCE(SUM(amount),0) AS total FROM funds WHERE orphanage_id IN (${placeholders})`).get(...orphanageIds).total;
    const childCount = db.prepare(`SELECT COUNT(*) AS c FROM children WHERE orphanage_id IN (${placeholders}) AND current_status = 'active'`).get(...orphanageIds).c;
    const recentUpdates = db.prepare(`
      SELECT ep.*, c.display_name, o.name AS orphanage_name
      FROM education_progress ep
      JOIN children c ON c.id = ep.child_id
      JOIN orphanages o ON o.id = c.orphanage_id
      WHERE ep.is_donor_visible = 1 AND o.id IN (${placeholders})
      ORDER BY ep.entry_date DESC LIMIT 5
    `).all(...orphanageIds);

    return res.render('donor_dashboard', {
      title: 'My Dashboard', orphanages, totalFunds, childCount, recentUpdates,
    });
  }

  // Staff (admin/operations) dashboard
  const orphanageCount = db.prepare('SELECT COUNT(*) AS c FROM orphanages').get().c;
  const childCount = db.prepare("SELECT COUNT(*) AS c FROM children WHERE current_status = 'active'").get().c;
  const totalFunds = db.prepare('SELECT COALESCE(SUM(amount),0) AS total FROM funds').get().total;
  const fundsByCategory = db.prepare('SELECT category, COALESCE(SUM(amount),0) AS total FROM funds GROUP BY category').all();
  const recentActivity = db.prepare(`
    SELECT a.*, u.name AS user_name FROM audit_log a
    LEFT JOIN users u ON u.id = a.user_id
    ORDER BY a.created_at DESC LIMIT 10
  `).all();

  res.render('dashboard', {
    title: 'Dashboard', orphanageCount, childCount, totalFunds, fundsByCategory, recentActivity,
  });
});

module.exports = router;
