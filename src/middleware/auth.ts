import type { NextFunction, Request, Response } from "express";
import jwt from 'jsonwebtoken';
import { prisma } from "../utils/lib/prisma.js";


const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";

export interface AuthRequest extends Request {
	user?: {
		id: string;
		sessionId: string;
	};
}

export async function auth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
	const authHeader = req.headers.authorization;

	if (!authHeader?.startsWith("Bearer ")) {
		res.status(401).json({ message: "Unauthorized" });
		return
	}

	const token = authHeader.split(" ")[1];
	if (!token) {
		res.status(401).json({ message: "Unauthorized" });
		return;
	}

	try {
		const payload = jwt.verify(token, JWT_SECRET) as unknown as {
			sub: string;
			sid: string;
			exp: number;
		}

		const session = await prisma.deviceSession.findUnique({
			where: { id: payload.sid },
			select: { id: true, userId: true, expiresAt: true },
		});

		if (!session) {
			res.status(401).json({ message: "Session not found" });
			return
		}

		req.user = {
			id: payload.sub,
			sessionId: payload.sid,
		};

		// await prisma.deviceSession.update({
		//   where: { id: payload.sid },
		//   data: { lastSeenAt: new Date() },
		// });

		next();
	} catch (err) {
		res.status(401).json({ message: "Invalid token" });
	}
}