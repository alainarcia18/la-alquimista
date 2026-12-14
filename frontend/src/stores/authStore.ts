import { create } from "zustand";
import { api } from "@/services/api";

export interface Membership {
  organization_id: string;
  branch_id: string | null;
  role_name: string;
  permissions: string[];
}

export interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  is_superadmin: boolean;
  memberships: Membership[];
}

interface AuthState {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  fetchMe: () => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: false,

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const { data } = await api.post("/auth/login", { email, password });
      localStorage.setItem("nexora_access_token", data.access_token);
      localStorage.setItem("nexora_refresh_token", data.refresh_token);

      const meRes = await api.get<User>("/auth/me");
      const user = meRes.data;
      if (user.memberships.length > 0) {
        localStorage.setItem("nexora_org_id", user.memberships[0].organization_id);
      }
      set({ user, isLoading: false });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  fetchMe: async () => {
    try {
      const { data } = await api.get<User>("/auth/me");
      set({ user: data });
    } catch {
      localStorage.removeItem("nexora_access_token");
      localStorage.removeItem("nexora_refresh_token");
      set({ user: null });
    }
  },

  logout: () => {
    localStorage.removeItem("nexora_access_token");
    localStorage.removeItem("nexora_refresh_token");
    localStorage.removeItem("nexora_org_id");
    localStorage.removeItem("nexora_branch_id");
    set({ user: null });
  },
}));