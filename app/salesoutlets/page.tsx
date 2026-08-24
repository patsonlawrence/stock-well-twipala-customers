"use client";

import { useEffect, useMemo, useState } from "react";
import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  doc,
  deleteDoc,
} from "firebase/firestore";
import { useRouter } from "next/navigation";

interface Outlet {
  id: string;
  name: string;
  tin: string;
  phone: string;
  email: string;
  address?: string;
  retired?: boolean;
}

interface Transaction {
  id: string;
  payer?: string;
  amount?: number;
  status?: string;
}

interface OutletSummary {
  total: number;
  pending: number;
  completed: number;
}

export default function OutletsPage() {
  const router = useRouter();

  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const [name, setName] = useState("");
  const [tin, setTin] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editOutletId, setEditOutletId] = useState<string | null>(null);

  // =========================================================
  // LOAD OUTLETS + TRANSACTIONS
  // =========================================================

  const loadData = async () => {
    setLoading(true);

    try {
      const [outletsSnapshot, transactionsSnapshot] =
        await Promise.all([
          getDocs(collection(db, "Outlets")),
          getDocs(collection(db, "transactions")),
        ]);

      const outletList = outletsSnapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      })) as Outlet[];

      const transactionList = transactionsSnapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      })) as Transaction[];

      setOutlets(outletList);
      setTransactions(transactionList);

      console.log("Outlets:", outletList);
      console.log("Transactions:", transactionList);
    } catch (error) {
      console.error("Failed to load data:", error);
      alert("Failed to load outlets and transactions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // =========================================================
  // FORM SUBMIT
  // =========================================================

  const handleSubmit = async () => {
    if (!name || !tin || !phone || !email) {
      alert("Please fill in all required fields.");
      return;
    }

    setSaving(true);

    try {
      if (editOutletId) {
        await updateDoc(doc(db, "Outlets", editOutletId), {
          name,
          tin,
          phone,
          email,
          address,
        });

        alert("Outlet updated successfully.");
      } else {
        await addDoc(collection(db, "Outlets"), {
          name,
          tin,
          phone,
          email,
          address,
          retired: false,
        });

        alert("Outlet added successfully.");
      }

      resetForm();
      await loadData();
    } catch (error: any) {
      console.error(error);
      alert("Error: " + error.message);
    } finally {
      setSaving(false);
    }
  };

  // =========================================================
  // RESET FORM
  // =========================================================

  const resetForm = () => {
    setName("");
    setTin("");
    setPhone("");
    setEmail("");
    setAddress("");
    setEditOutletId(null);
  };

  // =========================================================
  // EDIT
  // =========================================================

  const handleEdit = (outlet: Outlet) => {
    setEditOutletId(outlet.id);

    setName(outlet.name || "");
    setTin(outlet.tin || "");
    setPhone(outlet.phone || "");
    setEmail(outlet.email || "");
    setAddress(outlet.address || "");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // =========================================================
  // DELETE
  // =========================================================

  const handleDelete = async (outletId: string) => {
    const confirmed = confirm(
      "Delete this outlet permanently?"
    );

    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "Outlets", outletId));
      await loadData();
    } catch (error) {
      console.error(error);
      alert("Failed to delete outlet.");
    }
  };

  // =========================================================
  // RETIRE
  // =========================================================

  const handleRetire = async (outlet: Outlet) => {
    const confirmed = confirm(
      `Retire ${outlet.name}?`
    );

    if (!confirmed) return;

    try {
      await updateDoc(doc(db, "Outlets", outlet.id), {
        retired: true,
      });

      await loadData();
    } catch (error) {
      console.error(error);
      alert("Failed to retire outlet.");
    }
  };

  // =========================================================
  // TRANSACTION SUMMARY PER OUTLET
  // =========================================================

  const outletSummaries = useMemo(() => {
  const summaries: Record<string, OutletSummary> = {};

  outlets.forEach((outlet) => {
    summaries[outlet.id] = {
      total: 0,
      pending: 0,
      completed: 0,
    };
  });

  transactions.forEach((transaction) => {
    const payer = String(transaction.payer || "")
      .trim()
      .toLowerCase();

    const amount = Number(transaction.amount) || 0;

    if (!payer) return;

    const outlet = outlets.find(
      (item) =>
        String(item.name || "")
          .trim()
          .toLowerCase() === payer
    );

    if (!outlet) return;

    summaries[outlet.id].total += amount;

    const status = String(transaction.status || "")
      .trim()
      .toLowerCase();

    if (status === "pending") {
      summaries[outlet.id].pending += amount;
    }

    if (
      status === "completed" ||
      status === "complete"
    ) {
      summaries[outlet.id].completed += amount;
    }
  });

  return summaries;
}, [outlets, transactions]);

  // =========================================================
  // SORT OUTLETS
  // HIGHEST PENDING FIRST
  // =========================================================

  const sortedOutlets = useMemo(() => {
    return [...outlets].sort((a, b) => {
      const pendingA =
        outletSummaries[a.id]?.pending || 0;

      const pendingB =
        outletSummaries[b.id]?.pending || 0;

      return pendingB - pendingA;
    });
  }, [outlets, outletSummaries]);

  // =========================================================
  // FORMAT MONEY
  // =========================================================

  const formatMoney = (amount: number) => {
    return `UGX ${amount.toLocaleString()}`;
  };

  // =========================================================
  // TOTALS ACROSS ALL OUTLETS
  // =========================================================

  const grandTotals = useMemo(() => {
    return outlets.reduce(
      (result, outlet) => {
        const summary =
          outletSummaries[outlet.id] || {
            total: 0,
            pending: 0,
            completed: 0,
          };

        result.total += summary.total;
        result.pending += summary.pending;
        result.completed += summary.completed;

        return result;
      },
      {
        total: 0,
        pending: 0,
        completed: 0,
      }
    );
  }, [outlets, outletSummaries]);

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900">

      {/* =====================================================
          HEADER
      ===================================================== */}

      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

            <div>
              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/dashboard/admindashboard"
                  )
                }
                className="mb-3 text-xs font-bold text-slate-500 transition hover:text-green-600"
              >
                ← Back to Admin
              </button>

              <h1 className="text-3xl font-black tracking-tight text-slate-950">
                Outlets
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Manage customer outlets and monitor
                their transaction balances.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Active Outlets
              </p>

              <p className="mt-1 text-2xl font-black text-slate-950">
                {
                  outlets.filter(
                    (outlet) => !outlet.retired
                  ).length
                }
              </p>
            </div>

          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">

        {/* =====================================================
            OVERVIEW CARDS
        ===================================================== */}

        <section className="mb-8 grid gap-4 sm:grid-cols-3">

          {/* TOTAL */}

          <div className="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              Total Transactions
            </p>

            <p className="mt-2 text-2xl font-black text-slate-950">
              {formatMoney(grandTotals.total)}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Across all outlets
            </p>
          </div>

          {/* PENDING */}

          <div className="rounded-2xl border-2 border-orange-200 bg-orange-50 p-5 shadow-sm">
            <p className="text-[10px] font-black uppercase tracking-widest text-orange-500">
              Pending
            </p>

            <p className="mt-2 text-2xl font-black text-orange-700">
              {formatMoney(grandTotals.pending)}
            </p>

            <p className="mt-1 text-xs text-orange-600">
              Outstanding transactions
            </p>
          </div>

          {/* COMPLETED */}

          <div className="rounded-2xl border-2 border-green-200 bg-green-50 p-5 shadow-sm">
            <p className="text-[10px] font-black uppercase tracking-widest text-green-600">
              Completed
            </p>

            <p className="mt-2 text-2xl font-black text-green-700">
              {formatMoney(grandTotals.completed)}
            </p>

            <p className="mt-1 text-xs text-green-600">
              Successfully completed
            </p>
          </div>

        </section>

        {/* =====================================================
            OUTLET FORM
        ===================================================== */}

        <section className="mb-8 overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-sm">

          <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
            <h2 className="text-sm font-black uppercase tracking-widest text-slate-700">
              {editOutletId
                ? "Edit Outlet"
                : "Add New Outlet"}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Enter the customer's business information.
            </p>
          </div>

          <div className="grid gap-4 p-5 sm:grid-cols-2">

            <Input
              label="Outlet Name"
              placeholder="Business / Outlet Name"
              value={name}
              onChange={setName}
            />

            <Input
              label="TIN"
              placeholder="Tax Identification Number"
              value={tin}
              onChange={setTin}
            />

            <Input
              label="Phone"
              placeholder="Phone Number"
              value={phone}
              onChange={setPhone}
            />

            <Input
              label="Email"
              placeholder="Email Address"
              value={email}
              onChange={setEmail}
              type="email"
            />

            <div className="sm:col-span-2">
              <Input
                label="Address"
                placeholder="Physical / Business Address"
                value={address}
                onChange={setAddress}
              />
            </div>

          </div>

          <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end">

            {editOutletId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border-2 border-slate-300 bg-white px-5 py-2.5 text-xs font-black text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
            )}

            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving}
              className="rounded-xl border-2 border-green-700 bg-green-600 px-6 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : editOutletId
                ? "Update Outlet"
                : "Add Outlet"}
            </button>

          </div>
        </section>

        {/* =====================================================
            OUTLET LIST HEADER
        ===================================================== */}

        <div className="mb-4 flex items-end justify-between">

          <div>
            <h2 className="text-xl font-black text-slate-950">
              Outlet Accounts
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Sorted by highest pending amount.
            </p>
          </div>

          {loading && (
            <span className="text-xs font-bold text-slate-400">
              Loading...
            </span>
          )}

        </div>

        {/* =====================================================
            OUTLET CARDS
        ===================================================== */}

        {loading ? (
          <div className="rounded-2xl border-2 border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-bold text-slate-500">
              Loading outlets and transactions...
            </p>
          </div>
        ) : sortedOutlets.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-bold text-slate-500">
              No outlets found.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">

            {sortedOutlets.map((outlet, index) => {

              const summary =
                outletSummaries[outlet.id] || {
                  total: 0,
                  pending: 0,
                  completed: 0,
                };

              return (
                <article
                  key={outlet.id}
                  className={`overflow-hidden rounded-2xl border-2 bg-white shadow-sm transition hover:shadow-md ${
                    outlet.retired
                      ? "border-slate-200 opacity-70"
                      : summary.pending > 0
                      ? "border-orange-200"
                      : "border-slate-200"
                  }`}
                >

                  {/* CARD HEADER */}

                  <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">

                    <div className="flex min-w-0 items-start gap-3">

                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-black ${
                          summary.pending > 0
                            ? "bg-orange-100 text-orange-700"
                            : "bg-green-100 text-green-700"
                        }`}
                      >
                        {index + 1}
                      </div>

                      <div className="min-w-0">

                        <div className="flex items-center gap-2">

                          <h3 className="truncate text-base font-black text-slate-950">
                            {outlet.name}
                          </h3>

                          {outlet.retired && (
                            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[9px] font-black uppercase text-slate-500">
                              Retired
                            </span>
                          )}

                        </div>

                        <p className="mt-1 truncate text-xs text-slate-500">
                          {outlet.address ||
                            "No address provided"}
                        </p>

                      </div>
                    </div>

                    {summary.pending > 0 && (
                      <span className="shrink-0 rounded-full bg-orange-100 px-2.5 py-1 text-[9px] font-black uppercase text-orange-700">
                        Pending
                      </span>
                    )}

                  </div>

                  {/* CONTACT DETAILS */}

                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-slate-200 px-5 py-4">

                    <div>
                      <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                        TIN
                      </p>
                      <p className="mt-0.5 truncate text-xs font-bold text-slate-700">
                        {outlet.tin || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                        Phone
                      </p>
                      <p className="mt-0.5 truncate text-xs font-bold text-slate-700">
                        {outlet.phone || "—"}
                      </p>
                    </div>

                    <div className="col-span-2">
                      <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                        Email
                      </p>
                      <p className="mt-0.5 truncate text-xs font-bold text-slate-700">
                        {outlet.email || "—"}
                      </p>
                    </div>

                  </div>

                  {/* FINANCIAL CARDS */}

                  <div className="grid grid-cols-3 gap-2 p-4">

                    {/* TOTAL */}

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">

                      <p className="text-[8px] font-black uppercase tracking-wider text-slate-400">
                        Total
                      </p>

                      <p className="mt-1 text-sm font-black text-slate-900">
                        {formatMoney(
                          summary.total
                        )}
                      </p>

                    </div>

                    {/* PENDING */}

                    <div className="rounded-xl border border-orange-200 bg-orange-50 p-3">

                      <p className="text-[8px] font-black uppercase tracking-wider text-orange-500">
                        Pending
                      </p>

                      <p className="mt-1 text-sm font-black text-orange-700">
                        {formatMoney(
                          summary.pending
                        )}
                      </p>

                    </div>

                    {/* COMPLETED */}

                    <div className="rounded-xl border border-green-200 bg-green-50 p-3">

                      <p className="text-[8px] font-black uppercase tracking-wider text-green-600">
                        Completed
                      </p>

                      <p className="mt-1 text-sm font-black text-green-700">
                        {formatMoney(
                          summary.completed
                        )}
                      </p>

                    </div>

                  </div>

                  {/* ACTIONS */}

                  <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">

                    {!outlet.retired && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            handleEdit(outlet)
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-[10px] font-black text-slate-700 hover:bg-slate-100"
                        >
                          ✏️ Edit
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleRetire(outlet)
                          }
                          className="rounded-lg border border-orange-200 bg-white px-3 py-2 text-[10px] font-black text-orange-600 hover:bg-orange-50"
                        >
                          🛑 Retire
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        handleDelete(outlet.id)
                      }
                      className="rounded-lg border border-red-200 bg-white px-3 py-2 text-[10px] font-black text-red-600 hover:bg-red-50"
                    >
                      🗑 Delete
                    </button>

                  </div>

                </article>
              );
            })}

          </div>
        )}

      </div>
    </main>
  );
}

// =========================================================
// INPUT COMPONENT
// =========================================================

function Input({
  label,
  placeholder,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-500">
        {label}
      </label>

      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-green-500 focus:ring-4 focus:ring-green-500/10"
      />
    </div>
  );
}