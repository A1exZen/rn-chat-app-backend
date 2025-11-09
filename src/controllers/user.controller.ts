import type { Response } from "express";
import type { AuthRequest } from "../middleware/auth.js";
import { prisma } from "../utils/lib/prisma.js";

export class UserController {
	static async me(req: AuthRequest, res: Response) {
		if (!req.user) {
			return res.status(401).json({ message: "Unauthorized" });
		}

		const user = await prisma.user.findUnique({
			where: { id: req.user.id },
			select: {
				id: true, username: true, email: true, phone: true,
				avatarUrl: true, createdAt: true, locale: true, lastSeenAt: true,
			},
		})
		if (!user) {
			return res.status(404).json({ message: "User not found" });
		}

		return res.json(user);
	}
}