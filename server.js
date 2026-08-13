require('dotenv').config();
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const path = require('path');
const expressLayouts = require('express-ejs-layouts');

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const orphanageRoutes = require('./routes/orphanages');
const childrenRoutes = require('./routes/children');
const fundsRoutes = require('./routes/funds');
const documentsRoutes = require('./routes/documents');
const donorRoutes = require('./routes/donor');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout', 'layout');

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  store: new SQLiteStore({ db: 'sessions.db', dir: path.join(__dirname, 'db') }),
  secret: process.env.SESSION_SECRET || 'orparent-dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 8, // 8 hours
    httpOnly: true,
    sameSite: 'lax',
  },
}));

// Make currentUser available to all views by default
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  next();
});

app.get('/', (req, res) => res.redirect(req.session.user ? '/dashboard' : '/login'));

app.use('/', authRoutes);
app.use('/', dashboardRoutes);
app.use('/', orphanageRoutes);
app.use('/', childrenRoutes);
app.use('/', fundsRoutes);
app.use('/', documentsRoutes);
app.use('/', donorRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).render('error', { title: 'Not Found', message: 'The page you requested does not exist.' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', { title: 'Something Went Wrong', message: 'An unexpected error occurred. Please try again.' });
});

app.listen(PORT, () => {
  console.log(`OrParent running at http://localhost:${PORT}`);
});
