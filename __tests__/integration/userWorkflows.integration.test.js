/**
 * Integration Tests for Complete User Workflows
 * Tests end-to-end user journeys from registration to gameplay
 * Requirements: All requirements - complete user workflows
 */

import { jest } from '@jest/globals';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';

// Mock CSS imports
jest.mock('../../styles/GamePage.css', () => ({}));
jest.mock('../../styles/EnhancedGamePage.css', () => ({}));
jest.mock('../../styles/ProgressPage.css', () => ({}));
jest.mock('../../styles/GestureRecognition.css', () => ({}));
jest.mock('../../styles/GestureCaptureModule.css', () => ({}));

// Mock Shadcn/UI components
jest.mock('../../components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  )
}));

jest.mock('../../components/ui/card', () => ({
  Card: ({ children, className }) => <div className={className}>{children}</div>,
  CardContent: ({ children }) => <div>{children}</div>,
  CardDescription: ({ children }) => <div>{children}</div>,
  CardHeader: ({ children }) => <div>{children}</div>,
  CardTitle: ({ children }) => <h3>{children}</h3>
}));

jest.mock('../../components/ui/input', () => ({
  Input: ({ value, onChange, type, placeholder, ...props }) => (
    <input 
      type={type} 
      value={value} 
      onChange={onChange} 
      placeholder={placeholder} 
      {...props} 
    />
  )
}));

jest.mock('../../components/ui/label', () => ({
  Label: ({ children, htmlFor }) => <label htmlFor={htmlFor}>{children}</label>
}));

jest.mock('../../components/ui/alert', () => ({
  Alert: ({ children, variant }) => <div data-variant={variant}>{children}</div>,
  AlertDescription: ({ children }) => <div>{children}</div>
}));

jest.mock('../../components/ui/progress', () => ({
  Progress: ({ value }) => <div data-testid="progress" data-value={value}></div>
}));

// Mock API calls
const mockFetch = jest.fn();
global.fetch = mockFetch;

jest.mock('../../utils/api', () => ({
  fetchWithAuth: jest.fn(),
  apiRequest: jest.fn()
}));

// Mock auth context
const mockAuthContext = {
  user: null,
  loading: false,
  login: jest.fn(),
  register: jest.fn(),
  logout: jest.fn(),
  updateProfile: jest.fn(),
  deleteAccount: jest.fn()
};

jest.mock('../../utils/auth-context', () => ({
  useAuth: () => mockAuthContext,
  AuthProvider: ({ children }) => children
}));

// Mock gesture recognition
jest.mock('../../components/GestureRecognition', () => {
  return function MockGestureRecognition({ onGestureRecognized }) {
    return (
      <div data-testid="gesture-recognition">
        <div data-testid="camera-feed">Mock Camera</div>
        <button 
          data-testid="simulate-gesture"
          onClick={() => {
            if (onGestureRecognized) {
              onGestureRecognized({
                topPrediction: { label: 'thumbs_up', confidence: 0.85 },
                predictions: [{ label: 'thumbs_up', confidence: 0.85 }],
                timestamp: Date.now()
              });
            }
          }}
        >
          Simulate Gesture
        </button>
      </div>
    );
  };
});

// Mock game session manager
jest.mock('../../utils/gameSessionManager', () => ({
  on: jest.fn(),
  off: jest.fn(),
  createSession: jest.fn(),
  pauseSession: jest.fn(),
  resumeSession: jest.fn(),
  endSession: jest.fn(),
  reset: jest.fn(),
  emit: jest.fn(),
  getProgress: jest.fn(() => ({ progress: 0, current: 0, total: 0 }))
}));

// Import components after mocks
import LoginPage from '../../components/LoginPage';
import DashboardPage from '../../components/DashboardPage';
import GamePage from '../../components/GamePage';
import ProgressPage from '../../components/ProgressPage';
import SettingsPage from '../../components/SettingsPage';
import GestureCaptureModule from '../../components/GestureCaptureModule';
import { fetchWithAuth, apiRequest } from '../../utils/api';
import gameSessionManager from '../../utils/gameSessionManager';

