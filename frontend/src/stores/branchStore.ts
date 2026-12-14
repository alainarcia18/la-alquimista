import { create } from "zustand";
import { api } from "@/services/api";

export interface Branch {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  address: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
}

interface BranchState {
  branches: Branch[];
  selectedBranchId: string;
  isLoading: boolean;
  fetchBranches: () => Promise<void>;
  setSelectedBranchId: (id: string) => void;
}

export const useBranchStore = create<BranchState>((set) => ({
  branches: [],
  selectedBranchId:
    typeof window !== "undefined"
      ? localStorage.getItem("nexora_branch_id") || "all"
      : "all",
  isLoading: false,

  fetchBranches: async () => {
    set({ isLoading: true });
    try {
      const { data } = await api.get<Branch[]>("/branches");
      set({ branches: data, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },

  setSelectedBranchId: (id: string) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("nexora_branch_id", id);
    }
    set({ selectedBranchId: id });
  },
}));