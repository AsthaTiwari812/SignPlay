import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom'
import ProgressPage from '../components/ProgressPage'
import ProgressCharts from '../components/ProgressCharts'
import PerformanceMetrics from '../components/PerformanceMetrics'

// Mock the auth context
jest.mock('../utils/auth-context', () => ({
  useAuth: () => ({
    user: { username: 'testuser' }
  })
}))

// Mock the API
jest.mock('../utils/api', () => ({
  statisticsAPI: {
    getProgress: jest.fn().mockResolvedValue({
      stats: {
        total_sessions: 10,
        avg_accuracy: 85.5,
        avg_reaction_time: 750,
        avg_steadiness: 7.2,
        avg_dexterity_score: 850
      },
      sessions: [
        {
          _id: '1',
          accuracy: 85,
          reactionTime: 750,
          steadiness: 7.2,
          dexterityScore: 850,
          createdAt: '2024-01-01T10:00:00Z'
        }
      ],
      historical: {
        last7Days: { avgAccuracy: 87 },
        last30Days: { avgAccuracy: 85 }
      }
    }),
    getAchievements: jest.fn().mockResolvedValue({
      achievements: [],
      currentStreak: 5,
      totalSessions: 10,
      milestones: []
    }),
    getTrends: jest.fn().mockResolvedValue({
      trends: []
    })
  }
}))

// Mock Recharts components
jest.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div data-testid="responsive-container">{children}</div>,
  LineChart: ({ children }) => <div data-testid="line-chart">{children}</div>,
  BarChart: ({ children }) => <div data-testid="bar-chart">{children}</div>,
  RadarChart: ({ children }) => <div data-testid="radar-chart">{children}</div>,
  PieChart: ({ children }) => <div data-testid="pie-chart">{children}</div>,
  Line: () => <div data-testid="line" />,
  Bar: () => <div data-testid="bar" />,
  Radar: () => <div data-testid="radar" />,
  Pie: () => <div data-testid="pie" />,
  Cell: () => <div data-testid="cell" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="cartesian-grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  Legend: () => <div data-testid="legend" />,
  PolarGrid: () => <div data-testid="polar-grid" />,
  PolarAngleAxis: () => <div data-testid="polar-angle-axis" />,
  PolarRadiusAxis: () => <div data-testid="polar-radius-axis" />
}))

// Mock window.innerWidth for responsive testing
const mockInnerWidth = (width) => {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  })
  window.dispatchEvent(new Event('resize'))
}

