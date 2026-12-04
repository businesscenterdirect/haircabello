import express from 'express';
const router = express.Router();
import adminAuthController from '../controllers/adminAuth.controller.js';
import User from '../models/User.js';
import { adminAuth, getAuthCookieOptions } from '../middleware/roleAuth.middleware.js';

// Admin Login & Session
router.post('/login', adminAuthController.login);
router.get('/me', adminAuth, async (req, res) => {
    try {
        const admin = await User.findOne({ _id: req.user.id, role: 'admin' }).select('_id fullName email role');
        if (!admin) {
            return res.status(401).json({ error: 'Authentication required' });
        }
        return res.json({
            id: admin._id,
            fullName: admin.fullName,
            email: admin.email,
            role: admin.role
        });
    } catch (error) {
        console.error('Admin session check error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
});
router.post('/logout', (req, res) => {
    res.clearCookie('admin_token', { ...getAuthCookieOptions(), path: '/' });
    res.json({ message: 'Logged out successfully' });
});

export default router;
