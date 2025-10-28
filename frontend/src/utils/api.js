import axios from "axios"

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api"

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
})

// Auth endpoints
export const authAPI = {
  register: (username, email, password) => api.post("/auth/register", { username, email, password }),
  login: (email, password) => api.post("/auth/login", { email, password }),
  getProfile: () => api.get("/auth/profile"),
  updateProfile: (username, email) => api.put("/auth/profile", { username, email }),
  deleteAccount: () => api.delete("/auth/account"),
}

// Gesture endpoints
export const gestureAPI = {
  saveSample: (gesture_label, landmarks) => api.post("/gestures/save", { gesture_label, landmarks }),
  getSamples: () => api.get("/gestures"),
  deleteSample: (id) => api.delete(`/gestures/${id}`),
}

// Session endpoints
export const sessionAPI = {
  create: () => api.post("/sessions/create"),
  update: (session_id, metrics) => api.put(`/sessions/${session_id}`, metrics),
}

// Results endpoints
export const resultsAPI = {
  save: (session_id, question, user_answer, correct_answer, response_time) =>
    api.post("/results/save", {
      session_id,
      question,
      user_answer,
      correct_answer,
      response_time,
    }),
}

// Progress endpoints
export const progressAPI = {
  getProgress: () => api.get("/progress"),
}

export default api
