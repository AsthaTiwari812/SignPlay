"use client"

import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { authAPI } from "../utils/api"
import "../styles/SettingsPage.css"

function SettingsPage({ user, onLogout }) {
  const [username, setUsername] = useState(user.username)
  const [email, setEmail] = useState(user.email)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const handleUpdateProfile = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    setMessage("")

    try {
      await authAPI.updateProfile(username, email)
      setMessage("Profile updated successfully")
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update profile")
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (window.confirm("Are you sure you want to delete your account? This action cannot be undone.")) {
      setLoading(true)
      try {
        await authAPI.deleteAccount()
        onLogout()
        navigate("/login")
      } catch (err) {
        setError(err.response?.data?.error || "Failed to delete account")
      } finally {
        setLoading(false)
      }
    }
  }

  return (
    <div className="settings-container">
      <div className="header">
        <button className="btn btn-secondary" onClick={() => navigate("/dashboard")}>
          ← Back
        </button>
        <h1>Settings</h1>
      </div>

      <div className="container">
        <div className="settings-card">
          <h2>Profile Settings</h2>

          <form onSubmit={handleUpdateProfile}>
            <div className="form-group">
              <label>Username</label>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>

            <div className="form-group">
              <label>Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>

            {message && <div className="success">{message}</div>}
            {error && <div className="error">{error}</div>}

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Saving..." : "Save Changes"}
            </button>
          </form>
        </div>

        <div className="settings-card danger">
          <h2>Danger Zone</h2>
          <p>Delete your account and all associated data</p>
          <button className="btn btn-danger" onClick={handleDeleteAccount} disabled={loading}>
            Delete Account
          </button>
        </div>
      </div>
    </div>
  )
}

export default SettingsPage
