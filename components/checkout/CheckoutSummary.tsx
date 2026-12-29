import { Icon, Lock } from "lucide-react";
import Button from "@/components/ui/Button";
import { CartItem } from "@/app/lib/types";

const formatINR = (v: number) => `₹${v.toLocaleString("en-IN")}`;

interface CheckoutSummaryProps {
  items: CartItem[];
  subtotal: number;
  delivery: number;
  discount?: number;
  total: number;
  onPlaceOrder: () => void;
  placing: boolean;
  codFee?: number;
}

export default function CheckoutSummary({
  items,
  subtotal,
  delivery,
  discount = 0,
  total,
  onPlaceOrder,
  placing,
  codFee = 0,
}: CheckoutSummaryProps) {
  return (
    <div className="rounded-card bg-charcoal p-6">
      <p className="mb-3.5 text-lg font-medium text-ivory">Order Summary</p>
      <div className="mb-4 space-y-1.5">
        {items.map((item) => (
          <div key={item.id} className="flex justify-between text-md text-ivory/70">
            <span>
              {item.name} x{item.quantity}
            </span>
            <span>{formatINR(item.price * item.quantity)}</span>
          </div>
        ))}
      </div>

      <div className="space-y-2 border-t border-ivory/15 pt-3.5 text-sm text-ivory/75">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatINR(subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span>Delivery</span>
          <span className={delivery === 0 ? "text-pink" : ""}>
            {delivery === 0 ? "free" : formatINR(delivery)}
          </span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between">
            <span>Discount</span>
            <span>−{formatINR(discount)}</span>
          </div>
        )}
      </div>

  <p className="flex items-center gap-1 text-xs text-ivory/50 pt-2.5">
    <Icon name="info" size={14} aria-hidden="true" color="currentColor" iconNode={[]} />
    Free delivery on all online payments
  </p>
        {codFee > 0 && (
      <div className="flex justify-between text-sm text-ivory/75 pt-3.5">
        <span>COD convenience fee</span>
        <span>₹{codFee}</span>
      </div>
    )}
      <div className="mt-3.5 flex justify-between border-t border-ivory/15 pt-3.5 text-base font-medium text-ivory">
        <span>Total</span>
        <span>{formatINR(total)}</span>
      </div>

      <Button
        variant="primary"
        fullWidth
        className="mt-5"
        onClick={onPlaceOrder}
        disabled={placing || items.length === 0}
      >
        {placing ? "Placing order..." : "Place order"}
      </Button>
      <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-ivory/50">
        <Lock size={12} /> Secure Checkout
      </p>
    </div>
  );
}