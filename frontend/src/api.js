import axios from "axios";

const api = axios.create({
  // Keep local development working even when frontend/.env has not been created.
  // VITE_API_URL still takes precedence for deployed environments.
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000",
});

api.interceptors.request.use((config) => {

  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;

});

export default api;
