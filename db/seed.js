// Seeds the database with demo data for evaluation purposes.
// Run with: npm run seed
const bcrypt = require('bcryptjs');
const db = require('./database');

function hash(pw) {
  return bcrypt.hashSync(pw, 10);
}

const existingUsers = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
if (existingUsers > 0) {
  console.log('Database already has data. Skipping seed. Delete db/orparent.db to reseed.');
  process.exit(0);
}

const insertUser = db.prepare(
  'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
);

const adminId = insertUser.run('Asha Rao (Admin)', 'admin@orparent.org', hash('Admin@123'), 'admin').lastInsertRowid;
const opsId = insertUser.run('Ravi Menon (Operations)', 'ops@orparent.org', hash('Ops@12345'), 'operations').lastInsertRowid;
const donorId = insertUser.run('Priya Sharma (Donor)', 'donor@example.com', hash('Donor@123'), 'donor').lastInsertRowid;

const insertOrphanage = db.prepare(`
  INSERT INTO orphanages (name, location, contact_person, contact_phone, contact_email, capacity, responsible_staff, notes, created_by)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const o1 = insertOrphanage.run(
  'Sunshine Children Home', 'Bengaluru, Karnataka', 'Lakshmi Iyer', '+91 98765 43210',
  'sunshine@orparent.org', 40, 'Lakshmi Iyer', 'Established 2010. Focus on primary education.', opsId
).lastInsertRowid;

const o2 = insertOrphanage.run(
  'Hope Valley Home', 'Pune, Maharashtra', 'Suresh Patil', '+91 91234 56789',
  'hopevalley@orparent.org', 25, 'Suresh Patil', 'Newer facility, needs infrastructure support.', opsId
).lastInsertRowid;

db.prepare('INSERT INTO donor_orphanages (donor_user_id, orphanage_id) VALUES (?, ?)').run(donorId, o1);
db.prepare('INSERT INTO donor_orphanages (donor_user_id, orphanage_id) VALUES (?, ?)').run(donorId, o2);

const insertChild = db.prepare(`
  INSERT INTO children (orphanage_id, full_name, display_name, date_of_birth, age, gender, date_of_joining, school_name, grade_level, health_notes, current_status, created_by)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
`);

const c1 = insertChild.run(o1, 'Anjali Kumari', 'Anjali K.', '2015-03-12', 11, 'Female', '2018-06-01', 'St. Mary\'s School', 'Grade 5', 'No known allergies. Regular checkups current.', opsId).lastInsertRowid;
const c2 = insertChild.run(o1, 'Rahul Verma', 'Rahul V.', '2013-11-05', 12, 'Male', '2019-01-15', 'Govt. High School', 'Grade 7', 'Mild asthma, uses inhaler as needed.', opsId).lastInsertRowid;
const c3 = insertChild.run(o2, 'Sneha Joshi', 'Sneha J.', '2016-07-20', 9, 'Female', '2020-09-01', 'Vidya Mandir', 'Grade 3', 'No known issues.', opsId).lastInsertRowid;

const insertEdu = db.prepare(`
  INSERT INTO education_progress (child_id, entry_date, title, description, is_donor_visible, created_by)
  VALUES (?, ?, ?, ?, ?, ?)
`);
insertEdu.run(c1, '2026-04-10', 'Term 1 Report Card', 'Scored 88% overall, strong in Mathematics and Science.', 1, opsId);
insertEdu.run(c2, '2026-04-10', 'Term 1 Report Card', 'Scored 76% overall, improved attendance this term.', 1, opsId);
insertEdu.run(c3, '2026-04-10', 'Term 1 Report Card', 'Scored 91% overall, excelling in reading.', 1, opsId);
insertEdu.run(c2, '2026-02-01', 'Behavioral note', 'Needed counseling after conflict with peer, resolved.', 0, opsId);

const insertFund = db.prepare(`
  INSERT INTO funds (orphanage_id, amount, category, purpose_notes, transfer_date, created_by)
  VALUES (?, ?, ?, ?, ?, ?)
`);
insertFund.run(o1, 50000, 'education', 'School fees for Q1', '2026-01-15', adminId);
insertFund.run(o1, 20000, 'food', 'Monthly grocery support', '2026-02-01', adminId);
insertFund.run(o1, 15000, 'healthcare', 'Annual health checkups', '2026-03-10', adminId);
insertFund.run(o2, 80000, 'infrastructure', 'Dormitory roof repair', '2026-01-20', adminId);
insertFund.run(o2, 25000, 'food', 'Monthly grocery support', '2026-02-05', adminId);

console.log('Seed complete.');
console.log('---------------------------------------------');
console.log('Demo login credentials:');
console.log('  Admin:      admin@orparent.org / Admin@123');
console.log('  Operations: ops@orparent.org   / Ops@12345');
console.log('  Donor:      donor@example.com  / Donor@123');
console.log('---------------------------------------------');
