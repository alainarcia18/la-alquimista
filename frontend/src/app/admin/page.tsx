"use client";

import { useCallback, useEffect, useState } from "react";
import { DollarSign, ShoppingBag, Receipt, CheckCircle2, Wifi } from "lucide-react";
import { api } from "@/services/api";
import { useAuthStore } from "@/stores/authStore";
import { useBranchStore } from "@/stores/branchStore";
import { useRealtimeEvents } from "@/hooks/useRealtimeEvents";

interface Order {
  id: string;
  order_number: string;
  status: string;
  total: string;
  created_at: string;
}

export default function AdminDashboardPage() {
  const { user } = useAuthStore();
  const { selectedBranchId } = useBranchStore();
  const [orders, setOrders] = useState<Order[]>([]);

  const loadStats = useCallback(async () => {
    try {
      const query =
        selectedBranchId && selectedBranchId !== "all"
          ? `/orders?branch_id=${selectedBranchId}`
          : "/orders";
      const { data } = await api.get<Order[]>(query);
      setOrders(data);
    } catch {
      // Silencioso si aún está cargando sesión
    }
  }, [selectedBranchId]);

  const { connected } = useRealtimeEvents(selectedBranchId || "all", loadStats);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const validOrders = orders.filter((o) => o.status !== "cancelled");
  const totalSales = validOrders.reduce((acc, o) => acc + Number(o.total), 0);
  const activeOrders = orders.filter((o) =>
    ["pending", "preparing", "ready"].includes(o.status)
  ).length;
  const completedOrders = orders.filter((o) => o.status === "delivered").length;
  const avgTicket = validOrders.length > 0 ? totalSales / validOrders.length : 0;

  const kpis = [
    { label: "Ventas registradas", value: `$${totalSales.toFixed(2)}`, icon: DollarSign, color: "text-emerald-700 bg-emerald-50" },
    { label: "Pedidos activos", value: String(activeOrders), icon: ShoppingBag, color: "text-blue-700 bg-blue-50" },
    { label: "Ticket promedio", value: `$${avgTicket.toFixed(2)}`, icon: Receipt, color: "text-amber-700 bg-amber-50" },
    { label: "Pedidos entregados", value: String(completedOrders), icon: CheckCircle2, color: "text-purple-700 bg-purple-50" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Resumen general</h1>
          <p className="text-slate-500 text-sm mt-1">
            Bienvenido, {user?.first_name || "Administrador"}. Los indicadores se actualizan automáticamente en vivo.
          </p>
        </div>
        {connected && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
            <Wifi className="w-3.5 h-3.5" /> Tiempo real activo
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex items-start justify-between"
            >
              <div>
                <p className="text-sm font-medium text-slate-500">{kpi.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-2">{kpi.value}</p>
              </div>
              <div className={`p-3 rounded-xl ${kpi.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}