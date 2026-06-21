"use client";

import type { Receipt } from "@agent-receipts/sdk";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";
import { ReceiptCard } from "./receipt-card";

export function VirtualReceiptList({
  receipts,
  brokenReceiptId,
  reverse = false,
}: {
  receipts: Receipt[];
  brokenReceiptId?: string;
  reverse?: boolean;
}) {
  const parentRef = useRef<HTMLDivElement>(null);
  const ordered = reverse ? [...receipts].reverse() : receipts;
  const virtualizer = useVirtualizer({
    count: ordered.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 74,
    overscan: 8,
    getItemKey: (index) => ordered[index]!.id,
  });

  return (
    <div ref={parentRef} className="receipt-list virtual-receipt-list">
      <div
        className="virtual-receipt-canvas"
        style={{ height: `${virtualizer.getTotalSize()}px` }}
      >
        {virtualizer.getVirtualItems().map((row) => {
          const receipt = ordered[row.index]!;
          return (
            <div
              key={receipt.id}
              ref={virtualizer.measureElement}
              data-index={row.index}
              className="virtual-receipt-row"
              style={{ transform: `translateY(${row.start}px)` }}
            >
              <ReceiptCard
                receipt={receipt}
                compromised={brokenReceiptId === receipt.id}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
