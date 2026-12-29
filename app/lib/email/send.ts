import nodemailer from "nodemailer";
import { orderConfirmationEmail, returnStatusEmail, refundConfirmationEmail } from "./templates";
import connectDB from "@/app/lib/mongodb";
import Order, { type IOrder } from "@/app/models/Order";
import { generateInvoice, createForwardOrder } from "../shiprocket/client";
import { buildForwardOrderPayload } from "../shiprocket/buildOrderPayload";
import { computePackageWeightKg } from "../shiprocket/pricing";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

interface Attachment {
  filename: string;
  content: Buffer;
}

// Creates the Shiprocket order if there isn't one yet, and saves its IDs.
// The "ship order" route will reuse them, so no duplicate is created later.
async function ensureShiprocketOrder(order: IOrder): Promise<IOrder> {
  try {
    await connectDB();
    const fresh = await Order.findById(order._id);
    if (!fresh) return order;

    const unpaid = fresh.paymentMethod !== "cod" && fresh.paymentStatus !== "PAID";
    if (fresh.shipment?.shiprocketOrderId || unpaid || fresh.status === "Cancelled") return fresh;

    const pickupLocation = process.env.SHIPROCKET_PICKUP_LOCATION;
    if (!pickupLocation) throw new Error("SHIPROCKET_PICKUP_LOCATION is not set");

    const totalQuantity = fresh.items.reduce((sum, item) => sum + item.quantity, 0);
    const weightKg = computePackageWeightKg(totalQuantity);
    const payload = await buildForwardOrderPayload(fresh, pickupLocation, weightKg);
    const created = await createForwardOrder(payload);

    if (!created.order_id || !created.shipment_id) {
      throw new Error(`Shiprocket did not return IDs: ${JSON.stringify(created)}`);
    }

    fresh.shipment = {
      ...fresh.shipment,
      shiprocketOrderId: created.order_id,
      shiprocketShipmentId: created.shipment_id,
      packageWeightKg: weightKg,
    };
    await fresh.save();
    return fresh;
  } catch (err) {
    console.error("Could not create Shiprocket order:", err);
    return order; // the email still sends, without an invoice
  }
}

// Returns the invoice link (for the button) and the PDF (to attach).
async function getInvoice(order: IOrder): Promise<{ url?: string; attachments?: Attachment[] }> {
  const shiprocketOrderId = order.shipment?.shiprocketOrderId;
  if (!shiprocketOrderId) {
    console.warn(`No Shiprocket order yet for ${order.orderNumber}, sending without invoice.`);
    return {};
  }

  let url: string | undefined;
  try {
    url = await generateInvoice([shiprocketOrderId]);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Invoice download failed (${res.status})`);
    const content = Buffer.from(await res.arrayBuffer());
    return { url, attachments: [{ filename: `invoice-${order.orderNumber}.pdf`, content }] };
  } catch (err) {
    console.error("Invoice failed:", err);
    return { url }; // the email still sends
  }
}

async function safeSend(params: {
  to: string;
  subject: string;
  html: string;
  attachments?: Attachment[];
}) {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.warn("Gmail not configured — skipping email.");
    return null;
  }

  try {
    const result = await transporter.sendMail({
      from: `"Elite Souls" <${process.env.GMAIL_USER}>`,
      to: params.to,
      subject: params.subject,
      html: params.html,
      attachments: params.attachments,
    });
    console.log("Email sent:", result.messageId);
    return result;
  } catch (err) {
    console.error("Email send failed:", err);
    return null;
  }
}

export async function sendOrderConfirmationEmail(order: IOrder) {
  if (!order.shippingAddress.email) return;
  console.log(`Sending order confirmation email for order ${order.orderNumber}`);

  const saved = await ensureShiprocketOrder(order);
  const invoice = await getInvoice(saved);
  const { subject, html } = orderConfirmationEmail(saved, invoice.url);

  return safeSend({
    to: order.shippingAddress.email,
    subject,
    html,
    attachments: invoice.attachments,
  });
}

export async function sendReturnStatusEmail(order: IOrder, status: "Accepted" | "Rejected", adminNote?: string) {
  if (!order.shippingAddress.email) return;
  console.log(`Sending return status email for order ${order.orderNumber}`);

  const { subject, html } = returnStatusEmail(order, status, adminNote);
  return safeSend({ to: order.shippingAddress.email, subject, html });
}

export async function sendRefundConfirmationEmail(order: IOrder, refundAmount: number) {
  if (!order.shippingAddress.email) return;
  console.log(`Sending refund confirmation email for order ${order.orderNumber}`);

  const invoice = await getInvoice(order);
  const { subject, html } = refundConfirmationEmail(order, refundAmount, invoice.url);

  return safeSend({
    to: order.shippingAddress.email,
    subject,
    html,
    attachments: invoice.attachments,
  });
}

export async function sendLowStockAlert(productName: string, currentStock: number) {
  const adminEmail = process.env.ADMIN_ALERT_EMAIL;
  if (!adminEmail) return;
  console.log(`Sending low stock alert for ${productName} (${currentStock} left)`);

  await safeSend({
    to: adminEmail,
    subject: `Low stock: ${productName} (${currentStock} left)`,
    html: `<p><strong>${productName}</strong> is down to <strong>${currentStock}</strong> units. Consider restocking.</p>`,
  });
}