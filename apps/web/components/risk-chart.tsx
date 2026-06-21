"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

const colors = {
  LOW: "#f5f5f5",
  MEDIUM: "#b8b8b8",
  HIGH: "#727272",
  CRITICAL: "#303030",
};

export function RiskChart({
  risk,
}: {
  risk: Record<keyof typeof colors, number>;
}) {
  const data = Object.entries(risk).map(([name, value]) => ({ name, value }));
  const total = data.reduce((sum, item) => sum + item.value, 0);
  return (
    <div className="risk-chart">
      <ResponsiveContainer width="100%" height={190}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={56}
            outerRadius={78}
            paddingAngle={3}
          >
            {data.map((item) => (
              <Cell key={item.name} fill={colors[item.name as keyof typeof colors]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ background: "#121720", border: "1px solid #2a3240" }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="chart-total"><strong>{total}</strong><span>actions</span></div>
      <div className="chart-legend">
        {data.map((item) => (
          <span key={item.name}>
            <i style={{ background: colors[item.name as keyof typeof colors] }} />
            {item.name} <b>{item.value}</b>
          </span>
        ))}
      </div>
    </div>
  );
}
