import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { authenticate, optionalAuth } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { authRateLimiter, otpRateLimiter } from '../middleware/rate-limit.middleware';
import {
  loginSchema,
  registerSchema,
  changePasswordSchema,
  otpRequestSchema,
  otpVerifySchema,
  refreshTokenSchema,
  logoutSchema,
} from '@venue-manager/validation';

const router = Router();

/**
 * @swagger
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new customer
 */
router.post('/register', authRateLimiter, validateBody(registerSchema), authController.register);

/**
 * @swagger
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login with email and password
 */
router.post('/login', authRateLimiter, validateBody(loginSchema), authController.login);

router.post('/otp/request', otpRateLimiter, validateBody(otpRequestSchema), authController.requestOtp);
router.post('/otp/verify', authRateLimiter, validateBody(otpVerifySchema), authController.verifyOtp);

router.post('/refresh', validateBody(refreshTokenSchema), authController.refresh);

router.post('/logout', optionalAuth, validateBody(logoutSchema), authController.logout);
router.get('/profile', authenticate, authController.profile);
router.get('/me', authenticate, authController.profile);
router.post(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  authController.changePassword,
);

export default router;
