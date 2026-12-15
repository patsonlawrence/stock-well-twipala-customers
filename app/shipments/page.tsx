"use client";

import {  useRef, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "@/lib/firebase";
import { auth } from "@/lib/firebase-auth";
import ProtectedRoute from "@/app/components/ProtectedRoute";
import { onAuthStateChanged } from "firebase/auth";
import { Printer } from "lucide-react";

import { where } from "firebase/firestore";
import {
  Plus,
  Trash2,
  Receipt,
  Package,
  Truck,
  Calculator,
  FileText,
  Building2,
  ChevronDown,
  ChevronUp,
  Save,
  Wallet,
  CircleDollarSign,
  Info,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";

type Product = {
  id: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
};

type Expense = {
  id: string;
  category: string;
  description: string;
  amount: number;
};

const expenseCategories = [
  "Freight / Shipping",
  "Customs Duty",
  "Clearing Charges",
  "Transportation",
  "Loading / Unloading",
  "Insurance",
  "Handling",
  "Inspection",
  "Storage",
  "Other Expenses",
];

const makeId = () => crypto.randomUUID();

const makeProduct = (): Product => ({
  id: makeId(),
  name: "",
  sku: "",
  quantity: 1,
  unitPrice: 0,
});

const makeExpense = (): Expense => ({
  id: makeId(),
  category: "Freight / Shipping",
  description: "",
  amount: 0,
});

const formatMoney = (amount: number, currency: string) => {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount || 0);
  } catch {
    return `${currency} ${(amount || 0).toFixed(2)}`;
  }
};

