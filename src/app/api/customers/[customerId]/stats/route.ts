import { NextResponse } from "next/server";

import { getTenantCustomerStats } from "@/lib/customers/customer-data";

type CustomerStatsRouteContext = {
  params: Promise<{ customerId: string }>;
};

export async function GET(_request: Request, { params }: CustomerStatsRouteContext) {
  const { customerId } = await params;
  const stats = await getTenantCustomerStats(customerId);

  if (!stats) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  return NextResponse.json(stats);
}
