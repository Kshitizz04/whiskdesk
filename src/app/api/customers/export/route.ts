import { NextResponse } from "next/server";
import * as XLSX from "xlsx";

import { getCustomerExportData } from "@/lib/customers/customer-data";

function formatDate(value: Date | null) {
  return value
    ? new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(value)
    : "";
}

export async function GET(request: Request) {
  const params = Object.fromEntries(
    new URL(request.url).searchParams.entries(),
  );
  try {
    const customers = await getCustomerExportData(params);
    const sheet = XLSX.utils.aoa_to_sheet([
      [
        "Customer name",
        "Phone",
        "WhatsApp phone",
        "Tags",
        "Primary address",
        "City",
        "State",
        "Orders",
        "Total spent",
        "Last order",
        "Created at",
      ],
      ...customers.map((customer) => [
        customer.name,
        customer.phone,
        customer.whatsappPhone ?? "",
        (customer.tags ?? []).join(", "),
        customer.address
          ? [customer.address.label, customer.address.line1]
              .filter(Boolean)
              .join(" · ")
          : "",
        customer.address?.city ?? "",
        customer.address?.state ?? "",
        customer.orderCount,
        Number(customer.totalSpent),
        formatDate(customer.lastOrderAt),
        formatDate(customer.createdAt),
      ]),
    ]);
    sheet["!cols"] = [24, 16, 18, 24, 40, 18, 18, 10, 16, 16, 16].map(
      (wch) => ({ wch }),
    );
    for (let row = 2; row <= customers.length + 1; row += 1)
      sheet[`I${row}`].z = "₹#,##0.00";
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Customers");
    const file = XLSX.write(workbook, { bookType: "xlsx", type: "buffer" });
    return new NextResponse(file, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="whiskdesk-customers-${params.createdFrom ?? "export"}-to-${params.createdTo ?? "export"}.xlsx"`,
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
            : "Customers could not be exported.",
      },
      { status: 400 },
    );
  }
}