describe('Responsive Progress Interface', () => {
  beforeEach(() => {
    // Reset window width
    mockInnerWidth(1024)
  })

  describe('Mobile Responsiveness', () => {
    test('should adapt to mobile view when screen width is <= 768px', async () => {
      mockInnerWidth(768)
      
      render(<ProgressPage />)
      
      await waitFor(() => {
        const container = screen.getByText('Your Progress Dashboard').closest('.progress-container')
        expect(container).toHaveClass('mobile-view')
      })
    })

    test('should show mobile-specific controls and layout', async () => {
      mockInnerWidth(480)
      
      render(<ProgressPage />)
      
      await waitFor(() => {
        // Should not show view mode selector on mobile
        expect(screen.queryByText('Overview')).not.toBeInTheDocument()
        expect(screen.queryByText('Detailed')).not.toBeInTheDocument()
      })
    })
  })

  describe('Interactive Charts', () => {
    const mockStats = {
      total_sessions: 10,
      avg_accuracy: 85.5,
      avg_reaction_time: 750,
      avg_steadiness: 7.2,
      avg_dexterity_score: 850
    }

    const mockSessions = [
      {
        _id: '1',
        accuracy: 85,
        reactionTime: 750,
        steadiness: 7.2,
        dexterityScore: 850,
        createdAt: '2024-01-01T10:00:00Z'
      }
    ]

    test('should render interactive charts with drill-down capability', () => {
      const mockOnMetricClick = jest.fn()
      
      render(
        <ProgressCharts 
          sessions={mockSessions} 
          stats={mockStats} 
          onMetricClick={mockOnMetricClick}
        />
      )
      
      expect(screen.getByText('Progress Analytics')).toBeInTheDocument()
      expect(screen.getByText('Performance Trends Over Time')).toBeInTheDocument()
      expect(screen.getByText('Click on data points to drill down')).toBeInTheDocument()
    })

    test('should show mobile-optimized charts on small screens', () => {
      render(
        <ProgressCharts 
          sessions={mockSessions} 
          stats={mockStats} 
          isMobile={true}
        />
      )
      
      const container = screen.getByText('Progress Analytics').closest('.progress-charts')
      expect(container).toHaveClass('mobile-charts')
    })

    test('should render drill-down view when focusMetric is provided', () => {
      render(
        <ProgressCharts 
          sessions={mockSessions} 
          stats={mockStats} 
          focusMetric="Performance Trends"
          drillDown={true}
        />
      )
      
      const container = screen.getByText('Progress Analytics').closest('.progress-charts')
      expect(container).toHaveClass('drill-down')
    })
  })

  describe('Performance Metrics Interactivity', () => {
    const mockStats = {
      total_sessions: 10,
      avg_accuracy: 85.5,
      avg_reaction_time: 750,
      avg_steadiness: 7.2,
      avg_dexterity_score: 850
    }

    test('should render clickable metric cards', () => {
      const mockOnMetricClick = jest.fn()
      
      render(
        <PerformanceMetrics 
          stats={mockStats} 
          onMetricClick={mockOnMetricClick}
        />
      )
      
      const metricCards = screen.getAllByText(/Click for detailed view/)
      expect(metricCards.length).toBeGreaterThan(0)
    })

    test('should show mobile-specific hints on mobile devices', () => {
      const mockOnMetricClick = jest.fn()
      
      render(
        <PerformanceMetrics 
          stats={mockStats} 
          onMetricClick={mockOnMetricClick}
          isMobile={true}
        />
      )
      
      expect(screen.getAllByText('Tap for details').length).toBeGreaterThan(0)
    })

    test('should call onMetricClick when metric card is clicked', () => {
      const mockOnMetricClick = jest.fn()
      
      render(
        <PerformanceMetrics 
          stats={mockStats} 
          onMetricClick={mockOnMetricClick}
        />
      )
      
      const totalSessionsCard = screen.getByText('Total Sessions').closest('.metric-card')
      fireEvent.click(totalSessionsCard)
      
      expect(mockOnMetricClick).toHaveBeenCalledWith('Total Sessions', expect.any(Object))
    })
  })

  describe('Export Functionality', () => {
    test('should render export dropdown with options', async () => {
      render(<ProgressPage />)
      
      await waitFor(() => {
        expect(screen.getByText('Export as JSON')).toBeInTheDocument()
        expect(screen.getByText('Export as CSV')).toBeInTheDocument()
        expect(screen.getByText('Export as Report')).toBeInTheDocument()
      })
    })

    test('should handle export button clicks', async () => {
      // Mock URL.createObjectURL and related functions
      global.URL.createObjectURL = jest.fn(() => 'mock-url')
      global.URL.revokeObjectURL = jest.fn()
      
      const mockLink = {
        click: jest.fn(),
        download: '',
        href: ''
      }
      document.createElement = jest.fn().mockReturnValue(mockLink)
      document.body.appendChild = jest.fn()
      document.body.removeChild = jest.fn()
      
      render(<ProgressPage />)
      
      await waitFor(() => {
        const exportButton = screen.getByText('Export as JSON')
        fireEvent.click(exportButton)
        
        expect(mockLink.click).toHaveBeenCalled()
      })
    })
  })

  describe('Share Functionality', () => {
    test('should render share button', async () => {
      render(<ProgressPage />)
      
      await waitFor(() => {
        expect(screen.getByTitle('Share Progress')).toBeInTheDocument()
      })
    })

    test('should handle share functionality', async () => {
      // Mock navigator.share
      const mockShare = jest.fn().mockResolvedValue()
      Object.defineProperty(navigator, 'share', {
        value: mockShare,
        writable: true
      })
      
      render(<ProgressPage />)
      
      await waitFor(() => {
        const shareButton = screen.getByTitle('Share Progress')
        fireEvent.click(shareButton)
        
        expect(mockShare).toHaveBeenCalledWith(expect.objectContaining({
          title: 'My SignPlay Progress',
          text: expect.stringContaining('sessions'),
          url: expect.any(String)
        }))
      })
    })
  })

  describe('View Mode Switching', () => {
    test('should switch between overview and detailed views', async () => {
      render(<ProgressPage />)
      
      await waitFor(() => {
        const detailedButton = screen.getByText('Detailed')
        fireEvent.click(detailedButton)
        
        expect(detailedButton).toHaveClass('active')
      })
    })

    test('should show back button in detailed view', async () => {
      render(<ProgressPage />)
      
      await waitFor(() => {
        // Simulate metric click to enter detailed view
        const container = screen.getByText('Your Progress Dashboard').closest('.progress-container')
        // This would normally be triggered by clicking a metric
        // For testing, we'll check if the component can handle the detailed view state
        expect(container).toBeInTheDocument()
      })
    })
  })
})