describe('Complete User Workflows Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthContext.user = null;
    mockAuthContext.loading = false;
    
    // Setup default API responses
    fetchWithAuth.mockResolvedValue({ success: true });
    apiRequest.mockResolvedValue({ success: true });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true })
    });
  });

  describe('User Registration and Authentication Workflow', () => {
    test('should complete full registration to dashboard workflow', async () => {
      // Mock successful registration
      mockAuthContext.register.mockResolvedValue({
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com',
        token: 'mock-token'
      });

      const { rerender } = render(<LoginPage />);

      // 1. User sees login page initially
      expect(screen.getByText(/sign in/i)).toBeInTheDocument();
      expect(screen.getByText(/create account/i)).toBeInTheDocument();

      // 2. Switch to registration
      fireEvent.click(screen.getByText(/create account/i));
      
      // Should show registration form
      expect(screen.getByPlaceholderText(/username/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/email/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/password/i)).toBeInTheDocument();

      // 3. Fill registration form
      fireEvent.change(screen.getByPlaceholderText(/username/i), {
        target: { value: 'testuser' }
      });
      fireEvent.change(screen.getByPlaceholderText(/email/i), {
        target: { value: 'test@example.com' }
      });
      fireEvent.change(screen.getByPlaceholderText(/password/i), {
        target: { value: 'password123' }
      });

      // 4. Submit registration
      const registerButton = screen.getByRole('button', { name: /create account/i });
      
      await act(async () => {
        fireEvent.click(registerButton);
      });

      // Verify registration was called
      expect(mockAuthContext.register).toHaveBeenCalledWith(
        'testuser',
        'test@example.com',
        'password123'
      );

      // 5. Simulate successful registration - user is now logged in
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };

      // 6. Render dashboard after successful registration
      rerender(<DashboardPage />);

      // Should show dashboard with user info
      await waitFor(() => {
        expect(screen.getByText(/welcome back/i)).toBeInTheDocument();
        expect(screen.getByText(/testuser/i)).toBeInTheDocument();
      });
    });

    test('should handle login to dashboard workflow', async () => {
      // Mock successful login
      mockAuthContext.login.mockResolvedValue({
        id: 'user123',
        username: 'existinguser',
        email: 'existing@example.com',
        token: 'mock-token'
      });

      const { rerender } = render(<LoginPage />);

      // 1. Fill login form
      fireEvent.change(screen.getByPlaceholderText(/email/i), {
        target: { value: 'existing@example.com' }
      });
      fireEvent.change(screen.getByPlaceholderText(/password/i), {
        target: { value: 'password123' }
      });

      // 2. Submit login
      const loginButton = screen.getByRole('button', { name: /sign in/i });
      
      await act(async () => {
        fireEvent.click(loginButton);
      });

      // Verify login was called
      expect(mockAuthContext.login).toHaveBeenCalledWith(
        'existing@example.com',
        'password123'
      );

      // 3. Simulate successful login
      mockAuthContext.user = {
        id: 'user123',
        username: 'existinguser',
        email: 'existing@example.com'
      };

      // 4. Render dashboard
      rerender(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText(/welcome back/i)).toBeInTheDocument();
        expect(screen.getByText(/existinguser/i)).toBeInTheDocument();
      });
    });

    test('should handle authentication errors gracefully', async () => {
      // Mock login failure
      mockAuthContext.login.mockRejectedValue(new Error('Invalid credentials'));

      render(<LoginPage />);

      // Fill and submit login form
      fireEvent.change(screen.getByPlaceholderText(/email/i), {
        target: { value: 'wrong@example.com' }
      });
      fireEvent.change(screen.getByPlaceholderText(/password/i), {
        target: { value: 'wrongpassword' }
      });

      const loginButton = screen.getByRole('button', { name: /sign in/i });
      
      await act(async () => {
        fireEvent.click(loginButton);
      });

      // Should show error message
      await waitFor(() => {
        expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
      });
    });
  });

  describe('Gesture Capture to Game Workflow', () => {
    beforeEach(() => {
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
    });

    test('should complete gesture capture to gameplay workflow', async () => {
      // Mock API responses for gesture capture
      fetchWithAuth.mockImplementation((url, options) => {
        if (url === '/api/gestures/save') {
          return Promise.resolve({
            id: 'gesture123',
            message: 'Gesture saved successfully',
            gestureLabel: 'thumbs_up'
          });
        }
        if (url === '/api/sessions/create') {
          return Promise.resolve({ session_id: 'session123' });
        }
        return Promise.resolve({ success: true });
      });

      const { rerender } = render(<GestureCaptureModule />);

      // 1. Start gesture capture
      expect(screen.getByText(/gesture capture/i)).toBeInTheDocument();
      
      // Should show camera interface
      expect(screen.getByTestId('gesture-recognition')).toBeInTheDocument();
      expect(screen.getByTestId('camera-feed')).toBeInTheDocument();

      // 2. Select gesture label
      const labelInput = screen.getByPlaceholderText(/gesture label/i);
      fireEvent.change(labelInput, { target: { value: 'thumbs_up' } });

      // 3. Simulate gesture recognition
      const gestureButton = screen.getByTestId('simulate-gesture');
      
      await act(async () => {
        fireEvent.click(gestureButton);
      });

      // 4. Save gesture
      const saveButton = screen.getByRole('button', { name: /save gesture/i });
      
      await act(async () => {
        fireEvent.click(saveButton);
      });

      // Verify gesture was saved
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalledWith('/api/gestures/save', 
          expect.objectContaining({
            method: 'POST'
          })
        );
      });

      // 5. Navigate to game after capturing gestures
      rerender(<GamePage />);

      // Should show game interface
      expect(screen.getByText(/signplay interactive game/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /start game/i })).toBeInTheDocument();

      // 6. Start game session
      const startButton = screen.getByRole('button', { name: /start game/i });
      
      await act(async () => {
        fireEvent.click(startButton);
      });

      // Verify session creation
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalledWith('/api/sessions/create',
          expect.objectContaining({
            method: 'POST'
          })
        );
      });
    });

    test('should handle gesture capture errors gracefully', async () => {
      // Mock API failure
      fetchWithAuth.mockRejectedValue(new Error('Network error'));

      render(<GestureCaptureModule />);

      // Try to save gesture with API failure
      const labelInput = screen.getByPlaceholderText(/gesture label/i);
      fireEvent.change(labelInput, { target: { value: 'thumbs_up' } });

      const saveButton = screen.getByRole('button', { name: /save gesture/i });
      
      await act(async () => {
        fireEvent.click(saveButton);
      });

      // Should show error message
      await waitFor(() => {
        expect(screen.getByText(/error saving gesture/i)).toBeInTheDocument();
      });
    });
  });

  describe('Game Session to Progress Tracking Workflow', () => {
    beforeEach(() => {
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
    });

    test('should complete game session to progress view workflow', async () => {
      // Mock API responses
      fetchWithAuth.mockImplementation((url, options) => {
        if (url === '/api/sessions/create') {
          return Promise.resolve({ session_id: 'session123' });
        }
        if (url === '/api/results/save') {
          return Promise.resolve({ success: true, result_id: 'result123' });
        }
        if (url.includes('/api/sessions/session123') && options?.method === 'PUT') {
          return Promise.resolve({ dexterity_score: 75.5 });
        }
        if (url === '/api/progress') {
          return Promise.resolve({
            sessions: [
              {
                _id: 'session123',
                accuracy: 80,
                reactionTime: 2500,
                steadiness: 70,
                dexterityScore: 75.5,
                createdAt: new Date().toISOString()
              }
            ],
            stats: {
              totalSessions: 1,
              avgAccuracy: 80,
              avgReactionTime: 2500,
              avgDexterityScore: 75.5
            }
          });
        }
        return Promise.resolve({ success: true });
      });

      const { rerender } = render(<GamePage />);

      // 1. Start game session
      const startButton = screen.getByRole('button', { name: /start game/i });
      
      await act(async () => {
        fireEvent.click(startButton);
      });

      // 2. Simulate game session events
      await act(async () => {
        gameSessionManager.emit('sessionCreated', { id: 'session123' });
        gameSessionManager.emit('stateChanged', { state: 'active' });
        gameSessionManager.emit('challengeStarted', {
          id: 'challenge1',
          gesture: { id: 'thumbs_up', name: 'Thumbs Up' },
          prompt: 'Show thumbs up'
        });
      });

      // 3. Complete challenge
      await act(async () => {
        gameSessionManager.emit('challengeCompleted', {
          challenge: { id: 'challenge1' },
          result: {
            isCorrect: true,
            confidence: 0.85,
            responseTime: 2500
          }
        });
      });

      // 4. Complete session
      await act(async () => {
        gameSessionManager.emit('sessionCompleted', {
          session: { id: 'session123' },
          results: [{ isCorrect: true, responseTime: 2500 }],
          metrics: {
            accuracy: 80,
            averageResponseTime: 2500,
            dexterityScore: 75.5
          }
        });
      });

      // Should show completion
      await waitFor(() => {
        expect(screen.getByText(/game completed/i)).toBeInTheDocument();
      });

      // 5. Navigate to progress page
      rerender(<ProgressPage />);

      // Should show progress data
      await waitFor(() => {
        expect(screen.getByText(/progress/i)).toBeInTheDocument();
        expect(screen.getByText(/recent sessions/i)).toBeInTheDocument();
      });

      // Verify progress API was called
      expect(fetchWithAuth).toHaveBeenCalledWith('/api/progress', 
        expect.objectContaining({
          method: 'GET'
        })
      );
    });

    test('should handle multiple game sessions and track improvement', async () => {
      // Mock multiple sessions with improving scores
      fetchWithAuth.mockImplementation((url) => {
        if (url === '/api/progress') {
          return Promise.resolve({
            sessions: [
              {
                _id: 'session3',
                accuracy: 90,
                reactionTime: 2000,
                dexterityScore: 85.0,
                createdAt: new Date().toISOString()
              },
              {
                _id: 'session2',
                accuracy: 85,
                reactionTime: 2200,
                dexterityScore: 80.0,
                createdAt: new Date(Date.now() - 86400000).toISOString()
              },
              {
                _id: 'session1',
                accuracy: 75,
                reactionTime: 2800,
                dexterityScore: 70.0,
                createdAt: new Date(Date.now() - 172800000).toISOString()
              }
            ],
            stats: {
              totalSessions: 3,
              avgAccuracy: 83.33,
              avgReactionTime: 2333,
              avgDexterityScore: 78.33
            },
            trends: {
              accuracyTrend: 'improving',
              speedTrend: 'improving',
              dexterityTrend: 'improving'
            }
          });
        }
        return Promise.resolve({ success: true });
      });

      render(<ProgressPage />);

      // Should show improvement trends
      await waitFor(() => {
        expect(screen.getByText(/progress/i)).toBeInTheDocument();
        expect(screen.getByText(/3/)).toBeInTheDocument(); // Total sessions
      });

      // Should show trend indicators
      await waitFor(() => {
        // Look for any indication of improvement or trends
        const progressElements = screen.getAllByText(/session/i);
        expect(progressElements.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Settings and Profile Management Workflow', () => {
    beforeEach(() => {
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
    });

    test('should complete profile update workflow', async () => {
      // Mock successful profile update
      mockAuthContext.updateProfile.mockResolvedValue({
        success: true,
        message: 'Profile updated successfully'
      });

      render(<SettingsPage />);

      // Should show current profile info
      expect(screen.getByDisplayValue('testuser')).toBeInTheDocument();
      expect(screen.getByDisplayValue('test@example.com')).toBeInTheDocument();

      // Update username
      const usernameInput = screen.getByDisplayValue('testuser');
      fireEvent.change(usernameInput, { target: { value: 'updateduser' } });

      // Save changes
      const saveButton = screen.getByRole('button', { name: /save changes/i });
      
      await act(async () => {
        fireEvent.click(saveButton);
      });

      // Verify update was called
      expect(mockAuthContext.updateProfile).toHaveBeenCalledWith({
        username: 'updateduser',
        email: 'test@example.com'
      });

      // Should show success message
      await waitFor(() => {
        expect(screen.getByText(/profile updated/i)).toBeInTheDocument();
      });
    });

    test('should complete account deletion workflow', async () => {
      // Mock successful account deletion
      mockAuthContext.deleteAccount.mockResolvedValue({
        success: true,
        message: 'Account deleted successfully'
      });

      render(<SettingsPage />);

      // Find and click delete account button
      const deleteButton = screen.getByRole('button', { name: /delete account/i });
      
      await act(async () => {
        fireEvent.click(deleteButton);
      });

      // Should show confirmation dialog
      await waitFor(() => {
        expect(screen.getByText(/confirm deletion/i)).toBeInTheDocument();
      });

      // Confirm deletion
      const confirmButton = screen.getByRole('button', { name: /confirm/i });
      
      await act(async () => {
        fireEvent.click(confirmButton);
      });

      // Verify deletion was called
      expect(mockAuthContext.deleteAccount).toHaveBeenCalled();
    });
  });

  describe('Cross-Component Data Flow', () => {
    beforeEach(() => {
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
    });

    test('should maintain data consistency across components', async () => {
      // Mock consistent API responses
      const mockSessionData = {
        _id: 'session123',
        accuracy: 85,
        reactionTime: 2200,
        steadiness: 75,
        dexterityScore: 80.0,
        createdAt: new Date().toISOString()
      };

      fetchWithAuth.mockImplementation((url) => {
        if (url === '/api/progress') {
          return Promise.resolve({
            sessions: [mockSessionData],
            stats: {
              totalSessions: 1,
              avgAccuracy: 85,
              avgReactionTime: 2200,
              avgDexterityScore: 80.0
            }
          });
        }
        return Promise.resolve({ success: true });
      });

      const { rerender } = render(<DashboardPage />);

      // Should show consistent user data
      await waitFor(() => {
        expect(screen.getByText(/testuser/i)).toBeInTheDocument();
      });

      // Navigate to progress page
      rerender(<ProgressPage />);

      // Should show same session data
      await waitFor(() => {
        expect(screen.getByText(/progress/i)).toBeInTheDocument();
      });

      // Navigate to settings
      rerender(<SettingsPage />);

      // Should show same user profile
      expect(screen.getByDisplayValue('testuser')).toBeInTheDocument();
      expect(screen.getByDisplayValue('test@example.com')).toBeInTheDocument();
    });

    test('should handle logout workflow across all components', async () => {
      mockAuthContext.logout.mockImplementation(() => {
        mockAuthContext.user = null;
      });

      const { rerender } = render(<DashboardPage />);

      // Should show dashboard initially
      expect(screen.getByText(/welcome back/i)).toBeInTheDocument();

      // Trigger logout
      await act(async () => {
        mockAuthContext.logout();
      });

      // Simulate redirect to login page
      rerender(<LoginPage />);

      // Should show login page
      expect(screen.getByText(/sign in/i)).toBeInTheDocument();
      expect(screen.queryByText(/welcome back/i)).not.toBeInTheDocument();
    });
  });

  describe('Error Recovery Workflows', () => {
    beforeEach(() => {
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
    });

    test('should recover from network errors gracefully', async () => {
      // Mock network failure followed by recovery
      let callCount = 0;
      fetchWithAuth.mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject(new Error('Network error'));
        }
        return Promise.resolve({
          sessions: [],
          stats: { totalSessions: 0 }
        });
      });

      render(<ProgressPage />);

      // Should show error initially
      await waitFor(() => {
        expect(screen.getByText(/error loading/i)).toBeInTheDocument();
      });

      // Retry should work
      const retryButton = screen.getByRole('button', { name: /retry/i });
      
      await act(async () => {
        fireEvent.click(retryButton);
      });

      // Should show success after retry
      await waitFor(() => {
        expect(screen.getByText(/progress/i)).toBeInTheDocument();
        expect(screen.queryByText(/error loading/i)).not.toBeInTheDocument();
      });
    });

    test('should handle session timeout and re-authentication', async () => {
      // Mock token expiration
      fetchWithAuth.mockRejectedValue({
        status: 401,
        message: 'Token expired'
      });

      render(<GamePage />);

      // Try to start game with expired token
      const startButton = screen.getByRole('button', { name: /start game/i });
      
      await act(async () => {
        fireEvent.click(startButton);
      });

      // Should show authentication error
      await waitFor(() => {
        expect(screen.getByText(/authentication required/i)).toBeInTheDocument();
      });
    });
  });
});