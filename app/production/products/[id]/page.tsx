"use client";

import React, { useEffect, useMemo, useState } from "react"; import Link from "next/link"; import { useParams } from "next/navigation"; import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc, setDoc, } from "firebase/firestore";

import { db } from "@/lib/firebase"; import ProtectedRoute from "@/app/components/ProtectedRoute";

type Product = { id: string; name: string; category?: string; unit?: string; sellingPrice?: number; formulaBatchOutput?: number; };

type RawMaterial = { id: string; name: string; category?: string; unit?: string; costPerUnit?: number; quantityInStock?: number; minimumStock?: number; };

type FormulaIngredient = { id: string; rawMaterialId: string; materialName?: string; unit?: string; quantityPerBatch: number; createdAt?: any; };

type IngredientForm = { rawMaterialId: string; quantityPerBatch: string; };

type ProductCosting = { labourCostPerBatch: number; waterLitresPerBatch: number; waterCostPerLitre: number; electricityKwhPerBatch: number; electricityCostPerKwh: number; otherOverheadsPerBatch: number; updatedAt?: any; };

const defaultCosting: ProductCosting = { labourCostPerBatch: 0, waterLitresPerBatch: 0, waterCostPerLitre: 15, electricityKwhPerBatch: 0, electricityCostPerKwh: 600, otherOverheadsPerBatch: 0, };

const emptyForm: IngredientForm = { rawMaterialId: "", quantityPerBatch: "", };

export default function ProductFormulaPage() { const params = useParams<{ id: string }>(); const productId = params.id;
const [showCostingForm, setShowCostingForm] = useState(false);
const [product, setProduct] = useState<Product | null>(null); const [materials, setMaterials] = useState<RawMaterial[]>([]); const [ingredients, setIngredients] = useState<FormulaIngredient[]>([]);

const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false);

const [showForm, setShowForm] = useState(false); const [editingId, setEditingId] = useState<string | null>(null);

const [form, setForm] = useState<IngredientForm>(emptyForm); const [batchOutput, setBatchOutput] = useState("1");

const [costing, setCosting] = useState<ProductCosting>(defaultCosting);

const [savingCosting, setSavingCosting] = useState(false);

const money = (amount: number) => new Intl.NumberFormat("en-UG", { style: "currency", currency: "UGX", maximumFractionDigits: 0, }).format(Number(amount || 0));

const outputQuantity = Number(batchOutput || 0);

// LOAD PRODUCT 
useEffect(() => { if (!productId) return;


const unsubscribe = onSnapshot(
  doc(db, "ProductionProducts", productId),
  (snapshot) => {
    if (snapshot.exists()) {
      const data = snapshot.data();

      const loadedProduct = {
        id: snapshot.id,
        ...data,
      } as Product;

      setProduct(loadedProduct);

      setBatchOutput(
        String(loadedProduct.formulaBatchOutput || 1)
      );
    } else {
      setProduct(null);
    }

    setLoading(false);
  },
  (error) => {
    console.error("Product loading error:", error);
    setLoading(false);
  }
);

return () => unsubscribe();
}, [productId]);


// LOAD RAW MATERIALS
useEffect(() => {
  const unsubscribe = onSnapshot(
    collection(db, "RawMaterials"),
    (snapshot) => {
      const records = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as RawMaterial[];

      setMaterials(records);
    },
    (error) => {
      console.error("Materials loading error:", error);
    }
  );

  return () => unsubscribe();
}, []);

// LOAD PRODUCT FORMULA
useEffect(() => {
  if (!productId) return;

  const unsubscribe = onSnapshot(
    collection(db, "ProductionProducts", productId, "Formula"),
    (snapshot) => {
      const records = snapshot.docs
        .filter((d) => d.id !== "settings")
        .map((d) => ({
          id: d.id,
          ...d.data(),
        })) as FormulaIngredient[];

      setIngredients(records);
    },
    (error) => {
      console.error("Formula loading error:", error);
    }
  );

  return () => unsubscribe();
}, [productId]);

// FIND RAW MATERIAL
const getMaterial = (materialId: string) => {
  return materials.find((material) => material.id === materialId);
};

// LOAD COSTING
useEffect(() => {
  if (!productId) return;

  const unsubscribe = onSnapshot(
    doc(db, "ProductionProducts", productId, "Costing", "settings"),
    (snapshot) => {
      if (snapshot.exists()) {
        setCosting({
          ...defaultCosting,
          ...snapshot.data(),
        } as ProductCosting);
      } else {
        setCosting(defaultCosting);
      }
    },
    (error) => {
      console.error("Costing loading error:", error);
    }
  );

  return () => unsubscribe();
}, [productId]);


