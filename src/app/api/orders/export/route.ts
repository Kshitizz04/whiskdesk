import { NextResponse } from "next/server";
import * as XLSX from "xlsx";

import { getOrderExportData } from "@/lib/orders/order-data";
import {
  fulfillmentModeLabel,
  orderPaymentStatusLabel,
  orderSourceLabel,
  orderStatusLabel,
} from "@/lib/orders/order-options";

function formatCurrency(value: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value));
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(value);
}

export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());

  try {
    const orders = await getOrderExportData(params);
    const data = [
      ["Order number", "Scheduled date", "Scheduled time / slot", "Customer name", "Customer phone", "Items", "Fulfillment", "Order status", "Payment status", "Order value", "Source", "Customer note", "Created at"],
      ...orders.map((order) => [
        order.orderNumber,
        order.scheduledDate,
        [order.requestedTime, order.slotName].filter(Boolean).join(" · "),
        order.customerName,
        order.customerPhone,
        order.itemsSummary,
        fulfillmentModeLabel(order.fulfillmentMode),
        orderStatusLabel(order.status),
        orderPaymentStatusLabel(order.paymentStatus),
        formatCurrency(order.totalAmount),
        orderSourceLabel(order.source),
        order.notes ?? "",
        formatDate(order.createdAt),
      ]),
    ];
    const worksheet = XLSX.utils.aoa_to_sheet(data);
    worksheet["!cols"] = [
      { wch: 16 }, { wch: 16 }, { wch: 22 }, { wch: 24 }, { wch: 16 }, { wch: 42 }, { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 16 }, { wch: 14 }, { wch: 32 }, { wch: 16 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Orders");
    const file = XLSX.write(workbook, { bookType: "xlsx", type: "buffer" });
    const from = params.createdFrom ?? "orders";
    const to = params.createdTo ?? "export";

    return new NextResponse(file, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="whiskdesk-orders-${from}-to-${to}.xlsx"`,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Orders could not be exported.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
