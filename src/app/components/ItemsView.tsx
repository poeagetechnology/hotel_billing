import { useState, useEffect } from 'react';
import { Plus, Search, Edit2, Trash2, Check, X, ChefHat, Tags, CheckCircle2, Ban } from 'lucide-react';
import { toast } from 'sonner';
import { ITEM_CATEGORIES } from '../constants';
import { addItem, deleteItem, subscribeToItems, updateItem } from '../hotelData';
import { formatCurrency } from '../reporting';
import type { Item } from '../types';

export default function ItemsView() {
  const [items, setItems] = useState<Item[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form states
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState(ITEM_CATEGORIES[1]);
  const [formPrice, setFormPrice] = useState('');
  const [formAvailable, setFormAvailable] = useState(true);

  useEffect(() => {
    try {
      return subscribeToItems(
        (nextItems) => {
          setItems(nextItems);
          setLoading(false);
        },
        (error) => {
          console.error(error);
          toast.error('Unable to load items from Firebase');
          setLoading(false);
        }
      );
    } catch (error) {
      toast.error((error as Error).message);
      setLoading(false);
    }
  }, []);

  const handleSaveItem = async () => {
    if (!formName.trim()) {
      toast.error('Please enter item name');
      return;
    }

    if (!formPrice || parseFloat(formPrice) <= 0) {
      toast.error('Please enter a valid price');
      return;
    }

    setSaving(true);

    try {
      const item = {
        name: formName,
        category: formCategory,
        price: parseFloat(formPrice),
        available: formAvailable,
      };

      if (editingId) {
        await updateItem(editingId, item);
        toast.success('Item updated successfully');
        setEditingId(null);
      } else {
        await addItem(item);
        toast.success('Item added successfully');
      }

      setFormName('');
      setFormCategory(ITEM_CATEGORIES[1]);
      setFormPrice('');
      setFormAvailable(true);
    } catch (error) {
      console.error(error);
      toast.error('Unable to save item in Firebase');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item: Item) => {
    setEditingId(item.id);
    setFormName(item.name);
    setFormCategory(item.category);
    setFormPrice(item.price.toString());
    setFormAvailable(item.available);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormName('');
    setFormCategory(ITEM_CATEGORIES[1]);
    setFormPrice('');
    setFormAvailable(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this item?')) {
      try {
        await deleteItem(id);
        toast.success('Item deleted successfully');
      } catch (error) {
        console.error(error);
        toast.error('Unable to delete item from Firebase');
      }
    }
  };

  const filteredItems = items.filter(item =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.category.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const availableItems = items.filter(item => item.available).length;
  const unavailableItems = items.length - availableItems;
  const categoryCount = new Set(items.map(item => item.category)).size;
  const averagePrice = items.length
    ? items.reduce((sum, item) => sum + item.price, 0) / items.length
    : 0;

  return (
    <div className="p-8">
      <div className="mb-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/70 px-3 py-1 text-xs font-semibold text-slate-300">
          <ChefHat className="h-3.5 w-3.5 text-amber-400" />
          Menu Control
        </div>
        <h2 className="text-3xl font-bold text-white mb-2">Menu Items</h2>
        <p className="text-slate-400">Manage pricing, availability, and category performance for billing</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 text-white shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm text-slate-400">Total Items</p>
            <ChefHat className="h-5 w-5 text-amber-400" />
          </div>
          <p className="text-2xl font-bold">{items.length}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 text-white shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm text-slate-400">Categories</p>
            <Tags className="h-5 w-5 text-blue-400" />
          </div>
          <p className="text-2xl font-bold">{categoryCount}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 text-white shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm text-slate-400">Available</p>
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold">{availableItems}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 text-white shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm text-slate-400">Avg Price</p>
            <Ban className="h-5 w-5 text-red-400" />
          </div>
          <p className="text-2xl font-bold">{formatCurrency(averagePrice)}</p>
          <p className="mt-1 text-xs text-slate-500">{unavailableItems} unavailable</p>
        </div>
      </div>

      {/* Add/Edit Item Form */}
      <div className="bg-white rounded-2xl p-6 shadow-xl mb-8">
        <h3 className="font-semibold text-slate-800 mb-4">
          {editingId ? 'Edit Menu Item' : 'Add New Menu Item'}
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Food Item Name *
            </label>
            <input
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g., Paneer Butter Masala, Masala Dosa"
              className="w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-lg p-2.5 text-sm outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Category *
            </label>
            <select
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-lg p-2.5 text-sm outline-none transition-all"
            >
              {ITEM_CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Price (₹) *
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={formPrice}
              onChange={(e) => setFormPrice(e.target.value)}
              placeholder="0.00"
              className="w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-lg p-2.5 text-sm outline-none transition-all"
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={formAvailable}
              onChange={(e) => setFormAvailable(e.target.checked)}
              className="w-4 h-4 text-amber-700 border-slate-300 rounded focus:ring-amber-600"
            />
            <span className="text-sm text-slate-700">Available for ordering</span>
          </label>

          <div className="flex gap-2">
            {editingId && (
              <button
                onClick={handleCancelEdit}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg px-5 py-2.5 transition-colors flex items-center gap-2"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            )}
            <button
              onClick={handleSaveItem}
              disabled={saving}
              className="bg-amber-700 hover:bg-amber-800 text-white font-medium rounded-lg px-5 py-2.5 transition-colors flex items-center gap-2"
            >
              {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {saving ? 'Saving...' : editingId ? 'Update Item' : 'Save Item'}
            </button>
          </div>
        </div>
      </div>

      {/* Items Directory */}
      <div className="bg-white rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="font-semibold text-slate-800">All Menu Items ({filteredItems.length})</h3>
            <p className="text-sm text-slate-500">Fast search and edit controls for POS availability</p>
          </div>

          <div className="relative w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items..."
              className="w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-lg p-2.5 pl-10 text-sm outline-none transition-all"
            />
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12 text-slate-400">
            Loading items from Firebase...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            {searchQuery ? 'No items found matching your search' : 'No items available'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Item Name</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Category</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Price</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Status</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item, index) => (
                  <tr
                    key={item.id}
                    className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}
                  >
                    <td className="py-4 text-slate-800">{item.name}</td>
                    <td className="py-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-4 text-slate-800 font-medium">₹{item.price.toLocaleString()}</td>
                    <td className="py-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                        item.available
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {item.available ? 'Available' : 'Unavailable'}
                      </span>
                    </td>
                    <td className="py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleEdit(item)}
                          className="p-2 text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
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
