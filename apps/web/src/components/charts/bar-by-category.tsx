'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface CategoryBar {
  category: string;
  amount: number;
}

export function BarByCategory({ data }: { data: CategoryBar[] }) {
  return (
    <div className="chart-ltr" dir="ltr">
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="category" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip
            wrapperStyle={{ fontFamily: 'inherit' }}
            contentStyle={{
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              fontSize: 12,
              boxShadow: '0 8px 24px rgba(15,23,42,0.06)',
            }}
          />
          <Bar dataKey="amount" fill="#0f766e" radius={[8, 8, 4, 4]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
