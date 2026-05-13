'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const COLORS = {
  halal: '#15803d',
  doubtful: '#b45309',
  haram: '#b91c1c',
};

export interface HalalSlice {
  status: 'halal' | 'doubtful' | 'haram';
  value: number;
  label: string;
}

export function PieByHalal({ data }: { data: HalalSlice[] }) {
  return (
    <div className="chart-ltr" dir="ltr">
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius={55}
            outerRadius={85}
            strokeWidth={4}
            stroke="#fff"
            paddingAngle={2}
          >
            {data.map((d) => (
              <Cell key={d.status} fill={COLORS[d.status]} />
            ))}
          </Pie>
          <Tooltip
            wrapperStyle={{ fontFamily: 'inherit' }}
            contentStyle={{
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              fontSize: 12,
              boxShadow: '0 8px 24px rgba(15,23,42,0.06)',
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
