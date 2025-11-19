import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { Activity } from "lucide-react";

interface TrafficDataPoint {
  time: string;
  requests: number;
  threats: number;
  timestamp: number;
}

interface TrafficChartProps {
  realtimeData?: {
    totalRequests?: number;
    detectedThreats?: number;
    timestamp?: Date;
  };
  isConnected?: boolean;
}

export default function TrafficChart({ realtimeData, isConnected = false }: TrafficChartProps) {
  const [trafficHistory, setTrafficHistory] = useState<TrafficDataPoint[]>([]);
  const [currentRequestsPerMin, setCurrentRequestsPerMin] = useState(0);

  // Initialize with 24 hours of empty data
  useEffect(() => {
    const now = Date.now();
    const initialData: TrafficDataPoint[] = Array.from({ length: 24 }, (_, i) => {
      const hour = new Date(now - (23 - i) * 60 * 60 * 1000);
      return {
        time: `${hour.getHours().toString().padStart(2, '0')}:00`,
        requests: 0,
        threats: 0,
        timestamp: hour.getTime(),
      };
    });
    setTrafficHistory(initialData);
  }, []);

  // Update chart data when real-time data arrives
  useEffect(() => {
    if (!realtimeData || realtimeData.totalRequests === undefined) return;

    const now = Date.now();
    const currentHour = new Date(now);
    currentHour.setMinutes(0, 0, 0);
    const currentHourTimestamp = currentHour.getTime();

    setTrafficHistory(prev => {
      if (prev.length === 0) return prev;
      
      const updated = [...prev];
      
      // Find entry for current hour (within 30 minutes tolerance)
      let currentIndex = updated.findIndex(
        point => Math.abs(point.timestamp - currentHourTimestamp) < 30 * 60 * 1000
      );

      if (currentIndex === -1) {
        // New hour - shift array and add new entry
        updated.shift(); // Remove oldest hour
        updated.push({
          time: `${currentHour.getHours().toString().padStart(2, '0')}:00`,
          requests: realtimeData.totalRequests || 0,
          threats: realtimeData.detectedThreats || 0,
          timestamp: currentHourTimestamp,
        });
        currentIndex = updated.length - 1;
      } else {
        // Update existing hour entry with latest cumulative values
        updated[currentIndex] = {
          ...updated[currentIndex],
          requests: realtimeData.totalRequests || updated[currentIndex].requests,
          threats: realtimeData.detectedThreats || updated[currentIndex].threats,
        };
      }

      // Calculate requests per minute from the last 2 data points
      if (updated.length >= 2 && currentIndex > 0) {
        const prevPoint = updated[currentIndex - 1];
        const currentPoint = updated[currentIndex];
        const timeDiff = (currentPoint.timestamp - prevPoint.timestamp) / (1000 * 60); // minutes
        const requestDiff = currentPoint.requests - prevPoint.requests;
        if (timeDiff > 0 && requestDiff >= 0) {
          setCurrentRequestsPerMin(Math.round(requestDiff / timeDiff));
        }
      } else if (updated.length >= 2) {
        // If we're at the first point, estimate from recent updates
        const lastPoint = updated[updated.length - 1];
        const secondLastPoint = updated[updated.length - 2];
        const timeDiff = (lastPoint.timestamp - secondLastPoint.timestamp) / (1000 * 60);
        const requestDiff = lastPoint.requests - secondLastPoint.requests;
        if (timeDiff > 0 && requestDiff >= 0) {
          setCurrentRequestsPerMin(Math.round(requestDiff / timeDiff));
        }
      }

      return updated;
    });
  }, [realtimeData]);

  // Format chart data for display
  const chartData = useMemo(() => {
    return trafficHistory.map((point, index) => ({
      ...point,
      hour: index,
      label: point.time,
    }));
  }, [trafficHistory]);

  // Calculate max value for Y-axis
  const maxRequests = useMemo(() => {
    const max = Math.max(...trafficHistory.map(p => p.requests), 1);
    return Math.ceil(max * 1.1); // Add 10% padding
  }, [trafficHistory]);

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-dark-card border border-dark-border rounded-lg p-3 shadow-lg">
          <p className="text-dark-text-secondary text-sm mb-1">
            {payload[0].payload.label}
          </p>
          <p className="text-blue-400 font-semibold">
            Requests: {payload[0].value}
          </p>
          <p className="text-red-400 font-semibold">
            Threats: {payload[1]?.value || 0}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="bg-dark-card border-dark-border">
      <CardHeader className="pb-6">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-dark-text flex items-center gap-2">
            <Activity className="w-5 h-5 text-red-500" />
            Real-time Traffic Analysis
          </CardTitle>
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
            <span className="text-sm text-dark-text-secondary">
              {isConnected ? 'Live' : 'Offline'}
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <defs>
                <linearGradient id="colorRequests" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="colorThreats" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0.1}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis 
                dataKey="time" 
                stroke="#9ca3af"
                fontSize={12}
                tick={{ fill: '#9ca3af' }}
                interval="preserveStartEnd"
              />
              <YAxis 
                stroke="#9ca3af"
                fontSize={12}
                tick={{ fill: '#9ca3af' }}
                domain={[0, maxRequests]}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="requests"
                stroke="#3b82f6"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorRequests)"
                name="Requests"
              />
              <Area
                type="monotone"
                dataKey="threats"
                stroke="#ef4444"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorThreats)"
                name="Threats"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        
        <div className="mt-4 flex items-center justify-between text-sm">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-blue-500 rounded"></div>
              <span className="text-dark-text-secondary">Total Requests</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-red-500 rounded"></div>
              <span className="text-dark-text-secondary">Detected Threats</span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-dark-text-secondary">Current: </span>
            <span className="text-blue-400 font-semibold">
              {currentRequestsPerMin} req/min
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
