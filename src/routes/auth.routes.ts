import { Router } from "express";
import { AuthController } from "../controllers/auth.controller.js";
import { auth } from "../middleware/auth.js";

const router = Router()

router.post("/request-otp", AuthController.requestOtp);
router.post("/verify-otp", AuthController.verifyOtp);
router.post("/refresh", AuthController.refresh);
router.post("/logout", auth, AuthController.logout);

export default router