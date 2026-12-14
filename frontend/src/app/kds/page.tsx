"use client";

import { useEffect, useState, useCallback } from "react";
import { ChefHat, Clock, Wifi, WifiOff, ArrowRight, CheckCircle2 } from "lucide-react";
import { api } from "@/services/api";
import { useBranchStore } from "@/stores/branchStore";
import { useRealtimeEvents } from "@/hooks/useRealtimeEvents";

interface OrderItem {
  id: string;
  product_name_snapshot: string;
  quantity: number;
  notes: string | null;
}

interface Order {
  id: string;
  branch_id: string;
  order_number: string;
  order_type: string;
  status: string;
  notes: string | null;
  created_at: string;
  items: OrderItem[];
}

export default function KitchenKdsPage() {
  const { branches, fetchBranches } = useBranchStore();
  const [branchId, setBranchId] = useState<string>("");
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  useEffect(() => {
    if (branches.length > 0 && !branchId) {
      setBranchId(branches[0].id);
    }
  }, [branches, branchId]);

  const loadKitchenOrders = useCallback(async () => {
    if (!branchId) return;
    const { data } = await api.get<Order[]>(`/kitchen/orders?branch_id=${branchId}`);
    setOrders(data);
  }, [branchId]);

  const { connected } = useRealtimeEvents(branchId, loadKitchenOrders);

  useEffect(() => {
    loadKitchenOrders();
  }, [loadKitchenOrders]);

  const advanceStatus = async (orderId: string, nextStatus: string) => {
    await api.patch(`/kitchen/orders/${orderId}/status`, { status: nextStatus });
    await loadKitchenOrders();
  };

  const columns = [
    { key: "pending", title: "PENDIENTES", headerBg: "bg-amber-500", next: "preparing", btnLabel: "Iniciar preparación" },
    { key: "preparing", title: "EN PREPARACIÓN", headerBg: "bg-blue-600", next: "ready", btnLabel: "Marcar Listo" },
    { key: "ready", title: "LISTOS PARA ENTREGAR", headerBg: "bg-emerald-600", next: "delivered", btnLabel: "Entregado" },
  ];

  return (
    <div className="min-h-screen bg-[#111315] text-white flex flex-col">
      <header className="h-16 bg-[#1a1d21] border-b border-white/10 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ChefHat className="w-7 h-7 text-emerald-400" />
          <span className="text-xl font-bold tracking-wide">NEXORA KDS</span>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="ml-4 bg-[#262b31] text-sm text-white px-3 py-1.5 rounded-lg border border-white/10"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 text-sm">
          {connected ? (
            <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
              <Wifi className="w-4 h-4" /> En vivo (WebSocket)
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-amber-400 font-medium">
              <WifiOff className="w-4 h-4" /> Reconectando...
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {columns.map((col) => {
          const colOrders = orders.filter((o) => o.status === col.key);
          return (
            <section key={col.key} className="bg-[#1a1d21] rounded-2xl border border-white/10 flex flex-col">
              <div className={`${col.headerBg} px-5 py-3 rounded-t-2xl flex items-center justify-between`}>
                <h2 className="font-bold tracking-wide text-sm">{col.title}</h2>
                <span className="bg-black/25 px-2.5 py-0.5 rounded-full text-xs font-bold">
                  {colOrders.length}
                </span>
              </div>

              <div className="p-4 space-y-4 flex-1 overflow-y-auto">
                {colOrders.length === 0 ? (
                  <p className="text-center text-slate-500 text-sm py-8">Sin pedidos</p>
                ) : (
                  colOrders.map((order) => (
                    <div
                      key={order.id}
                      className="bg-white text-slate-900 rounded-xl p-4 shadow-lg space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <div>
                          <span className="font-extrabold text-lg">{order.order_number}</span>
                          <span className="ml-2 text-xs uppercase px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-600">
                            {order.order_type}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(order.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      <ul className="space-y-1.5">
                        {order.items.map((item) => (
                          <li key={item.id} className="text-sm font-semibold flex justify-between">
                            <span>
                              {item.quantity}x {item.product_name_snapshot}
                            </span>
                          </li>
                        ))}
                      </ul>

                      {order.notes && (
                        <p className="text-xs bg-amber-50 border border-amber-200 text-amber-900 p-2 rounded-lg">
                          Nota: {order.notes}
                        </p>
                      )}

                      <button
                        onClick={() => advanceStatus(order.id, col.next)}
                        className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
                      >
                        {col.key === "ready" ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <ArrowRight className="w-4 h-4" />
                        )}
                        {col.btnLabel}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}