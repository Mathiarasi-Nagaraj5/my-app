import { createHmac, timingSafeEqual } from "crypto";

export const guestCookieName = (orderId: string) => `guest_order_${orderId}`;

export const signOrderId = (orderId: string) =>
  createHmac("sha256", process.env.GUEST_ORDER_SECRET!).update(orderId).digest("hex");

export function isValidGuestToken(orderId: string, token?: string) {
  if (!token) return false;
  const expected = Buffer.from(signOrderId(orderId));
  const received = Buffer.from(token);
  return expected.length === received.length && timingSafeEqual(expected, received);
}