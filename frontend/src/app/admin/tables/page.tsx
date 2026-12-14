"use client";

import { useEffect, useState, useCallback } from "react";
import { Users, CalendarDays, Plus, CheckCircle2, XCircle, MapPin } from "lucide-react";
import { api } from "@/services/api";
import { useBranchStore } from "@/stores/branchStore";

interface TableItem {
  id: string;
  branch_id: string;
  table_number: string;
  capacity: number;
  status: string;
}

interface ReservationItem {
  id: string;
  customer_name: string;
  customer_phone: string;
  reservation_date: string;
  reservation_time: string;
  party_size: number;
  notes: string | null;
  status: string;
}

const TABLE_STYLES: Record<string, { bg: string; label: string; next: string }> = {
  available: { bg: "bg-emerald-50 border-emerald-200 text-emerald-800", label: "Disponible", next: "occupied" },
  occupied: { bg: "bg-red-50 border-red-200 text-red-800", label: "Ocupada", next: "reserved" },
  reserved: { bg: "bg-amber-50 border-amber-200 text-amber-800", label: "Reservada", next: "available" },
  out_of_service: { bg: "bg-slate-100 border-slate-200 text-slate-500", label: "Fuera de servicio", next: "available" },
};

export default function AdminTablesPage() {
  const { branches, selectedBranchId, fetchBranches } = useBranchStore();
  const [tables, setTables] = useState<TableItem[]>([]);
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [showResForm, setShowResForm] = useState(false);

  const [resBranchId, setResBranchId] = useState("");
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [resDate, setResDate] = useState("");
  const [resTime, setResTime] = useState("19:30");
  const [partySize, setPartySize] = useState(4);

  // Evita error de prerender en Next.js 16 calculando la fecha en el cliente
  useEffect(() => {
    setResDate(new Date().toISOString().split("T")[0]);
  }, []);

  const loadData = useCallback(async () => {
    const q = selectedBranchId && selectedBranchId !== "all" ? `?branch_id=${selectedBranchId}` : "";
    const [tRes, rRes] = await Promise.all([
      api.get<TableItem[]>(`/tables${q}`),
      api.get<ReservationItem[]>(`/reservations${q}`),
    ]);
    setTables(tRes.data);
    setReservations(rRes.data);
  }, [selectedBranchId]);

  useEffect(() => {
    fetchBranches();
    loadData();
  }, [fetchBranches, loadData]);

  useEffect(() => {
    if (branches.length > 0 && !resBranchId) {
      setResBranchId(selectedBranchId !== "all" ? selectedBranchId : branches[0].id);
    }
  }, [branches, selectedBranchId, resBranchId]);

  const getBranchName = (branchId: string) => {
    const found = branches.find((b) => b.id === branchId);
    return found ? found.name : "Sucursal";
  };

  const cycleTableStatus = async (table: TableItem) => {
    const nextStatus = TABLE_STYLES[table.status]?.next || "available";
    await api.patch(`/tables/${table.id}/status`, { status: nextStatus });
    await loadData();
  };

  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resBranchId || !resDate) return;
    await api.post("/reservations", {
      branch_id: resBranchId,
      customer_name: custName,
      customer_phone: custPhone,
      reservation_date: resDate,
      reservation_time: `${resTime}:00`,
      party_size: partySize,
    });
    setCustName("");
    setCustPhone("");
    setShowResForm(false);
    await loadData();
  };

  const updateResStatus = async (id: string, status: string) => {
    await api.patch(`/reservations/${id}/status`, { status });
    await loadData();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mesas y Reservas</h1>
          <p className="text-sm text-slate-500 mt-1">
            Haz clic en cualquier mesa para rotar su estado (Disponible → Ocupada → Reservada).
          </p>
        </div>
        <button
          onClick={() => setShowResForm(!showResForm)}
          className="bg-[#143329] hover:bg-[#1c4638] text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nueva reserva
        </button>
      </div>

      {showResForm && (
        <form
          onSubmit={handleCreateReservation}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4"
        >
          <h2 className="font-semibold text-slate-900">Registrar reservación</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <select
              value={resBranchId}
              onChange={(e) => setResBranchId(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm bg-white"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Nombre del cliente"
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm"
            />
            <input
              type="tel"
              required
              placeholder="Teléfono"
              value={custPhone}
              onChange={(e) => setCustPhone(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm"
            />
            <input
              type="date"
              required
              value={resDate}
              onChange={(e) => setResDate(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm"
            />
            <input
              type="time"
              required
              value={resTime}
              onChange={(e) => setResTime(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={partySize}
              onChange={(e) => setPartySize(parseInt(e.target.value, 10) || 2)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowResForm(false)}
              className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 rounded-xl text-sm font-semibold cursor-pointer"
            >
              Guardar reserva
            </button>
          </div>
        </form>
      )}

      {/* Mapa de Mesas */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Mapa de Mesas</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {tables.map((t) => {
            const st = TABLE_STYLES[t.status] || TABLE_STYLES.available;
            return (
              <button
                key={t.id}
                onClick={() => cycleTableStatus(t)}
                className={`p-4 rounded-2xl border-2 text-left transition hover:scale-[1.02] cursor-pointer ${st.bg}`}
              >
                <p className="text-[11px] font-semibold opacity-75 flex items-center gap-1 truncate mb-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  {getBranchName(t.branch_id)}
                </p>
                <p className="text-lg font-extrabold">{t.table_number}</p>
                <p className="text-xs font-medium mt-1 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> {t.capacity} personas
                </p>
                <span className="inline-block mt-3 text-[11px] font-bold uppercase tracking-wide">
                  {st.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista de Reservaciones */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-emerald-700" />
          Reservaciones Registradas
        </h2>
        {reservations.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-slate-200/80 text-sm text-slate-500">
            No hay reservaciones registradas todavía.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-6 py-3 font-semibold">Cliente</th>
                  <th className="px-6 py-3 font-semibold">Fecha y Hora</th>
                  <th className="px-6 py-3 font-semibold">Personas</th>
                  <th className="px-6 py-3 font-semibold">Estado</th>
                  <th className="px-6 py-3 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reservations.map((r) => (
                  <tr key={r.id}>
                    <td className="px-6 py-3.5">
                      <p className="font-bold text-slate-900">{r.customer_name}</p>
                      <p className="text-xs text-slate-500">{r.customer_phone}</p>
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">
                      {r.reservation_date} · {r.reservation_time}
                    </td>
                    <td className="px-6 py-3.5 font-semibold">{r.party_size}</td>
                    <td className="px-6 py-3.5 capitalize font-medium">{r.status}</td>
                    <td className="px-6 py-3.5 text-right space-x-2">
                      <button
                        onClick={() => updateResStatus(r.id, "completed")}
                        className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
                        title="Completar"
                      >
                        <CheckCircle2 className="w-4 h-4 inline" />
                      </button>
                      <button
                        onClick={() => updateResStatus(r.id, "cancelled")}
                        className="text-red-500 hover:text-red-700 cursor-pointer"
                        title="Cancelar"
                      >
                        <XCircle className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}