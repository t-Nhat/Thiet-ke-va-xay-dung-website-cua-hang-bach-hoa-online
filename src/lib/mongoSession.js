import mongoose from "mongoose";
import User from "@/models/User";
import { connectToDatabase } from "@/lib/mongodb";
import { newSession, setSessionCookie } from "@/lib/auth";

const schema = new mongoose.Schema({
  tokenHash: { type: String, unique: true, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  expiresAt: { type: Date, expires: 0, required: true },
});
const Session = mongoose.models.StoreSession || mongoose.model("StoreSession", schema);

export async function startMongoSession(userId) {
  await connectToDatabase();
  const { token, data } = newSession();
  await Session.create({ ...data, userId });
  await setSessionCookie(token, data.expiresAt);
}

export async function findMongoSession(tokenHash) {
  if (!process.env.MONGODB_URI) return null;
  await connectToDatabase();
  const session = await Session.findOne({ tokenHash, expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const user = await User.findById(session.userId).select("-password");
  if (!user) return null;
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone,
    address: user.address,
    birthDate: null,
    role: user.role === "admin" ? "ADMIN" : "CUSTOMER",
  };
}

export async function revokeMongoSession(tokenHash) {
  if (!process.env.MONGODB_URI) return;
  await connectToDatabase();
  await Session.deleteOne({ tokenHash });
}
