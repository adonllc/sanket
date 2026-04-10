import { useEffect, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function ProbabilityChart({ priceHistory, outcomes }) {
  const chartRef = useRef(null);

  // Generate mock data if no history
  const generateMockHistory = () => {
    const points = [];
    const now = new Date();
    let yesProb = 0.5;
    
    for (let i = 24; i >= 0; i--) {
      const time = new Date(now - i * 3600000);
      // Random walk
      yesProb = Math.max(0.1, Math.min(0.9, yesProb + (Math.random() - 0.5) * 0.05));
      points.push({
        timestamp: time.toISOString(),
        probabilities: [yesProb, 1 - yesProb]
      });
    }
    return points;
  };

  const history = priceHistory?.length > 0 ? priceHistory : generateMockHistory();

  const labels = history.map(h => {
    const date = new Date(h.timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  });

  const colors = [
    { border: '#059669', bg: 'rgba(5, 150, 105, 0.1)' },
    { border: '#E11D48', bg: 'rgba(225, 29, 72, 0.1)' },
    { border: '#2563EB', bg: 'rgba(37, 99, 235, 0.1)' },
    { border: '#F59E0B', bg: 'rgba(245, 158, 11, 0.1)' },
    { border: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.1)' }
  ];

  const data = {
    labels,
    datasets: outcomes.slice(0, 2).map((outcome, idx) => ({
      label: outcome,
      data: history.map(h => (h.probabilities[idx] * 100).toFixed(1)),
      borderColor: colors[idx]?.border || colors[0].border,
      backgroundColor: colors[idx]?.bg || colors[0].bg,
      fill: true,
      tension: 0.4,
      pointRadius: 0,
      pointHoverRadius: 4,
      borderWidth: 2
    }))
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          padding: 20,
          font: {
            family: 'Satoshi',
            size: 12
          }
        }
      },
      tooltip: {
        backgroundColor: '#0F172A',
        titleFont: {
          family: 'Satoshi',
          size: 12
        },
        bodyFont: {
          family: 'JetBrains Mono',
          size: 12
        },
        padding: 12,
        cornerRadius: 8,
        callbacks: {
          label: (context) => `${context.dataset.label}: ${context.parsed.y}%`
        }
      }
    },
    scales: {
      x: {
        display: true,
        grid: {
          display: false
        },
        ticks: {
          font: {
            family: 'Satoshi',
            size: 10
          },
          color: '#64748B',
          maxTicksLimit: 8
        }
      },
      y: {
        display: true,
        min: 0,
        max: 100,
        grid: {
          color: '#E2E8F0'
        },
        ticks: {
          font: {
            family: 'JetBrains Mono',
            size: 10
          },
          color: '#64748B',
          callback: (value) => `${value}%`
        }
      }
    }
  };

  return (
    <div className="h-64" data-testid="probability-chart">
      <Line ref={chartRef} data={data} options={options} />
    </div>
  );
}
