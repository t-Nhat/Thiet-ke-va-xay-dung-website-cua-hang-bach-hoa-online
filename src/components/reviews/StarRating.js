"use client";

import React, { useState } from "react";
import { Star } from "lucide-react";

const RATING_LABELS = {
  1: "Rất không hài lòng",
  2: "Không hài lòng",
  3: "Bình thường",
  4: "Hài lòng",
  5: "Rất hài lòng",
};

export function StarRating({
  value = 5,
  interactive = false,
  onChange,
  size = "md",
  showLabel = false,
}) {
  const [hoverVal, setHoverVal] = useState(0);
  const activeValue = interactive && hoverVal > 0 ? hoverVal : Math.round(value);

  const iconSize =
    size === "lg" ? "w-6 h-6" : size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";

  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= activeValue;
          if (!interactive) {
            return (
              <Star
                key={star}
                className={`${iconSize} ${
                  filled ? "fill-amber-400 text-amber-400" : "text-gray-300"
                }`}
              />
            );
          }

          return (
            <button
              key={star}
              type="button"
              onMouseEnter={() => setHoverVal(star)}
              onMouseLeave={() => setHoverVal(0)}
              onClick={() => onChange && onChange(star)}
              aria-label={`Chọn ${star} sao`}
              className="p-0.5 transition-transform hover:scale-115 cursor-pointer"
            >
              <Star
                className={`${iconSize} ${
                  filled ? "fill-amber-400 text-amber-400" : "text-gray-300"
                }`}
              />
            </button>
          );
        })}
      </div>
      {showLabel && interactive && (
        <span className="text-xs font-bold text-amber-600 ml-1">
          ({RATING_LABELS[activeValue] || ""})
        </span>
      )}
    </div>
  );
}
