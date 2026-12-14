"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  UtensilsCrossed,
  LayoutDashboard,
  Store,
  ClipboardList,
  BookOpen,
  CalendarDays,
  Users,
  BarChart3,
  LogOut,
  Bell,
  MapPin,
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { useBranchStore } from "@/stores/branchStore";

const menuItems = [
  { label: "Resumen", href: "/admin", icon: LayoutDashboard },
  { label: "Sucursales", href: "/admin/branches", icon: Store },
  { label: "Pedidos", href: "/admin/orders", icon: ClipboardList },
  { label: "Menú digital", href: "/admin/menu", icon: BookOpen },
  { label: "Mesas y reservas", href: "/admin/tables", icon: CalendarDays },
  { label: "Empleados", href: "/admin/users", icon: Users },
  { label: "Reportes", href: "/admin/reports", icon: BarChart3 },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, fetchMe, logout } = useAuthStore();
  const { branches, selectedBranchId, fetchBranches, setSelectedBranchId } = useBranchStore();

  useEffect(() => {
    const token = localStorage.getItem("nexora_access_token");
    if (!token) {
      router.push("/login");
    } else {
      if (!user) fetchMe();
      fetchBranches();
    }
  }, [user, fetchMe, fetchBranches, router]);

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  return (
    <div className="min-h-screen flex bg-[#f4f7f5]">
      <aside className="w-64 bg-[#10261f] text-slate-200 flex flex-col justify-between shrink-0">
        <div>
          <div className="h-16 flex items-center gap-3 px-6 border-b border-white/10">
            <UtensilsCrossed className="w-6 h-6 text-emerald-400 shrink-0" />
            <span className="text-lg font-bold tracking-wide text-white truncate">
              LA ALQUIMISTA
            </span>
          </div>

          <nav className="p-4 space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition ${
                    active
                      ? "bg-[#e7f1ec] text-[#10261f] font-semibold"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-red-300 hover:bg-red-500/10 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between">
          <div className="flex items-center gap-2 bg-slate-100 px-3.5 py-2 rounded-xl text-sm text-slate-700 font-medium">
            <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer pr-2"
            >
              <option value="all">Todas las sucursales</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-5">
            <button className="relative p-2 text-slate-500 hover:text-slate-800">
              <Bell className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#143329] text-white flex items-center justify-center font-semibold text-sm">
                {user ? `${user.first_name[0]}${user.last_name[0]}` : "AD"}
              </div>
              <div className="text-sm leading-tight">
                <p className="font-semibold text-slate-800">
                  {user ? `${user.first_name} ${user.last_name}` : "Cargando..."}
                </p>
                <p className="text-xs text-slate-500">{user?.email || ""}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-8 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}