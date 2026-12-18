
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  collection,
  doc,
  onSnapshot,
  query,
  orderBy,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import ProtectedRoute from "@/app/components/ProtectedRoute";

type Product = {
  id: string;
  name: string;
  category?: string;
  unit?: string;
  sellingPrice?: number;
  formulaBatchOutput?: number;
};

type RawMaterial = {
  id: string;
  name: string;
  unit?: string;
  costPerUnit?: number;
  quantityInStock?: number;
  minimumStock?: number;
};

type FormulaIngredient = {
  id: string;
  rawMaterialId: string;
  materialName?: string;
  unit?: string;
  quantityPerBatch: number;
};

type ProductionOrder = {
  id: string;
  productId: string;
  productName: string;
  batchNumber: string;
  quantityProduced: number;
  totalCost: number;
  status: string;
  createdAt: any;
};

type ProductionIngredient = {
  rawMaterialId: string;
  materialName: string;
  unit: string;
  quantityRequired: number;
  unitCost: number;
  totalCost: number;
};

export default function NewProductionPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [ingredients, setIngredients] = useState<FormulaIngredient[]>([]);

  const [selectedProductId, setSelectedProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [batchNumber, setBatchNumber] = useState("");

  const [loading, setLoading] = useState(true);
  const [formulaLoading, setFormulaLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const money = (amount: number) =>
    new Intl.NumberFormat("en-UG", {
      style: "currency",
      currency: "UGX",
      maximumFractionDigits: 0,
    }).format(Number(amount || 0));

  const selectedProduct = products.find(
    (product) => product.id === selectedProductId
  );

  // LOAD PRODUCTS
  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(
        collection(db, "ProductionProducts"),
        orderBy("name", "asc")
      ),
      (snapshot) => {
        setProducts(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          })) as Product[]
        );

        setLoading(false);
      },
      (error) => {
        console.error("Products loading error:", error);
        setErrorMessage("Failed to load products.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // LOAD RAW MATERIALS
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "RawMaterials"),
      (snapshot) => {
        setMaterials(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          })) as RawMaterial[]
        );
      },
      (error) => {
        console.error("Materials loading error:", error);
        setErrorMessage("Failed to load raw materials.");
      }
    );

    return () => unsubscribe();
  }, []);

  // LOAD SELECTED PRODUCT FORMULA
  useEffect(() => {
    if (!selectedProductId) {
      setIngredients([]);
      return;
    }

    setFormulaLoading(true);
    setIngredients([]);

    const unsubscribe = onSnapshot(
      collection(
        db,
        "ProductionProducts",
        selectedProductId,
        "Formula"
      ),
      (snapshot) => {
        const records = snapshot.docs
          .filter((d) => d.id !== "settings")
          .map((d) => ({
            id: d.id,
            ...d.data(),
          })) as FormulaIngredient[];

        setIngredients(records);
        setFormulaLoading(false);
      },
      (error) => {
        console.error("Formula loading error:", error);
        setErrorMessage("Failed to load product formula.");
        setFormulaLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedProductId]);

  // GENERATE BATCH NUMBER
  const generateBatchNumber = () => {
    const date = new Date();

    const datePart = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("");

    const randomPart = Math.random()
      .toString(36)
      .substring(2, 7)
      .toUpperCase();

    return `BATCH-${datePart}-${randomPart}`;
  };

  // CALCULATE REQUIRED MATERIALS
  const productionDetails = useMemo(() => {
    if (!selectedProduct) return [];

    const productionQuantity = Number(quantity || 0);
    const batchOutput = Number(
      selectedProduct.formulaBatchOutput || 1
    );

    if (
      productionQuantity <= 0 ||
      batchOutput <= 0 ||
      !Number.isFinite(productionQuantity) ||
      !Number.isFinite(batchOutput)
    ) {
      return [];
    }

    return ingredients.map((ingredient) => {
      const material = materials.find(
        (item) => item.id === ingredient.rawMaterialId
      );

      const quantityRequired =
        (Number(ingredient.quantityPerBatch || 0) *
          productionQuantity) /
        batchOutput;

      const unitCost = Number(material?.costPerUnit || 0);

      return {
        rawMaterialId: ingredient.rawMaterialId,
        materialName:
          material?.name ||
          ingredient.materialName ||
          "Unknown material",
        unit: material?.unit || ingredient.unit || "",
        quantityRequired,
        unitCost,
        totalCost: quantityRequired * unitCost,
        availableStock: Number(material?.quantityInStock || 0),
      };
    });
  }, [selectedProduct, quantity, ingredients, materials]);

  // TOTAL PRODUCTION COST
  const totalCost = useMemo(() => {
    return productionDetails.reduce(
      (total, item) => total + item.totalCost,
      0
    );
  }, [productionDetails]);

  // COST PER UNIT
  const costPerUnit = useMemo(() => {
    const qty = Number(quantity || 0);

    return qty > 0 ? totalCost / qty : 0;
  }, [totalCost, quantity]);

  // CHECK STOCK AVAILABILITY
  const insufficientMaterials = useMemo(() => {
    return productionDetails.filter(
      (item) => item.quantityRequired > item.availableStock
    );
  }, [productionDetails]);

  // GENERATE BATCH NUMBER
  const handleGenerateBatch = () => {
    setBatchNumber(generateBatchNumber());
  };

  // SAVE PRODUCTION
  const handleSaveProduction = async () => {
    if (!selectedProduct) {
      setErrorMessage("Please select a product.");
      return;
    }

    if (!quantity || Number(quantity) <= 0) {
      setErrorMessage("Enter a valid production quantity.");
      return;
    }

    if (formulaLoading || ingredients.length === 0) {
      setErrorMessage("Product formula is missing or still loading.");
      return;
    }

    if (insufficientMaterials.length > 0) {
      setErrorMessage("Insufficient raw materials.");
      return;
    }

    if (
      productionDetails.some(
        (item) =>
          !Number.isFinite(item.quantityRequired) ||
          item.quantityRequired <= 0
      )
    ) {
      setErrorMessage("Invalid production formula quantities.");
      return;
    }

    setSaving(true);
    setErrorMessage("");
    setSuccessMessage("");

    const generatedBatchNumber =
      batchNumber || generateBatchNumber();

    try {
      const productionRef = doc(
        collection(db, "ProductionOrders")
      );

      await runTransaction(db, async (transaction) => {
        const materialRefs = productionDetails.map((item) =>
          doc(db, "RawMaterials", item.rawMaterialId)
        );

        const materialSnapshots = await Promise.all(
          materialRefs.map((ref) => transaction.get(ref))
        );

        const productionIngredients: ProductionIngredient[] = [];

const verifiedStocks: number[] = [];

// VERIFY STOCK AND CALCULATE COSTS
productionDetails.forEach((item, index) => {
  const materialSnapshot = materialSnapshots[index];

  if (!materialSnapshot.exists()) {
    throw new Error(
      `${item.materialName} no longer exists.`
    );
  }

  const materialData = materialSnapshot.data();

  const currentStock = Number(
    materialData.quantityInStock ?? 0
  );

  const currentUnitCost = Number(
    materialData.costPerUnit ?? 0
  );

  if (
    !Number.isFinite(currentStock) ||
    currentStock < item.quantityRequired
  ) {
    throw new Error(
      `Insufficient stock for ${item.materialName}.`
    );
  }

  if (
    !Number.isFinite(currentUnitCost) ||
    currentUnitCost < 0
  ) {
    throw new Error(
      `Invalid unit cost for ${item.materialName}.`
    );
  }

  verifiedStocks.push(currentStock);

  productionIngredients.push({
    rawMaterialId: item.rawMaterialId,
    materialName: materialData.name || item.materialName,
    unit: materialData.unit || item.unit,
    quantityRequired: item.quantityRequired,
    unitCost: currentUnitCost,
    totalCost: item.quantityRequired * currentUnitCost,
  });
});

// DEDUCT RAW MATERIALS
productionIngredients.forEach((item, index) => {
  transaction.update(materialRefs[index], {
    quantityInStock:
      verifiedStocks[index] - item.quantityRequired,
    updatedAt: serverTimestamp(),
  });
});
        // CALCULATE FINAL PRODUCTION COST
        const finalTotalCost = productionIngredients.reduce(
          (sum, item) => sum + item.totalCost,
          0
        );

        // CREATE PRODUCTION ORDER
        transaction.set(productionRef, {
          productId: selectedProduct.id,
          productName: selectedProduct.name,
          batchNumber: generatedBatchNumber,
          quantityProduced: Number(quantity),
          totalCost: finalTotalCost,
          costPerUnit:
            finalTotalCost / Number(quantity),
          ingredients: productionIngredients,
          status: "Completed",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      // SUCCESS
      setSuccessMessage(
        `Production completed successfully. Batch: ${generatedBatchNumber}`
      );

      setSelectedProductId("");
      setQuantity("1");
      setIngredients([]);
      setBatchNumber("");

    } catch (error: any) {
      console.error("Production error:", error);

      setErrorMessage(
        error.message || "Failed to complete production."
      );

    } finally {
      setSaving(false);
    }
  };

  // RESET FORM
  const resetForm = () => {
    setSelectedProductId("");
    setQuantity("1");
    setIngredients([]);
    setBatchNumber("");
    setErrorMessage("");
    setSuccessMessage("");
  };

  // USER INTERFACE
  return (
    <ProtectedRoute allowedRoles={["admin", "manager"]}>
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="mx-auto max-w-7xl">

          {/* HEADER */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                New Production
              </h1>
              <p className="text-sm text-gray-500">
                Create production batches and automatically deduct raw materials.
              </p>
            </div>

            <Link href="/production" className="rounded-lg border bg-white px-4 py-2 text-sm hover:bg-gray-50">
              Return to Production Dashboard
            </Link>

            <Link
              href="/production"
              className="rounded-lg border bg-white px-4 py-2 text-sm hover:bg-gray-50"
            >
              Production History
            </Link>
          </div>

          {/* MESSAGES */}
          {errorMessage && (
            <div className="mb-4 rounded-lg bg-red-100 p-4 text-red-700">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="mb-4 rounded-lg bg-green-100 p-4 text-green-700">
              {successMessage}
            </div>
          )}

          {loading ? (
            <p className="py-10 text-center">Loading...</p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-3">

              {/* PRODUCTION FORM */}
              <div className="space-y-6 lg:col-span-2">

                <div className="rounded-xl bg-white p-6 shadow-sm">
                  <h2 className="mb-5 text-lg font-semibold">
                    Production Details
                  </h2>

                  <div className="space-y-5">

                    <div>
                      <label className="mb-2 block text-sm font-medium">
                        Select Product
                      </label>

                      <select
                        value={selectedProductId}
                        onChange={(e) => {
                          setSelectedProductId(e.target.value);
                          setErrorMessage("");
                          setSuccessMessage("");
                        }}
                        className="w-full rounded-lg border p-3"
                      >
                        <option value="">Select product</option>

                        {products.map((product) => (
                          <option
                            key={product.id}
                            value={product.id}
                          >
                            {product.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium">
                        Production Quantity
                      </label>

                      <input
                        type="number"
                        min="0.001"
                        step="any"
                        value={quantity}
                        onChange={(e) =>
                          setQuantity(e.target.value)
                        }
                        className="w-full rounded-lg border p-3"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium">
                        Batch Number
                      </label>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={batchNumber}
                          onChange={(e) =>
                            setBatchNumber(e.target.value)
                          }
                          placeholder="Generate batch number"
                          className="w-full rounded-lg border p-3"
                        />

                        <button
                          type="button"
                          onClick={handleGenerateBatch}
                          className="rounded-lg bg-gray-800 px-4 text-white"
                        >
                          Generate
                        </button>
                      </div>
                    </div>

                  </div>
                </div>

                {/* RAW MATERIAL REQUIREMENTS */}
                <div className="rounded-xl bg-white p-6 shadow-sm">
                  <h2 className="mb-5 text-lg font-semibold">
                    Raw Material Requirements
                  </h2>

                  {formulaLoading ? (
                    <p>Loading formula...</p>
                  ) : !selectedProduct ? (
                    <p className="text-sm text-gray-500">
                      Select a product to view its formula.
                    </p>
                  ) : productionDetails.length === 0 ? (
                    <p className="text-sm text-red-500">
                      No valid formula ingredients found.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b bg-gray-50">
                            <th className="p-3 text-left">Material</th>
                            <th className="p-3 text-left">Required</th>
                            <th className="p-3 text-left">Available</th>
                            <th className="p-3 text-left">Unit Cost</th>
                            <th className="p-3 text-left">Total Cost</th>
                            <th className="p-3 text-left">Status</th>
                          </tr>
                        </thead>

                        <tbody>
                          {productionDetails.map((item) => {
                            const insufficient =
                              item.quantityRequired >
                              item.availableStock;

                            return (
                              <tr
                                key={item.rawMaterialId}
                                className="border-b"
                              >
                                <td className="p-3">
                                  {item.materialName}
                                </td>

                                <td className="p-3">
                                  {item.quantityRequired.toFixed(3)}{" "}
                                  {item.unit}
                                </td>

                                <td className="p-3">
                                  {item.availableStock.toFixed(3)}{" "}
                                  {item.unit}
                                </td>

                                <td className="p-3">
                                  {money(item.unitCost)}
                                </td>

                                <td className="p-3">
                                  {money(item.totalCost)}
                                </td>

                                <td className="p-3">
                                  {insufficient ? (
                                    <span className="text-red-600">
                                      Insufficient
                                    </span>
                                  ) : (
                                    <span className="text-green-600">
                                      Available
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* PRODUCTION SUMMARY */}
              <div>
                <div className="sticky top-6 rounded-xl bg-white p-6 shadow-sm">
                  <h2 className="mb-5 text-lg font-semibold">
                    Production Summary
                  </h2>

                  <div className="space-y-4">

                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Product</span>
                      <span className="font-medium">
                        {selectedProduct?.name || "Not selected"}
                      </span>
                    </div>

                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Quantity</span>
                      <span className="font-medium">{quantity}</span>
                    </div>

                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Materials</span>
                      <span className="font-medium">
                        {productionDetails.length}
                      </span>
                    </div>

                    <div className="border-t pt-4">
                      <div className="mb-3 flex justify-between">
                        <span className="text-sm text-gray-500">
                          Total Production Cost
                        </span>
                        <strong>{money(totalCost)}</strong>
                      </div>

                      <div className="flex justify-between">
                        <span className="text-sm text-gray-500">
                          Cost Per Unit
                        </span>
                        <strong>{money(costPerUnit)}</strong>
                      </div>
                    </div>

                    <div className="rounded-lg bg-blue-50 p-4">
                      <p className="text-sm text-blue-600">
                        Estimated Total Cost
                      </p>

                      <p className="mt-1 text-2xl font-bold text-blue-900">
                        {money(totalCost)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveProduction}
                      disabled={
                        saving ||
                        !selectedProduct ||
                        Number(quantity) <= 0 ||
                        formulaLoading ||
                        ingredients.length === 0 ||
                        insufficientMaterials.length > 0 ||
                        productionDetails.length === 0
                      }
                      className="w-full rounded-lg bg-blue-600 p-3 font-semibold text-white hover:bg-blue-700 disabled:bg-gray-300"
                    >
                      {saving
                        ? "Processing..."
                        : "Complete Production"}
                    </button>

                    <button
                      type="button"
                      onClick={resetForm}
                      disabled={saving}
                      className="w-full rounded-lg border p-3 text-gray-700 hover:bg-gray-50"
                    >
                      Clear Form
                    </button>

                  </div>
                </div>
              </div>

            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}