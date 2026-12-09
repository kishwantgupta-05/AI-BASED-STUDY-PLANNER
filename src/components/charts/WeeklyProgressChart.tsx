import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WeeklyChartPoint } from '../../types';

interface WeeklyProgressChartProps {
  data: WeeklyChartPoint[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number; payload: WeeklyChartPoint }>;
}

const CustomTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  return (
    <div className="rounded-xl border border-[#ECEAE5] bg-white px-3 py-2 text-xs shadow-md dark:border-[#262A36] dark:bg-[#1C202B]">
      <p className="font-semibold text-[#171923] dark:text-[#F3F4F6]">{item.payload.day}</p>
      <p className="mt-0.5 text-[#A97518] tabular-nums dark:text-[#E7C98D]">
        {item.value} hrs planned
      </p>
    </div>
  );
};

export const WeeklyProgressChart: React.FC<WeeklyProgressChartProps> = ({ data }) => {
  return (
    <div className="h-64 w-full" data-testid="weekly-progress-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEAE5" strokeOpacity={0.6} />
          <XAxis
            dataKey="shortDay"
            tick={{ fill: '#60616B', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            unit="h"
            tick={{ fill: '#60616B', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: 'rgba(198, 146, 53, 0.08)' }}
            content={<CustomTooltip />}
          />
          <Bar dataKey="hours" fill="#C69235" radius={[6, 6, 0, 0]} maxBarSize={38} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
