import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Affiliate from '../models/Affiliate.js';

/**
 * Reads JWT_SECRET from process.env inside request/handler execution.
 * Fails closed if the secret is missing.
 */
export const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET is not configured');
    }
    return secret;
};

/**
 * Signs a JWT payload using the configured JWT_SECRET.
 */
export const signAuthToken = (payload, options = { expiresIn: '7d' }) => {
    return jwt.sign(payload, getJwtSecret(), options);
};

/**
 * Returns canonical cookie options for setting and clearing auth cookies.
 */
export const getAuthCookieOptions = () => {
    const isProd = process.env.NODE_ENV === 'production';
    return {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? 'None' : 'Lax',
    };
};

/**
 * Extracts a JWT from either the role-specific cookie or an Authorization Bearer header.
 */
const extractRoleToken = (req, cookieName) => {
    const cookieToken = req.cookies?.[cookieName];
    if (cookieToken) {
        return cookieToken;
    }

    const authHeader = req.headers?.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        const bearerToken = authHeader.slice(7).trim();
        if (bearerToken) {
            return bearerToken;
        }
    }

    return null;
};

/**
 * Builds a strict role-enforcing Express authentication middleware.
 */
export const requireRole = ({
    cookieName,
    requiredRole,
    attachProperty = 'user',
    missingTokenError = 'No token provided',
    forbiddenError = 'Access denied.',
    verifyRecord,
}) => {
    return async (req, res, next) => {
        let secret;
        try {
            secret = getJwtSecret();
        } catch (error) {
            console.error('Auth Middleware Error:', error.message);
            return res.status(500).json({ error: 'Internal server error' });
        }

        const token = extractRoleToken(req, cookieName);
        if (!token) {
            return res.status(401).json({ error: missingTokenError });
        }

        let decoded;
        try {
            decoded = jwt.verify(token, secret);
        } catch (error) {
            return res.status(401).json({ error: 'Invalid or expired token' });
        }

        if (!decoded || decoded.role !== requiredRole) {
            return res.status(403).json({ error: forbiddenError });
        }

        if (verifyRecord) {
            try {
                const verification = await verifyRecord(decoded);
                if (!verification || !verification.allowed) {
                    return res.status(403).json({ error: verification?.error || forbiddenError });
                }
                req[attachProperty] = verification.payload || decoded;
                return next();
            } catch (error) {
                console.error('Auth Middleware Record Verification Error:', error);
                return res.status(500).json({ error: 'Internal server error' });
            }
        }

        req[attachProperty] = decoded;
        return next();
    };
};

/**
 * Strictly enforces member role via the `token` cookie.
 */
export const memberAuth = requireRole({
    cookieName: 'token',
    requiredRole: 'member',
    attachProperty: 'user',
    missingTokenError: 'No token provided',
    forbiddenError: 'Access denied. Member privileges required.',
});

/**
 * Strictly enforces admin role via the `admin_token` cookie.
 */
export const adminAuth = requireRole({
    cookieName: 'admin_token',
    requiredRole: 'admin',
    attachProperty: 'user',
    missingTokenError: 'Authentication required',
    forbiddenError: 'Access denied. Administrator privileges required.',
});

/**
 * Strictly enforces affiliate role via the `affiliate_token` cookie and
 * ensures the caller is a registered, approved record in the Affiliate collection.
 */
export const affiliateAuth = requireRole({
    cookieName: 'affiliate_token',
    requiredRole: 'affiliate',
    attachProperty: 'affiliate',
    missingTokenError: 'No token provided',
    forbiddenError: 'Access denied. Registered and approved affiliate privileges required.',
    verifyRecord: async (decoded) => {
        if (!decoded.id || !mongoose.Types.ObjectId.isValid(decoded.id)) {
            return {
                allowed: false,
                error: 'Access denied. Affiliate access is restricted to registered affiliate accounts.',
            };
        }

        const affiliate = await Affiliate.findById(decoded.id).select('_id email status');
        if (!affiliate) {
            return {
                allowed: false,
                error: 'Access denied. Affiliate access is restricted to registered affiliate accounts.',
            };
        }

        if (decoded.email && affiliate.email !== String(decoded.email).toLowerCase().trim()) {
            return {
                allowed: false,
                error: 'Access denied. Affiliate account verification failed.',
            };
        }

        if (affiliate.status !== 'approved') {
            return {
                allowed: false,
                error: 'Access denied. Affiliate account is not approved.',
            };
        }

        return {
            allowed: true,
            payload: {
                ...decoded,
                id: affiliate._id.toString(),
                email: affiliate.email,
                role: 'affiliate',
                status: affiliate.status,
            },
        };
    },
});

export default {
    getJwtSecret,
    signAuthToken,
    getAuthCookieOptions,
    requireRole,
    memberAuth,
    adminAuth,
    affiliateAuth,
};
