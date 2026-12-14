const express = require('express');
const fs = require('fs');
const path = require('path');
const session = require('express-session');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const isProd = process.env.NODE_ENV === 'production';
const builtFrontendDir = path.join(__dirname, 'dist');
const frontendDir = fs.existsSync(path.join(builtFrontendDir, 'index.html')) ? builtFrontendDir : __dirname;

if (isProd) {
    app.set('trust proxy', 1);
    if (!process.env.SESSION_SECRET) {
        console.warn('[SECURITY] SESSION_SECRET is not set in production! Set it in environment variables.');
    }
}

const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()).filter(Boolean)
    : null;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors({
    origin: allowedOrigins || true,
    credentials: true
}));

// Sessions
app.use(session({
    secret: process.env.SESSION_SECRET || 'dev-novashop-session-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.COOKIE_SECURE === 'true' ? true : (isProd ? 'auto' : false),
        maxAge: 1000 * 60 * 60 * 24 // 1 day
    }
}));

// Статика фронтенду: лише зібраний бандл і картинки (а не весь каталог проєкту з .env і кодом сервера)
app.use('/assets', express.static(path.join(frontendDir, 'assets')));
app.use('/images', express.static(path.join(__dirname, 'images')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/css', express.static(path.join(__dirname, 'css')));

// Пряма роздача фавіконок з кореня
app.get('/favicon.ico', (req, res) => res.sendFile(path.join(__dirname, 'images', 'favicon.ico')));
app.get('/favicon.svg', (req, res) => res.sendFile(path.join(__dirname, 'images', 'favicon.svg')));
app.get('/favicon-32.png', (req, res) => res.sendFile(path.join(__dirname, 'images', 'favicon-32.png')));
app.get('/apple-touch-icon.png', (req, res) => res.sendFile(path.join(__dirname, 'images', 'apple-touch-icon.png')));

app.get('/', (req, res) => res.sendFile(path.join(frontendDir, 'index.html')));

// API Routes (URL збережені, щоб фронтенд працював без змін)
app.use('/api/assistant', require('./server/routes/assistant'));
app.use('/api/auth.php', require('./server/routes/auth'));
app.use('/api/products.php', require('./server/routes/products'));
app.use('/api/cart.php', require('./server/routes/cart'));
app.use('/api/orders.php', require('./server/routes/orders'));
app.use('/api/reviews.php', require('./server/routes/reviews'));
app.use('/api/admin.php', require('./server/routes/admin'));
app.use('/api/favorites.php', require('./server/routes/favorites'));
app.use('/api/viewed.php', require('./server/routes/viewed'));
app.use('/api/viewed', require('./server/routes/viewed'));

// SPA fallback for all non-API routes (Express 5 compatible)
app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'Endpoint not found' });
    }
    res.sendFile(path.join(frontendDir, 'index.html'));
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on http://0.0.0.0:${PORT}`);
});
