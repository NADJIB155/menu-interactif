"use client";

// Landing screen — mode picker (Client vs Kitchen).
// Warm café aesthetic, mobile-first, sticky footer (fix #5: "© 2026").

import { Coffee, ChefHat, Smartphone, UtensilsCrossed, ShieldCheck } from "lucide-react";

export default function Landing({
  onPickClient,
  onPickKitchen,
}: {
  onPickClient: () => void;
  onPickKitchen: () => void;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-orange-50 via-amber-50/40 to-stone-50">
      {/* Hero */}
      <header className="px-6 pt-14 pb-8 text-center">
        <div className="w-16 h-16 bg-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-orange-500/30">
          <Coffee className="w-9 h-9 text-white" />
        </div>
        <h1 className="text-3xl font-bold text-orange-600 tracking-tight">
          MON RESTAURANT
        </h1>
        <p className="text-stone-500 mt-2 text-sm">
          Système de commande en temps réel
        </p>
        <div className="flex items-center justify-center gap-2 mt-3">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-700 bg-orange-100 px-2.5 py-1 rounded-full">
            <ShieldCheck className="w-3 h-3" /> Espace sécurisé
          </span>
        </div>
      </header>

      {/* Mode selection */}
      <main className="flex-1 px-6 pb-8">
        <div className="max-w-md mx-auto">
          <p className="text-xs font-semibold text-stone-400 uppercase tracking-wider text-center mb-5">
            Sélectionnez votre interface
          </p>

          <div className="space-y-3">
            {/* Client */}
            <button
              onClick={onPickClient}
              className="w-full bg-white rounded-2xl p-5 shadow-sm border border-stone-100 text-left hover:shadow-md hover:border-orange-200 transition-all active:scale-[0.98] group"
            >
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-orange-50 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-orange-100 transition-colors">
                  <Smartphone className="w-7 h-7 text-orange-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-stone-900 text-lg">Application Client</h3>
                  <p className="text-sm text-stone-500 mt-0.5">
                    Commandez depuis votre table
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-[11px] bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-medium">
                      Menu & Panier
                    </span>
                    <span className="text-[11px] bg-stone-100 text-stone-500 px-2 py-0.5 rounded-full font-medium">
                      Mobile-First
                    </span>
                  </div>
                </div>
                <div className="w-8 h-8 bg-stone-100 rounded-full flex items-center justify-center group-hover:bg-orange-500 transition-colors flex-shrink-0">
                  <UtensilsCrossed className="w-4 h-4 text-stone-400 group-hover:text-white transition-colors" />
                </div>
              </div>
            </button>

            {/* Kitchen */}
            <button
              onClick={onPickKitchen}
              className="w-full bg-white rounded-2xl p-5 shadow-sm border border-stone-100 text-left hover:shadow-md hover:border-orange-200 transition-all active:scale-[0.98] group"
            >
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-orange-50 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-orange-100 transition-colors">
                  <ChefHat className="w-7 h-7 text-orange-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-stone-900 text-lg flex items-center gap-2">
                    Tableau de Bord Cuisine
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-orange-700 bg-orange-100 px-1.5 py-0.5 rounded">
                      <ShieldCheck className="w-3 h-3" /> PIN
                    </span>
                  </h3>
                  <p className="text-sm text-stone-500 mt-0.5">
                    Gestion des commandes en temps réel
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-[11px] bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium">
                      Temps Réel
                    </span>
                    <span className="text-[11px] bg-stone-100 text-stone-500 px-2 py-0.5 rounded-full font-medium">
                      Alertes Audio
                    </span>
                  </div>
                </div>
                <div className="w-8 h-8 bg-stone-100 rounded-full flex items-center justify-center group-hover:bg-orange-500 transition-colors flex-shrink-0">
                  <ChefHat className="w-4 h-4 text-stone-400 group-hover:text-white transition-colors" />
                </div>
              </div>
            </button>
          </div>

          {/* Info box */}
          <div className="mt-6 bg-orange-50/80 rounded-xl p-4 border border-orange-100">
            <h4 className="font-semibold text-orange-800 text-sm mb-1">Mode Démo</h4>
            <p className="text-xs text-orange-700/90 leading-relaxed">
              Commandez depuis l&apos;application client, puis ouvrez le tableau de
              bord cuisine pour voir le ticket apparaître en direct. Les commandes
              terminées alimentent l&apos;onglet Historique.
            </p>
          </div>
        </div>
      </main>

      {/* Sticky footer (fix #5: 2026) */}
      <footer className="text-center py-4 text-xs text-stone-400 border-t border-stone-100/60 bg-white/40 backdrop-blur-sm">
        <p>Mon Restaurant © 2026 — Built with Next.js &amp; Prisma</p>
      </footer>
    </div>
  );
}
