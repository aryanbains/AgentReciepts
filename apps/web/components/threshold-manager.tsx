"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gauge, Plus } from "lucide-react";
import { useState } from "react";
import { api } from "../lib/api";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export function ThresholdManager() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["thresholds"],
    queryFn: api.thresholds,
    refetchInterval: 30_000,
  });
  const [id, setId] = useState("pii-burst");
  const [resourcePattern, setPattern] = useState("pii");
  const [threshold, setThreshold] = useState(10);
  const [windowSeconds, setWindowSeconds] = useState(300);
  const [cooldownSeconds, setCooldownSeconds] = useState(300);
  const mutation = useMutation({
    mutationFn: () =>
      api.saveThreshold(id, {
        resourcePattern,
        threshold,
        windowMs: windowSeconds * 1_000,
        cooldownMs: cooldownSeconds * 1_000,
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["thresholds"] }),
  });

  return (
    <div className="threshold-manager">
      <h3><Gauge size={15} /> Alert thresholds</h3>
      <div className="threshold-form">
        <Input aria-label="Rule ID" value={id} onChange={(event) => setId(event.target.value)} placeholder="Rule ID" />
        <Input aria-label="Resource pattern" value={resourcePattern} onChange={(event) => setPattern(event.target.value)} placeholder="Resource regex" />
        <Input aria-label="Threshold count" type="number" min={1} value={threshold} onChange={(event) => setThreshold(Number(event.target.value))} />
        <Input aria-label="Window seconds" type="number" min={1} value={windowSeconds} onChange={(event) => setWindowSeconds(Number(event.target.value))} />
        <Input aria-label="Cooldown seconds" type="number" min={0} value={cooldownSeconds} onChange={(event) => setCooldownSeconds(Number(event.target.value))} />
        <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !id || !resourcePattern}>
          <Plus size={15} /> Save rule
        </Button>
      </div>
      {mutation.isError && <p className="form-error">{mutation.error.message}</p>}
      <div className="threshold-list">
        {(query.data?.thresholds ?? []).map((rule) => (
          <div key={rule.id}>
            <strong>{rule.id}</strong>
            <span>{rule.resourcePattern} ≥ {rule.threshold} / {Math.round(rule.windowMs / 1000)}s</span>
          </div>
        ))}
      </div>
    </div>
  );
}
