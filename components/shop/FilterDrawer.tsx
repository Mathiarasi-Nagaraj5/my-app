"use client";

import { ReactNode, useEffect, useRef } from "react";

interface FilterDrawerProps {
  open: boolean;
  onClose: () => void;
  resultCount: number;
  loading: boolean;
  children: ReactNode;
}

export default function FilterDrawer({
  open,
  onClose,
  resultCount,
  loading,
  children,
}: FilterDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // stop the page scrolling behind
    const timer = setTimeout(() => closeRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
    // only re-run when the panel opens or closes, so focus does not jump
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <div
      className={`fixed inset-0 z-[100] transition-all duration-300 ${
        open ? "visible" : "invisible"
      }`}
    >
      {/* dark background, click to close */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filters"
        className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-xl transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-charcoal/15 px-8 py-6">
          <h2 className="font-serif text-2xl text-charcoal">Filters</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="h-11 w-11 text-2xl text-charcoal"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-8">{children}</div>

        <div className="border-t border-charcoal/15 px-8 py-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full bg-charcoal py-4 text-sm font-medium text-white"
          >
            {loading ? "View results" : `View ${resultCount} results`}
          </button>
        </div>
      </div>
    </div>
  );
}