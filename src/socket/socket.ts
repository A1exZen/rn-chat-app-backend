import dotenv from "dotenv";

import jwt from "jsonwebtoken";
import { Socket, Server as SocketIOServer } from "socket.io";
import { registerUserEvents } from "./userEvents.js";

dotenv.config();

export function initializeSocket(server: any): SocketIOServer {
	const io = new SocketIOServer(server, {
		cors: {
			origin: "*", // allow all origins
		},
	});

	io.use((socket: Socket, next) => {
		const token = socket.handshake.auth.token;
		if (!token) {
			return next(new Error("No token provided"));
		}

		jwt.verify(token, process.env.JWT_SECRET as string, (err: any, decoded: any) => {
			if (err) {
				return next(new Error("Invalid token"));
			}

			let userData = decoded.user
			socket.data = userData;
			socket.data.userId = userData.id;

			next();
		});
	})

	io.on("connection", async (socket: Socket) => {
		const userId = socket.data.userId;
		console.log(`User connected: ${userId} | username ${socket.data.name}`);

		registerUserEvents(io, socket);

		socket.on("disconnect", () => {
			console.log(`User disconnected: ${userId} | username ${socket.data.name}`);
		});
	})

	return io;
}