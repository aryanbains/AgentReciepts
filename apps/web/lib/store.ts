"use client";

import type { Receipt } from "@agent-receipts/sdk";
import { create } from "zustand";
import type { Alert, ChainStatus } from "./types";

interface LiveState {
  connected: boolean;
  receipts: Receipt[];
  status?: ChainStatus;
  alerts: Alert[];
  setConnected: (connected: boolean) => void;
  hydrateReceipts: (receipts: Receipt[]) => void;
  addReceipt: (receipt: Receipt) => void;
  setStatus: (status: ChainStatus) => void;
  addAlert: (alert: Alert) => void;
  setAlerts: (alerts: Alert[]) => void;
}

export const useLiveStore = create<LiveState>((set) => ({
  connected: false,
  receipts: [],
  alerts: [],
  setConnected: (connected) => set({ connected }),
  hydrateReceipts: (receipts) =>
    set({
      receipts: [...receipts].sort((a, b) => a.chainIndex - b.chainIndex),
    }),
  addReceipt: (receipt) =>
    set((state) => {
      const byId = new Map(state.receipts.map((item) => [item.id, item]));
      byId.set(receipt.id, receipt);
      return {
        receipts: [...byId.values()].sort(
          (a, b) => a.chainIndex - b.chainIndex,
        ),
      };
    }),
  setStatus: (status) => set({ status }),
  addAlert: (alert) =>
    set((state) => ({
      alerts: [alert, ...state.alerts.filter((item) => item.id !== alert.id)],
    })),
  setAlerts: (alerts) =>
    set({
      alerts: [...alerts].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    }),
}));
