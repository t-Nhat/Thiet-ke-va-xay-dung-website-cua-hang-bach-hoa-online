"use client";

import { useState } from "react";

type Props = {
  quantity: number;
  max: number;
  label: string;
  onCommit: (quantity: number) => void;
};

export function CartQuantityInput({ quantity, max, label, onCommit }: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    setDraft(null);
    if (draft === null || max < 1) return;

    const next = Math.min(Number(draft), max);
    if (Number.isSafeInteger(next) && next > 0 && next !== quantity) {
      onCommit(next);
    }
  }

  return (
    <input
      aria-label={label}
      type="text"
      inputMode="numeric"
      value={draft ?? quantity}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => {
        const value = event.currentTarget.value;
        if (/^\d*$/.test(value)) setDraft(value);
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      className="h-7 w-12 rounded-md border border-gray-200 bg-white text-center text-xs font-bold text-gray-900 focus:border-[#1b7dae] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#1b7dae]"
    />
  );
}
