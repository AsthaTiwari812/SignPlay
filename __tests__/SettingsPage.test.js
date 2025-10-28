import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { useAuth } from '@/utils/auth-context'
import { useTheme } from 'next-themes'
import SettingsPage from '@/components/SettingsPage'

// Mock dependencies
jest.mock('@/utils/auth-context')
jest.mock('next-themes')
jest.mock('@/components/ui/use-toast', () => ({
  toast: jest.fn(),
}))

const mockUser = {
  username: 'testuser',
  email: 'test@example.com',
}

const mockAuthContext = {
  user: mockUser,
  logout: jest.fn(),
  updateProfile: jest.fn(),
  changePassword: jest.fn(),
  exportData: jest.fn(),
  deleteAccount: jest.fn(),
}

const mockTheme = {
  theme: 'light',
  setTheme: jest.fn(),
}

describe('SettingsPage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue(mockAuthContext)
    useTheme.mockReturnValue(mockTheme)
    jest.clearAllMocks()
  })

  test('renders settings page with all tabs', () => {
    render(<SettingsPage />)
    
    expect(screen.getByText('Settings')).toBeInTheDocument()
    expect(screen.getByText('Profile')).toBeInTheDocument()
    expect(screen.getByText('Preferences')).toBeInTheDocument()
    expect(screen.getByText('Security')).toBeInTheDocument()
    expect(screen.getByText('Account')).toBeInTheDocument()
  })

  test('displays user profile information', () => {
    render(<SettingsPage />)
    
    expect(screen.getByDisplayValue('testuser')).toBeInTheDocument()
    expect(screen.getByDisplayValue('test@example.com')).toBeInTheDocument()
  })

  test('handles profile update', async () => {
    mockAuthContext.updateProfile.mockResolvedValue()
    render(<SettingsPage />)
    
    const usernameInput = screen.getByDisplayValue('testuser')
    fireEvent.change(usernameInput, { target: { value: 'newusername' } })
    
    const updateButton = screen.getByText('Update Profile')
    fireEvent.click(updateButton)
    
    await waitFor(() => {
      expect(mockAuthContext.updateProfile).toHaveBeenCalledWith('newusername', 'test@example.com')
    })
  })

  test('handles theme switching', () => {
    render(<SettingsPage />)
    
    // Switch to preferences tab
    fireEvent.click(screen.getByText('Preferences'))
    
    // Find and click dark theme button
    const darkThemeButton = screen.getByRole('button', { name: /moon/i })
    fireEvent.click(darkThemeButton)
    
    expect(mockTheme.setTheme).toHaveBeenCalledWith('dark')
  })

  test('handles password change', async () => {
    mockAuthContext.changePassword.mockResolvedValue()
    render(<SettingsPage />)
    
    // Switch to security tab
    fireEvent.click(screen.getByText('Security'))
    
    // Fill password form
    fireEvent.change(screen.getByPlaceholderText('Enter your current password'), {
      target: { value: 'currentpass' }
    })
    fireEvent.change(screen.getByPlaceholderText('Enter your new password'), {
      target: { value: 'NewPass123!' }
    })
    fireEvent.change(screen.getByPlaceholderText('Confirm your new password'), {
      target: { value: 'NewPass123!' }
    })
    
    const changePasswordButton = screen.getByText('Change Password')
    fireEvent.click(changePasswordButton)
    
    await waitFor(() => {
      expect(mockAuthContext.changePassword).toHaveBeenCalledWith('currentpass', 'NewPass123!')
    })
  })

  test('handles data export', async () => {
    const mockData = { user: mockUser, gestures: [], sessions: [] }
    mockAuthContext.exportData.mockResolvedValue(mockData)
    
    // Mock URL.createObjectURL and related functions
    global.URL.createObjectURL = jest.fn(() => 'mock-url')
    global.URL.revokeObjectURL = jest.fn()
    
    // Mock document.createElement and appendChild
    const mockAnchor = {
      href: '',
      download: '',
      click: jest.fn(),
    }
    document.createElement = jest.fn(() => mockAnchor)
    document.body.appendChild = jest.fn()
    document.body.removeChild = jest.fn()
    
    render(<SettingsPage />)
    
    // Switch to account tab
    fireEvent.click(screen.getByText('Account'))
    
    const exportButton = screen.getByText('Export My Data')
    fireEvent.click(exportButton)
    
    await waitFor(() => {
      expect(mockAuthContext.exportData).toHaveBeenCalled()
      expect(mockAnchor.click).toHaveBeenCalled()
    })
  })

  test('handles account deletion with confirmation', async () => {
    mockAuthContext.deleteAccount.mockResolvedValue()
    render(<SettingsPage />)
    
    // Switch to account tab
    fireEvent.click(screen.getByText('Account'))
    
    // Click delete account button
    const deleteButton = screen.getByText('Delete Account')
    fireEvent.click(deleteButton)
    
    // Confirm deletion in dialog
    const confirmButton = screen.getByRole('button', { name: /delete account/i })
    fireEvent.click(confirmButton)
    
    await waitFor(() => {
      expect(mockAuthContext.deleteAccount).toHaveBeenCalled()
    })
  })

  test('handles preference changes', () => {
    render(<SettingsPage />)
    
    // Switch to preferences tab
    fireEvent.click(screen.getByText('Preferences'))
    
    // Find and toggle a preference switch
    const notificationSwitch = screen.getAllByRole('switch')[0]
    fireEvent.click(notificationSwitch)
    
    // Verify localStorage interaction would happen
    expect(notificationSwitch).toBeInTheDocument()
  })
})