import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("nexora_access_token");
    const orgId = localStorage.getItem("nexora_org_id");
    const branchId = localStorage.getItem("nexora_branch_id");

    if (token) config.headers.Authorization = `Bearer ${token}`;
    if (orgId) config.headers["X-Organization-ID"] = orgId;
    if (branchId && branchId !== "all") config.headers["X-Branch-ID"] = branchId;
  }
  return config;
});

let refreshPromise: Promise<string> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/auth/login") &&
      !originalRequest.url?.includes("/auth/refresh")
    ) {
      originalRequest._retry = true;

      if (typeof window !== "undefined") {
        const refreshToken = localStorage.getItem("nexora_refresh_token");

        if (refreshToken) {
          try {
            if (!refreshPromise) {
              refreshPromise = axios
                .post(`${API_URL}/auth/refresh`, {
                  refresh_token: refreshToken,
                })
                .then((res) => {
                  const { access_token, refresh_token } = res.data;
                  localStorage.setItem("nexora_access_token", access_token);
                  localStorage.setItem("nexora_refresh_token", refresh_token);
                  return access_token as string;
                })
                .finally(() => {
                  refreshPromise = null;
                });
            }

            const newAccessToken = await refreshPromise;
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            return api(originalRequest);
          } catch {
            localStorage.removeItem("nexora_access_token");
            localStorage.removeItem("nexora_refresh_token");
            window.location.href = "/login";
            return new Promise(() => {});
          }
        } else {
          window.location.href = "/login";
          return new Promise(() => {});
        }
      }
    }

    return Promise.reject(error);
  }
);