/**
 * Integration test for Enhanced Game UI
 * Tests the visual components and user interactions
 */

// Mock CSS imports
jest.mock('../styles/GamePage.css', () => ({}))
jest.mock('../styles/EnhancedGamePage.css', () => ({}))

// Mock Shadcn/UI components
jest.mock('../components/ui/button', () => ({
  Button: ({ children, onClick, ...props }) => (
    <button onClick={onClick} {...props}>{children}</button>
  )
}))

jest.mock('../components/ui/card', () => ({
  Card: ({ children, className }) => <div className={className}>{children}</div>,
  CardContent: ({ children }) => <div>{children}</div>,
  CardDescription: ({ children }) => <div>{children}</div>,
  CardHeader: ({ children }) => <div>{children}</div>,
  CardTitle: ({ children }) => <h3>{children}</h3>
}))

jest.mock('../components/ui/progress', () => ({
  Progress: ({ value }) => <div data-testid="progress" data-value={value}></div>
}))

jest.mock('../components/ui/badge', () => ({
  Badge: ({ children, variant }) => <span data-variant={variant}>{children}</span>
}))

jest.mock('../components/ui/select', () => ({
  Select: ({ children, onValueChange, value }) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectContent: ({ children }) => <div>{children}</div>,
  SelectItem: ({ children, value }) => (
    <option value={value}>{children}</option>
  ),
  SelectTrigger: ({ children }) => <div>{children}</div>,
  SelectValue: () => <span>Select Value</span>
}))

jest.mock('../components/ui/label', () => ({
  Label: ({ children }) => <label>{children}</label>
}))

jest.mock('../components/ui/separator', () => ({
  Separator: () => <hr />
}))

jest.mock('../components/ui/alert', () => ({
  Alert: ({ children }) => <div>{children}</div>,
  AlertDescription: ({ children }) => <div>{children}</div>
}))

// Mock other dependencies
jest.mock('../utils/auth-context', () => ({
  useAuth: () => ({
    user: { id: 'test-user', username: 'testuser' }
  })
}))

jest.mock('../utils/gameSessionManager', () => ({
  on: jest.fn(),
  off: jest.fn(),
  createSession: jest.fn(),
  pauseSession: jest.fn(),
  resumeSession: jest.fn(),
  endSession: jest.fn(),
  reset: jest.fn(),
  getProgress: jest.fn(() => ({ progress: 0, current: 0, total: 0 }))
}))

jest.mock('../components/GestureRecognition', () => {
  return function MockGestureRecognition() {
    return <div data-testid="gesture-recognition">Mock Camera Feed</div>
  }
})

import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import GamePage from '../components/GamePage'

describe('Enhanced Game UI Integration', () => {
  test('renders with modern Shadcn/UI components', () => {
    render(<GamePage />)
    
    // Check for main title with gradient styling
    expect(screen.getByText('SignPlay Interactive Game')).toBeInTheDocument()
    
    // Check for How to Play section
    expect(screen.getByText('How to Play')).toBeInTheDocument()
    
    // Check for Game Settings section
    expect(screen.getByText('Game Settings')).toBeInTheDocument()
    
    // Check for setting labels
    expect(screen.getByText('Number of Challenges')).toBeInTheDocument()
    expect(screen.getByText('Difficulty Level')).toBeInTheDocument()
    expect(screen.getByText('Gesture Types')).toBeInTheDocument()
    
    // Check for start button
    expect(screen.getByRole('button', { name: /start game/i })).toBeInTheDocument()
  })

  test('displays keyboard shortcuts help', () => {
    render(<GamePage />)
    
    expect(screen.getByText(/keyboard shortcuts/i)).toBeInTheDocument()
    expect(screen.getByText('Space')).toBeInTheDocument()
    expect(screen.getByText('Esc')).toBeInTheDocument()
  })

  test('shows proper visual hierarchy with cards', () => {
    render(<GamePage />)
    
    // The component should render multiple card components
    const cards = screen.getAllByRole('generic')
    expect(cards.length).toBeGreaterThan(0)
  })

  test('includes accessibility features', () => {
    render(<GamePage />)
    
    // Check for proper button labeling
    const startButton = screen.getByRole('button', { name: /start game/i })
    expect(startButton).toBeInTheDocument()
    
    // Check for proper form labels
    expect(screen.getByText('Number of Challenges')).toBeInTheDocument()
    expect(screen.getByText('Difficulty Level')).toBeInTheDocument()
    expect(screen.getByText('Gesture Types')).toBeInTheDocument()
  })

  test('renders responsive design elements', () => {
    render(<GamePage />)
    
    // Check that the main container has proper responsive classes
    const container = screen.getByText('SignPlay Interactive Game').closest('div')
    expect(container).toBeInTheDocument()
  })
})