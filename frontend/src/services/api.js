
import axios from "axios";

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || "http://127.0.0.1:5002"}/api`,
  timeout: 20000,
});

export default api;

export async function validateOrganizationReapplication(token) {
  const response = await api.get(
    `/organization-documents/reapply/${encodeURIComponent(token)}`
  );

  return response.data;
}

export async function submitOrganizationReapplication(token, formData) {
  const response = await api.post(
    `/organization-documents/reapply/${encodeURIComponent(token)}`,
    formData
  );

  return response.data;
}