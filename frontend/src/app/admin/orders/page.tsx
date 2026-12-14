"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, ClipboardList, Send, ExternalLink, Wifi, WifiOff } from "lucide-react";
import Link from "next/link";
import { api } from "@/services/api";
import { useBranchStore } from "@/stores/branchStore";
import { useRealtimeEvents } from "@/hooks/useRealtimeEvents";

interface Product {
  id: string;
  name: string;
  base_price: string;
}

interface OrderItem {
  id: string;
  product_name_snapshot: string;
  quantity: number;
  line_total: string;
  notes: string | null;
}

interface Order {
  id: string;
  branch_id: string;
  order_number: string;
  order_type: string;
  status: string;
  total: string;
  notes: string | null;
  created_at: string;
  items: OrderItem[];
}

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  preparing: "bg-blue-100 text-blue-800",
  ready: "bg-emerald-100 text-emerald-800",
  delivered: "bg-slate-100 text-slate-700",
  cancelled: "bg-red-100 text-red-700",
};

export default function AdminOrdersPage() {
  const { branches, selectedBranchId, fetchBranches } = useBranchStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  const [formBranchId, setFormBranchId] = useState("");
  const [formProductId, setFormProductId] = useState("");
  const [formQty, setFormQty] = useState(1);
  const [formType, setFormType] = useState("dine_in");
  const [formNotes, setFormNotes] = useState("");

  const loadOrders = useCallback(async () => {
    const query =
      selectedBranchId && selectedBranchId !== "all"
        ? `/orders?branch_id=${selectedBranchId}`
        : "/orders";
    const [ordRes, prodRes] = await Promise.all([
      api.get<Order[]>(query),
      api.get<Product[]>("/products"),
    ]);
    setOrders(ordRes.data);
    setProducts(prodRes.data);
    if (prodRes.data.length > 0 && !formProductId) {
      setFormProductId(prodRes.data[0].id);
    }
  }, [selectedBranchId, formProductId]);

  // Escucha eventos en tiempo real (de la sucursal seleccionada o de "all")
  const { connected } = useRealtimeEvents(selectedBranchId || "all", loadOrders);

  useEffect(() => {
    fetchBranches();
    loadOrders();
  }, [fetchBranches, loadOrders]);

  useEffect(() => {
    if (branches.length > 0 && !formBranchId) {
      setFormBranchId(selectedBranchId !== "all" ? selectedBranchId : branches[0].id);
    }
  }, [branches, selectedBranchId, formBranchId]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formBranchId || !formProductId) return;
    await api.post("/orders", {
      branch_id: formBranchId,
      order_type: formType,
      notes: formNotes || null,
      items: [{ product_id: formProductId, quantity: formQty }],
    });
    setFormNotes("");
    setFormQty(1);
    setShowCreate(false);
    await loadOrders();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">Pedidos y Comandas</h1>
            {connected ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                <Wifi className="w-3.5 h-3.5" /> En vivo
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                <WifiOff className="w-3.5 h-3.5" /> Reconectando...
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Todos los pedidos y cambios de cocina aparecen automáticamente sin refrescar.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/kds"
            target="_blank"
            className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition"
          >
            <ExternalLink className="w-4 h-4" />
            Abrir Cocina (KDS)
          </Link>
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="bg-[#143329] hover:bg-[#1c4638] text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo pedido
          </button>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreateOrder}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4"
        >
          <h2 className="font-semibold text-slate-900">Enviar comanda a cocina</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <select
              required
              value={formBranchId}
              onChange={(e) => setFormBranchId(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900 bg-white"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              required
              value={formProductId}
              onChange={(e) => setFormProductId(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900 bg-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (${Number(p.base_price).toFixed(2)})
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={formQty}
              onChange={(e) => setFormQty(parseInt(e.target.value, 10) || 1)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900"
            />
            <select
              value={formType}
              onChange={(e) => setFormType(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900 bg-white"
            >
              <option value="dine_in">En restaurante</option>
              <option value="takeaway">Para llevar</option>
              <option value="delivery">Domicilio</option>
            </select>
          </div>
          <input
            type="text"
            placeholder="Observaciones para cocina (ej. Sin cebolla, término medio)"
            value={formNotes}
            onChange={(e) => setFormNotes(e.target.value)}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900"
          />
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Enviar a cocina
            </button>
          </div>
        </form>
      )}

      {orders.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80">
          <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">No hay pedidos registrados todavía</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Pedido</th>
                <th className="px-6 py-3.5 font-semibold">Modalidad</th>
                <th className="px-6 py-3.5 font-semibold">Productos</th>
                <th className="px-6 py-3.5 font-semibold">Total</th>
                <th className="px-6 py-3.5 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/60">
                  <td className="px-6 py-4 font-bold text-slate-900">{order.order_number}</td>
                  <td className="px-6 py-4 text-slate-600 capitalize">{order.order_type}</td>
                  <td className="px-6 py-4 text-slate-700">
                    {order.items.map((i) => `${i.quantity}x ${i.product_name_snapshot}`).join(", ")}
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-900">
                    ${Number(order.total).toFixed(2)}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        STATUS_BADGE[order.status] || "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}