const round = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export default function PurchaseReceiptPage() {
  const [receipt, setReceipt] = useState({
    receiptNumber: `PR-${Date.now().toString().slice(-8)}`,
    supplier: "",
    invoiceNumber: "",
    date: new Date().toISOString().slice(0, 10),
    currency: "USD",
    notes: "",
  });

  const [products, setProducts] = useState<Product[]>([
    makeProduct(),
  ]);
  const router = useRouter();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expensesOpen, setExpensesOpen] = useState(true);
  const [notesOpen, setNotesOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [savedData, setSavedData] = useState<any>(null);

  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [loadingReceipts, setLoadingReceipts] = useState(true);

  const productRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const productSectionRef = useRef<HTMLDivElement | null>(null);
  
  const addProduct = () => {
  const newProduct = makeProduct();

  setProducts((prev) => [...prev, newProduct]);
  setSavedData(null);

  setTimeout(() => {
    productRefs.current[newProduct.id]?.focus();

    productRefs.current[newProduct.id]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, 100);
};

  const currency = receipt.currency;

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white";

  const labelClass =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500";

  const cardClass =
    "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900";

  const updateReceipt = (field: string, value: string) => {
    setReceipt((prev) => ({ ...prev, [field]: value }));
  };
  useEffect(() => {
  const unsubscribe = onAuthStateChanged(auth, async (user) => {
    if (!user) {
      setReceipts([]);
      setLoadingReceipts(false);
      return;
    }

    try {
      const q = query(
        collection(db, "purchaseReceipts"),
        where("ownerId", "==", user.uid)
      );

      const snapshot = await getDocs(q);

      const data = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));

      data.sort((a: any, b: any) => {
        const dateA = a.createdAt?.toMillis?.() ?? 0;
        const dateB = b.createdAt?.toMillis?.() ?? 0;
        return dateB - dateA;
      });

      setReceipts(data);
    } catch (error) {
      console.error("Error loading receipts:", error);
    } finally {
      setLoadingReceipts(false);
    }
  });

  return () => unsubscribe();
}, []);

  const updateProduct = (
    id: string,
    field: keyof Product,
    value: string | number
  ) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, [field]: value } : p
      )
    );
    setSavedData(null);
  };

  const updateExpense = (
    id: string,
    field: keyof Expense,
    value: string | number
  ) => {
    setExpenses((prev) =>
      prev.map((e) =>
        e.id === id ? { ...e, [field]: value } : e
      )
    );
    setSavedData(null);
  };

  const totals = useMemo(() => {
    const purchaseTotal = round(
      products.reduce(
        (sum, p) => sum + p.quantity * p.unitPrice,
        0
      )
    );

    const expenseTotal = round(
      expenses.reduce((sum, e) => sum + e.amount, 0)
    );

    let allocated = 0;

    const calculatedProducts = products.map((p, index) => {
      const purchaseCost = p.quantity * p.unitPrice;

      const percentage =
        purchaseTotal > 0
          ? (purchaseCost / purchaseTotal) * 100
          : 0;

      let extraCost = 0;

      if (purchaseTotal > 0) {
        if (index === products.length - 1) {
          extraCost = round(expenseTotal - allocated);
        } else {
          extraCost = round(
            (purchaseCost / purchaseTotal) * expenseTotal
          );
          allocated += extraCost;
        }
      }

      const finalCost = round(purchaseCost + extraCost);

      return {
        ...p,
        purchaseCost: round(purchaseCost),
        percentage,
        extraCost,
        finalCost,
        unitCost:
          p.quantity > 0 ? finalCost / p.quantity : 0,
      };
    });

    return {
      purchaseTotal,
      expenseTotal,
      finalTotal: round(purchaseTotal + expenseTotal),
      calculatedProducts,
    };
  }, [products, expenses]);

  const handleSave = async () => {
  setMessage("");

  const user = auth.currentUser;

  if (!user) {
    setMessage("Please log in first.");
    return;
  }

  if (!receipt.supplier.trim()) {
    setMessage("Please enter a supplier name.");
    return;
  }

  if (
    products.length === 0 ||
    products.some(
      (p) =>
        !p.name.trim() ||
        !Number.isFinite(p.quantity) ||
        p.quantity <= 0 ||
        !Number.isFinite(p.unitPrice) ||
        p.unitPrice < 0
    )
  ) {
    setMessage("Please check your purchased goods.");
    return;
  }

  if (
    expenses.some(
      (e) => !Number.isFinite(e.amount) || e.amount < 0
    )
  ) {
    setMessage("Please check your expenses.");
    return;
  }

  if (totals.purchaseTotal <= 0) {
    setMessage("Purchase total must be greater than zero.");
    return;
  }

  const payload = {
    ...receipt,
    products: totals.calculatedProducts,
    expenses,
    totals: {
      purchaseTotal: totals.purchaseTotal,
      expenseTotal: totals.expenseTotal,
      finalGoodsExpense: totals.finalTotal,
    },
    allocationMethod: "value",
    ownerId: user.uid,
    updatedAt: serverTimestamp(),
  };

  try {
    if (receiptId) {
      await updateDoc(
        doc(db, "purchaseReceipts", receiptId),
        payload
      );

      setMessage("Purchase receipt updated successfully!");
    } else {
      const newReceipt = await addDoc(
        collection(db, "purchaseReceipts"),
        {
          ...payload,
          createdAt: serverTimestamp(),
        }
      );

      setReceiptId(newReceipt.id);

      setMessage("Purchase receipt saved successfully!");
    }

    setSavedData(payload);

    // Refresh receipt listing
    const q = query(
      collection(db, "purchaseReceipts"),
      where("ownerId", "==", user.uid)
    );

    const snapshot = await getDocs(q);

    const data = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data(),
    }));

    data.sort((a: any, b: any) =>
      (b.createdAt?.toMillis?.() ?? 0) -
      (a.createdAt?.toMillis?.() ?? 0)
    );

    setReceipts(data);

  } catch (error) {
    console.error(error);
    setMessage("Failed to save purchase receipt.");
  }
};
const handleEdit = (item: any) => {
  setReceiptId(item.id);

  setReceipt({
    receiptNumber: item.receiptNumber,
    supplier: item.supplier,
    invoiceNumber: item.invoiceNumber || "",
    date: item.date,
    currency: item.currency,
    notes: item.notes || "",
  });

  setProducts(
    item.products.map((p: any) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      quantity: p.quantity,
      unitPrice: p.unitPrice,
    }))
  );

  setExpenses(item.expenses || []);

  setSavedData(null);
  setMessage("Editing existing purchase receipt.");

  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
};

