import { useState } from 'react';
import { IonActionSheet } from '@ionic/react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

export interface ExerciseDataPoint {
  date: string;
  displayDate: string;
  avgWeight: number;
  sets: number;
  weightUnit: string;
}

interface ExerciseProgressGraphProps {
  exerciseName: string;
  dailyData: ExerciseDataPoint[];
  weeklyData: ExerciseDataPoint[];
  monthlyData: ExerciseDataPoint[];
  onExerciseClick?: () => void;
}

const ExerciseProgressGraph: React.FC<ExerciseProgressGraphProps> = ({
  exerciseName,
  dailyData,
  weeklyData,
  monthlyData,
  onExerciseClick,
}) => {
  const [timeRange, setTimeRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [showActionSheet, setShowActionSheet] = useState(false);

  // Select data based on time range
  const filteredData =
    timeRange === 'daily' ? dailyData :
    timeRange === 'weekly' ? weeklyData :
    monthlyData;

  // Ensure at least 2 data points for a proper line
  // When duplicating, ensure the avgWeight is exactly the same (rounded integer)
  const chartData = filteredData.length === 1
    ? [
        { ...filteredData[0], avgWeight: Math.round(filteredData[0].avgWeight) },
        { ...filteredData[0], avgWeight: Math.round(filteredData[0].avgWeight), displayDate: '' }
      ]
    : filteredData.map(d => ({ ...d, avgWeight: Math.round(d.avgWeight) }));

  // Check if we have valid data
  const hasData = chartData.length > 0;

  // Calculate Y-axis domain - if all values are the same, show a flat line
  const getYAxisDomain = () => {
    if (!hasData) return [0, 100];

    const weights = chartData.map(d => d.avgWeight);
    const minWeight = Math.min(...weights);
    const maxWeight = Math.max(...weights);

    // If all weights are the same (or very close), create a fixed range around the value
    if (maxWeight - minWeight < 1) {
      const center = Math.round(minWeight);
      return [Math.max(0, center - 10), center + 10];
    }

    // Otherwise, add padding based on the range
    const padding = Math.max(5, (maxWeight - minWeight) * 0.2);
    return [Math.max(0, Math.floor(minWeight - padding)), Math.ceil(maxWeight + padding)];
  };

  const yAxisDomain = getYAxisDomain();

  const CustomDot = (props: any) => {
    const { cx, cy } = props;
    if (cx === undefined || cy === undefined) return null;
    return (
      <circle
        cx={cx}
        cy={cy}
        r={5}
        fill="#009dff"
        stroke="var(--bg-primary)"
        strokeWidth={2}
      />
    );
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const point = payload[0].payload as ExerciseDataPoint;
      return (
        <div style={{
          backgroundColor: 'var(--bg-secondary)',
          padding: '8px 12px',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          fontSize: '13px',
          border: '1px solid var(--border-color)',
        }}>
          <p style={{ margin: 0, marginBottom: '2px', fontSize: '11px', color: 'var(--text-secondary)' }}>
            {point.displayDate}
          </p>
          <p style={{ margin: 0, fontWeight: 500, color: 'var(--text-primary)' }}>
            {point.sets}x{Math.round(point.avgWeight)}{point.weightUnit}
          </p>
        </div>
      );
    }
    return null;
  };

  const showHeader = exerciseName.length > 0;

  return (
    <div
      style={{
        backgroundColor: showHeader ? 'var(--bg-secondary)' : 'transparent',
        borderRadius: '16px',
        padding: showHeader ? '16px' : '0',
        marginBottom: showHeader ? '16px' : '0',
      }}
    >
      {/* Header - only show if exerciseName is provided */}
      {showHeader && (
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
        }}>
          <button
            onClick={onExerciseClick}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: onExerciseClick ? 'pointer' : 'default',
              textAlign: 'left',
              outline: 'none',
            }}
          >
            <h3 style={{
              fontSize: '16px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              margin: 0,
            }}>
              {exerciseName}
            </h3>
          </button>

          {/* Time Range Button */}
          <button
            onClick={() => setShowActionSheet(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: 'rgba(0, 157, 255, 0.1)',
              border: 'none',
              borderRadius: '8px',
              padding: '8px 12px',
              fontSize: '14px',
              fontWeight: 500,
              color: '#009dff',
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            <span>
              {timeRange === 'daily' ? 'Daily' : timeRange === 'weekly' ? 'Weekly' : 'Monthly'}
            </span>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#009dff"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          <IonActionSheet
            isOpen={showActionSheet}
            onDidDismiss={() => setShowActionSheet(false)}
            header="Select Time Range"
            buttons={[
              {
                text: 'Daily',
                handler: () => setTimeRange('daily'),
              },
              {
                text: 'Weekly',
                handler: () => setTimeRange('weekly'),
              },
              {
                text: 'Monthly',
                handler: () => setTimeRange('monthly'),
              },
              {
                text: 'Cancel',
                role: 'cancel',
              },
            ]}
          />
        </div>
      )}

      {/* Chart */}
      <div style={{ width: '100%', height: 120, minWidth: 200, minHeight: 120 }}>
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={200} minHeight={120}>
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
            >
              <XAxis
                dataKey="displayDate"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: 'var(--text-secondary)' }}
                dy={10}
              />
              <YAxis hide domain={yAxisDomain} allowDataOverflow={false} />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="linear"
                dataKey="avgWeight"
                stroke="#009dff"
                strokeWidth={2.5}
                dot={<CustomDot />}
                activeDot={{ r: 6, fill: '#009dff', stroke: 'var(--bg-primary)', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: 'var(--text-secondary)',
            fontSize: '14px',
          }}>
            No data available
          </div>
        )}
      </div>
    </div>
  );
};

export default ExerciseProgressGraph;
