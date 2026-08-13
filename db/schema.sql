-- OrParent database schema
-- SQLite

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'operations', 'donor')),
    -- for donor users, optionally link which orphanages they sponsor (NULL = all)
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orphanages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    contact_person TEXT,
    contact_phone TEXT,
    contact_email TEXT,
    capacity INTEGER,
    responsible_staff TEXT,
    notes TEXT,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Donor <-> Orphanage sponsorship mapping (a donor can support one or more orphanages)
CREATE TABLE IF NOT EXISTS donor_orphanages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    donor_user_id INTEGER NOT NULL,
    orphanage_id INTEGER NOT NULL,
    FOREIGN KEY (donor_user_id) REFERENCES users(id),
    FOREIGN KEY (orphanage_id) REFERENCES orphanages(id),
    UNIQUE(donor_user_id, orphanage_id)
);

CREATE TABLE IF NOT EXISTS children (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphanage_id INTEGER NOT NULL,
    full_name TEXT NOT NULL,           -- SENSITIVE: internal only
    display_name TEXT NOT NULL,        -- safe first-name / initial for donor view
    date_of_birth DATE,
    age INTEGER,
    gender TEXT,
    date_of_joining DATE,
    school_name TEXT,                  -- SENSITIVE: internal only
    grade_level TEXT,                  -- donor-safe (e.g. "Grade 5")
    health_notes TEXT,                 -- SENSITIVE: internal only
    current_status TEXT DEFAULT 'active', -- active, transferred, left, adopted
    photo_path TEXT,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphanage_id) REFERENCES orphanages(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS education_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    child_id INTEGER NOT NULL,
    entry_date DATE NOT NULL,
    title TEXT NOT NULL,               -- e.g. "Term 1 Report Card"
    description TEXT,
    is_donor_visible INTEGER DEFAULT 1, -- 1 = safe to show donors, 0 = internal only
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (child_id) REFERENCES children(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS funds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphanage_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    category TEXT NOT NULL,            -- education, food, healthcare, infrastructure, other
    purpose_notes TEXT,
    transfer_date DATE NOT NULL,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphanage_id) REFERENCES orphanages(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orphanage_id INTEGER,
    child_id INTEGER,
    title TEXT NOT NULL,
    file_path TEXT NOT NULL,
    doc_type TEXT,                     -- report, photo, receipt, other
    is_donor_visible INTEGER DEFAULT 0, -- default: private unless explicitly shared
    uploaded_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orphanage_id) REFERENCES orphanages(id),
    FOREIGN KEY (child_id) REFERENCES children(id),
    FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    action TEXT NOT NULL,              -- e.g. "CREATE_ORPHANAGE", "UPDATE_CHILD"
    entity_type TEXT,
    entity_id INTEGER,
    details TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_children_orphanage ON children(orphanage_id);
CREATE INDEX IF NOT EXISTS idx_funds_orphanage ON funds(orphanage_id);
CREATE INDEX IF NOT EXISTS idx_documents_orphanage ON documents(orphanage_id);
CREATE INDEX IF NOT EXISTS idx_education_child ON education_progress(child_id);
