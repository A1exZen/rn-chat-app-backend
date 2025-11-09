import { randomInt } from "crypto";
import jwt from "jsonwebtoken";
import { v4 as uuid } from "uuid";
import { prisma } from "../utils/lib/prisma.js";
import { redis } from "../utils/lib/redis.js";
import { normalizePhone } from "../utils/normalizePhone.js";

const OTP_TTL_SECONDS = 5 * 60;     // 5 min
const OTP_RATE_LIMIT_SECONDS = 60;  // 1 min
const OTP_MAX_ATTEMPTS = 5;

const ACCESS_TTL_SECONDS = 15 * 60;      // 15 min
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";

export class AuthService {
	static async requestOTP(phoneStr: string) {
		const phone = normalizePhone(phoneStr)

		const rlKey = `ratelimit:otp:${phone}`;
		const rate = await redis.get(rlKey);
		if (rate) {
			throw new Error("Too many requests");
		}
		await redis.set(rlKey, "1", "EX", OTP_RATE_LIMIT_SECONDS);

		const code = randomInt(100000, 999999).toString();

		const otpKey = `otp:phone:${phone}`;
		const payload = JSON.stringify({
			code,
			attempts: 0,
			createdAt: new Date().toISOString(),
		});

		await redis.set(otpKey, payload, "EX", OTP_TTL_SECONDS);

		// TODO: Twilio Verify
		// await twilio.verify.v2.services(SERVICE_ID)
		//   .verifications.create({ to: phone, channel: "sms" });

		console.log(`[DEV][OTP] code for ${phone}: ${code}`);

		return { success: true }
	}

	static async verifyOTP(input: {
		phone: string;
		code: string;
		deviceId?: string;
		pushToken?: string;
	}) {
		const phone = normalizePhone(input.phone)
		const otpKey = `otp:phone:${phone}`;
		const raw = await redis.get(otpKey);

		if (!raw) {
			throw new Error("OTP expired or not found");
		}

		const data = JSON.parse(raw) as {
			code: string
			attempts: number
			createdAt: string
		}

		if (data.code !== input.code) {
			data.attempts += 1;
			await redis.set(otpKey, JSON.stringify(data), "EX", OTP_TTL_SECONDS);
			throw new Error("Invalid code");
		}

		await redis.del(otpKey);

		let user = await prisma.user.findUnique({ where: { phone } })
		if (!user) {
			user = await prisma.user.create({
				data: {
					phone,
					locale: "en",
				}
			})
		}

		const sessionId = uuid();
		const refreshJti = uuid();

		await prisma.deviceSession.create({
			data: {
				id: sessionId,
				userId: user.id,
				deviceId: input.deviceId ?? 'unknown-device',
				pushToken: input.pushToken,
				refreshJti,
				createdAt: new Date(),
			}
		})

		const accessToken = jwt.sign({ sub: user.id, sid: sessionId }, JWT_SECRET, {
			expiresIn: ACCESS_TTL_SECONDS,
		});

		const refreshToken = jwt.sign({ sub: user.id, sid: sessionId, jti: refreshJti }, JWT_SECRET, {
			expiresIn: REFRESH_TTL_SECONDS,
		});

		return {
			accessToken,
			refreshToken,
			user: {
				id: user.id,
				name: user.name,
				phone: user.phone,
				locale: user.locale,
			}
		}
	}

	static async refreshToken(refreshToken: string) {
		const payload = jwt.verify(refreshToken, JWT_SECRET) as { sub: string, sid: string, jti: string };

		const session = await prisma.deviceSession.findUnique({
			where: {
				id: payload.sid,
			},
		});

		if (!session || session.refreshJti !== payload.jti) {
			throw new Error("Session expired");
		}

		const newAccess = jwt.sign({ sub: session.userId, sid: session.id }, JWT_SECRET, {
			expiresIn: ACCESS_TTL_SECONDS,
		});
		return {
			accessToken: newAccess,
		}
	}


}