const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db/database');
const { requireLogin, requireRole, logAudit } = require('../middleware/auth');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safeName = Date.now() + '-' + file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, safeName);
  },
});

const ALLOWED_TYPES = ['.pdf', '.png', '.jpg', '.jpeg', '.doc', '.docx', '.xls', '.xlsx'];
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_TYPES.includes(ext)) {
      return cb(new Error('Unsupported file type.'));
    }
    cb(null, true);
  },
});

router.post('/orphanages/:orphanageId/documents/new', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).render('error', { title: 'Upload Failed', message: err.message });
    }
    const orphanage = db.prepare('SELECT * FROM orphanages WHERE id = ?').get(req.params.orphanageId);
    if (!orphanage) return res.status(404).render('error', { title: 'Not Found', message: 'Orphanage not found.' });
    if (!req.file) return res.status(400).render('error', { title: 'Upload Failed', message: 'No file was provided.' });

    const { title, doc_type, is_donor_visible, child_id } = req.body;
    const result = db.prepare(`
      INSERT INTO documents (orphanage_id, child_id, title, file_path, doc_type, is_donor_visible, uploaded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(req.params.orphanageId, child_id || null, title || req.file.originalname,
      '/uploads/' + req.file.filename, doc_type || 'other', is_donor_visible ? 1 : 0, req.session.user.id);

    logAudit(req.session.user.id, 'UPLOAD_DOCUMENT', 'orphanage', req.params.orphanageId, `Uploaded document "${title || req.file.originalname}"`);
    res.redirect(`/orphanages/${req.params.orphanageId}`);
  });
});

router.post('/documents/:id/delete', requireLogin, requireRole('admin', 'operations'), (req, res) => {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  if (doc) {
    const filePath = path.join(__dirname, '..', 'public', doc.file_path);
    fs.unlink(filePath, () => {}); // best-effort delete
    db.prepare('DELETE FROM documents WHERE id = ?').run(req.params.id);
    logAudit(req.session.user.id, 'DELETE_DOCUMENT', 'document', req.params.id, `Deleted document "${doc.title}"`);
  }
  res.redirect(`/orphanages/${doc ? doc.orphanage_id : ''}`);
});

module.exports = router;
