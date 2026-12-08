import './config/env.js';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';

// --- STRICT ENVIRONMENT VALIDATION ---
const requiredEnv = [
    'MONGO_URI',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'JWT_SECRET'
];
requiredEnv.forEach(env => {
    if (!process.env[env]) {
        console.error(`FATAL ERROR: ${env} is not defined in environment variables.`);
        process.exit(1);
    }
});

// Import Routes
import signupRoutes from './routes/signup.routes.js';
import stripeRoutes from './routes/stripe.routes.js';
import authRoutes from './routes/auth.routes.js';
import memberPortalRoutes from './routes/memberPortal.routes.js';
import adminAuthRoutes from './routes/adminAuth.routes.js';
import phase3AdminRoutes from './routes/admin.routes.js';
import memberRoutes from './routes/member.routes.js';

const app = express();

// Logging Middleware
if (process.env.APP_ENV === 'production') {
    app.use(morgan('short'));
} else {
    morgan.token('local-time', () => new Date().toLocaleTimeString());
    const devLogFormat = (tokens, req, res) => {
        const status = res.statusCode;
        const color = status >= 500 ? 31
            : status >= 400 ? 33
            : status >= 300 ? 36
            : status >= 200 ? 32
            : 0;

        const time = `\x1b[90m[${tokens['local-time'](req, res)}]\x1b[0m`;
        const method = `\x1b[1m${tokens.method(req, res)}\x1b[0m`;
        const url = tokens.url(req, res);
        const statusFormatted = `\x1b[${color}m${status}\x1b[0m`;
        const responseTime = `\x1b[90m${tokens['response-time'](req, res)} ms\x1b[0m`;

        return `${time} ${method} ${url} ${statusFormatted} - ${responseTime}`;
    };

    app.use(morgan(devLogFormat, {
        skip: (req) => req.method === 'OPTIONS'
    }));
}

const normalizeOrigin = (value) =>
    String(value).trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '');

const envOrigins = [
    process.env.FRONTEND_URL,
    process.env.FRONTEND_ADMIN_URL,
    process.env.FRONTEND_MEMBER_URL,
    process.env.FRONTEND_SIGNUP_URL,
]
    .filter(Boolean)
    .flatMap((val) => val.split(','))
    .map(normalizeOrigin)
    .filter(Boolean);

const allowedOrigins = Array.from(new Set([
    'https://haircabello.vercel.app',
    'https://hair-cabello.vercel.app',
    ...envOrigins,
]));

if (process.env.APP_ENV === 'development' || process.env.NODE_ENV === 'development') {
    allowedOrigins.push('http://localhost:8080', 'http://127.0.0.1:8080');
}

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps, curl, or postman)
        if (!origin) return callback(null, true);

        try {
            const normalizedOrigin = normalizeOrigin(origin);
            const hostname = new URL(normalizedOrigin).hostname;
            const isHaircabello = hostname === 'haircabello.com' || hostname.endsWith('.haircabello.com');
            const isAllowed = allowedOrigins.includes(normalizedOrigin);

            if (isHaircabello || isAllowed) {
                callback(null, true);
            } else {
                console.warn(`CORS blocked for origin: ${origin}`);
                callback(null, false);
            }
        } catch (err) {
            console.warn(`CORS invalid origin: ${origin}`);
            callback(null, false);
        }
    },
    credentials: true
}));

import { generalLimiter, authLimiter } from './middleware/rateLimiter.js';

// Mount Stripe routes BEFORE express.json() to allow raw body for webhooks
app.use('/api/stripe', stripeRoutes);

app.use(express.json());
app.use(cookieParser());

// Rate limiters are currently disabled to prevent potential hangs with Express 5 in this environment.
// To re-enable, uncomment the lines below and test thoroughly.
/*
app.use('/api/auth', authLimiter);
app.use('/api/signup', authLimiter);
app.use('/api/admin', generalLimiter);
app.use('/api/member', generalLimiter);
app.use('/api/members', generalLimiter);
app.use('/api/claims', generalLimiter);
app.use('/api/vendors', generalLimiter);
app.use('/api/affiliate', generalLimiter);
app.use('/api/affiliates-admin', generalLimiter);
*/



// --- DATABASE CONNECTION (Moved inside to fix the error) ---
const connectDB = async () => {
    try {
        // connect to mongodb
        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB Connected Successfully');
    } catch (error) {
        console.error('MongoDB Connection Failed:', error.message);
        process.exit(1);
    }
};

// Execute connection
connectDB();
// -----------------------------------------------------------

import { adminAuth } from './middleware/roleAuth.middleware.js';

// Routes
app.use('/api/signup', signupRoutes);
app.use('/api/admin', adminAuthRoutes); // Public admin login/logout
app.use('/api/admin/ph3', adminAuth, phase3AdminRoutes); // Protected Admin Dash Stats
app.use('/api/members', adminAuth, memberRoutes); // Protected Admin Members CRUD
app.use('/api/auth', authRoutes);
app.use('/api/member', memberPortalRoutes); // Protected Member Portal (auth applied at router level)

// Base Route for testing
app.get('/', (req, res) => {
    res.send('HairCabello Backend is Running...');
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});