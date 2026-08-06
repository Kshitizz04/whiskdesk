import { NextResponse } from "next/server";
import * as XLSX from "xlsx";

import { getSubscriptionExportData } from "@/lib/subscriptions/subscription-data";
import { subscriptionBillingCycleLabel, subscriptionStatusLabel } from "@/lib/subscriptions/subscription-options";

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(value);
}

export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());

  try {
    const subscriptions = await getSubscriptionExportData(params);
    const worksheet = XLSX.utils.aoa_to_sheet([
      ["Subscription number", "Customer name", "Customer phone", "Service", "Status", "Billing cycle", "Cycle value", "Start date", "End date", "Created at"],
      ...subscriptions.map((subscription) => [
        subscription.subscriptionNumber,
        subscription.customerName,
        subscription.customerPhone,
        subscription.serviceSummary ?? "",
        subscriptionStatusLabel(subscription.status),
        subscriptionBillingCycleLabel(subscription.billingCycle),
        Number(subscription.totalAmount),
        subscription.startDate,
        subscription.endDate,
        formatDate(subscription.createdAt),
      ]),
    ]);
    worksheet["!cols"] = [{ wch: 20 }, { wch: 24 }, { wch: 16 }, { wch: 42 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 16 }];
    for (let row = 2; row <= subscriptions.length + 1; row += 1) worksheet[`G${row}`].z = "₹#,##0.00";

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Subscriptions");
    const file = XLSX.write(workbook, { bookType: "xlsx", type: "buffer" });
    const from = params.createdFrom ?? "subscriptions";
    const to = params.createdTo ?? "export";

    return new NextResponse(file, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="whiskdesk-subscriptions-${from}-to-${to}.xlsx"`,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Subscriptions could not be exported.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
