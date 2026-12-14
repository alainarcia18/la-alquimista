"use client";

import { useEffect, useState, useCallback } from "react";
import {
  ChefHat,
  MapPin,
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Utensils,
  Star,
  Flame,
  Calendar,
  ShieldCheck,
  Clock,
  Headphones,
  Bike,
  ArrowRight,
  Coffee,
  Pizza,
  CakeSlice,
  Soup,
  Salad,
  UtensilsCrossed,
} from "lucide-react";
import { api } from "@/services/api";
import { useCartStore } from "@/stores/cartStore";

interface Branch {
  id: string;
  name: string;
  address: string | null;
}

interface Category {
  id: string;
  name: string;
}

interface Product {
  id: string;
  category_id: string;
  category_name: string | null;
  name: string;
  description: string | null;
  base_price: string;
  is_featured: boolean;
  image_url: string | null;
}

const getCategoryIcon = (name: string) => {
  const n = name.toLowerCase();
  if (n.includes("entrada")) return Salad;
  if (n.includes("fuerte")) return UtensilsCrossed;
  if (n.includes("pizza")) return Pizza;
  if (n.includes("pasta")) return Soup;
  if (n.includes("bebida")) return Coffee;
  if (n.includes("postre")) return CakeSlice;
  return Utensils;
};

