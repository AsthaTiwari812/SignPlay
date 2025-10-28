"use client"

import { Line } from "react-chartjs-2"
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js"

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend)

function ProgressChart({ sessions, type = "line" }) {
  if (!sessions || sessions.length === 0) {
    return <div className="no-data">No data available yet</div>
  }

  // Sort sessions by date
  const sortedSessions = [...sessions].sort((a, b) => new Date(a.session_date) - new Date(b.session_date))

  // Prepare data
  const labels = sortedSessions.map((s, i) => `Session ${i + 1}`)
  const accuracyData = sortedSessions.map((s) => (s.accuracy ? s.accuracy * 100 : 0))
  const dexterityData = sortedSessions.map((s) => (s.dexterity_score ? s.dexterity_score : 0))
  const reactionTimeData = sortedSessions.map((s) => (s.reaction_time ? s.reaction_time : 0))

  const chartData = {
    labels,
    datasets: [
      {
        label: "Accuracy (%)",
        data: accuracyData,
        borderColor: "#667eea",
        backgroundColor: "rgba(102, 126, 234, 0.1)",
        tension: 0.4,
        fill: true,
      },
      {
        label: "Dexterity Score",
        data: dexterityData,
        borderColor: "#764ba2",
        backgroundColor: "rgba(118, 75, 162, 0.1)",
        tension: 0.4,
        fill: true,
      },
    ],
  }

  const options = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        position: "top",
      },
      title: {
        display: true,
        text: "Progress Over Time",
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
      },
    },
  }

  return <Line data={chartData} options={options} />
}

export default ProgressChart
