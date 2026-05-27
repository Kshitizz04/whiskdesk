"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

export type AuthFormState = {
  fields?: {
    businessName?: string;
    email?: string;
    ownerName?: string;
    phone?: string;
  };
  message: string;
  success?: boolean;
};

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

const signupSchema = z.object({
  businessName: z.string().trim().min(2, "Enter your business name."),
  ownerName: z.string().trim().min(2, "Enter your name."),
  phone: z.string().trim().min(8, "Enter a valid phone number."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters for your password."),
});

function getString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

export async function login(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const fields = {
    email: getString(formData, "email").trim(),
  };
  const parsed = loginSchema.safeParse({
    email: fields.email,
    password: getString(formData, "password"),
  });

  if (!parsed.success) {
    return { fields, message: firstIssue(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { fields, message: error.message };
  }

  if (data.user) {
    await ensureTenantForUser(data.user);
  }

  redirect("/dashboard");
}

export async function signup(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const fields = {
    businessName: getString(formData, "businessName").trim(),
    ownerName: getString(formData, "ownerName").trim(),
    phone: getString(formData, "phone").trim(),
    email: getString(formData, "email").trim(),
  };
  const parsed = signupSchema.safeParse({
    ...fields,
    password: getString(formData, "password"),
  });

  if (!parsed.success) {
    return { fields, message: firstIssue(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        business_name: parsed.data.businessName,
        owner_name: parsed.data.ownerName,
        phone: parsed.data.phone,
      },
    },
  });

  if (error) {
    return { fields, message: error.message };
  }

  if (!data.user) {
    return { fields, message: "Could not create your account. Please try again." };
  }

  try {
    await ensureTenantForUser(data.user, {
      businessName: parsed.data.businessName,
      ownerName: parsed.data.ownerName,
      email: parsed.data.email,
      phone: parsed.data.phone,
    });
  } catch (error) {
    console.error("Tenant setup failed after Supabase signup", error);
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    const isAuthFailure = code === "28P01";

    return {
      fields,
      message: isAuthFailure
        ? "Account was created, but business setup could not connect to the database. Check DATABASE_URL pooler credentials."
        : "Account was created, but business setup failed. Please contact support.",
    };
  }

  if (!data.session) {
    return {
      message: "Account created. Check your email to confirm your account, then sign in.",
      fields,
      success: true,
    };
  }

  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
