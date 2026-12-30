export function apiErrorMessage(error, fallback) {
  const detail = error.response?.data?.detail;
  if (detail) return detail;
  if (!error.response) {
    return "Can’t reach the backend. Check the Render service and VITE_API_URL in Vercel.";
  }
  if (error.response.status >= 500) {
    return "The backend returned a server error. Check the Render service logs.";
  }
  return fallback;
}