// CALCULATE FORMULA COST
const formulaDetails = useMemo(() => {
  return ingredients.map((ingredient) => {
    const material = materials.find((m) => m.id === ingredient.rawMaterialId);

  const quantity = Number(ingredient.quantityPerBatch || 0);
  const unitCost = Number(material?.costPerUnit || 0);

  return {
    ...ingredient,
    name: material?.name || ingredient.materialName || "Deleted Material",
    unit: material?.unit || ingredient.unit || "",
    availableStock: Number(material?.quantityInStock || 0),
    unitCost,
    lineCost: quantity * unitCost,
    exists: !!material,
  };
});
}, [ingredients, materials]);

const totalBatchCost = formulaDetails.reduce( (sum, item) => sum + item.lineCost, 0 );

const labourCost = Number(costing.labourCostPerBatch || 0);

const waterCost = Number(costing.waterLitresPerBatch || 0) * Number(costing.waterCostPerLitre || 0);

const electricityCost = Number(costing.electricityKwhPerBatch || 0) * Number(costing.electricityCostPerKwh || 0);

const otherOverheads = Number(costing.otherOverheadsPerBatch || 0);

const totalOverheads = labourCost + waterCost + electricityCost + otherOverheads;

const totalProductionCost = totalBatchCost + totalOverheads;

const productionCostPerUnit = outputQuantity > 0 ? totalProductionCost / outputQuantity : 0;

const estimatedRevenue = outputQuantity * Number(product?.sellingPrice || 0);

const estimatedGrossProfit = estimatedRevenue - totalProductionCost;

const availableMaterials = materials.filter( (material) => !ingredients.some( (ingredient) => ingredient.rawMaterialId === material.id && ingredient.id !== editingId ) );

// OPEN NEW INGREDIENT FORM 
const openNewForm = () => { setEditingId(null); setForm(emptyForm); setShowForm(true); };

// OPEN EDIT FORM
const openEditForm = (ingredient: FormulaIngredient) => {
  setEditingId(ingredient.id);

setForm({
  rawMaterialId: ingredient.rawMaterialId,
  quantityPerBatch: String(ingredient.quantityPerBatch),
});

setShowForm(true);
};

const closeForm = () => { setShowForm(false); setEditingId(null); setForm(emptyForm); };

// SAVE INGREDIENT
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();

if (!form.rawMaterialId) {
  alert("Please select a raw material.");
  return;
}

const quantity = Number(form.quantityPerBatch);

if (!Number.isFinite(quantity) || quantity <= 0) {
  alert("Enter a valid quantity greater than zero.");
  return;
}

const material = getMaterial(form.rawMaterialId);

if (!material) {
  alert("Selected raw material could not be found.");
  return;
}

try {
  setSaving(true);

  const ingredientData = {
    rawMaterialId: material.id,
    materialName: material.name,
    unit: material.unit || "",
    quantityPerBatch: quantity,
    updatedAt: serverTimestamp(),
  };

  if (editingId) {
    await updateDoc(
      doc(db, "ProductionProducts", productId, "Formula", editingId),
      ingredientData
    );
  } else {
    await addDoc(
      collection(db, "ProductionProducts", productId, "Formula"),
      {
        ...ingredientData,
        createdAt: serverTimestamp(),
      }
    );
  }

  closeForm();
} catch (error) {
  console.error("Formula saving error:", error);
  alert("Failed to save formula ingredient.");
} finally {
  setSaving(false);
}
};

// DELETE INGREDIENT
const handleDelete = async (ingredient: FormulaIngredient) => {
  const confirmed = window.confirm(
    `Remove ${ingredient.materialName || "this material"} from this formula?`
  );

if (!confirmed) return;

try {
  await deleteDoc(
    doc(db, "ProductionProducts", productId, "Formula", ingredient.id)
  );
} catch (error) {
  console.error("Ingredient deletion error:", error);
  alert("Failed to remove ingredient.");
}
};

