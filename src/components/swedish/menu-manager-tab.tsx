import { useState } from "react";
import { Plus, Edit2, Trash2, Image as ImageIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useMenu } from "./use-menu";
import { formatDZD } from "@/lib/format";
import type { Product, ProductCategory } from "@/lib/types";
import { authedFetch } from "./use-staff-auth";
import { useToast } from "@/hooks/use-toast";

export function MenuManagerTab() {
  const { categories, products, isLoading, refresh } = useMenu();
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const { toast } = useToast();

  const handleSave = async (productData: Partial<Product>) => {
    try {
      const isNew = !productData.id;
      const url = isNew ? "/api/menu" : `/api/menu/${productData.id}`;
      const method = isNew ? "POST" : "PUT";
      
      const res = await authedFetch(url, {
        method,
        body: JSON.stringify({
          name: productData.name,
          description: productData.description,
          price: productData.price,
          image: productData.image,
          categoryKey: productData.category,
        }),
      });
      
      if (!res.ok) throw new Error("Erreur de sauvegarde");
      
      toast({ title: "Succès", description: "Le produit a été enregistré." });
      setEditingProduct(null);
      refresh();
    } catch (err) {
      toast({ title: "Erreur", description: "Impossible d'enregistrer le produit", variant: "destructive" });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Voulez-vous vraiment supprimer ce produit ?")) return;
    try {
      const res = await authedFetch(`/api/menu/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erreur de suppression");
      toast({ title: "Succès", description: "Produit supprimé." });
      refresh();
    } catch (err) {
      toast({ title: "Erreur", description: "Impossible de supprimer", variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-stone-400">
        <Loader2 className="w-8 h-8 animate-spin mb-3 text-orange-400" />
        <p className="text-sm">Chargement du menu…</p>
      </div>
    );
  }

  if (editingProduct) {
    return (
      <ProductForm 
        initialData={editingProduct} 
        categories={categories}
        onSave={handleSave} 
        onCancel={() => setEditingProduct(null)} 
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-stone-900">Gérer le Menu</h3>
          <p className="text-xs text-stone-500">{products.length} produits actifs</p>
        </div>
        <Button onClick={() => setEditingProduct({ category: categories[0]?.key as ProductCategory })} className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl h-9 text-xs">
          <Plus className="w-4 h-4 mr-1" /> Nouveau Produit
        </Button>
      </div>

      <div className="space-y-2">
        {products.map(p => (
          <div key={p.id} className="bg-white rounded-xl p-3 shadow-sm border border-stone-100 flex items-center gap-3">
            <div className="w-10 h-10 bg-stone-100 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
              {p.image ? (
                <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-4 h-4 text-stone-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-stone-900 truncate">{p.name}</p>
              <p className="text-xs text-stone-400 truncate">{formatDZD(p.price)} · {categories.find(c => c.key === p.category)?.label}</p>
            </div>
            <div className="flex gap-1 flex-shrink-0">
              <Button onClick={() => setEditingProduct(p)} variant="ghost" size="icon" className="h-8 w-8 text-stone-500 hover:text-orange-600">
                <Edit2 className="w-4 h-4" />
              </Button>
              <Button onClick={() => handleDelete(p.id)} variant="ghost" size="icon" className="h-8 w-8 text-stone-500 hover:text-red-600">
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProductForm({ 
  initialData, 
  categories,
  onSave, 
  onCancel 
}: { 
  initialData: Partial<Product>; 
  categories: { key: string; label: string }[];
  onSave: (data: Partial<Product>) => Promise<void>; 
  onCancel: () => void;
}) {
  const [formData, setFormData] = useState(initialData);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    await onSave(formData);
    setIsSaving(false);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-stone-100 space-y-4">
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-semibold text-stone-900">{initialData.id ? "Modifier le produit" : "Nouveau produit"}</h4>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs font-semibold text-stone-600 mb-1 block">Nom du produit *</label>
          <Input 
            required 
            value={formData.name || ""} 
            onChange={e => setFormData({ ...formData, name: e.target.value })} 
            className="border-stone-200"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-stone-600 mb-1 block">Prix (en DZD) *</label>
          <Input 
            required 
            type="number" 
            min="0"
            value={formData.price || ""} 
            onChange={e => setFormData({ ...formData, price: Number(e.target.value) })} 
            className="border-stone-200"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-stone-600 mb-1 block">Catégorie *</label>
          <select 
            required
            value={formData.category || ""}
            onChange={e => setFormData({ ...formData, category: e.target.value as ProductCategory })}
            className="w-full h-10 px-3 py-2 text-sm rounded-md border border-stone-200 bg-white"
          >
            <option value="" disabled>Choisir une catégorie</option>
            {categories.map(c => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-stone-600 mb-1 block">URL de l'image</label>
          <Input 
            value={formData.image || ""} 
            onChange={e => setFormData({ ...formData, image: e.target.value })} 
            placeholder="https://... ou /products/..."
            className="border-stone-200 text-xs"
          />
          <p className="text-[10px] text-stone-400 mt-1">Collez le lien d'une image trouvée sur internet, ou utilisez un chemin local.</p>
        </div>

        <div>
          <label className="text-xs font-semibold text-stone-600 mb-1 block">Description</label>
          <Textarea 
            value={formData.description || ""} 
            onChange={e => setFormData({ ...formData, description: e.target.value })} 
            rows={2}
            className="border-stone-200 text-sm"
          />
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <Button type="button" onClick={onCancel} variant="outline" className="flex-1">Annuler</Button>
        <Button type="submit" disabled={isSaving} className="flex-1 bg-orange-500 hover:bg-orange-600 text-white">
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}
