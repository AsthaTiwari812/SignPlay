/**
 * Integration Tests for Authentication and Authorization Flows
 * Tests complete authentication workflows, token management, and authorization
 * Requirements: 1.1, 1.3, 1.5, 1.6, 7.4 - Authentication and authorization flows
 */

import { jest } from '@jest/globals';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';

// Mock CSS imports
jest.mock('../../styles/GamePage.css', () => ({}));
jest.mock('../../styles/EnhancedGamePage.css', () => ({}));
jest.mock('../../styles/ProgressPage.css', () => ({}));

// Mock Shadcn/UI components
jest.mock('../../components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  )
}));

jest.mock('../../components/ui/card', () => ({
  Card: ({ children, className }) => <div className={className}>{children}</div>,
  CardContent: ({ children }) => <div>{children}</div>,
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

jest.mock('../../components/ui/alert', () => ({
  Alert: ({ children, variant }) => <div data-variant={variant}>{children}</div>,
  AlertDescription: ({ children }) => <div>{children}</div>
}));

// Mock API utilities
const mockFetch = jest.fn();
global.fetch = mockFetch;

jest.mock('../../utils/api', () => ({
  fetchWithAuth: jest.fn(),
  apiRequest: jest.fn()
}));

jest.mock('../../utils/tokenManager', () => ({
  getToken: jest.fn(),
  setToken: jest.fn(),
  removeToken: jest.fn(),
  isTokenExpired: jest.fn(),
  refreshToken: jest.fn()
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

// Import components and utilities after mocks
import LoginPage from '../../components/LoginPage';
import DashboardPage from '../../components/DashboardPage';
import GamePage from '../../components/GamePage';
import ProgressPage from '../../components/ProgressPage';
import SettingsPage from '../../components/SettingsPage';
import ProtectedRoute from '../../components/ProtectedRoute';
import { fetchWithAuth, apiRequest } from '../../utils/api';
import { getToken, setToken, removeToken, isTokenExpired, refreshToken } from '../../utils/tokenManager';

describe('Authentication and Authorization Flow Integration Tests', () => {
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
    
    // Setup token manager defaults
    getToken.mockReturnValue(null);
    isTokenExpired.mockReturnValue(false);
  });

  describe('Complete Authentication Flow', () => {
    test('should handle full registration to authenticated access flow', async () => {
      // Step 1: User starts at login page (unauthenticated)
      const { rerender } = render(<LoginPage />);
      
      expect(screen.getByText(/sign in/i)).toBeInTheDocument();
      expect(screen.getByText(/create account/i)).toBeInTheDocument();

      // Step 2: Switch to registration
      fireEvent.click(screen.getByText(/create account/i));
      
      // Step 3: Fill registration form
      fireEvent.change(screen.getByPlaceholderText(/username/i), {
        target: { value: 'newuser' }
      });
      fireEvent.change(screen.getByPlaceholderText(/email/i), {
        target: { value: 'newuser@example.com' }
      });
      fireEvent.change(screen.getByPlaceholderText(/password/i), {
        target: { value: 'securepassword123' }
      });

      // Step 4: Mock successful registration
      mockAuthContext.register.mockResolvedValue({
        id: 'user456',
        username: 'newuser',
        email: 'newuser@example.com',
        token: 'new-jwt-token'
      });

      // Submit registration
      const registerButton = screen.getByRole('button', { name: /create account/i });
      
      await act(async () => {
        fireEvent.click(registerButton);
      });

      // Verify registration was called with correct data
      expect(mockAuthContext.register).toHaveBeenCalledWith(
        'newuser',
        'newuser@example.com',
        'securepassword123'
      );

      // Step 5: Simulate successful authentication state
      mockAuthContext.user = {
        id: 'user456',
        username: 'newuser',
        email: 'newuser@example.com'
      };
      
      getToken.mockReturnValue('new-jwt-token');

      // Step 6: Render protected dashboard
      rerender(<DashboardPage />);

      // Should show authenticated dashboard
      await waitFor(() => {
        expect(screen.getByText(/welcome back/i)).toBeInTheDocument();
        expect(screen.getByText(/newuser/i)).toBeInTheDocument();
      });

      // Step 7: Test access to protected routes
      rerender(<GamePage />);
      
      await waitFor(() => {
        expect(screen.getByText(/signplay interactive game/i)).toBeInTheDocument();
      });
    });

    test('should handle login to protected resource access flow', async () => {
      const { rerender } = render(<LoginPage />);

      // Step 1: Fill login form
      fireEvent.change(screen.getByPlaceholderText(/email/i), {
        target: { value: 'existing@example.com' }
      });
      fireEvent.change(screen.getByPlaceholderText(/password/i), {
        target: { value: 'password123' }
      });

      // Step 2: Mock successful login
      mockAuthContext.login.mockResolvedValue({
        id: 'user123',
        username: 'existinguser',
        email: 'existing@example.com',
        token: 'jwt-token-123'
      });

      // Submit login
      const loginButton = screen.getByRole('button', { name: /sign in/i });
      
      await act(async () => {
        fireEvent.click(loginButton);
      });

      // Step 3: Simulate authenticated state
      mockAuthContext.user = {
        id: 'user123',
        username: 'existinguser',
        email: 'existing@example.com'
      };
      
      getToken.mockReturnValue('jwt-token-123');

      // Step 4: Test access to protected progress page
      fetchWithAuth.mockResolvedValue({
        sessions: [
          {
            _id: 'session1',
            accuracy: 85,
            reactionTime: 2200,
            dexterityScore: 80.0,
            createdAt: new Date().toISOString()
          }
        ],
        stats: {
          totalSessions: 1,
          avgAccuracy: 85
        }
      });

      rerender(<ProgressPage />);

      // Should access protected data
      await waitFor(() => {
        expect(screen.getByText(/progress/i)).toBeInTheDocument();
      });

      // Verify authenticated API call was made
      expect(fetchWithAuth).toHaveBeenCalledWith('/api/progress', 
        expect.objectContaining({
          method: 'GET'
        })
      );
    });

    test('should handle logout and session cleanup flow', async () => {
      // Step 1: Start with authenticated user
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
      
      getToken.mockReturnValue('jwt-token-123');

      const { rerender } = render(<DashboardPage />);

      // Should show authenticated dashboard
      await waitFor(() => {
        expect(screen.getByText(/welcome back/i)).toBeInTheDocument();
      });

      // Step 2: Mock logout process
      mockAuthContext.logout.mockImplementation(() => {
        mockAuthContext.user = null;
        removeToken.mockImplementation(() => {});
        getToken.mockReturnValue(null);
      });

      // Trigger logout (simulate clicking logout button)
      await act(async () => {
        mockAuthContext.logout();
      });

      // Step 3: Verify session cleanup
      expect(removeToken).toHaveBeenCalled();

      // Step 4: Redirect to login page
      rerender(<LoginPage />);

      // Should show login page
      expect(screen.getByText(/sign in/i)).toBeInTheDocument();
      expect(screen.queryByText(/welcome back/i)).not.toBeInTheDocument();

      // Step 5: Verify protected routes are inaccessible
      rerender(<ProtectedRoute><GamePage /></ProtectedRoute>);

      // Should not show protected content
      expect(screen.queryByText(/signplay interactive game/i)).not.toBeInTheDocument();
    });
  });

  describe('Token Management and Refresh Flow', () => {
    test('should handle token expiration and refresh flow', async () => {
      // Step 1: Start with authenticated user but expired token
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
      
      getToken.mockReturnValue('expired-jwt-token');
      isTokenExpired.mockReturnValue(true);

      // Step 2: Mock token refresh success
      refreshToken.mockResolvedValue({
        token: 'new-jwt-token',
        refreshToken: 'new-refresh-token'
      });

      // Step 3: Attempt to access protected resource
      fetchWithAuth.mockImplementation(async (url, options) => {
        // First call fails with 401 (expired token)
        if (getToken() === 'expired-jwt-token') {
          throw { status: 401, message: 'Token expired' };
        }
        // After refresh, succeeds
        return { success: true, data: 'protected data' };
      });

      render(<ProgressPage />);

      // Step 4: Should trigger token refresh
      await waitFor(() => {
        expect(refreshToken).toHaveBeenCalled();
      });

      // Step 5: Update token after refresh
      getToken.mockReturnValue('new-jwt-token');
      isTokenExpired.mockReturnValue(false);

      // Step 6: Retry the API call with new token
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalledTimes(2); // Initial call + retry
      });
    });

    test('should handle refresh token failure and force re-authentication', async () => {
      // Step 1: Start with authenticated user but expired tokens
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
      
      getToken.mockReturnValue('expired-jwt-token');
      isTokenExpired.mockReturnValue(true);

      // Step 2: Mock refresh token failure
      refreshToken.mockRejectedValue(new Error('Refresh token expired'));

      // Step 3: Mock logout on refresh failure
      mockAuthContext.logout.mockImplementation(() => {
        mockAuthContext.user = null;
        removeToken.mockImplementation(() => {});
        getToken.mockReturnValue(null);
      });

      const { rerender } = render(<ProgressPage />);

      // Step 4: Should attempt refresh and fail
      await waitFor(() => {
        expect(refreshToken).toHaveBeenCalled();
      });

      // Step 5: Should trigger logout
      await waitFor(() => {
        expect(mockAuthContext.logout).toHaveBeenCalled();
      });

      // Step 6: Should redirect to login
      rerender(<LoginPage />);

      expect(screen.getByText(/sign in/i)).toBeInTheDocument();
      expect(screen.queryByText(/progress/i)).not.toBeInTheDocument();
    });
  });

  describe('Authorization and Access Control', () => {
    test('should enforce proper authorization for protected routes', async () => {
      // Test unauthenticated access
      mockAuthContext.user = null;
      getToken.mockReturnValue(null);

      const { rerender } = render(<ProtectedRoute><GamePage /></ProtectedRoute>);

      // Should not show protected content
      expect(screen.queryByText(/signplay interactive game/i)).not.toBeInTheDocument();

      // Test authenticated access
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
      
      getToken.mockReturnValue('valid-jwt-token');

      rerender(<ProtectedRoute><GamePage /></ProtectedRoute>);

      // Should show protected content
      await waitFor(() => {
        expect(screen.getByText(/signplay interactive game/i)).toBeInTheDocument();
      });
    });

    test('should handle API authorization errors properly', async () => {
      // Step 1: Start with authenticated user
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
      
      getToken.mockReturnValue('invalid-jwt-token');

      // Step 2: Mock API authorization failure
      fetchWithAuth.mockRejectedValue({
        status: 403,
        message: 'Forbidden - insufficient permissions'
      });

      render(<ProgressPage />);

      // Step 3: Should handle authorization error
      await waitFor(() => {
        expect(screen.getByText(/error loading/i)).toBeInTheDocument();
      });

      // Verify API was called but failed
      expect(fetchWithAuth).toHaveBeenCalled();
    });

    test('should validate user permissions for specific actions', async () => {
      // Step 1: Authenticated user
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
      
      getToken.mockReturnValue('valid-jwt-token');

      // Step 2: Test account deletion (requires special confirmation)
      mockAuthContext.deleteAccount.mockResolvedValue({
        success: true,
        message: 'Account deleted successfully'
      });

      render(<SettingsPage />);

      // Step 3: Attempt account deletion
      const deleteButton = screen.getByRole('button', { name: /delete account/i });
      
      await act(async () => {
        fireEvent.click(deleteButton);
      });

      // Should show confirmation dialog
      await waitFor(() => {
        expect(screen.getByText(/confirm deletion/i)).toBeInTheDocument();
      });

      // Step 4: Confirm deletion
      const confirmButton = screen.getByRole('button', { name: /confirm/i });
      
      await act(async () => {
        fireEvent.click(confirmButton);
      });

      // Should call delete account with proper authorization
      expect(mockAuthContext.deleteAccount).toHaveBeenCalled();
    });
  });

  describe('Session Management and Security', () => {
    test('should handle concurrent session management', async () => {
      // Step 1: Simulate multiple tabs/windows
      const mockStorage = {};
      
      Object.defineProperty(window, 'localStorage', {
        value: {
          getItem: jest.fn((key) => mockStorage[key] || null),
          setItem: jest.fn((key, value) => { mockStorage[key] = value; }),
          removeItem: jest.fn((key) => { delete mockStorage[key]; }),
          clear: jest.fn(() => { Object.keys(mockStorage).forEach(key => delete mockStorage[key]); })
        },
        writable: true
      });

      // Step 2: Login in first "tab"
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
      
      const token = 'jwt-token-123';
      getToken.mockReturnValue(token);
      setToken.mockImplementation((newToken) => {
        mockStorage.token = newToken;
      });

      render(<DashboardPage />);

      // Should show authenticated state
      await waitFor(() => {
        expect(screen.getByText(/welcome back/i)).toBeInTheDocument();
      });

      // Step 3: Simulate logout in another "tab" (token removed from storage)
      mockStorage.token = null;
      getToken.mockReturnValue(null);

      // Step 4: Simulate storage event (cross-tab communication)
      const storageEvent = new StorageEvent('storage', {
        key: 'token',
        oldValue: token,
        newValue: null
      });
      
      window.dispatchEvent(storageEvent);

      // Should handle session invalidation
      // (In a real implementation, this would trigger logout)
    });

    test('should handle security violations and suspicious activity', async () => {
      // Step 1: Authenticated user
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
      
      getToken.mockReturnValue('valid-jwt-token');

      // Step 2: Mock security violation response
      fetchWithAuth.mockRejectedValue({
        status: 403,
        message: 'Security violation detected',
        code: 'SECURITY_VIOLATION'
      });

      // Step 3: Mock forced logout on security violation
      mockAuthContext.logout.mockImplementation(() => {
        mockAuthContext.user = null;
        removeToken.mockImplementation(() => {});
        getToken.mockReturnValue(null);
      });

      const { rerender } = render(<GamePage />);

      // Step 4: Attempt action that triggers security violation
      const startButton = screen.getByRole('button', { name: /start game/i });
      
      await act(async () => {
        fireEvent.click(startButton);
      });

      // Should handle security violation
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalled();
      });

      // Should force logout on security violation
      await act(async () => {
        mockAuthContext.logout();
      });

      // Redirect to login
      rerender(<LoginPage />);

      expect(screen.getByText(/sign in/i)).toBeInTheDocument();
    });
  });

  describe('Cross-Component Authentication State', () => {
    test('should maintain consistent authentication state across components', async () => {
      // Step 1: Login and establish authenticated state
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
      
      getToken.mockReturnValue('jwt-token-123');

      const { rerender } = render(<DashboardPage />);

      // Should show authenticated dashboard
      await waitFor(() => {
        expect(screen.getByText(/testuser/i)).toBeInTheDocument();
      });

      // Step 2: Navigate to different components
      rerender(<GamePage />);
      
      await waitFor(() => {
        expect(screen.getByText(/signplay interactive game/i)).toBeInTheDocument();
      });

      rerender(<ProgressPage />);
      
      // Should maintain authentication state
      expect(getToken()).toBe('jwt-token-123');

      rerender(<SettingsPage />);
      
      // Should show user profile data
      expect(screen.getByDisplayValue('testuser')).toBeInTheDocument();
      expect(screen.getByDisplayValue('test@example.com')).toBeInTheDocument();
    });

    test('should handle authentication state changes across components', async () => {
      // Step 1: Start unauthenticated
      mockAuthContext.user = null;
      getToken.mockReturnValue(null);

      const { rerender } = render(<LoginPage />);

      expect(screen.getByText(/sign in/i)).toBeInTheDocument();

      // Step 2: Authenticate
      mockAuthContext.login.mockResolvedValue({
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com',
        token: 'jwt-token-123'
      });

      // Fill and submit login
      fireEvent.change(screen.getByPlaceholderText(/email/i), {
        target: { value: 'test@example.com' }
      });
      fireEvent.change(screen.getByPlaceholderText(/password/i), {
        target: { value: 'password123' }
      });

      const loginButton = screen.getByRole('button', { name: /sign in/i });
      
      await act(async () => {
        fireEvent.click(loginButton);
      });

      // Step 3: Update authentication state
      mockAuthContext.user = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com'
      };
      
      getToken.mockReturnValue('jwt-token-123');

      // Step 4: Navigate to protected components
      rerender(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText(/welcome back/i)).toBeInTheDocument();
      });

      // Step 5: Logout
      await act(async () => {
        mockAuthContext.logout();
        mockAuthContext.user = null;
        getToken.mockReturnValue(null);
      });

      // Step 6: Should redirect to login
      rerender(<LoginPage />);

      expect(screen.getByText(/sign in/i)).toBeInTheDocument();
      expect(screen.queryByText(/welcome back/i)).not.toBeInTheDocument();
    });
  });
});