const handleDelete = async (id: string) => {
  if (!window.confirm("Are you sure you want to delete this receipt?")) {
    return;
  }

  try {
    const user = auth.currentUser;

    if (!user) return;

    const receipt = receipts.find((r) => r.id === id);

    if (!receipt || receipt.ownerId !== user.uid) {
      throw new Error("You cannot delete this receipt.");
    }

    await deleteDoc(doc(db, "purchaseReceipts", id));

    setReceipts((prev) =>
      prev.filter((item) => item.id !== id)
    );

    if (receiptId === id) {
      setReceiptId(null);
    }

    setMessage("Receipt deleted successfully.");

  } catch (error) {
    console.error(error);
    setMessage("Failed to delete receipt.");
  }
};

  const resetPage = () => {
    if (!window.confirm("Clear this purchase receipt?")) return;

    setReceipt({
      receiptNumber: `PR-${Date.now().toString().slice(-8)}`,
      supplier: "",
      invoiceNumber: "",
      date: new Date().toISOString().slice(0, 10),
      currency: "USD",
      notes: "",
    });

    setProducts([makeProduct()]);
    setExpenses([]);
    setSavedData(null);
    setMessage("");
    
  };

  return (
  <>


<style>{`
  @media print {

    @page {
      size: A4 portrait;
      margin: 10mm;
    }

    html, body {
      margin: 0 !important;
      padding: 0 !important;
      height: auto !important;
      min-height: 0 !important;
      overflow: visible !important;
    }

    body * {
      visibility: hidden !important;
    }

    .print-report,
    .print-report * {
      visibility: visible !important;
    }

    .print-report {
      display: block !important;
      position: absolute !important;
      top: 0 !important;
      left: 0 !important;
      width: 100% !important;
      height: auto !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: visible !important;
      background: white !important;
      color: black !important;
      box-sizing: border-box !important;
    }

    .print-report table {
      width: 100% !important;
      border-collapse: collapse !important;
      page-break-inside: auto !important;
    }

    .print-report tr {
      page-break-inside: avoid !important;
    }

    .print-report thead {
      display: table-header-group !important;
    }

    .print-report th,
    .print-report td {
      padding: 5px !important;
    }

    .print-report .no-print {
      display: none !important;
    }
  }
`}</style>


    <div className="min-h-screen bg-slate-50 p-4 dark:bg-slate-950 md:p-8">
      <div className="mx-auto max-w-[1500px] space-y-6">
        {/* PRINTABLE LANDED COST REPORT */}

<div className="print-report hidden print:block bg-white p-8 text-black">

  <div className="mb-8 border-b-2 border-black pb-5">
    <h1 className="text-2xl font-bold uppercase text-slate-900">
  Landed Cost Report
</h1>

    <p className="mt-2 text-sm text-gray-600">
      Final landed cost of purchased goods
    </p>

    <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
      <div>
        <p><strong>Receipt No:</strong> {receipt.receiptNumber}</p>
        <p><strong>Supplier:</strong> {receipt.supplier}</p>
        <p><strong>Invoice No:</strong> {receipt.invoiceNumber || "-"}</p>
      </div>

      <div>
        <p><strong>Purchase Date:</strong> {receipt.date}</p>
        <p><strong>Currency:</strong> {currency}</p>
        <p><strong>Allocation:</strong> Value Based</p>
      </div>
    </div>
  </div>

  <table className="w-full border-collapse text-xs">
    <thead>
      <tr className="bg-slate-200 text-slate-900">
        <th className="border border-gray-400 p-2">No.</th>
        <th className="border border-gray-400 p-2 text-left">Item</th>
        <th className="border border-gray-400 p-2">SKU</th>
        <th className="border border-gray-400 p-2">Quantity</th>
        <th className="border border-gray-400 p-2 text-right">
          Purchase Unit Cost
        </th>
        <th className="border border-gray-400 p-2 text-right">
          Extra Cost
        </th>
        <th className="border border-gray-400 p-2 text-right">
          Landed Unit Cost
        </th>
        <th className="border border-gray-400 p-2 text-right">
          Total Landed Cost
        </th>
      </tr>
    </thead>

    <tbody>
      {totals.calculatedProducts.map((p, index) => {
        const extraUnitCost =
          p.quantity > 0 ? p.extraCost / p.quantity : 0;

        return (
          <tr key={p.id}>
            <td className="border border-gray-400 p-2 text-center">
              {index + 1}
            </td>

            <td className="border border-gray-400 p-2">
              {p.name}
            </td>

            <td className="border border-gray-400 p-2 text-center">
              {p.sku || "-"}
            </td>

            <td className="border border-gray-400 p-2 text-center">
              {p.quantity}
            </td>

            <td className="border border-gray-400 p-2 text-right">
              {formatMoney(p.unitPrice, currency)}
            </td>

            <td className="border border-gray-400 p-2 text-right">
              {formatMoney(extraUnitCost, currency)}
            </td>

            <td className="border border-gray-400 p-2 text-right font-bold text-emerald-700">
  {formatMoney(p.unitCost, currency)}
</td>

            <td className="border border-gray-400 p-2 text-right font-bold text-emerald-700">
  {formatMoney(p.finalCost, currency)}
</td>
          </tr>
        );
      })}
    </tbody>
  </table>

  <div className="mt-8 ml-auto w-full max-w-sm space-y-3 text-sm">

    <div className="flex justify-between">
      <span>Total Products</span>
      <strong>{products.length}</strong>
    </div>

    <div className="flex justify-between">
      <span>Total Quantity</span>
      <strong>
        {products.reduce((sum, p) => sum + p.quantity, 0)}
      </strong>
    </div>

    <div className="flex justify-between">
      <span>Purchase Subtotal</span>
      <strong>
        {formatMoney(totals.purchaseTotal, currency)}
      </strong>
    </div>

    <div className="flex justify-between">
      <span>Additional Expenses</span>
      <strong className="text-orange-700">
  {formatMoney(totals.expenseTotal, currency)}
</strong>
    </div>

    <div className="flex justify-between border-t-2 border-black pt-3 text-base">
      <strong>FINAL LANDED GOODS COST</strong>
      <strong>
        {formatMoney(totals.finalTotal, currency)}
      </strong>
    </div>

  </div>

  <div className="mt-16 border-t border-gray-400 pt-4 text-xs text-gray-600">
    <div className="flex justify-between">
      <span>Prepared from Purchase Receipt</span>
      <span>Generated: {new Date().toLocaleDateString()}</span>
    </div>

    <div className="mt-10 flex justify-between">
      <span>Prepared By: __________________</span>
      <span>Approved By: __________________</span>
    </div>
  </div>

</div>

        {/* HEADER */}

        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-emerald-600 p-4 text-white shadow-lg">
              <Receipt size={27} />
            </div>

            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
                Purchase Receipt
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Record purchases and calculate the true cost of goods.
              </p>
            </div>
          </div>
          <button
                  onClick={() =>
                    router.push("/dashboard/admindashboard")
                  }
                  className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold shadow-sm transition"
                >
                  Dashboard
                </button>

    {/*      <button
            onClick={resetPage}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <RotateCcw size={16} />
            Reset Receipt
          </button>*/}
          <button
          type="button"
          onClick={() => window.print()}
          className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700">
            <Printer size={17} />
            Print Landed Cost Report
            </button>
          </div>

        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_350px]">

          <div className="space-y-6">

            <section className={cardClass}>
  <div className="flex items-center justify-between border-b p-5 dark:border-slate-800">
    <div>
      <h2 className="font-bold text-slate-900 dark:text-white">
        Previous Purchase Receipts
      </h2>
      <p className="text-xs text-slate-500">
        View and manage saved receipts.
      </p>
    </div>

    <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-700">
      {receipts.length} Receipts
    </span>
  </div>

  <div className="overflow-x-auto">
    {loadingReceipts ? (
      <p className="p-6 text-sm text-slate-500">
        Loading receipts...
      </p>
    ) : receipts.length === 0 ? (
      <p className="p-6 text-sm text-slate-500">
        No purchase receipts saved yet.
      </p>
    ) : (
      <table className="w-full min-w-[750px] text-sm">
        <thead>
          <tr className="border-b text-left text-xs uppercase text-slate-400 dark:border-slate-800">
            <th className="p-4">Receipt</th>
            <th className="p-4">Supplier</th>
            <th className="p-4">Date</th>
            <th className="p-4">Final Cost</th>
            <th className="p-4">Actions</th>
          </tr>
        </thead>

        <tbody>
          {receipts.map((item) => (
            <tr
              key={item.id}
              className="border-b dark:border-slate-800"
            >
              <td className="p-4 font-semibold">
                {item.receiptNumber}
              </td>

              <td className="p-4">
                {item.supplier}
              </td>

              <td className="p-4">
                {item.date}
              </td>

              <td className="p-4 font-bold text-emerald-600">
                {formatMoney(
                  item.totals?.finalGoodsExpense || 0,
                  item.currency || "USD"
                )}
              </td>

              <td className="p-4">
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdit(item)}
                    className="rounded-lg bg-blue-50 px-3 py-2 text-blue-700"
                  >
                    Edit
                  </button>

                  <button
                    onClick={() => handleDelete(item.id)}
                    className="rounded-lg bg-red-50 px-3 py-2 text-red-600"
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </div>
</section>

            {/* SUPPLIER INFORMATION */}

            <section className={cardClass}>
              <div className="flex items-center gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
                <Building2 className="text-blue-600" size={22} />
                <div>
                  <h2 className="font-bold text-slate-900 dark:text-white">
                    Supplier Information
                  </h2>
                  <p className="text-xs text-slate-500">
                    Purchase receipt details
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
                <div>
                  <label className={labelClass}>Supplier Name *</label>
                  <input
                    className={inputClass}
                    placeholder="Supplier name"
                    value={receipt.supplier}
                    onChange={(e) =>
                      updateReceipt("supplier", e.target.value)
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>Receipt Number *</label>
                  <input
                    className={inputClass}
                    value={receipt.receiptNumber}
                    onChange={(e) =>
                      updateReceipt("receiptNumber", e.target.value)
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>Invoice Number</label>
                  <input
                    className={inputClass}
                    placeholder="Supplier invoice number"
                    value={receipt.invoiceNumber}
                    onChange={(e) =>
                      updateReceipt("invoiceNumber", e.target.value)
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>Purchase Date</label>
                  <input
                    type="date"
                    className={inputClass}
                    value={receipt.date}
                    onChange={(e) =>
                      updateReceipt("date", e.target.value)
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>Currency</label>
                  <select
                    className={inputClass}
                    value={currency}
                    onChange={(e) =>
                      updateReceipt("currency", e.target.value)
                    }
                  >
                    <option value="USD">USD</option>
                    <option value="UGX">UGX</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="KES">KES</option>
                    <option value="CNY">CNY</option>
                  </select>
                </div>
              </div>
            </section>


{/* PURCHASED GOODS */}

<section className={cardClass} ref={productSectionRef}>
  {/* HEADER */}
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
    <div className="flex items-center gap-3">
      <Package className="text-violet-600" size={22} />

      <div>
        <h2 className="font-bold text-slate-900 dark:text-white">
          Purchased Goods
        </h2>

        <p className="text-xs text-slate-500">
          Manually enter products from your purchase receipt.
        </p>
      </div>
    </div>

    <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700 dark:bg-violet-900/30 dark:text-violet-300">
      {products.length} Products
    </span>
  </div>

  
{/* PRODUCT TABLE */}

<div className="w-full">

  {/* FIXED COLUMN HEADINGS */}
  <div className="overflow-x-auto">
    <table className="w-full min-w-[820px] table-fixed text-sm">
      <colgroup>
        <col className="w-16" />
        <col className="w-[23%]" />
        <col className="w-[15%]" />
        <col className="w-[12%]" />
        <col className="w-[15%]" />
        <col className="w-[18%]" />
        <col className="w-16" />
      </colgroup>

      <thead>
        <tr className="bg-slate-100 text-left text-xs font-bold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <th className="p-4 text-center">No.</th>
          <th className="p-4">Product</th>
          <th className="p-4">SKU</th>
          <th className="p-4">Quantity</th>
          <th className="p-4">Unit Price</th>
          <th className="p-4">Subtotal</th>
          <th className="p-4">Action</th>
        </tr>
      </thead>
    </table>
  </div>

  {/* SCROLLABLE PRODUCT ENTRIES */}
  <div className="max-h-[500px] overflow-auto">
    <table className="w-full min-w-[820px] table-fixed text-sm">

      <colgroup>
        <col className="w-16" />
        <col className="w-[23%]" />
        <col className="w-[15%]" />
        <col className="w-[12%]" />
        <col className="w-[15%]" />
        <col className="w-[18%]" />
        <col className="w-16" />
      </colgroup>

      <tbody>
        {products.map((p, index) => (
          <tr
            key={p.id}
            className="border-b border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40"
          >
            <td className="p-3 text-center">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {index + 1}
              </span>
            </td>

            <td className="p-3">
              <input
                ref={(el) => {
                  productRefs.current[p.id] = el;
                }}
                className={inputClass}
                placeholder="Product name"
                value={p.name}
                onChange={(e) =>
                  updateProduct(p.id, "name", e.target.value)
                }
              />
            </td>

            <td className="p-3">
              <input
                className={inputClass}
                placeholder="SKU"
                value={p.sku}
                onChange={(e) =>
                  updateProduct(p.id, "sku", e.target.value)
                }
              />
            </td>

            <td className="p-3">
              <input
                type="number"
                min="0"
                step="any"
                className={inputClass}
                value={p.quantity}
                onChange={(e) =>
                  updateProduct(p.id, "quantity", Number(e.target.value))
                }
              />
            </td>

            <td className="p-3">
              <input
                type="number"
                min="0"
                step="any"
                className={inputClass}
                value={p.unitPrice}
                onChange={(e) =>
                  updateProduct(p.id, "unitPrice", Number(e.target.value))
                }
              />
            </td>

            <td className="p-3 whitespace-nowrap font-bold text-slate-800 dark:text-white">
              {formatMoney(p.quantity * p.unitPrice, currency)}
            </td>

            <td className="p-3 text-center">
              <button
                type="button"
                onClick={() => {
                  setProducts((prev) =>
                    prev.filter((item) => item.id !== p.id)
                  );

                  delete productRefs.current[p.id];

                  setSavedData(null);
                }}
                className="rounded-lg p-2 text-red-500 hover:bg-red-50"
              >
                <Trash2 size={17} />
              </button>
            </td>
          </tr>
        ))}
      </tbody>

    </table>
  </div>
</div>

  {/* PURCHASE SUBTOTAL */}
  <div className="flex justify-between border-t bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/30">
    <span className="text-sm font-semibold text-slate-500">
      Purchase Subtotal
    </span>

    <span className="text-xl font-bold text-slate-900 dark:text-white">
      {formatMoney(totals.purchaseTotal, currency)}
    </span>
  </div>

  {/* STICKY ADD PRODUCT FOOTER */}
  <div className="sticky bottom-0 z-20 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 p-4 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">

    <div className="hidden text-xs text-slate-500 sm:block">
      Add as many products as needed.
    </div>

    <button
      type="button"
      onClick={addProduct}
      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white shadow-lg transition hover:bg-emerald-700 sm:ml-auto sm:w-auto"
    >
      <Plus size={19} />
      Add Another Product
    </button>

  </div>
</section>


{/* ADDITIONAL EXPENSES */}

<section className={cardClass}>
  <button
    onClick={() => setExpensesOpen(!expensesOpen)}
    className="flex w-full items-center justify-between p-5 text-left"
  >
    <div className="flex items-center gap-3">
      <Truck className="text-orange-600" size={22} />
      <div>
        <h2 className="font-bold text-slate-900 dark:text-white">
          Additional Expenses
        </h2>
        <p className="text-xs text-slate-500">
          Freight, customs, clearing and other expenses.
        </p>
      </div>
    </div>

    <div className="flex items-center gap-3">
      <span className="font-bold text-orange-600">
        {formatMoney(totals.expenseTotal, currency)}
      </span>
      {expensesOpen ? <ChevronUp /> : <ChevronDown />}
    </div>
  </button>

  {expensesOpen && (
    <div className="border-t p-5 dark:border-slate-800">
      <div className="mb-4 flex justify-end">
        <button
          onClick={() => {
            setExpenses((prev) => [...prev, makeExpense()]);
            setSavedData(null);
          }}
          className="flex items-center gap-2 rounded-xl bg-orange-50 px-4 py-2.5 text-sm font-semibold text-orange-700 dark:bg-orange-900/20 dark:text-orange-400"
        >
          <Plus size={17} />
          Add Expense
        </button>
      </div>

      {expenses.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-200 p-8 text-center dark:border-slate-700">
          <Wallet size={30} className="mx-auto mb-2 text-slate-300" />
          <p className="font-semibold text-slate-600 dark:text-slate-300">
            No expenses added
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Add freight, customs, clearing and other charges.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {expenses.map((e) => (
            <div
              key={e.id}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40 md:grid-cols-[1fr_1fr_1fr_auto]"
            >
              <div>
                <label className={labelClass}>Category</label>
                <select
                  className={inputClass}
                  value={e.category}
                  onChange={(event) =>
                    updateExpense(e.id, "category", event.target.value)
                  }
                >
                  {expenseCategories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Description</label>
                <input
                  className={inputClass}
                  placeholder="Expense details"
                  value={e.description}
                  onChange={(event) =>
                    updateExpense(e.id, "description", event.target.value)
                  }
                />
              </div>

              <div>
                <label className={labelClass}>Amount ({currency})</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  className={inputClass}
                  value={e.amount}
                  onChange={(event) =>
                    updateExpense(
                      e.id,
                      "amount",
                      Number(event.target.value)
                    )
                  }
                />
              </div>

              <button
                onClick={() => {
                  setExpenses((prev) =>
                    prev.filter((item) => item.id !== e.id)
                  );
                  setSavedData(null);
                }}
                className="flex items-center justify-center rounded-xl p-3 text-red-500 hover:bg-red-50"
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 flex justify-between rounded-xl bg-orange-50 p-4 dark:bg-orange-900/20">
        <span className="text-sm font-semibold text-orange-700 dark:text-orange-400">
          Total Additional Expenses
        </span>
        <span className="font-bold text-orange-700 dark:text-orange-400">
          {formatMoney(totals.expenseTotal, currency)}
        </span>
      </div>
    </div>
  )}
</section>

{/* FINAL COST BREAKDOWN */}

<section className={cardClass}>
  <div className="flex items-center gap-3 border-b p-5 dark:border-slate-800">
    <Calculator className="text-emerald-600" size={22} />
    <div>
      <h2 className="font-bold text-slate-900 dark:text-white">
        Final Goods Cost
      </h2>
      <p className="text-xs text-slate-500">
        Expenses allocated automatically by purchase value.
      </p>
    </div>
  </div>

  <div className="overflow-x-auto p-5">
    <table className="w-full min-w-[750px] text-sm">
      <thead>
        <tr className="border-b text-left text-xs uppercase text-slate-400 dark:border-slate-800">
          <th className="pb-3">Product</th>
          <th className="pb-3">Purchase Cost</th>
          <th className="pb-3">Share</th>
          <th className="pb-3">Extra Cost</th>
          <th className="pb-3">Final Cost</th>
          <th className="pb-3">Unit Cost</th>
        </tr>
      </thead>

      <tbody>
        {totals.calculatedProducts.map((p) => (
          <tr key={p.id} className="border-b last:border-0 dark:border-slate-800">
            <td className="py-4 font-semibold text-slate-800 dark:text-white">
              {p.name || "Unnamed product"}
              <p className="text-xs font-normal text-slate-400">
                {p.quantity} units
              </p>
            </td>
            <td className="py-4">
              {formatMoney(p.purchaseCost, currency)}
            </td>
            <td className="py-4">
              {p.percentage.toFixed(2)}%
            </td>
            <td className="py-4 font-semibold text-orange-600">
              {formatMoney(p.extraCost, currency)}
            </td>
            <td className="py-4 font-bold">
              {formatMoney(p.finalCost, currency)}
            </td>
            <td className="py-4 font-bold text-emerald-600">
              {formatMoney(p.unitCost, currency)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
</section>

{/* NOTES */}

<section className={cardClass}>
  <button
    onClick={() => setNotesOpen(!notesOpen)}
    className="flex w-full items-center justify-between p-5"
  >
    <div className="flex items-center gap-3">
      <FileText size={21} className="text-slate-500" />
      <span className="font-bold text-slate-900 dark:text-white">
        Additional Notes
      </span>
    </div>
    {notesOpen ? <ChevronUp /> : <ChevronDown />}
  </button>

  {notesOpen && (
    <div className="border-t p-5 dark:border-slate-800">
      <textarea
        rows={4}
        className={inputClass}
        placeholder="Enter additional information..."
        value={receipt.notes}
        onChange={(e) => updateReceipt("notes", e.target.value)}
      />
    </div>
  )}
</section>
</div>

{/* SUMMARY SIDEBAR */}

<aside className="space-y-5 xl:sticky xl:top-6">
  <section className="overflow-hidden rounded-2xl bg-slate-900 text-white shadow-xl">
    <div className="border-b border-white/10 p-6">
      <div className="flex items-center gap-2 text-slate-300">
        <CircleDollarSign size={20} />
        <span className="text-sm font-semibold">
          Financial Summary
        </span>
      </div>

      <p className="mt-6 text-xs uppercase tracking-widest text-slate-400">
        Final Goods Expense
      </p>

      <h2 className="mt-2 break-all text-3xl font-bold">
        {formatMoney(totals.finalTotal, currency)}
      </h2>

      <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-400">
        <CheckCircle2 size={15} />
        Auto Calculated
      </div>
    </div>

    <div className="space-y-4 p-6">
      <div className="flex justify-between text-sm">
        <span className="text-slate-400">Purchase Subtotal</span>
        <span className="font-semibold">
          {formatMoney(totals.purchaseTotal, currency)}
        </span>
      </div>

      <div className="flex justify-between text-sm">
        <span className="text-slate-400">Additional Expenses</span>
        <span className="font-semibold text-orange-300">
          {formatMoney(totals.expenseTotal, currency)}
        </span>
      </div>

      <div className="border-t border-white/10 pt-4">
        <div className="flex justify-between text-sm font-bold">
          <span>Final Goods Cost</span>
          <span className="text-emerald-400">
            {formatMoney(totals.finalTotal, currency)}
          </span>
        </div>
      </div>
    </div>
  </section>

  <section className={cardClass}>
    <div className="p-5">
      <div className="mb-3 flex items-center gap-2">
        <Calculator size={19} className="text-emerald-600" />
        <h3 className="font-bold text-slate-900 dark:text-white">
          Allocation Method
        </h3>
      </div>

      <div className="rounded-xl bg-emerald-50 p-4 dark:bg-emerald-900/20">
        <p className="font-bold text-emerald-800 dark:text-emerald-400">
          Value Based
        </p>
        <p className="mt-2 text-xs leading-relaxed text-emerald-700 dark:text-emerald-400">
          Each product receives a share of expenses according to its percentage of the total purchase value.
        </p>
      </div>

      <div className="mt-4 flex gap-2 text-xs text-slate-500">
        <Info size={16} className="shrink-0" />
        <p>
          Product costs update automatically whenever you change quantities, prices or expenses.
        </p>
      </div>
    </div>
  </section>

  <section className={cardClass}>
    <div className="grid grid-cols-2 divide-x dark:divide-slate-800">
      <div className="p-4">
        <p className="text-xs text-slate-500">Products</p>
        <p className="mt-1 text-2xl font-bold dark:text-white">
          {products.length}
        </p>
      </div>
      <div className="p-4">
        <p className="text-xs text-slate-500">Expenses</p>
        <p className="mt-1 text-2xl font-bold dark:text-white">
          {expenses.length}
        </p>
      </div>
    </div>
  </section>

  <section className={cardClass}>
    <div className="space-y-4 p-5">
      {message && (
        <div className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          {message}
        </div>
      )}

      <button onClick={handleSave}>
  <Save size={18} />
  {receiptId ? "Update Purchase Receipt" : "Save Purchase Receipt"}
</button>

      <p className="text-center text-xs text-slate-400">
        Review your receipt before saving.
      </p>
    </div>
  </section>

  {savedData && (
    <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900 dark:bg-emerald-900/20">
      <div className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 size={20} />
        Receipt Prepared
      </div>

      <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">
        Receipt data is ready for backend integration.
      </p>

      <button
        onClick={() =>
          navigator.clipboard.writeText(
            JSON.stringify(savedData, null, 2)
          )
        }
        className="mt-4 w-full rounded-xl border border-emerald-200 bg-white p-3 text-sm font-semibold text-emerald-700 dark:bg-slate-900"
      >
        Copy Receipt JSON
      </button>
    </section>

    
  )}
</aside>
</div>
    </div>
  </div>
  </>
);
}