export default function PublicPortalPage() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");

  const [showCheckout, setShowCheckout] = useState(false);
  const [showReservation, setShowReservation] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderType, setOrderType] = useState("dine_in");
  const [orderNotes, setOrderNotes] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<string | null>(null);
  const [reservationMsg, setReservationMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { items, addItem, updateQty, removeItem, clearCart, subtotal } = useCartStore();

  useEffect(() => {
    const loadInit = async () => {
      const [bRes, cRes] = await Promise.all([
        api.get<Branch[]>("/public/branches"),
        api.get<Category[]>("/public/categories"),
      ]);
      setBranches(bRes.data);
      setCategories(cRes.data);
      if (bRes.data.length > 0) setSelectedBranch(bRes.data[0].id);
    };
    loadInit();
  }, []);

  const loadProducts = useCallback(async () => {
    const params = new URLSearchParams();
    if (selectedCategory !== "all") params.append("category_id", selectedCategory);
    if (search.trim()) params.append("search", search.trim());
    const { data } = await api.get<Product[]>(`/public/products?${params.toString()}`);
    setProducts(data);
  }, [selectedCategory, search]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBranch || items.length === 0) return;
    setSubmitting(true);
    try {
      const { data } = await api.post("/public/orders", {
        branch_id: selectedBranch,
        customer_name: customerName,
        customer_phone: customerPhone,
        order_type: orderType,
        notes: orderNotes || null,
        items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
      });
      setConfirmedOrder(data.order_number);
      clearCart();
      setShowCheckout(false);
      setCustomerName("");
      setCustomerPhone("");
      setOrderNotes("");
    } finally {
      setSubmitting(false);
    }
  };

  const featuredProducts = products.filter((p) => p.is_featured);
  const regularProducts = products.filter((p) => !p.is_featured);
  const cartSubtotal = subtotal();
  const totalItemsCount = items.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <div className="min-h-screen bg-[#f5f6f8] text-slate-900 flex flex-col">
      {/* HERO CON IMAGEN GASTRONÓMICA */}
      <div className="relative bg-[#141210] text-white overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-55"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1544025162-d76694265947?w=1600&q=85')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#12100e] via-[#12100e]/85 to-transparent" />

        <div className="relative max-w-[1400px] mx-auto px-6">
          <header className="h-20 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
                <ChefHat className="w-6 h-6 text-amber-400" />
              </div>
              <div>
                <span className="text-xl font-extrabold tracking-wider block leading-none uppercase">
                  La Alquimista
                </span>
                <span className="text-[10px] tracking-[0.28em] text-amber-400 uppercase font-semibold">
                  Restaurante
                </span>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-2 bg-black/50 backdrop-blur-md border border-white/15 px-4 py-2 rounded-full text-sm">
              <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="bg-transparent text-white focus:outline-none cursor-pointer pr-2 font-medium"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id} className="text-slate-900">
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <nav className="hidden sm:flex items-center gap-7 text-sm font-medium text-slate-200">
              <a href="#inicio" className="text-white font-semibold border-b-2 border-amber-400 pb-1">
                Inicio
              </a>
              <a href="#menu" className="hover:text-amber-400 transition">
                Menú
              </a>
              <button
                onClick={() => setShowReservation(true)}
                className="hover:text-amber-400 transition cursor-pointer"
              >
                Reservas
              </button>
            </nav>
          </header>

          <section id="inicio" className="py-12 md:py-16 max-w-xl">
            <h1 className="text-4xl md:text-5xl font-extrabold leading-tight tracking-tight">
              Disfruta una experiencia gastronómica{" "}
              <span className="text-amber-400 italic font-serif">única</span>
            </h1>
            <p className="text-slate-200 mt-3 text-base md:text-lg">
              Buen sabor, en el lugar perfecto.
            </p>
            <a
              href="#menu"
              className="mt-6 inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-bold px-6 py-3 rounded-full shadow-lg shadow-amber-500/25 transition"
            >
              <Utensils className="w-4 h-4" />
              Ordenar Ahora
              <ArrowRight className="w-4 h-4" />
            </a>
          </section>
        </div>
      </div>

      {confirmedOrder && (
        <div className="max-w-[1400px] w-full mx-auto px-6 mt-5">
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-3 text-emerald-900">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold">¡Pedido enviado a cocina! ({confirmedOrder})</p>
                <p className="text-sm text-emerald-700">
                  Nuestro equipo de La Alquimista ya lo recibió en vivo y está preparando tu orden.
                </p>
              </div>
            </div>
            <button
              onClick={() => setConfirmedOrder(null)}
              className="text-sm font-semibold text-emerald-800 hover:underline cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {reservationMsg && (
        <div className="max-w-[1400px] w-full mx-auto px-6 mt-5">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between">
            <p className="text-sm font-semibold text-amber-900">{reservationMsg}</p>
            <button
              onClick={() => setReservationMsg(null)}
              className="text-sm font-semibold text-amber-800 hover:underline cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      <main
        id="menu"
        className="flex-1 max-w-[1400px] w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-7"
      >
        <aside className="lg:col-span-2 space-y-5">
          <div className="bg-white rounded-2xl p-2.5 shadow-sm border border-slate-200/70 space-y-1">
            <button
              onClick={() => setSelectedCategory("all")}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                selectedCategory === "all"
                  ? "bg-[#1c1c1e] text-white shadow-sm"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Utensils className={`w-4 h-4 ${selectedCategory === "all" ? "text-amber-400" : "text-slate-400"}`} />
              Todos
            </button>
            {categories.map((cat) => {
              const Icon = getCategoryIcon(cat.name);
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                    active
                      ? "bg-[#1c1c1e] text-white shadow-sm"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? "text-amber-400" : "text-slate-400"}`} />
                  {cat.name}
                </button>
              );
            })}
          </div>

          <div
            onClick={() => {
              const beb = categories.find((c) => c.name.toLowerCase().includes("bebida"));
              if (beb) setSelectedCategory(beb.id);
            }}
            className="relative h-44 rounded-2xl overflow-hidden shadow-sm cursor-pointer group"
          >
            <img
              src="https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=500&q=80"
              alt="Refresca tu momento"
              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4 flex flex-col justify-end text-white">
              <p className="font-extrabold text-base leading-tight">Refresca tu momento</p>
              <span className="mt-2 w-7 h-7 rounded-full bg-amber-500 flex items-center justify-center">
                <ArrowRight className="w-4 h-4 text-white" />
              </span>
            </div>
          </div>
        </aside>

        <section className="lg:col-span-7 space-y-7">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
              <input
                type="text"
                placeholder="Buscar en el menú..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-full text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <div className="flex items-center gap-2 bg-white border border-slate-200 px-4 py-2.5 rounded-full text-sm shadow-sm">
              <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="bg-transparent text-slate-700 font-medium focus:outline-none cursor-pointer"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {featuredProducts.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                  Productos Destacados
                </h2>
                <button
                  onClick={() => setSelectedCategory("all")}
                  className="text-xs font-semibold text-slate-500 hover:text-amber-600 cursor-pointer"
                >
                  Ver todo →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {featuredProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="bg-white rounded-2xl border border-slate-200/70 shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition"
                  >
                    <div>
                      <div className="h-32 bg-slate-100 relative overflow-hidden">
                        {prod.image_url ? (
                          <img
                            src={prod.image_url}
                            alt={prod.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Utensils className="w-8 h-8 text-slate-300" />
                          </div>
                        )}
                        <span className="absolute top-2 right-2 bg-amber-500 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow">
                          Más vendido
                        </span>
                      </div>
                      <div className="p-3.5">
                        <h3 className="font-bold text-sm text-slate-900 line-clamp-1">
                          {prod.name}
                        </h3>
                      </div>
                    </div>

                    <div className="px-3.5 pb-3.5 flex items-center justify-between">
                      <span className="text-base font-extrabold text-slate-900">
                        ${Number(prod.base_price).toFixed(2)}
                      </span>
                      <button
                        onClick={() =>
                          addItem({
                            product_id: prod.id,
                            name: prod.name,
                            price: Number(prod.base_price),
                            image_url: prod.image_url,
                          })
                        }
                        className="w-8 h-8 rounded-full bg-[#1c1c1e] hover:bg-amber-500 text-white flex items-center justify-center transition cursor-pointer"
                        title="Agregar al carrito"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Flame className="w-5 h-5 text-amber-500 fill-amber-500" />
                Nuestros Platos
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {(regularProducts.length > 0 ? regularProducts : products).map((prod) => (
                <div
                  key={prod.id}
                  className="bg-white rounded-2xl border border-slate-200/70 shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition"
                >
                  <div>
                    <div className="h-32 bg-slate-100 relative overflow-hidden">
                      {prod.image_url ? (
                        <img
                          src={prod.image_url}
                          alt={prod.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Utensils className="w-8 h-8 text-slate-300" />
                        </div>
                      )}
                    </div>
                    <div className="p-3.5">
                      <h3 className="font-bold text-sm text-slate-900 line-clamp-1">
                        {prod.name}
                      </h3>
                    </div>
                  </div>

                  <div className="px-3.5 pb-3.5 flex items-center justify-between">
                    <span className="text-base font-extrabold text-slate-900">
                      ${Number(prod.base_price).toFixed(2)}
                    </span>
                    <button
                      onClick={() =>
                        addItem({
                          product_id: prod.id,
                          name: prod.name,
                          price: Number(prod.base_price),
                          image_url: prod.image_url,
                        })
                      }
                      className="w-8 h-8 rounded-full bg-[#1c1c1e] hover:bg-amber-500 text-white flex items-center justify-center transition cursor-pointer"
                      title="Agregar al carrito"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <aside className="lg:col-span-3">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sticky top-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-extrabold text-base flex items-center gap-2 text-slate-900">
                <ShoppingCart className="w-5 h-5 text-slate-800" />
                Tu Carrito
              </h2>
              <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-bold flex items-center justify-center">
                {totalItemsCount}
              </span>
            </div>

            {items.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">
                Tu carrito está vacío. Toca el botón + en cualquier plato para ordenar.
              </p>
            ) : (
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div
                    key={item.product_id}
                    className="flex items-center gap-3 pb-3 border-b border-slate-100 last:border-0"
                  >
                    <div className="w-12 h-12 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Utensils className="w-5 h-5 text-slate-300 m-auto mt-3.5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                      <p className="text-xs font-semibold text-slate-500">
                        ${item.price.toFixed(2)}
                      </p>
                      <div className="flex items-center justify-between mt-1.5">
                        <div className="flex items-center gap-2 bg-slate-100 rounded-full px-2 py-0.5">
                          <button
                            onClick={() => updateQty(item.product_id, -1)}
                            className="text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold">{item.quantity}</span>
                          <button
                            onClick={() => updateQty(item.product_id, 1)}
                            className="text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          onClick={() => removeItem(item.product_id)}
                          className="text-red-500 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-600">Subtotal:</span>
              <span className="text-xl font-extrabold text-slate-900">
                ${cartSubtotal.toFixed(2)}
              </span>
            </div>

            {!showCheckout ? (
              <div className="space-y-2.5">
                <button
                  disabled={items.length === 0}
                  onClick={() => setShowCheckout(true)}
                  className="w-full py-3 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm transition cursor-pointer disabled:opacity-40 flex items-center justify-center gap-2 shadow-md shadow-amber-500/20"
                >
                  Proceder al Pago →
                </button>
                <button
                  onClick={() => setShowReservation(true)}
                  className="w-full py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Calendar className="w-4 h-4" />
                  Reservar Mesa
                </button>
              </div>
            ) : (
              <form onSubmit={handlePlaceOrder} className="space-y-2.5 pt-2 border-t border-slate-100">
                <input
                  type="text"
                  required
                  placeholder="Tu nombre"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                />
                <input
                  type="tel"
                  required
                  placeholder="Teléfono o Mesa #"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                />
                <select
                  value={orderType}
                  onChange={(e) => setOrderType(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                >
                  <option value="dine_in">En restaurante (Mesa)</option>
                  <option value="takeaway">Para llevar</option>
                  <option value="delivery">Entrega a domicilio</option>
                </select>
                <input
                  type="text"
                  placeholder="Notas para cocina (opcional)"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCheckout(false)}
                    className="px-3 py-2.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    Volver
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-2.5 rounded-xl bg-[#143329] hover:bg-[#1c4638] text-white font-bold text-sm transition cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? "Enviando..." : "Confirmar Pedido"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </aside>
      </main>

      {showReservation && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-extrabold text-slate-900">Reservar Mesa en La Alquimista</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setShowReservation(false);
                setReservationMsg("¡Solicitud de reserva confirmada! Te esperamos en La Alquimista.");
              }}
              className="space-y-3"
            >
              <input
                type="text"
                required
                placeholder="Nombre completo"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm"
                />
                <input
                  type="time"
                  required
                  className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm"
                />
              </div>
              <input
                type="number"
                min={1}
                max={20}
                defaultValue={2}
                placeholder="Personas"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReservation(false)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm cursor-pointer"
                >
                  Confirmar Reserva
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <footer className="bg-[#18191c] text-slate-300 py-4 border-t border-white/10">
        <div className="max-w-[1400px] mx-auto px-6 flex flex-wrap items-center justify-around gap-4 text-xs sm:text-sm font-medium">
          <span className="flex items-center gap-2">
            <Bike className="w-4 h-4 text-amber-400" /> Pedidos en línea
          </span>
          <span className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-400" /> Pago seguro
          </span>
          <span className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" /> Atención rápida
          </span>
          <span className="flex items-center gap-2">
            <Headphones className="w-4 h-4 text-amber-400" /> Soporte 24/7
          </span>
        </div>
      </footer>
    </div>
  );
}