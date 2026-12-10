"use client";

import React from "react";
import { Star } from "lucide-react";

export function StarRating({
  value = 5,
  interactive = false,
  onChange,
  size = "md",
}) {
  const iconSize =
    size === "lg" ? "w-6 h-6" : size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";

  return (
    <div className="inline-flex shrink-0 items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= Math.round(value);
        const iconClass = `${iconSize} ${filled ? "fill-amber-400 text-amber-400" : "text-gray-300"}`;
        if (!interactive) {
          return <Star key={star} className={iconClass} />;
        }

        return (
          <button
            key={star}
            type="button"
            onClick={() => onChange?.(star)}
            aria-label={`Chọn ${star} sao`}
            aria-pressed={star === value}
            className="cursor-pointer rounded-sm p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
          >
            <Star className={iconClass} />
          </button>
        );
      })}
    </div>
  );
}
