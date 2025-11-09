import type { Request, Response } from "express";
import { AuthService } from "../services/auth.service.js";
import type { AuthRequest } from "../middleware/auth.js";
import { prisma } from "../utils/lib/prisma.js";

export class AuthController {
	static async requestOtp(req: Request, res: Response) {
		try {
			const { phone } = req.body
			if (!phone) {
				return res.status(400).json({ message: "phone is required" });
			}
			await AuthService.requestOTP(phone);
			return res.json({ success: true });
		} catch (error: any) {
			if (error.message === "Too many requests") {
				return res.status(429).json({ message: error.message });
			}
			return res.status(400).json({ message: error.message });
		}
	}
	static async verifyOtp(req: Request, res: Response) {
		try {
			const { phone, code, deviceId, pushToken } = req.body
			if (!phone) {
				return res.status(400).json({ message: "phone is required" });
			}
			if (!code) {
				return res.status(400).json({ message: "code is required" });
			}
			const result = await AuthService.verifyOTP({
				phone,
				code,
				deviceId,
				pushToken,
			});
			return res.json(result);
		} catch (error: any) {
			return res.status(400).json({ message: error.message });
		}
	}

	static async refresh(req: Request, res: Response) {
		try {
			const { refreshToken } = req.body
			if (!refreshToken) {
				return res.status(400).json({ message: "refreshToken is required" });
			}
			const result = await AuthService.refreshToken(refreshToken);
			return res.json(result);
		}
		catch (error: any) {
			return res.status(400).json({ message: error.message });
		}
	}

	static async logout(req: AuthRequest, res: Response) {
		if (!req.user) {
			return res.status(401).json({ message: "Unauthorized" });
		}

		await prisma.deviceSession.delete({
			where: { id: req.user.sessionId },
		})

		return res.json({ success: true });
	}
}