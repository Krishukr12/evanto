import { Response } from 'express';
import { authService } from '../services/auth.service';
import { asyncHandler } from '../middleware/error.middleware';

export class AuthController {
  register = asyncHandler(async (req, res: Response) => {
    const result = await authService.register(req.body);
    res.status(201).json({ success: true, data: result });
  });

  login = asyncHandler(async (req, res: Response) => {
    const result = await authService.login(req.body.email, req.body.password, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, data: result });
  });

  requestOtp = asyncHandler(async (req, res: Response) => {
    const result = await authService.requestOtp(req.body.phone);
    res.json({ success: true, data: result });
  });

  verifyOtp = asyncHandler(async (req, res: Response) => {
    const result = await authService.verifyOtp(req.body.phone, req.body.otp);
    res.json({ success: true, data: result });
  });

  refresh = asyncHandler(async (req, res: Response) => {
    const result = await authService.refreshToken(req.body.refreshToken);
    res.json({ success: true, data: result });
  });

  logout = asyncHandler(async (req, res: Response) => {
    const result = await authService.logout(req.user?.id, req.body.refreshToken);
    res.json({ success: true, data: result });
  });

  profile = asyncHandler(async (req, res: Response) => {
    const user = await authService.getProfile(req.user!.id);
    res.json({ success: true, data: user });
  });

  changePassword = asyncHandler(async (req, res: Response) => {
    const result = await authService.changePassword(
      req.user!.id,
      req.body.currentPassword,
      req.body.newPassword,
    );
    res.json({ success: true, data: result });
  });
}

export const authController = new AuthController();
