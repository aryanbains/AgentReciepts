"use client";

import type { Receipt } from "@agent-receipts/sdk";
import { useEffect } from "react";
import { io } from "socket.io-client";
import { API_KEY, API_URL } from "../lib/api";
import { useLiveStore } from "../lib/store";
import type { Alert, ChainStatus } from "../lib/types";

export function LiveConnection() {
  const setConnected = useLiveStore((state) => state.setConnected);
  const addReceipt = useLiveStore((state) => state.addReceipt);
  const setStatus = useLiveStore((state) => state.setStatus);
  const addAlert = useLiveStore((state) => state.addAlert);

  useEffect(() => {
    const socket = io(API_URL, {
      transports: ["websocket", "polling"],
      reconnection: true,
      auth: { token: API_KEY },
    });
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("receipt:new", ({ receipt }: { receipt: Receipt }) =>
      addReceipt(receipt),
    );
    socket.on("chain:status", (status: ChainStatus) => setStatus(status));
    socket.on("alert:tamper", (alert: Alert) => addAlert(alert));
    socket.on("alert:threshold", (alert: Alert) => addAlert(alert));
    return () => {
      socket.disconnect();
    };
  }, [addAlert, addReceipt, setConnected, setStatus]);

  return null;
}
