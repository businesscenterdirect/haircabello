import express from 'express';
const router = express.Router();
import { affiliateAuth, getAuthCookieOptions } from '../middleware/roleAuth.middleware.js';
import authController from '../controllers/affiliateAuth.controller.js';
import portalController from '../controllers/affiliatePortal.controller.js';

// Public
router.post('/signup', authController.affiliateSignup);
router.post('/login', authController.affiliateLogin);
router.post('/logout', (req, res) => {
    res.clearCookie('affiliate_token', getAuthCookieOptions());
    res.json({ message: 'Logged out successfully' });
});

// Protected (affiliate auth)
router.use(affiliateAuth);
router.get('/me', portalController.getMe);
router.get('/referrals', portalController.getReferrals);
router.get('/commissions', portalController.getCommissions);
router.get('/creatives', portalController.getCreatives);
router.patch('/settings', portalController.updateSettings);

export default router;
