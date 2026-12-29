import type { IOrder } from "@/app/models/Order";

const INK = "#1c1917";
const MUTED = "#6b645d";
const LINE = "#e7e2dc";
const PAGE = "#f4f4f3";
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";

const formatINR = (v: number) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const formatDate = (d: Date) =>
  new Date(d).toLocaleDateString("en-IN", {
    day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata",
  });

// Customer and admin text must be escaped before it goes into HTML.
const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Uses the stored delivery fee. If it is missing or 0 but the total shows
// an extra charge, the fee is worked out from the total.
function deliveryCharge(order: IOrder): number {
  const stored = Number(order.delivery) || 0;
  if (stored > 0) return stored;
  const implied = order.total - order.subtotal + (order.discount || 0);
  return Math.max(0, Math.round(implied * 100) / 100);
}

const paragraph = (html: string) =>
  `<p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6;">${html}</p>`;

function emailShell(title: string, preview: string, bodyHtml: string): string {
  return `
  <div style="display: none; max-height: 0; overflow: hidden;">${preview}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: ${PAGE};">
    <tr><td align="center" style="padding: 24px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 560px; background: #ffffff; font-family: ${FONT}; color: ${INK}; text-align: left;">
        <tr><td style="background: ${INK}; padding: 22px 28px; font-family: Georgia, serif; font-size: 22px; color: #ffffff;">Elite Soul</td></tr>
        <tr><td style="padding: 28px;">
          <h1 style="margin: 0 0 16px; font-family: Georgia, serif; font-size: 24px; font-weight: normal;">${title}</h1>
          ${bodyHtml}
        </td></tr>
        <tr><td style="padding: 18px 28px; border-top: 1px solid ${LINE}; font-size: 12px; color: ${MUTED};">
          Questions about your order? Just reply to this email.
        </td></tr>
      </table>
    </td></tr>
  </table>`;
}

function summaryRow(label: string, value: string, strong = false): string {
  const style = strong
    ? `padding: 12px 0 0; border-top: 2px solid ${INK}; font-size: 17px; font-weight: 600;`
    : `padding: 8px 0 0; font-size: 14px; color: ${MUTED};`;
  return `<tr><td style="${style}">${label}</td><td align="right" style="${style} white-space: nowrap;">${value}</td></tr>`;
}

function itemsTableHtml(order: IOrder): string {
  const rows = order.items
    .map((item) => {
      const details = [
        item.size ? `Size ${esc(item.size)}` : "",
        item.color ? esc(item.color) : "",
        `Qty ${item.quantity}`,
      ].filter(Boolean).join(", ");

      return `
    <tr>
      <td style="padding: 12px 12px 12px 0; border-bottom: 1px solid ${LINE}; font-size: 14px;">
        ${esc(item.name)}<br><span style="font-size: 12px; color: ${MUTED};">${details}</span>
      </td>
      <td align="right" valign="top" style="padding: 12px 0; border-bottom: 1px solid ${LINE}; font-size: 14px; white-space: nowrap;">
        ${formatINR(item.price * item.quantity)}
      </td>
    </tr>`;
    })
    .join("");

  const delivery = deliveryCharge(order);
  const discountLabel = `Discount${order.promoCode ? ` (${esc(order.promoCode)})` : ""}`;

  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin: 8px 0 24px;">
    ${rows}
    ${summaryRow("Subtotal", formatINR(order.subtotal))}
    ${order.discount > 0 ? summaryRow(discountLabel, `−${formatINR(order.discount)}`) : ""}
    ${summaryRow("Delivery", delivery > 0 ? formatINR(delivery) : "Free")}
    <tr><td colspan="2" style="height: 12px;"></td></tr>
    ${summaryRow("Total", formatINR(order.total), true)}
  </table>`;
}

export function orderConfirmationEmail(order: IOrder): { subject: string; html: string } {
  const a = order.shippingAddress;
  const number = esc(order.orderNumber);
  const html = emailShell(
    "Your order is confirmed",
    `Order #${number}, total ${formatINR(order.total)}`,
    `
    ${paragraph(`Hi ${esc(a.fullName)}, thanks for your order. Here's your summary.`)}
    ${paragraph(`Order <strong>#${number}</strong><br>Placed on ${formatDate(order.createdAt)}`)}
    ${itemsTableHtml(order)}
    ${paragraph(`<strong>Shipping to</strong><br>${esc(a.fullName)}<br>${esc(a.addressLine)}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pincode)}`)}
    ${paragraph(`<strong>Payment</strong><br>${esc(order.paymentMethod.toUpperCase())} (status: ${esc(order.paymentStatus)})`)}
    `
  );
  return { subject: `Order confirmed — #${order.orderNumber}`, html };
}

export function returnStatusEmail(
  order: IOrder,
  status: "Accepted" | "Rejected",
  adminNote?: string
): { subject: string; html: string } {
  const accepted = status === "Accepted";
  const number = esc(order.orderNumber);
  const message = accepted
    ? `Your return request for order #${number} has been <strong>approved</strong>. We'll be in touch shortly to arrange pickup, and your refund will be processed once the item is received back.`
    : `Your return request for order #${number} has been <strong>declined</strong>.`;

  const html = emailShell(
    accepted ? "Your return has been approved" : "Update on your return request",
    `Return ${accepted ? "approved" : "update"} for order #${number}`,
    `
    ${paragraph(`Hi ${esc(order.shippingAddress.fullName)},`)}
    ${paragraph(message)}
    ${adminNote ? `<div style="margin: 0 0 16px; padding: 12px 14px; background: ${PAGE}; font-size: 14px; line-height: 1.5;"><strong>Note from our team</strong><br>${esc(adminNote)}</div>` : ""}
    ${itemsTableHtml(order)}
    `
  );
  return {
    subject: `${accepted ? "Return approved" : "Return update"} — #${order.orderNumber}`,
    html,
  };
}

export function refundConfirmationEmail(
  order: IOrder,
  refundAmount: number
): { subject: string; html: string } {
  const number = esc(order.orderNumber);
  const html = emailShell(
    "Your refund has been issued",
    `${formatINR(refundAmount)} refunded for order #${number}`,
    `
    ${paragraph(`Hi ${esc(order.shippingAddress.fullName)},`)}
    ${paragraph(`A refund of <strong>${formatINR(refundAmount)}</strong> has been issued for order #${number}. It should reflect in your original payment method within 5-7 business days.`)}
    ${itemsTableHtml(order)}
    `
  );
  return { subject: `Refund processed — #${order.orderNumber}`, html };
}