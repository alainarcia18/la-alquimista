"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Power, ShieldCheck } from "lucide-react";
import { api } from "@/services/api";
import { useBranchStore } from "@/stores/branchStore";

interface Employee {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  role_name: string;
  branch_name: string;
  is_active: boolean;
}

const ROLE_LABELS: Record<string, string> = {
  restaurant_admin: "Admin Restaurante",
  branch_admin: "Gerente Sucursal",
  waiter: "Mesero",
  kitchen: "Cocina (KDS)",
};

export default function AdminUsersPage() {
  const { branches, selectedBranchId, fetchBranches } = useBranchStore();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [roleName, setRoleName] = useState("waiter");
  const [branchId, setBranchId] = useState("");
  const [error, setError] = useState("");

  const loadEmployees = useCallback(async () => {
    const q = selectedBranchId && selectedBranchId !== "all" ? `?branch_id=${selectedBranchId}` : "";
    const { data } = await api.get<Employee[]>(`/users${q}`);
    setEmployees(data);
  }, [selectedBranchId]);

  useEffect(() => {
    fetchBranches();
    loadEmployees();
  }, [fetchBranches, loadEmployees]);

  useEffect(() => {
    if (branches.length > 0 && !branchId) {
      setBranchId(branches[0].id);
    }
  }, [branches, branchId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/users", {
        first_name: firstName,
        last_name: lastName,
        email,
        phone: phone || null,
        role_name: roleName,
        branch_id: branchId || null,
      });
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setShowForm(false);
      await loadEmployees();
    } catch {
      setError("No se pudo registrar el empleado. Verifica que el correo no esté repetido.");
    }
  };

  const handleToggle = async (emp: Employee) => {
    await api.patch(`/users/${emp.id}/status`, { is_active: !emp.is_active });
    await loadEmployees();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Empleados y Roles</h1>
          <p className="text-sm text-slate-500 mt-1">
            Gestiona el personal asignado a cada sucursal y sus permisos RBAC.
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-[#143329] hover:bg-[#1c4638] text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo empleado
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4"
        >
          <h2 className="font-semibold text-slate-900">Registrar empleado</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder="Nombre"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm"
            />
            <input
              type="text"
              required
              placeholder="Apellido"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm"
            />
            <input
              type="email"
              required
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm"
            />
            <input
              type="tel"
              placeholder="Teléfono"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm"
            />
            <select
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm bg-white"
            >
              <option value="waiter">Mesero</option>
              <option value="kitchen">Cocina (KDS)</option>
              <option value="branch_admin">Gerente de Sucursal</option>
            </select>
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm bg-white"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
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
              Guardar empleado
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-6 py-3.5 font-semibold">Empleado</th>
              <th className="px-6 py-3.5 font-semibold">Rol</th>
              <th className="px-6 py-3.5 font-semibold">Sucursal</th>
              <th className="px-6 py-3.5 font-semibold">Estado</th>
              <th className="px-6 py-3.5 font-semibold text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {employees.map((emp) => (
              <tr key={emp.id} className="hover:bg-slate-50/60">
                <td className="px-6 py-4">
                  <p className="font-bold text-slate-900">
                    {emp.first_name} {emp.last_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {emp.email} {emp.phone ? `· ${emp.phone}` : ""}
                  </p>
                </td>
                <td className="px-6 py-4">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {ROLE_LABELS[emp.role_name] || emp.role_name}
                  </span>
                </td>
                <td className="px-6 py-4 text-slate-700">{emp.branch_name}</td>
                <td className="px-6 py-4">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      emp.is_active
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {emp.is_active ? "Activo" : "Inactivo"}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <button
                    onClick={() => handleToggle(emp)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    {emp.is_active ? "Desactivar" : "Activar"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}