"use client";

import { useEffect, useState } from "react";
import { Plus, MapPin, Phone, Power, Store } from "lucide-react";
import { api } from "@/services/api";
import { Branch, useBranchStore } from "@/stores/branchStore";

export default function BranchesPage() {
  const { branches, fetchBranches, isLoading } = useBranchStore();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/branches", {
        name,
        slug,
        address: address || null,
        phone: phone || null,
      });
      setName("");
      setSlug("");
      setAddress("");
      setPhone("");
      setShowForm(false);
      await fetchBranches();
    } catch {
      setError("No se pudo crear la sucursal. Verifica que el slug no esté repetido.");
    }
  };

  const handleToggleStatus = async (branch: Branch) => {
    await api.patch(`/branches/${branch.id}/status`, {
      is_active: !branch.is_active,
    });
    await fetchBranches();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sucursales</h1>
          <p className="text-sm text-slate-500 mt-1">
            Administra las sedes de tu restaurante y su estado operativo.
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-[#143329] hover:bg-[#1c4638] text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nueva sucursal
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4"
        >
          <h2 className="font-semibold text-slate-900">Registrar nueva sucursal</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              placeholder="Nombre (ej. Restaurante Oeste)"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
              }}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900"
            />
            <input
              type="text"
              required
              placeholder="Slug (ej. oeste)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900"
            />
            <input
              type="text"
              placeholder="Dirección"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900"
            />
            <input
              type="text"
              placeholder="Teléfono"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 rounded-xl text-sm font-semibold cursor-pointer"
            >
              Guardar sucursal
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="text-sm text-slate-500">Cargando sucursales...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {branches.map((branch) => (
            <div
              key={branch.id}
              className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
                      <Store className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">{branch.name}</h3>
                      <span className="text-xs text-slate-400">/{branch.slug}</span>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      branch.is_active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {branch.is_active ? "Activa" : "Inactiva"}
                  </span>
                </div>

                <div className="mt-4 space-y-1.5 text-sm text-slate-600">
                  <p className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-slate-400" />
                    {branch.address || "Sin dirección registrada"}
                  </p>
                  <p className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-slate-400" />
                    {branch.phone || "Sin teléfono"}
                  </p>
                </div>
              </div>

              <button
                onClick={() => handleToggleStatus(branch)}
                className="w-full py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Power className="w-4 h-4" />
                {branch.is_active ? "Desactivar" : "Activar"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}