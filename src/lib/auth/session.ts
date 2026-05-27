import "server-only";

import type { User } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";

export async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
}

export function getCurrentTenantId(user: Pick<User, "id" | "app_metadata">) {
  const claimTenantId = user.app_metadata?.tenant_id;
  return typeof claimTenantId === "string" && claimTenantId.length > 0 ? claimTenantId : user.id;
}