// SAVE PRODUCTION COSTING
const handleSaveCosting = async () => {
  const values = [
    costing.labourCostPerBatch,
    costing.waterLitresPerBatch,
    costing.waterCostPerLitre,
    costing.electricityKwhPerBatch,
    costing.electricityCostPerKwh,
    costing.otherOverheadsPerBatch,
  ];

if (
  values.some(
    (v) => !Number.isFinite(Number(v)) || Number(v) < 0
  )
) {
  alert("Please enter valid non-negative costing values.");
  return;
}

try {
  setSavingCosting(true);

  await setDoc(
    doc(db, "ProductionProducts", productId, "Costing", "settings"),
    {
      ...costing,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  alert("Product costing saved successfully.");
} catch (error) {
  console.error(error);
  alert("Failed to save costing.");
} finally {
  setSavingCosting(false);
}
};

return ( <ProtectedRoute allowedRoles={["admin", "superuser", "manager"]}> 
<div className="min-h-screen bg-gray-50 p-4 md:p-6 space-y-6">
    

    {/* HEADER */}
    <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 print:hidden">
      <div>
        <Link href="/production/products" className="text-sm text-purple-700 hover:underline">
          ← Back to Products
        </Link>

        <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mt-2">
          {product?.name || "Product Formula"}
        </h1>

        <p className="text-gray-500 mt-1">
          Manage ingredients, production overheads and product costing.
        </p>

        <button
      type="button"
      onClick={() => window.print()}
      className="bg-purple-600 text-white px-5 py-2.5 rounded-lg hover:bg-purple-700"
    >
      Print Costing
    </button>
      </div>

      <span className="px-4 py-2 bg-purple-100 text-purple-700 rounded-lg text-sm font-medium">
        {product?.category || "Bakery Product"}
      </span>
    </div>
    {/* PRINT REPORT HEADER */}
<div className="hidden print:block text-center border-b-2 border-black pb-4 mb-6">

  <h1 className="text-2xl font-bold uppercase">
    Production Costing Report
  </h1>

  <h2 className="text-xl font-semibold mt-2">
    {product?.name}
  </h2>

  <p className="text-sm mt-1">
    Category: {product?.category || "General"}
  </p>

  <p className="text-sm">
    Selling Price: {money(Number(product?.sellingPrice || 0))}
  </p>

  <p className="text-sm">
    Report Date: {new Date().toLocaleDateString("en-GB")}
  </p>

</div>

    {/* LOADING */}
    {loading ? (
      <div className="bg-white rounded-xl p-10 text-center text-gray-500">
        Loading product formula...
      </div>
    ) : !product ? (
      <div className="bg-white rounded-xl p-10 text-center">
        <h2 className="font-semibold text-gray-800">Product not found</h2>
        <Link href="/production/products" className="text-purple-700 mt-3 inline-block">
          Return to Products
        </Link>
      </div>
    ) : (
      <>
        {/* PRODUCT SUMMARY */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl shadow-sm p-5">
            <p className="text-sm text-gray-500">Selling Price</p>
            <h2 className="text-2xl font-bold mt-2">
              {money(Number(product.sellingPrice || 0))}
            </h2>
            <p className="text-xs text-gray-400 mt-2">
              Per {product.unit || "unit"}
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-5">
            <p className="text-sm text-gray-500">Batch Output</p>
            <input
              type="number"
              min="1"
              step="any"
              value={batchOutput}
              onChange={(e) => setBatchOutput(e.target.value)}
              className="w-full mt-2 text-2xl font-bold border-b border-gray-200 outline-none focus:border-purple-500"
            />
            <p className="text-xs text-gray-400 mt-2">
              Expected finished {product.unit || "units"}
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-5">
            <p className="text-sm text-gray-500">Ingredient Cost</p>
            <h2 className="text-2xl font-bold mt-2">{money(totalBatchCost)}</h2>
            <p className="text-xs text-gray-400 mt-2">
              Total recipe cost per batch
            </p>
          </div>
        </div>

        {/* INGREDIENT FORM */}
        <div className="bg-white rounded-xl shadow-sm p-5">
          <div className="flex flex-col sm:flex-row justify-between gap-3 mb-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-800">
                Recipe Ingredients
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Define ingredients and quantities required per batch.
              </p>
            </div>

            <button
              onClick={openNewForm}
              className="bg-purple-600 text-white px-4 py-2.5 rounded-lg hover:bg-purple-700"
            >
              + Add Ingredient
            </button>
          </div>

          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="bg-purple-50 border border-purple-100 rounded-xl p-4 mb-5 space-y-4"
            >
              <h3 className="font-semibold text-gray-800">
                {editingId ? "Edit Ingredient" : "Add Recipe Ingredient"}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Raw Material
                  </label>
                  <select
                    required
                    value={form.rawMaterialId}
                    onChange={(e) =>
                      setForm({ ...form, rawMaterialId: e.target.value })
                    }
                    className="w-full border rounded-lg p-3 bg-white"
                  >
                    <option value="">Select raw material</option>
                    {availableMaterials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {material.name} ({material.unit || "Unit"})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Quantity per Batch
                  </label>
                  <input
                    type="number"
                    min="0.000001"
                    step="any"
                    required
                    value={form.quantityPerBatch}
                    onChange={(e) =>
                      setForm({ ...form, quantityPerBatch: e.target.value })
                    }
                    placeholder="Enter quantity"
                    className="w-full border rounded-lg p-3"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-purple-600 text-white px-5 py-2.5 rounded-lg disabled:opacity-50"
                >
                  {saving ? "Saving..." : editingId ? "Update Ingredient" : "Save Ingredient"}
                </button>

                <button
                  type="button"
                  onClick={closeForm}
                  className="border bg-white px-5 py-2.5 rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          
{/* INGREDIENT TABLE */}
<div className="overflow-x-auto print:overflow-visible">
  <table className="w-full text-sm border-collapse">
    <thead className="bg-gray-50 print:bg-gray-100">
      <tr>
        <th className="text-left p-3 border">Ingredient</th>
        <th className="text-right p-3 border">Quantity</th>
        <th className="text-right p-3 border">Unit Cost</th>
        <th className="text-right p-3 border">Total Cost</th>
        <th className="text-right p-3 border print:hidden">Stock</th>
        <th className="text-center p-3 border print:hidden">Actions</th>
      </tr>
    </thead>

    <tbody>
      {formulaDetails.map((item) => (
        <tr key={item.id} className="border-b print:break-inside-avoid">
          <td className="p-3 border font-medium">
            {item.name}
            {!item.exists && (
              <span className="block text-xs text-red-600">
                Material not found
              </span>
            )}
          </td>

          <td className="p-3 text-right border whitespace-nowrap">
            {item.quantityPerBatch} {item.unit}
          </td>

          <td className="p-3 text-right border whitespace-nowrap">
            {money(item.unitCost)}
          </td>

          <td className="p-3 text-right border font-semibold whitespace-nowrap">
            {money(item.lineCost)}
          </td>

          <td className="p-3 text-right border whitespace-nowrap print:hidden">
            {item.availableStock} {item.unit}
          </td>

          <td className="p-3 border print:hidden">
            <div className="flex justify-center gap-3">
              <button
                onClick={() => openEditForm(item)}
                className="text-blue-600 hover:underline"
              >
                Edit
              </button>

              <button
                onClick={() => handleDelete(item)}
                className="text-red-600 hover:underline"
              >
                Remove
              </button>
            </div>
          </td>
        </tr>
      ))}

      {formulaDetails.length === 0 && (
        <tr>
          <td colSpan={6} className="p-10 text-center text-gray-500">
            No ingredients added to this product formula.
          </td>
        </tr>
      )}
    </tbody>

    <tfoot className="bg-gray-50 print:bg-gray-100">
      <tr>
        <td colSpan={3} className="p-3 border font-bold">
          TOTAL INGREDIENT COST
        </td>

        <td className="p-3 text-right border font-bold">
          {money(totalBatchCost)}
        </td>

        <td colSpan={2} className="border print:hidden"></td>
      </tr>
    </tfoot>
  </table>
</div>
</div>
{/* EDIT COSTING BUTTON */}
<div className="flex justify-end print:hidden">
  <button
    type="button"
    onClick={() => setShowCostingForm(true)}
    className="bg-purple-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-purple-700"
  >
    Edit Production Cost Settings
  </button>
</div>

        {/* PRODUCTION COST SETTINGS */}
{showCostingForm && (
  <div className="bg-white rounded-xl shadow-sm p-5 space-y-6 print:hidden">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              Production Overhead Costing
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Set estimated resources and expenses required to manufacture one batch.
            </p>
          </div>

          {/* LABOUR */}
          <div className="border rounded-xl p-4">
            <h3 className="font-semibold mb-2">👨‍🍳 Labour Cost</h3>
            <p className="text-xs text-gray-500 mb-4">
              Production workers allocated to this batch.
            </p>
            <label className="block text-sm font-medium mb-2">
              Labour Cost per Batch (UGX)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={costing.labourCostPerBatch}
              onChange={(e) =>
                setCosting({ ...costing, labourCostPerBatch: Number(e.target.value) })
              }
              className="w-full border rounded-lg p-3"
            />
          </div>

          {/* WATER */}
          <div className="border rounded-xl p-4">
            <h3 className="font-semibold mb-2">💧 Water Allocation</h3>
            <p className="text-xs text-gray-500 mb-4">
              Dough preparation, equipment washing and sanitation.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Water Consumption (Litres per Batch)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={costing.waterLitresPerBatch}
                  onChange={(e) =>
                    setCosting({ ...costing, waterLitresPerBatch: Number(e.target.value) })
                  }
                  className="w-full border rounded-lg p-3"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">
                  Cost per Litre (UGX)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={costing.waterCostPerLitre}
                  onChange={(e) =>
                    setCosting({ ...costing, waterCostPerLitre: Number(e.target.value) })
                  }
                  className="w-full border rounded-lg p-3"
                />
              </div>
            </div>
            <p className="mt-3 text-sm text-purple-700 font-semibold">
              Water Cost: {money(waterCost)}
            </p>
          </div>

          {/* ELECTRICITY */}
          <div className="border rounded-xl p-4">
            <h3 className="font-semibold mb-2">⚡ Electricity Allocation</h3>
            <p className="text-xs text-gray-500 mb-4">
              Ovens, mixers and other production equipment.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Electricity Consumption (kWh per Batch)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={costing.electricityKwhPerBatch}
                  onChange={(e) =>
                    setCosting({ ...costing, electricityKwhPerBatch: Number(e.target.value) })
                  }
                  className="w-full border rounded-lg p-3"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">
                  Cost per kWh (UGX)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={costing.electricityCostPerKwh}
                  onChange={(e) =>
                    setCosting({ ...costing, electricityCostPerKwh: Number(e.target.value) })
                  }
                  className="w-full border rounded-lg p-3"
                />
              </div>
            </div>
            <p className="mt-3 text-sm text-purple-700 font-semibold">
              Electricity Cost: {money(electricityCost)}
            </p>
          </div>

          {/* OTHER OVERHEADS */}
          <div className="border rounded-xl p-4">
            <h3 className="font-semibold mb-2">Other Production Overheads</h3>
            <p className="text-xs text-gray-500 mb-4">
              Cleaning materials, maintenance and other production expenses.
            </p>
            <label className="block text-sm font-medium mb-2">
              Other Overheads per Batch (UGX)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={costing.otherOverheadsPerBatch}
              onChange={(e) =>
                setCosting({ ...costing, otherOverheadsPerBatch: Number(e.target.value) })
              }
              className="w-full border rounded-lg p-3"
            />
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleSaveCosting}
              disabled={savingCosting}
              className="bg-purple-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-purple-700 disabled:opacity-50"
            >
              {savingCosting ? "Saving..." : "Save Production Cost Settings"}
            </button>
          </div>
          </div>
)}

        {/* COST SUMMARY */}
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h2 className="text-lg font-semibold mb-5">Product Cost Summary</h2>

          <div className="space-y-4">
            <SummaryRow label="Raw Material Cost" value={money(totalBatchCost)} />
            <SummaryRow label="Labour Cost" value={money(labourCost)} />
            <SummaryRow label="Water Cost" value={money(waterCost)} />
            <SummaryRow label="Electricity Cost" value={money(electricityCost)} />
            <SummaryRow label="Other Overheads" value={money(otherOverheads)} />

            <div className="border-t pt-4">
              <SummaryRow label="Total Production Overheads" value={money(totalOverheads)} />
            </div>

            <div className="bg-purple-50 rounded-xl p-4 space-y-3">
              <div className="flex justify-between items-center gap-3">
                <span className="font-semibold text-gray-800">
                  Total Batch Production Cost
                </span>
                <span className="text-xl font-bold text-purple-700">
                  {money(totalProductionCost)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-sm text-gray-600">
                  Production Cost per {product.unit || "Unit"}
                </span>
                <strong>
                  {outputQuantity > 0 ? money(productionCostPerUnit) : "Enter batch output"}
                </strong>
              </div>

              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Expected Batch Output</span>
                <strong>{outputQuantity.toLocaleString()}</strong>
              </div>
            </div>

            {/* PROFIT */}
            <div className="border rounded-xl p-4 space-y-3">
              <h3 className="font-semibold">Estimated Production Gross Profit</h3>

              <SummaryRow label="Expected Sales Revenue" value={money(estimatedRevenue)} />
              <SummaryRow label="Total Production Cost" value={money(totalProductionCost)} />

              <div className="border-t pt-3 flex justify-between gap-3">
                <span className="font-semibold">Estimated Gross Profit</span>
                <span className={`font-bold ${estimatedGrossProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {money(estimatedGrossProfit)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </>
    )}
  </div>
</ProtectedRoute>
); }

function SummaryRow({ label, value, }: { label: string; value: string | number; }) { return ( <div className="flex justify-between items-center gap-4"> <span className="text-sm text-gray-600">{label}</span> <strong className="text-sm text-gray-800 text-right">{value}</strong> </div> ); }