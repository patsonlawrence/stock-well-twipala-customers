"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  collection,
  onSnapshot,
  query,
  orderBy,
} from "firebase/firestore";

import { db } from "@/lib/firebase";
import ProtectedRoute from "@/app/components/ProtectedRoute";

type Product = {
  id: string;
  name: string;
  category?: string;
  unit?: string;
  sellingPrice?: number;
};

type RawMaterial = {
  id: string;
  name: string;
  unit?: string;
  costPerUnit?: number;
  quantityInStock?: number;
};

type ProductionOrder = {
  id: string;
  productId?: string;
  productName?: string;
  batchNumber?: string;
  quantityProduced?: number;
  totalCost?: number;
  status?: string;
  createdAt?: any;
};

export default function ProductionPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(collection(db, "ProductionProducts"), orderBy("name", "asc")),
      (snapshot) => {
        setProducts(snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as Product[]);
        setLoading(false);
      },
      (error) => {
        console.error("Products loading error:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "RawMaterials"),
      (snapshot) => {
        setMaterials(snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as RawMaterial[]);
      },
      (error) => console.error("Materials loading error:", error)
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(collection(db, "ProductionOrders"), orderBy("createdAt", "desc")),
      (snapshot) => {
        setOrders(snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as ProductionOrder[]);
      },
      (error) => console.error("Production orders error:", error)
    );

    return () => unsubscribe();
  }, []);

  const money = (amount: number) =>
    new Intl.NumberFormat("en-UG", {
      style: "currency",
      currency: "UGX",
      maximumFractionDigits: 0,
    }).format(amount || 0);

  const formatDate = (date: any) => {
    if (!date) return "";
    const options: Intl.DateTimeFormatOptions = {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    };
    return new Intl.DateTimeFormat("en-US", options).format(date);
  };
  
  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === "completed"),
    [orders]
  );

  const totalProduced = completedOrders.reduce(
    (sum, o) => sum + Number(o.quantityProduced || 0),
    0
  );

  const totalProductionCost = completedOrders.reduce(
    (sum, o) => sum + Number(o.totalCost || 0),
    0
  );

  const pendingOrders = orders.filter(
    (o) => o.status === "pending" || o.status === "in-progress"
  ).length;

  const lowStockMaterials = materials.filter(
    (m) => Number(m.quantityInStock || 0) <= 10
  );

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-[300px] flex items-center justify-center text-gray-500">
        Loading production dashboard...
      </div>
    );
  }

  return (    
      <div className="min-h-screen bg-gray-50 p-4 md:p-6 space-y-6">

        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            
            <h1 className="text-2xl md:text-3xl font-bold text-gray-800">
              Production Management
            </h1>
            <p className="text-gray-500 mt-1">
              Manage manufacturing operations, products and production costs.
            </p>
            
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard/admindashboard" className="px-4 py-2.5 border bg-white rounded-lg text-gray-700 hover:bg-gray-100">
              Return to Admin Dashboard
            </Link>
            <Link
              href="/production/materials"
              className="px-4 py-2.5 border bg-white rounded-lg text-gray-700 hover:bg-gray-100"
            >
              Raw Materials
            </Link>

            <Link
              href="/production/orders"
              className="px-4 py-2.5 bg-[#7F3DFF] text-white rounded-lg hover:bg-[#6d2fe0]"
            >
              + New Production
            </Link>
          </div>
        </div>

        {/* NAVIGATION */}
        <div className="flex gap-2 overflow-x-auto border-b pb-3">
          {[
            { id: "overview", label: "Overview" },
            { id: "products", label: "Products" },
            { id: "materials", label: "Raw Materials" },
            { id: "orders", label: "Production History" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${
                activeTab === tab.id
                  ? "bg-purple-100 text-purple-700"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* OVERVIEW */}
        {activeTab === "overview" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <StatCard
                title="Products"
                value={products.length}
                description="Registered products"
              />
              <StatCard
                title="Raw Materials"
                value={materials.length}
                description="Registered ingredients"
              />
              <StatCard
                title="Completed Batches"
                value={completedOrders.length}
                description={`${pendingOrders} pending or in progress`}
                color="text-green-600"
              />
              <StatCard
                title="Production Cost"
                value={money(totalProductionCost)}
                description="Completed batches only"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl shadow-sm p-5">
                <h2 className="text-lg font-semibold">
                  Production Overview
                </h2>

                <div className="mt-5 space-y-5">
                  <SummaryRow label="Completed Batches" value={completedOrders.length} />
                  <SummaryRow label="Total Output" value={totalProduced.toLocaleString()} />
                  <SummaryRow label="Pending Production" value={pendingOrders} />
                  <SummaryRow label="Total Production Cost" value={money(totalProductionCost)} />
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm p-5">
                <div className="flex justify-between items-center">
                  <h2 className="text-lg font-semibold">
                    Inventory Alerts
                  </h2>
                  <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">
                    {lowStockMaterials.length} alerts
                  </span>
                </div>

                <div className="mt-5 space-y-3">
                  {lowStockMaterials.length === 0 ? (
                    <p className="bg-green-50 text-green-700 p-4 rounded-lg text-sm">
                      No low-stock materials detected.
                    </p>
                  ) : (
                    lowStockMaterials.map((material) => (
                      <div key={material.id} className="flex justify-between border-b pb-3">
                        <span className="text-sm font-medium">{material.name}</span>
                        <span className="text-sm text-red-600 font-semibold">
                          {material.quantityInStock} {material.unit}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <Link
                  href="/production/materials"
                  className="inline-block mt-5 text-purple-700 text-sm font-medium"
                >
                  Manage Materials →
                </Link>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-5">
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-lg font-semibold">Recent Production</h2>
                <button
                  onClick={() => setActiveTab("orders")}
                  className="text-sm text-purple-700 font-medium"
                >
                  View All →
                </button>
              </div>

              <ProductionTable
                orders={orders.slice(0, 5)}
                money={money}
                formatDate={formatDate}
              />
            </div>
          </>
        )}

        {/* PRODUCTS */}
        {activeTab === "products" && (
          <div className="bg-white rounded-xl shadow-sm p-5">
            <div className="flex flex-col sm:flex-row justify-between gap-3 mb-5">
              <h2 className="text-lg font-semibold">Manufacturing Products</h2>
              <Link
  href="/production/products"
  className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
>
  + Add Product
</Link>
              <input
                type="text"
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="border rounded-lg px-4 py-2 outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {filteredProducts.length === 0 ? (
              <p className="text-center text-gray-500 py-10">
                No products found.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredProducts.map((product) => (
                  <div key={product.id} className="border rounded-xl p-5 hover:border-purple-400">
                    <div className="flex justify-between">
                      <h3 className="font-semibold">{product.name}</h3>
                      <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full">
                        {product.unit || "Units"}
                      </span>
                    </div>

                    <p className="text-sm text-gray-500 mt-2">
                      {product.category || "General product"}
                    </p>

                    <p className="text-sm mt-3">
                      Selling Price: <strong>{money(Number(product.sellingPrice || 0))}</strong>
                    </p>

                    <Link
                      href={`/production/products/${product.id}`}
                      className="block mt-5 text-center bg-purple-50 text-purple-700 rounded-lg py-2.5 font-medium hover:bg-purple-100"
                    >
                      Open Product & Formula →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* RAW MATERIALS */}
        {activeTab === "materials" && (
          <div className="bg-white rounded-xl shadow-sm p-5">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-lg font-semibold">Raw Materials Inventory</h2>
              <Link
                href="/production/materials"
                className="bg-[#7F3DFF] text-white px-4 py-2 rounded-lg text-sm"
              >
                Manage Materials
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="p-3 text-left">Material</th>
                    <th className="p-3 text-left">Unit</th>
                    <th className="p-3 text-right">Unit Cost</th>
                    <th className="p-3 text-right">Available Stock</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {materials.map((material) => {
                    const low = Number(material.quantityInStock || 0) <= 10;

                    return (
                      <tr key={material.id}>
                        <td className="p-3 font-medium">{material.name}</td>
                        <td className="p-3">{material.unit}</td>
                        <td className="p-3 text-right">{money(Number(material.costPerUnit || 0))}</td>
                        <td className="p-3 text-right">{Number(material.quantityInStock || 0).toLocaleString()}</td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-1 rounded-full text-xs ${
                            low ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"
                          }`}>
                            {low ? "Low Stock" : "Available"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}

                  {materials.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-gray-500">
                        No raw materials registered.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PRODUCTION HISTORY */}
        {activeTab === "orders" && (
          <div className="bg-white rounded-xl shadow-sm p-5">
            <div className="flex flex-col sm:flex-row justify-between gap-3 mb-5">
              <h2 className="text-lg font-semibold">Production History</h2>
              <Link
                href="/production/orders"
                className="bg-[#7F3DFF] text-white px-4 py-2 rounded-lg text-sm text-center"
              >
                + New Production
              </Link>
            </div>

            <ProductionTable
              orders={orders}
              money={money}
              formatDate={formatDate}
            />
          </div>
        )}
      </div>
  );
}

// STAT CARD
function StatCard({
  title,
  value,
  description,
  color = "text-gray-800",
}: {
  title: string;
  value: string | number;
  description: string;
  color?: string;
}) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-5">
      <p className="text-sm text-gray-500">{title}</p>
      <h2 className={`text-2xl font-bold mt-2 ${color}`}>{value}</h2>
      <p className="text-xs text-gray-400 mt-2">{description}</p>
    </div>
  );
}

// SUMMARY ROW
function SummaryRow({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500 text-sm">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// PRODUCTION TABLE
function ProductionTable({
  orders,
  money,
  formatDate,
}: {
  orders: ProductionOrder[];
  money: (amount: number) => string;
  formatDate: (date: any) => string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="p-3 text-left">Date</th>
            <th className="p-3 text-left">Batch Number</th>
            <th className="p-3 text-left">Product</th>
            <th className="p-3 text-right">Output</th>
            <th className="p-3 text-right">Production Cost</th>
            <th className="p-3 text-center">Status</th>
          </tr>
        </thead>

        <tbody className="divide-y">
          {orders.map((order) => (
            <tr key={order.id}>
              <td className="p-3 whitespace-nowrap">{formatDate(order.createdAt)}</td>
              <td className="p-3 font-mono">{order.batchNumber || order.id.slice(0, 8)}</td>
              <td className="p-3 font-medium">{order.productName || "Unknown Product"}</td>
              <td className="p-3 text-right">{Number(order.quantityProduced || 0).toLocaleString()}</td>
              <td className="p-3 text-right font-semibold">{money(Number(order.totalCost || 0))}</td>
              <td className="p-3 text-center">
                <span className={`px-2 py-1 rounded-full text-xs capitalize ${
                  order.status === "completed"
                    ? "bg-green-100 text-green-700"
                    : order.status === "pending"
                    ? "bg-yellow-100 text-yellow-700"
                    : order.status === "in-progress"
                    ? "bg-blue-100 text-blue-700"
                    : "bg-gray-100 text-gray-600"
                }`}>
                  {order.status || "unknown"}
                </span>
              </td>
            </tr>
          ))}

          {orders.length === 0 && (
            <tr>
              <td colSpan={6} className="p-10 text-center text-gray-500">
                No production records found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
