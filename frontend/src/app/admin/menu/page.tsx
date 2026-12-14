"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Tag, Clock, Trash2, Power, Utensils } from "lucide-react";
import { api } from "@/services/api";

interface Category {
  id: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
}

interface Product {
  id: string;
  category_id: string;
  category_name: string | null;
  name: string;
  description: string | null;
  base_price: string;
  prep_time_minutes: number;
  is_active: boolean;
  is_featured: boolean;
  image_url: string | null;
}

export default function AdminMenuPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showCatForm, setShowCatForm] = useState(false);
  const [showProdForm, setShowProdForm] = useState(false);

  // Formulario categoría
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");

  // Formulario producto
  const [prodName, setProdName] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodPrepTime, setProdPrepTime] = useState("15");
  const [prodCatId, setProdCatId] = useState("");
  const [prodImg, setProdImg] = useState("");
  const [prodFeatured, setProdFeatured] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [catRes, prodRes] = await Promise.all([
        api.get<Category[]>("/categories"),
        api.get<Product[]>(
          selectedCategory === "all"
            ? "/products"
            : `/products?category_id=${selectedCategory}`
        ),
      ]);
      setCategories(catRes.data);
      setProducts(prodRes.data);
      if (catRes.data.length > 0 && !prodCatId) {
        setProdCatId(catRes.data[0].id);
      }
    } catch {
      setError("Error cargando el menú.");
    }
  }, [selectedCategory, prodCatId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/categories", {
        name: catName,
        description: catDesc || null,
      });
      setCatName("");
      setCatDesc("");
      setShowCatForm(false);
      await loadData();
    } catch {
      setError("No se pudo crear la categoría (verifica que no esté repetida).");
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/products", {
        category_id: prodCatId,
        name: prodName,
        description: prodDesc || null,
        base_price: parseFloat(prodPrice),
        prep_time_minutes: parseInt(prodPrepTime, 10) || 15,
        is_featured: prodFeatured,
        image_url: prodImg || null,
      });
      setProdName("");
      setProdDesc("");
      setProdPrice("");
      setProdImg("");
      setProdFeatured(false);
      setShowProdForm(false);
      await loadData();
    } catch {
      setError("No se pudo crear el producto. Asegúrate de tener una categoría seleccionada.");
    }
  };

  const handleToggleProduct = async (prod: Product) => {
    await api.put(`/products/${prod.id}`, { is_active: !prod.is_active });
    await loadData();
  };

  const handleDeleteProduct = async (id: string) => {
    await api.delete(`/products/${id}`);
    await loadData();
  };

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Menú Digital</h1>
          <p className="text-sm text-slate-500 mt-1">
            Administra categorías, platos, precios y disponibilidad de tu carta.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setShowCatForm(!showCatForm);
              setShowProdForm(false);
            }}
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition cursor-pointer"
          >
            <Tag className="w-4 h-4" />
            Nueva categoría
          </button>
          <button
            onClick={() => {
              setShowProdForm(!showProdForm);
              setShowCatForm(false);
            }}
            className="bg-[#143329] hover:bg-[#1c4638] text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo producto
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      {/* Formulario Nueva Categoría */}
      {showCatForm && (
        <form
          onSubmit={handleCreateCategory}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4"
        >
          <h2 className="font-semibold text-slate-900">Crear categoría</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              placeholder="Nombre (ej. Hamburguesas, Pizzas, Bebidas)"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900"
            />
            <input
              type="text"
              placeholder="Descripción breve (opcional)"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCatForm(false)}
              className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 rounded-xl text-sm font-semibold cursor-pointer"
            >
              Guardar categoría
            </button>
          </div>
        </form>
      )}

      {/* Formulario Nuevo Producto */}
      {showProdForm && (
        <form
          onSubmit={handleCreateProduct}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4"
        >
          <h2 className="font-semibold text-slate-900">Registrar producto</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder="Nombre del plato (ej. Hamburguesa Clásica)"
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900"
            />
            <select
              required
              value={prodCatId}
              onChange={(e) => setProdCatId(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900 bg-white"
            >
              <option value="" disabled>
                Selecciona una categoría
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="Precio USD (ej. 12.99)"
              value={prodPrice}
              onChange={(e) => setProdPrice(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900"
            />
            <input
              type="text"
              placeholder="Descripción del plato"
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900 md:col-span-2"
            />
            <input
              type="number"
              min="1"
              placeholder="Tiempo prep. (min)"
              value={prodPrepTime}
              onChange={(e) => setProdPrepTime(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900"
            />
            <input
              type="url"
              placeholder="URL de fotografía (opcional)"
              value={prodImg}
              onChange={(e) => setProdImg(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900 md:col-span-2"
            />
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={prodFeatured}
                onChange={(e) => setProdFeatured(e.target.checked)}
                className="rounded"
              />
              Marcar como producto destacado
            </label>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowProdForm(false)}
              className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 rounded-xl text-sm font-semibold cursor-pointer"
            >
              Guardar producto
            </button>
          </div>
        </form>
      )}

      {/* Filtros de categorías */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedCategory("all")}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition cursor-pointer shrink-0 ${
            selectedCategory === "all"
              ? "bg-[#143329] text-white"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          Todos
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition cursor-pointer shrink-0 ${
              selectedCategory === cat.id
                ? "bg-[#143329] text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Grilla de productos */}
      {products.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80">
          <Utensils className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">Aún no hay productos registrados</p>
          <p className="text-sm text-slate-400 mt-1">
            Crea primero una categoría (ej. Hamburguesas) y luego agrega tus platos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {products.map((prod) => (
            <div
              key={prod.id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="h-40 bg-slate-100 relative flex items-center justify-center overflow-hidden">
                  {prod.image_url ? (
                    <img
                      src={prod.image_url}
                      alt={prod.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Utensils className="w-10 h-10 text-slate-300" />
                  )}
                  <span
                    className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-semibold ${
                      prod.is_active
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-800/80 text-white"
                    }`}
                  >
                    {prod.is_active ? "Disponible" : "Oculto"}
                  </span>
                </div>

                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-medium text-emerald-700">
                        {prod.category_name || "Sin categoría"}
                      </span>
                      <h3 className="font-bold text-slate-900 mt-0.5">{prod.name}</h3>
                    </div>
                    <span className="text-lg font-bold text-slate-900">
                      ${Number(prod.base_price).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500 mt-2 line-clamp-2">
                    {prod.description || "Sin descripción"}
                  </p>
                  <p className="text-xs text-slate-400 mt-3 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {prod.prep_time_minutes} min de preparación
                  </p>
                </div>
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => handleToggleProduct(prod)}
                  className="flex-1 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5" />
                  {prod.is_active ? "Desactivar" : "Activar"}
                </button>
                <button
                  onClick={() => handleDeleteProduct(prod.id)}
                  className="p-1.5 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                  title="Eliminar producto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}