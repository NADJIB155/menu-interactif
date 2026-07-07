"use client";

// Swedish House — Client menu.
//
// Flow:
//   1. Table selection screen (fix #6 — a table is required, no silent
//      "Table 12" default).
//   2. Category tabs (4 categories; "pet" now ships real products — fix #4).
//   3. Product cards with quantity steppers.
//   4. Sticky cart bar + cart detail sheet with optional note.
//   5. Submit → POST /api/orders. Success AND failure surfaces a toast
//      (fix #7 — the original only console.error'd failures).

import { useMemo, useState } from "react";
import { Coffee, ShoppingCart, Rocket, Minus, Plus, Trash2, ArrowLeft, CheckCircle2, X, Store, Loader2 } from "lucide-react";
import type { Product, ProductCategory } from "@/lib/types";
import { useMenu } from "./use-menu";
import { formatDZD } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useCart } from "./use-cart";

export default function ClientMenu({
  initialTableId,
  onExit,
}: {
  initialTableId: string | null;
  onExit: () => void;
}) {
  const [tableId, setTableId] = useState<string | null>(initialTableId);
  const [activeCategory, setActiveCategory] = useState<ProductCategory>("patisseries");
  const [cartOpen, setCartOpen] = useState(false);
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const cart = useCart();
  const { toast } = useToast();
  const { categories, products, isLoading } = useMenu();

  const filteredProducts = useMemo(
    () => products.filter((p) => p.category === activeCategory),
    [activeCategory, products],
  );

  const handleOrder = async () => {
    if (cart.totalItems === 0 || isSubmitting || !tableId) return;
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId,
          items: cart.toOrderItems(),
          note: note.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: "Échec de l'envoi." }));
        throw new Error(data.error || "Échec de l'envoi de la commande.");
      }
      cart.clearCart();
      setNote("");
      setCartOpen(false);
      setShowSuccess(true);
      toast({
        title: "Commande envoyée !",
        description: `${tableId} — la cuisine a reçu votre commande.`,
      });
      setTimeout(() => setShowSuccess(false), 3500);
    } catch (err) {
      // Fix #7: surface failures to the user, not just the console.
      const message = err instanceof Error ? err.message : "Échec de l'envoi.";
      toast({
        title: "Échec de la commande",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 1 — table selection (fix #6).
  if (!tableId) {
    return <ScanPrompt onExit={onExit} />;
  }

  return (
    <div className="min-h-screen bg-stone-50 pb-32">
      {/* Header */}
      <header className="bg-white px-4 py-3 flex items-center justify-between shadow-sm sticky top-0 z-20 border-b border-stone-100">
        <button
          onClick={onExit}
          className="w-9 h-9 -ml-1 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 transition-colors"
          aria-label="Retour"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
            <Coffee className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-lg font-bold text-orange-600 tracking-wide">MON RESTAURANT</h1>
        </div>
        <Badge
          variant="outline"
          className="border-orange-200 text-orange-600 font-medium px-3 py-1"
        >
          {tableId}
        </Badge>
      </header>

      {/* Category Navigation */}
      <div className="px-4 py-4">
        {isLoading ? (
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="w-24 h-10 bg-stone-200 rounded-full animate-pulse flex-shrink-0" />
            ))}
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {categories.map((cat) => {
              const count = products.filter((p) => p.category === cat.key).length;
              return (
                <button
                  key={cat.key}
                  onClick={() => setActiveCategory(cat.key as ProductCategory)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    activeCategory === cat.key
                      ? "bg-orange-500 text-white shadow-md shadow-orange-500/25"
                      : "bg-white text-stone-600 hover:bg-orange-50 border border-stone-200"
                  }`}
                >
                  <span aria-hidden>{cat.emoji}</span>
                  {cat.label}
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    activeCategory === cat.key ? "bg-white/25" : "bg-stone-100 text-stone-400"
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Success banner */}
      {showSuccess && (
        <div className="fixed top-20 left-4 right-4 z-50 animate-in slide-in-from-top duration-300">
          <div className="bg-emerald-500 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2">
            <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <span className="font-medium text-sm">Commande envoyée à la cuisine !</span>
          </div>
        </div>
      )}

      {/* Product Cards */}
      <div className="px-4 space-y-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl h-28 flex overflow-hidden shadow-sm border border-stone-100 animate-pulse">
              <div className="w-28 h-28 bg-stone-200" />
              <div className="flex-1 p-3 flex flex-col justify-between">
                <div>
                  <div className="h-4 bg-stone-200 rounded w-3/4 mb-2" />
                  <div className="h-3 bg-stone-200 rounded w-full mb-1" />
                  <div className="h-3 bg-stone-200 rounded w-5/6" />
                </div>
                <div className="flex justify-between items-end">
                  <div className="h-5 bg-stone-200 rounded w-16" />
                  <div className="w-9 h-9 bg-stone-200 rounded-full" />
                </div>
              </div>
            </div>
          ))
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-12 px-4">
            <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <Coffee className="w-8 h-8 text-stone-300" />
            </div>
            <p className="text-stone-500 font-medium text-sm">Aucun produit dans cette catégorie.</p>
          </div>
        ) : (
          filteredProducts.map((product) => {
            const qty = cart.getItemQty(product.id);
          return (
            <div
              key={product.id}
              className="bg-white rounded-2xl overflow-hidden shadow-sm border border-stone-100"
            >
              <div className="flex">
                <div className="w-28 h-28 flex-shrink-0 bg-stone-100">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="flex-1 p-3 flex flex-col justify-between min-w-0">
                  <div>
                    <h3 className="font-semibold text-stone-900 text-sm leading-tight">
                      {product.name}
                    </h3>
                    <p className="text-xs text-stone-500 mt-1 line-clamp-2">
                      {product.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-orange-600 font-bold text-base">
                      {formatDZD(product.price)}
                    </span>
                    {qty === 0 ? (
                      <button
                        onClick={() => cart.addItem(product)}
                        className="w-9 h-9 bg-orange-500 hover:bg-orange-600 text-white rounded-full flex items-center justify-center transition-all active:scale-90 shadow-md shadow-orange-500/25"
                        aria-label={`Ajouter ${product.name}`}
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 bg-orange-50 rounded-full px-1 py-1">
                        <button
                          onClick={() => cart.removeItem(product.id)}
                          className="w-7 h-7 bg-white text-orange-500 rounded-full flex items-center justify-center shadow-sm active:scale-90 transition-all"
                          aria-label="Retirer un"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="text-sm font-bold text-orange-600 w-5 text-center tabular-nums">
                          {qty}
                        </span>
                        <button
                          onClick={() => cart.addItem(product)}
                          className="w-7 h-7 bg-orange-500 text-white rounded-full flex items-center justify-center shadow-sm active:scale-90 transition-all"
                          aria-label="Ajouter un"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        }))}
      </div>

      {/* Sticky cart bar */}
      {cart.totalItems > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-30 px-4 pb-4 pt-2 bg-gradient-to-t from-stone-50 via-stone-50 to-transparent">
          <div className="max-w-md mx-auto bg-white rounded-2xl shadow-lg border border-stone-200 p-3 flex items-center justify-between gap-3">
            <button
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-3 flex-1 min-w-0 text-left"
            >
              <div className="relative flex-shrink-0">
                <ShoppingCart className="w-6 h-6 text-orange-500" />
                <span className="absolute -top-2 -right-2 bg-orange-500 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center tabular-nums">
                  {cart.totalItems}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-stone-500">
                  {cart.totalItems} article{cart.totalItems > 1 ? "s" : ""} · voir le panier
                </p>
                <p className="text-lg font-bold text-orange-600">
                  {formatDZD(cart.totalPrice)}
                </p>
              </div>
            </button>
            <Button
              onClick={handleOrder}
              disabled={isSubmitting}
              className="bg-orange-500 hover:bg-orange-600 text-white font-semibold px-5 py-2.5 rounded-xl shadow-md shadow-orange-500/25 transition-all active:scale-95 flex-shrink-0"
            >
              {isSubmitting ? (
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  Commander <Rocket className="w-4 h-4 ml-1.5" />
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Cart detail sheet */}
      {cartOpen && (
        <CartSheet
          items={cart.items}
          totalItems={cart.totalItems}
          totalPrice={cart.totalPrice}
          note={note}
          setNote={setNote}
          tableId={tableId}
          onClose={() => setCartOpen(false)}
          onInc={cart.addItem}
          onDec={cart.removeItem}
          onClear={cart.clearCart}
          onSubmit={handleOrder}
          isSubmitting={isSubmitting}
          findProductById={(id) => products.find((p) => p.id === id)}
        />
      )}
    </div>
  );
}

// — Scan prompt (QR Code required) —
function ScanPrompt({
  onExit,
}: {
  onExit: () => void;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-orange-50 to-stone-50">
      <header className="px-4 py-3 flex items-center">
        <button
          onClick={onExit}
          className="w-9 h-9 -ml-1 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 transition-colors"
          aria-label="Retour"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 -mt-8">
        <div className="w-16 h-16 bg-orange-500 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-orange-500/30">
          <Store className="w-8 h-8 text-white" />
        </div>
        <h2 className="text-2xl font-bold text-stone-900 text-center">Bienvenue !</h2>
        <p className="text-sm text-stone-500 mt-2 text-center max-w-xs leading-relaxed">
          Pour commander, veuillez scanner le <strong className="text-orange-600">QR Code</strong> présent sur votre table.
        </p>
      </main>

      <footer className="text-center py-4 text-xs text-stone-400">
        Mon Restaurant © 2026
      </footer>
    </div>
  );
}

// — Cart detail sheet —
function CartSheet({
  items, totalItems, totalPrice, note, setNote, tableId,
  onClose, onInc, onDec, onClear, onSubmit, isSubmitting, findProductById,
}: {
  items: { id: string; name: string; qty: number; price: number }[];
  totalItems: number;
  totalPrice: number;
  note: string;
  setNote: (v: string) => void;
  tableId: string;
  onClose: () => void;
  onInc: (p: Product) => void;
  onDec: (id: string) => void;
  onClear: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  findProductById: (id: string) => Product | undefined;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in"
        onClick={onClose}
      />
      <div className="relative w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[85vh] flex flex-col animate-in slide-in-from-bottom">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-stone-100">
          <div>
            <h3 className="font-bold text-stone-900">Votre commande</h3>
            <p className="text-xs text-stone-500">{tableId} · {totalItems} article{totalItems > 1 ? "s" : ""}</p>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onClear}
              className="w-9 h-9 rounded-full flex items-center justify-center text-stone-400 hover:text-red-500 hover:bg-red-50 transition-colors"
              aria-label="Vider le panier"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center text-stone-400 hover:bg-stone-100 transition-colors"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {items.length === 0 ? (
            <p className="text-center text-sm text-stone-400 py-8">Panier vide</p>
          ) : (
            items.map((item) => (
              <div key={item.id} className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-stone-900 truncate">{item.name}</p>
                  <p className="text-xs text-stone-500">{formatDZD(item.price)} l&apos;unité</p>
                </div>
                <div className="flex items-center gap-1.5 bg-stone-100 rounded-full px-1 py-1">
                  <button
                    onClick={() => onDec(item.id)}
                    className="w-6 h-6 bg-white text-stone-600 rounded-full flex items-center justify-center shadow-sm active:scale-90"
                    aria-label="Retirer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-sm font-bold text-stone-700 w-5 text-center tabular-nums">{item.qty}</span>
                  <button
                    onClick={() => {
                      const p = findProductById(item.id);
                      if (p) onInc(p);
                    }}
                    className="w-6 h-6 bg-orange-500 text-white rounded-full flex items-center justify-center shadow-sm active:scale-90"
                    aria-label="Ajouter"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <span className="text-sm font-semibold text-stone-900 w-16 text-right tabular-nums">
                  {formatDZD(item.qty * item.price)}
                </span>
              </div>
            ))
          )}

          {/* Note */}
          <div className="pt-2">
            <label className="text-xs font-semibold text-stone-600 mb-1.5 block">
              Note pour la cuisine (optionnel)
            </label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Allergies, cuisson, sans sucre…"
              maxLength={240}
              rows={2}
              className="resize-none text-sm border-stone-200 focus-visible:ring-orange-400"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-stone-100 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-stone-900">Total</span>
            <span className="font-bold text-orange-600 text-xl">{formatDZD(totalPrice)}</span>
          </div>
          <Button
            onClick={onSubmit}
            disabled={isSubmitting || items.length === 0}
            className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold h-12 rounded-xl shadow-md shadow-orange-500/25 disabled:opacity-50"
          >
            {isSubmitting ? (
              <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                Envoyer la commande <Rocket className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
