
"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";

import { db } from "@/lib/firebase";
import ProtectedRoute from "@/app/components/ProtectedRoute";
import Link from "next/link";

type RawMaterial = {
  id: string;
  name: string;
  category?: string;
  unit?: string;
  costPerUnit?: number;
  quantityInStock?: number;
  minimumStock?: number;
};

type MaterialForm = {
  name: string;
  category: string;
  unit: string;
  costPerUnit: string;
  quantityInStock: string;
  minimumStock: string;
};

const emptyForm: MaterialForm = {
  name: "",
  category: "",
  unit: "kg",
  costPerUnit: "",
  quantityInStock: "",
  minimumStock: "10",
};

export default function RawMaterialsPage() {
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<MaterialForm>(emptyForm);

  useEffect(() => {
    const q = query(
      collection(db, "RawMaterials"),
      orderBy("name", "asc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setMaterials(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          })) as RawMaterial[]
        );
        setLoading(false);
      },
      (error) => {
        console.error("Raw materials loading error:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const money = (value: number) =>
    new Intl.NumberFormat("en-UG", {
      style: "currency",
      currency: "UGX",
      maximumFractionDigits: 0,
    }).format(Number(value || 0));

  const filteredMaterials = useMemo(
    () =>
      materials.filter((material) =>
        material.name.toLowerCase().includes(search.toLowerCase())
      ),
    [materials, search]
  );

  const totalStockValue = materials.reduce(
    (sum, material) =>
      sum +
      Number(material.quantityInStock || 0) *
        Number(material.costPerUnit || 0),
    0
  );

  const lowStockMaterials = materials.filter(
    (material) =>
      Number(material.quantityInStock || 0) <=
      Number(material.minimumStock ?? 10)
  );

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const openNewForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEditForm = (material: RawMaterial) => {
    setEditingId(material.id);

    setForm({
      name: material.name || "",
      category: material.category || "",
      unit: material.unit || "kg",
      costPerUnit: String(material.costPerUnit || 0),
      quantityInStock: String(material.quantityInStock || 0),
      minimumStock: String(material.minimumStock ?? 10),
    });

    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim()) {
      alert("Enter a material name.");
      return;
    }

    if (
      Number(form.costPerUnit) < 0 ||
      Number(form.quantityInStock) < 0 ||
      Number(form.minimumStock) < 0
    ) {
      alert("Values cannot be negative.");
      return;
    }

    try {
      setSaving(true);

      const materialData = {
        name: form.name.trim(),
        category: form.category.trim(),
        unit: form.unit,
        costPerUnit: Number(form.costPerUnit || 0),
        quantityInStock: Number(form.quantityInStock || 0),
        minimumStock: Number(form.minimumStock || 0),
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(
          doc(db, "RawMaterials", editingId),
          materialData
        );
      } else {
        await addDoc(collection(db, "RawMaterials"), {
          ...materialData,
          createdAt: serverTimestamp(),
        });
      }

      closeForm();
    } catch (error) {
      console.error("Material save error:", error);
      alert("Failed to save material. Check your Firebase permissions.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (material: RawMaterial) => {
    const confirmed = window.confirm(
      `Delete ${material.name}? This may affect existing production records.`
    );

    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "RawMaterials", material.id));
    } catch (error) {
      console.error("Material deletion error:", error);
      alert("Failed to delete material.");
    }
  };

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={["admin", "superuser", "manager"]}>
        <div className="p-10 text-center text-gray-500">
          Loading raw materials...
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute allowedRoles={["admin", "superuser", "manager"]}>
      <div className="min-h-screen bg-gray-50 p-4 md:p-6 space-y-6">

        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-800">
              Raw Materials
            </h1>
            <p className="text-gray-500 mt-1">
              Manage ingredients and production inventory.
            </p>
          </div>

          <Link href="/production" className="px-4 py-2.5 border bg-white rounded-lg text-gray-700 hover:bg-gray-100">
              Return to Production Dashboard
            </Link>

          <button
            onClick={openNewForm}
            className="bg-[#7F3DFF] text-white px-5 py-3 rounded-lg font-medium"
          >
            + Add Raw Material
          </button>
        </div>

        {/* SUMMARY */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SummaryCard
            title="Total Materials"
            value={materials.length}
          />
          <SummaryCard
            title="Low Stock"
            value={lowStockMaterials.length}
            color="text-red-600"
          />
          <SummaryCard
            title="Stock Value"
            value={money(totalStockValue)}
          />
        </div>

        {/* FORM */}
        {showForm && (
          <div className="bg-white rounded-xl shadow-sm p-5">
            <div className="flex justify-between mb-5">
              <h2 className="text-xl font-semibold">
                {editingId ? "Edit Material" : "Register Raw Material"}
              </h2>

              <button onClick={closeForm} className="text-gray-500 text-xl">
                ✕
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <FormInput
                label="Material Name"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. Sulphonic Acid"
                required
              />

              <FormInput
                label="Category"
                name="category"
                value={form.category}
                onChange={handleChange}
                placeholder="e.g. Chemicals"
              />

              <div>
                <label className="block text-sm font-medium mb-1">
                  Unit of Measurement
                </label>
                <select
                  name="unit"
                  value={form.unit}
                  onChange={handleChange}
                  className="w-full border rounded-lg px-3 py-2.5 bg-white"
                >
                  <option value="kg">Kilograms (kg)</option>
                  <option value="g">Grams (g)</option>
                  <option value="litre">Litres</option>
                  <option value="ml">Millilitres (ml)</option>
                  <option value="piece">Pieces</option>
                  <option value="pack">Packs</option>
                </select>
              </div>

              <FormInput
                label="Cost Per Unit (UGX)"
                name="costPerUnit"
                type="number"
                value={form.costPerUnit}
                onChange={handleChange}
                required
              />

              <FormInput
                label="Opening Stock"
                name="quantityInStock"
                type="number"
                value={form.quantityInStock}
                onChange={handleChange}
                required
              />

              <FormInput
                label="Minimum Stock Alert"
                name="minimumStock"
                type="number"
                value={form.minimumStock}
                onChange={handleChange}
              />

              <div className="md:col-span-2 flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={closeForm}
                  className="border px-5 py-2.5 rounded-lg"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#7F3DFF] text-white px-5 py-2.5 rounded-lg disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Material"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* INVENTORY TABLE */}
        <div className="bg-white rounded-xl shadow-sm p-5">
          <div className="flex flex-col md:flex-row justify-between gap-3 mb-5">
            <h2 className="text-lg font-semibold">
              Materials Inventory
            </h2>

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search materials..."
              className="border rounded-lg px-4 py-2"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="p-3 text-left">Material</th>
                  <th className="p-3 text-left">Category</th>
                  <th className="p-3 text-left">Unit</th>
                  <th className="p-3 text-right">Unit Cost</th>
                  <th className="p-3 text-right">Available Stock</th>
                  <th className="p-3 text-right">Stock Value</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {filteredMaterials.map((material) => {
                  const quantity = Number(material.quantityInStock || 0);
                  const low =
                    quantity <= Number(material.minimumStock ?? 10);

                  return (
                    <tr key={material.id}>
                      <td className="p-3 font-medium">{material.name}</td>
                      <td className="p-3">{material.category || "-"}</td>
                      <td className="p-3">{material.unit}</td>
                      <td className="p-3 text-right">
                        {money(Number(material.costPerUnit || 0))}
                      </td>
                      <td className="p-3 text-right">
                        {quantity.toLocaleString()}
                      </td>
                      <td className="p-3 text-right">
                        {money(quantity * Number(material.costPerUnit || 0))}
                      </td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          low
                            ? "bg-red-100 text-red-700"
                            : "bg-green-100 text-green-700"
                        }`}>
                          {low ? "Low Stock" : "Available"}
                        </span>
                      </td>
                      <td className="p-3 text-center whitespace-nowrap">
                        <button
                          onClick={() => openEditForm(material)}
                          className="text-purple-700 mr-3"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(material)}
                          className="text-red-600"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredMaterials.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-10 text-center text-gray-500">
                      No raw materials found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </ProtectedRoute>
  );
}

function SummaryCard({
  title,
  value,
  color = "text-gray-800",
}: {
  title: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-5">
      <p className="text-sm text-gray-500">{title}</p>
      <h2 className={`text-2xl font-bold mt-2 ${color}`}>
        {value}
      </h2>
    </div>
  );
}

function FormInput({
  label,
  name,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1">
        {label}
      </label>
      <input
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        min={type === "number" ? "0" : undefined}
        step={type === "number" ? "any" : undefined}
        className="w-full border rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-purple-500"
      />
    </div>
  );
}
