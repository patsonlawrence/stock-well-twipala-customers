"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  getDocs,
  orderBy,
  query,
} from "firebase/firestore";
import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/firebase";

import ProtectedRoute from "@/app/components/ProtectedRoute";

type Item = {
  productId?: string;
  productName?: string;
  productQty?: number;
  ProductPrice?: number;
};

type Order = {
  OrderId: string;
  customer?: string;
  orderNumber?: string;
  orderedItems?: Item[];
  orderTotal?: number;
  orderedBy?: string;
  createdAt?: any;
  resolved?: boolean;
};

type Outlet = {
  id: string;

  // Possible outlet name fields
  name?: string;
  outletName?: string;
  OutletName?: string;
  customer?: string;
  customerName?: string;

  // Contact information
  address?: string;
  Address?: string;

  email?: string;
  Email?: string;

  phone?: string;
  Phone?: string;
  telephone?: string;
  Telephone?: string;

  tin?: string;
  TIN?: string;
};

export default function InvoicingPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);

  const [loading, setLoading] = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState("");

  // ==================================================
  // TWIPALA COMPANY DETAILS
  // ==================================================

  const companyName = "TWIPALA HOLDINGS LTD";
  const companyTagline = "LET'S GROW TOGETHER";
  const companyPhone = "0709095815";
  const companyEmail = "twipalaholdings@gmail.com";
  const companyTIN = "1018404757";

  const equityBank = "1032202358171";
  const stanbicBank = "9030025256467";

  // ==================================================
  // LOAD ORDERS + OUTLETS
  // ==================================================

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);

      try {
        // ----------------------------------------------
        // ORDERS
        // ----------------------------------------------

        const ordersQuery = query(
          collection(db, "orders"),
          orderBy("createdAt", "desc")
        );

        const ordersSnap = await getDocs(ordersQuery);

        const orderList = ordersSnap.docs.map((doc) => ({
          OrderId: doc.id,
          ...(doc.data() as any),
        })) as Order[];

        setOrders(orderList);

        if (orderList.length > 0) {
          setSelectedOrderId(orderList[0].OrderId);
        }

        // ----------------------------------------------
        // OUTLETS
        // ----------------------------------------------

        const outletsSnap = await getDocs(
          collection(db, "Outlets")
        );

        const outletList = outletsSnap.docs.map((doc) => ({
          id: doc.id,
          ...(doc.data() as any),
        })) as Outlet[];

        setOutlets(outletList);

        console.log("Orders:", orderList);
        console.log("Outlets:", outletList);
      } catch (error) {
        console.error("Failed to load invoicing data:", error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  // ==================================================
  // SELECTED ORDER
  // ==================================================

  const selectedOrder = useMemo(() => {
    return orders.find(
      (order) => order.OrderId === selectedOrderId
    );
  }, [orders, selectedOrderId]);

  // ==================================================
  // FIND OUTLET
  // ==================================================

  const selectedOutlet = useMemo(() => {
    if (!selectedOrder?.customer) {
      return undefined;
    }

    const customerName = String(
      selectedOrder.customer
    )
      .trim()
      .toLowerCase();

    if (!customerName) {
      return undefined;
    }

    return outlets.find((outlet) => {
      const possibleNames = [
        outlet.name,
        outlet.outletName,
        outlet.OutletName,
        outlet.customer,
        outlet.customerName,
      ];

      return possibleNames.some(
        (name) =>
          name &&
          String(name).trim().toLowerCase() === customerName
      );
    });
  }, [outlets, selectedOrder]);

  // ==================================================
  // OUTLET DETAILS
  // ==================================================

  const outletName =
    selectedOutlet?.outletName ||
    selectedOutlet?.OutletName ||
    selectedOutlet?.name ||
    selectedOutlet?.customerName ||
    selectedOutlet?.customer ||
    selectedOrder?.customer ||
    "Customer Outlet";

  const outletAddress =
    selectedOutlet?.address ||
    selectedOutlet?.Address ||
    "Address not provided";

  const outletPhone =
    selectedOutlet?.phone ||
    selectedOutlet?.Phone ||
    selectedOutlet?.telephone ||
    selectedOutlet?.Telephone ||
    "Phone not provided";

  const outletEmail =
    selectedOutlet?.email ||
    selectedOutlet?.Email ||
    "Email not provided";

  const outletTIN =
    selectedOutlet?.tin ||
    selectedOutlet?.TIN ||
    "TIN not provided";

  // ==================================================
  // INVOICE INFORMATION
  // ==================================================

  const invoiceNumber = selectedOrder
    ? `REF-${selectedOrder.orderNumber || selectedOrder.OrderId}`
    : "REF-0000";

    const invoiceDate =
  selectedOrder?.createdAt
    ?.toDate?.()
    ?.toLocaleDateString("en-GB") ||
  new Date().toLocaleDateString("en-GB");

const orderDate =
  selectedOrder?.createdAt
    ?.toDate?.()
    ?.toLocaleDateString("en-GB") ||
  "—";

  // ==================================================
  // TOTAL
  // ==================================================

  const calculateTotal = (order: Order) => {
    return (order.orderedItems || []).reduce(
      (total, item) => {
        const quantity = Number(item.productQty) || 0;
        const price = Number(item.ProductPrice) || 0;

        return total + quantity * price;
      },
      0
    );
  };

  // ==================================================
  // PRINT
  // ==================================================

  const printInvoice = () => {
    window.print();
  };

  // ==================================================
  // RENDER
  // ==================================================

  return (
    <ProtectedRoute
      allowedRoles={[
        "admin",
        "superuser",
        "manager",
      ]}
    >
      <main className="min-h-screen bg-slate-100 text-slate-900 print:bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 print:max-w-none print:px-0 print:py-0">

          {/* ==================================================
              PAGE HEADER
          ================================================== */}

          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between print:hidden">
            <div>
              <div className="mb-1 flex items-center gap-2 text-xs text-slate-500">
                <Link
                  href="/dashboard/admindashboard"
                  className="font-semibold hover:text-green-600"
                >
                  Dashboard
                </Link>

                <span>/</span>

                <span className="font-semibold text-slate-700">
                  Invoicing
                </span>
              </div>

              <h1 className="text-2xl font-black tracking-tight">
                Invoicing
              </h1>

              <p className="mt-1 text-xs text-slate-500">
                Create and print invoices from existing customer
                orders.
              </p>
            </div>

            <Link
              href="/orderadmin"
              className="rounded-lg border-2 border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              Go to Orders
            </Link>
          </div>

          {/* ==================================================
              ORDER SELECTOR
          ================================================== */}

          <section className="mb-5 rounded-xl border-2 border-slate-300 bg-white p-4 shadow-sm print:hidden">
            <label className="mb-2 block text-xs font-black uppercase tracking-wide text-slate-600">
              Select Order
            </label>

            {loading ? (
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                Loading orders...
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600">
                No orders found.
              </div>
            ) : (
              <select
                value={selectedOrderId}
                onChange={(e) =>
                  setSelectedOrderId(e.target.value)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/10"
              >
                <option value="">
                  Select an order...
                </option>

                {orders.map((order) => (
                  <option
                    key={order.OrderId}
                    value={order.OrderId}
                  >
                    {order.orderNumber || order.OrderId}
                    {" - "}
                    {order.customer || "Unknown Customer"}
                  </option>
                ))}
              </select>
            )}
          </section>

          {/* ==================================================
              INVOICE
          ================================================== */}

          {selectedOrder ? (
            <section
              id="invoice"
              className="mx-auto w-full max-w-[210mm] overflow-hidden border-2 border-slate-900 bg-white shadow-lg print:max-w-none print:border-2 print:border-slate-900 print:shadow-none"
            >

              {/* ==================================================
                  HEADER
              ================================================== */}

              <div className="border-b-4 border-slate-900 px-6 py-5 sm:px-8">

                <div className="flex items-start justify-between gap-6">

                  {/* TWIPALA */}

                  <div className="flex items-center gap-4">

                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[18px] border-2 border-slate-900 bg-white p-1">
                      <Image
                        src="/icons/twipalalogo.PNG"
                        alt="Twipala Logo"
                        fill
                        sizes="64px"
                        className="rounded-[14px] object-cover"
                        priority
                      />
                    </div>

                    <div>
                      <h1 className="text-xl font-black tracking-[0.1em] text-slate-950">
                        {companyName}
                      </h1>

                      <p className="mt-0.5 text-[9px] font-black uppercase tracking-[0.28em] text-orange-500">
                        {companyTagline}
                      </p>

                      <div className="mt-2 space-y-0.5 text-[9px] text-slate-600">

                        <p>
                          <span className="font-black">
                            TIN:
                          </span>{" "}
                          {companyTIN}
                        </p>

                        <p>
                          <span className="font-black">
                            TEL:
                          </span>{" "}
                          {companyPhone}
                        </p>

                        <p>
                          <span className="font-black">
                            EMAIL:
                          </span>{" "}
                          {companyEmail}
                        </p>

                      </div>
                    </div>
                  </div>

                  {/* INVOICE DETAILS */}

                  <div className="text-right">

                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-orange-500">
                      ORDER QUOTATION
                    </p>

                    <h2 className="mt-1 text-2xl font-black">
                      {invoiceNumber}
                    </h2>

                    <div className="mt-2 space-y-0.5 text-[10px] text-slate-600">

                      <p>
                        <span className="font-bold">
                          Date:
                        </span>{" "}
                        {invoiceDate}
                      </p>

                      <p>
                        <span className="font-bold">
                          Order:
                        </span>{" "}
                        #{selectedOrder.orderNumber || "N/A"}
                      </p>

                    </div>
                  </div>
                </div>
              </div>

              {/* ==================================================
                  CUSTOMER DETAILS
              ================================================== */}

              <div className="grid grid-cols-2 border-b-2 border-slate-900">

                {/* BILL TO */}

                <div className="border-r-2 border-slate-900 px-6 py-4 sm:px-8">

                  <p className="text-[9px] font-black uppercase tracking-[0.15em] text-slate-500">
                    Bill To
                  </p>

                  <h3 className="mt-1.5 text-sm font-black">
                    {outletName}
                  </h3>

                  <div className="mt-2 space-y-0.5 text-[9px] text-slate-600">

                    <p>
                      <span className="font-black">
                        Address:
                      </span>{" "}
                      {outletAddress}
                    </p>

                    <p>
                      <span className="font-black">
                        Phone:
                      </span>{" "}
                      {outletPhone}
                    </p>

                    <p>
                      <span className="font-black">
                        Email:
                      </span>{" "}
                      {outletEmail}
                    </p>

                    <p>
                      <span className="font-black">
                        TIN:
                      </span>{" "}
                      {outletTIN}
                    </p>

                  </div>

                </div>
                

                {/* ORDER INFO */}

<div className="px-6 py-4 text-right sm:px-8">

  <p className="text-[9px] font-black uppercase tracking-[0.15em] text-slate-500">
    Order Information
  </p>

  <p className="mt-1.5 text-[10px] text-slate-700">
    <span className="font-bold">
      Order:
    </span>{" "}
    #{selectedOrder.orderNumber}
  </p>

  <p className="mt-0.5 text-[10px] text-slate-700">
    <span className="font-bold">
      Order Date:
    </span>{" "}
    {orderDate}
  </p>

  <p className="mt-0.5 text-[10px] text-slate-700">
    <span className="font-bold">
      Ordered By:
    </span>{" "}
    {selectedOrder.orderedBy || "Unknown"}
  </p>

  <p className="mt-0.5 text-[10px] text-slate-700">
    <span className="font-bold">
      Status:
    </span>{" "}
    {selectedOrder.resolved
      ? "Resolved"
      : "Pending"}
  </p>

</div>
</div>

              {/* ==================================================
                  ITEMS TABLE
              ================================================== */}

              <div className="px-5 py-5 sm:px-8">

                <div className="overflow-hidden border-2 border-slate-900">

                  <table className="w-full border-collapse">

                    <thead>
                      <tr className="border-b-2 border-slate-900 bg-slate-100">

                        <th className="w-10 border-r border-slate-400 px-2 py-2 text-center text-[9px] font-black uppercase">
                          #
                        </th>

                        <th className="px-3 py-2 text-left text-[9px] font-black uppercase">
                          Item Description
                        </th>

                        <th className="w-16 border-l border-slate-300 px-2 py-2 text-center text-[9px] font-black uppercase">
                          Qty
                        </th>

                        <th className="w-28 border-l border-slate-300 px-2 py-2 text-right text-[9px] font-black uppercase">
                          Unit Price
                        </th>

                        <th className="w-32 border-l border-slate-300 px-2 py-2 text-right text-[9px] font-black uppercase">
                          Amount
                        </th>

                      </tr>
                    </thead>

                    <tbody>

                      {(selectedOrder.orderedItems || []).map(
                        (item, index) => {
                          const quantity =
                            Number(item.productQty) || 0;

                          const price =
                            Number(item.ProductPrice) || 0;

                          const amount =
                            quantity * price;

                          return (
                            <tr
                              key={`${item.productId || "item"}-${index}`}
                              className="border-b border-slate-300 last:border-b-0"
                            >

                              <td className="border-r border-slate-300 px-2 py-2.5 text-center text-[10px] font-bold text-slate-600">
                                {index + 1}
                              </td>

                              <td className="px-3 py-2.5 text-[10px] font-semibold text-slate-800">
                                {item.productName || "Unnamed Item"}
                              </td>

                              <td className="border-l border-slate-200 px-2 py-2.5 text-center text-[10px] font-bold">
                                {quantity}
                              </td>

                              <td className="border-l border-slate-200 px-2 py-2.5 text-right text-[10px]">
                                {price.toLocaleString()}
                              </td>

                              <td className="border-l border-slate-200 px-2 py-2.5 text-right text-[10px] font-black">
                                {amount.toLocaleString()}
                              </td>

                            </tr>
                          );
                        }
                      )}

                    </tbody>
                  </table>
                </div>

                {/* ==================================================
                    PAYMENT + TOTALS
                ================================================== */}

                <div className="mt-5 grid grid-cols-2 gap-8 border-t-2 border-slate-900 pt-5">

                  {/* PAYMENT DETAILS */}

                  <div>

                    <p className="text-[9px] font-black uppercase tracking-[0.15em] text-slate-500">
                      Payment Details
                    </p>

                    <div className="mt-2 space-y-1.5 text-[10px]">

                      <p>
                        <span className="font-black">
                          Equity Bank:
                        </span>{" "}
                        {equityBank}
                      </p>

                      <p>
                        <span className="font-black">
                          Stanbic Bank:
                        </span>{" "}
                        {stanbicBank}
                      </p>

                    </div>

                  </div>

                  {/* TOTALS */}

                  <div className="flex justify-end">

                    <div className="w-full max-w-xs border-2 border-slate-900">

                      <div className="flex items-center justify-between border-b border-slate-300 px-3 py-2">

                        <span className="text-[10px] font-bold text-slate-600">
                          Subtotal
                        </span>

                        <span className="text-[10px] font-bold">
                          UGX{" "}
                          {calculateTotal(
                            selectedOrder
                          ).toLocaleString()}
                        </span>

                      </div>

                      <div className="flex items-center justify-between bg-slate-100 px-3 py-3">

                        <span className="text-xs font-black">
                          TOTAL
                        </span>

                        <span className="text-base font-black">
                          UGX{" "}
                          {calculateTotal(
                            selectedOrder
                          ).toLocaleString()}
                        </span>

                      </div>

                    </div>
                  </div>
                </div>

                {/* ==================================================
                    FOOTER
                ================================================== */}

                <div className="mt-6 border-t border-slate-300 pt-4 text-center">

                  <p className="text-xs font-black text-slate-800">
                    Thank you for your business!
                  </p>

                  <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-orange-500">
                    {companyTagline}
                  </p>

                  <p className="mt-1.5 text-[8px] text-slate-400">
                    This invoice was generated from order #
                    {selectedOrder.orderNumber || "N/A"}.
                  </p>

                </div>

              </div>
            </section>
          ) : (
            <div className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-10 text-center print:hidden">
              <p className="text-sm font-bold text-slate-500">
                Select an order to generate an invoice.
              </p>
            </div>
          )}

          {/* ==================================================
              ACTION BUTTONS
          ================================================== */}

          {selectedOrder && (
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end print:hidden">

              <button
                type="button"
                onClick={printInvoice}
                className="rounded-lg border-2 border-slate-900 bg-slate-900 px-6 py-2.5 text-xs font-black text-white transition hover:bg-slate-800"
              >
                🖨 Print Invoice
              </button>

              <Link
                href="/dashboard/admindashboard"
                className="rounded-lg border-2 border-slate-300 bg-white px-6 py-2.5 text-center text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Back to Dashboard
              </Link>

            </div>
          )}

        </div>

        {/* ==================================================
            PRINT CSS
        ================================================== */}

        <style jsx global>{`
          @media print {
            @page {
              size: A4 portrait;
              margin: 8mm;
            }

            html,
            body {
              width: 210mm;
              min-height: 297mm;
              margin: 0;
              padding: 0;
              background: white !important;
            }

            body {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }

            #invoice {
              width: 194mm !important;
              max-width: 194mm !important;
              min-height: 281mm !important;
              margin: 0 auto !important;
              border: 2px solid #0f172a !important;
              box-shadow: none !important;
            }

            #invoice table {
              width: 100% !important;
            }

            #invoice tr {
              page-break-inside: avoid;
            }

            #invoice .border-b-4 {
              border-bottom-width: 4px !important;
            }

            * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
          }
        `}</style>
      </main>
    </ProtectedRoute>
  );
}