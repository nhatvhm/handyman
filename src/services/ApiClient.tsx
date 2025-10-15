import axios from "axios";
import { toast } from "react-toastify";
import { normalizeError } from "../utils/errorHandler";

const apiClient = axios.create({
  baseURL: process.env.REACT_APP_BACKEND_URL,
  timeout: 10000,
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const appError = normalizeError(error);
    toast.error(appError.message);
    return Promise.reject(appError);
  }
);

export default apiClient;