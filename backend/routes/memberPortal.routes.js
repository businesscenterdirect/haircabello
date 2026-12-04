import express from 'express';
const router = express.Router();
import memberController from '../controllers/member.controller.js';
import stripeController from '../controllers/stripe.controller.js';
import { memberAuth } from '../middleware/roleAuth.middleware.js';

// All /api/member/* routes require member role
router.use(memberAuth);

router.get('/me', memberController.getMe);
router.patch('/next-order', memberController.updateNextOrderPreferences);
router.post('/cancel', memberController.memberCancelSubscription);
router.post('/billing-portal', stripeController.createBillingPortal);

export default router;

