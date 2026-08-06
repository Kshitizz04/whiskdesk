import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { getPaymentExportData } from "@/lib/payments/payment-data";
import {
  paymentMethodLabel,
  paymentStatusLabel,
} from "@/lib/payments/payment-options";
const date = (value: Date | null) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(value)
    : "";
export async function GET(request: Request) {
  const params = Object.fromEntries(
    new URL(request.url).searchParams.entries(),
  );
  try {
    const payments = await getPaymentExportData(params);
    const sheet = XLSX.utils.aoa_to_sheet([
      [
        "Customer name",
        "Customer phone",
        "Amount",
        "Status",
        "Method",
        "Paid at",
        "Created at",
        "Provider",
        "Provider reference",
        "UPI reference",
        "Notes",
      ],
      ...payments.map((payment) => [
        payment.customerName,
        payment.customerPhone,
        Number(payment.amount),
        paymentStatusLabel(payment.status),
        paymentMethodLabel(payment.method),
        date(payment.paidAt),
        date(payment.createdAt),
        payment.provider ?? "",
        payment.providerPaymentId ?? "",
        payment.upiRef ?? "",
        payment.notes ?? "",
      ]),
    ]);
    sheet["!cols"] = [24, 18, 16, 14, 16, 16, 16, 20, 22, 18, 42].map(
      (wch) => ({ wch }),
    );
    for (let row = 2; row <= payments.length + 1; row += 1)
      sheet[`C${row}`].z = "₹#,##0.00";
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Payments");
    const file = XLSX.write(workbook, { bookType: "xlsx", type: "buffer" });
    return new NextResponse(file, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="whiskdesk-payments-${params.createdFrom ?? "export"}-to-${params.createdTo ?? "export"}.xlsx"`,
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Payments could not be exported.",
      },
      { status: 400 },
    );
  }
}
