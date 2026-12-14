"use client";

import { useEffect, useState, useCallback } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { DollarSign, ShoppingBag, TrendingUp } from "lucide-react";
import { api } from "@/services/api";
import { useBranchStore } from "@/stores/branchStore";

interface OrderItem {
  product_name_snapshot: string;
  quantity: number;
  line_total: string;
}

interface Order {
  id: string;
  order_type: string;
  status: string;
  total: string;
  items: OrderItem[];
}

export default function AdminReportsPage() {
  const { selectedBranchId } = useBranchStore();
  const [orders, setOrders] = useState<Order[]>([]);

  const loadData = useCallback(async () => {
    const q = selectedBranchId && selectedBranchId !== "all" ? `?branch_id=${selectedBranchId}` : "";
    const { data } = await api.get<Order[]>(`/orders${q}`);
    setOrders(data);
  }, [selectedBranchId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const validOrders = orders.filter((o) => o.status !== "cancelled");
  const totalSales = validOrders.reduce((acc, o) => acc + Number(o.total), 0);
  const avgTicket = validOrders.length > 0 ? totalSales / validOrders.length : 0;

  // Top productos vendidos
  const productTotals: Record<string, number> = {};
  validOrders.forEach((o) => {
    o.items.forEach((i) => {
      productTotals[i.product_name_snapshot] =
        (productTotals[i.product_name_snapshot] || 0) + i.quantity;
    });
  });

  const topProductsData = Object.entries(productTotals)
    .map(([name, cantidad]) => ({ name, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad)
    .slice(0, 6);

  // Ventas por modalidad
  const typeTotals: Record<string, number> = { dine_in: 0, takeaway: 0, delivery: 0 };
  validOrders.forEach((o) => {
    typeTotals[o.order_type] = (typeTotals[o.order_type] || 0) + Number(o.total);
  });

  const modalityData = [
    { name: "En Restaurante", ventas: Number(typeTotals.dine_in.toFixed(2)) },
    { name: "Para Llevar", ventas: Number(typeTotals.takeaway.toFixed(2)) },
    { name: "Domicilio", ventas: Number(typeTotals.delivery.toFixed(2)) },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reportes y Analítica</h1>
        <p className="text-sm text-slate-500 mt-1">
          Rendimiento comercial y platos más vendidos en tiempo real.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-500 font-medium">Ingresos Totales</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">${totalSales.toFixed(2)}</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-500 font-medium">Pedidos Válidos</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{validOrders.length}</p>
          </div>
          <div className="p-3 rounded-xl bg-blue-50 text-blue-700">
            <ShoppingBag className="w-6 h-6" />
          </div>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-500 font-medium">Ticket Promedio</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">${avgTicket.toFixed(2)}</p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 text-amber-700">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
          <h2 className="font-bold text-slate-900 mb-4">Platos Más Vendidos (Unidades)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProductsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="cantidad" fill="#143329" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
          <h2 className="font-bold text-slate-900 mb-4">Ventas por Modalidad (USD)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modalityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="ventas" fill="#d97706" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}