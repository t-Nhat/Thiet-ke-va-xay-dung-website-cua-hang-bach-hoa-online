"use client";

import React, { useState, useMemo } from "react";

/**
 * Renders a branded payment QR image with an automatic deterministic SVG QR fallback
 * if an external QR endpoint is unreachable or blocked offline.
 */
export function PaymentQrImage({ src, alt, data, accentColor = "#1b7dae", badgeText = "QR" }) {
  const [imgFailed, setImgFailed] = useState(false);

  // Deterministic 21x21 fallback QR-like matrix seeded by payload data
  const cells = useMemo(() => {
    const size = 21;
    const grid = Array.from({ length: size }, () => Array(size).fill(false));

    const drawFinder = (r0, c0) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isOuter = r === 0 || r === 6 || c === 0 || c === 6;
          const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = isOuter || isInner;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    let hash = 2166136261;
    const seedStr = String(data || alt || "QR");
    for (let i = 0; i < seedStr.length; i++) {
      hash ^= seedStr.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= size - 8;
        const inBottomLeft = r >= size - 8 && c < 8;
        if (inTopLeft || inTopRight || inBottomLeft) continue;
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619) >>> 0;
        grid[r][c] = (hash & 1) === 1;
      }
    }

    return grid;
  }, [data, alt]);

  if (!imgFailed && src) {
    return (
      <img
        src={src}
        alt={alt}
        onError={() => setImgFailed(true)}
        className="w-full h-full object-contain rounded-lg"
      />
    );
  }

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <svg viewBox="0 0 21 21" className="w-full h-full" shapeRendering="crispEdges">
        <rect width="21" height="21" fill="#ffffff" />
        {cells.map((row, r) =>
          row.map((filled, c) =>
            filled ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill={accentColor} /> : null
          )
        )}
      </svg>
      <span
        className="absolute px-1.5 py-0.5 rounded bg-white text-[9px] font-black shadow-xs border"
        style={{ color: accentColor, borderColor: accentColor }}
      >
        {badgeText}
      </span>
    </div>
  );
}
