import nodemailer from "nodemailer";
import { orderConfirmationEmail, returnStatusEmail, refundConfirmationEmail } from "./templates";
import type { IOrder } from "@/app/models/Order";
import { generateInvoice } from "../shiprocket/client";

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

async function getInvoiceAttachment(order: IOrder): Promise<Attachment | null> {
  const shiprocketOrderId = order.shipment?.shiprocketOrderId;
  if (!shiprocketOrderId) {
    console.warn(`No Shiprocket order yet for ${order.orderNumber}, sending without invoice.`);
    return null;
  }

  try {
    const url = await generateInvoice([shiprocketOrderId]);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Invoice download failed (${res.status})`);

    return {
      filename: `invoice-${order.orderNumber}.pdf`,
      content: Buffer.from(await res.arrayBuffer()),
    };
  } catch (err) {
    console.error("Invoice attachment failed:", err);
    return null; // the email still sends without it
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

  const { subject, html } = orderConfirmationEmail(order);
  const invoice = await getInvoiceAttachment(order);

  return safeSend({
    to: order.shippingAddress.email,
    subject,
    html,
    attachments: invoice ? [invoice] : undefined,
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

  const { subject, html } = refundConfirmationEmail(order, refundAmount);
  const invoice = await getInvoiceAttachment(order);

  return safeSend({
    to: order.shippingAddress.email,
    subject,
    html,
    attachments: invoice ? [invoice] : undefined,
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