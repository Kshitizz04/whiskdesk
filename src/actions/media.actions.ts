"use server";

import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import { db, mediaAssets, menuItems, tenants } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

export const MEDIA_BUCKET = "media";

export type MediaOwnerType = "tenant" | "menu_item";
export type MediaUsage = "business_image" | "menu_item_image";

export type PrepareMediaUploadInput = {
  ownerType: MediaOwnerType;
  ownerId?: string;
  usage: MediaUsage;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

export type CompleteMediaUploadInput = PrepareMediaUploadInput & {
  objectPath: string;
};

export type PreparedMediaUpload = {
  bucket: typeof MEDIA_BUCKET;
  objectPath: string;
  publicUrl: string;
  token: string;
  signedUrl: string;
};

const IMAGE_MIME_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
} as const;

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

function assertImageUpload(input: PrepareMediaUploadInput) {
  if (!(input.mimeType in IMAGE_MIME_EXTENSIONS)) {
    throw new Error("Only JPG, PNG, WebP, and GIF images are supported.");
  }

  if (!Number.isInteger(input.sizeBytes) || input.sizeBytes <= 0) {
    throw new Error("Image size is required.");
  }

  if (input.sizeBytes > MAX_IMAGE_SIZE_BYTES) {
    throw new Error("Images must be 5 MB or smaller.");
  }

  if (input.ownerType === "tenant" && input.usage !== "business_image") {
    throw new Error("Tenant uploads must use business_image.");
  }

  if (input.ownerType === "menu_item" && input.usage !== "menu_item_image") {
    throw new Error("Menu item uploads must use menu_item_image.");
  }
}

function extensionForMimeType(mimeType: string) {
  return IMAGE_MIME_EXTENSIONS[mimeType as keyof typeof IMAGE_MIME_EXTENSIONS];
}

async function getAuthenticatedTenant() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must be signed in to upload media.");
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    throw new Error("Tenant profile is missing.");
  }

  return { tenantId: getCurrentTenantId(user) };
}

async function resolveOwnerId(input: PrepareMediaUploadInput, tenantId: string) {
  if (input.ownerType === "tenant") {
    return tenantId;
  }

  if (!input.ownerId) {
    throw new Error("Menu item uploads require an ownerId.");
  }

  const [menuItem] = await db
    .select({ id: menuItems.id })
    .from(menuItems)
    .where(and(eq(menuItems.tenantId, tenantId), eq(menuItems.id, input.ownerId)))
    .limit(1);

  if (!menuItem) {
    throw new Error("Menu item was not found for this tenant.");
  }

  return menuItem.id;
}

function createObjectPath(input: PrepareMediaUploadInput, tenantId: string, ownerId: string) {
  const extension = extensionForMimeType(input.mimeType);
  return `${tenantId}/${input.ownerType}/${ownerId}/${input.usage}/${randomUUID()}.${extension}`;
}

function assertOwnerObjectPath(
  objectPath: string,
  input: PrepareMediaUploadInput,
  tenantId: string,
  ownerId: string,
) {
  const expectedPrefix = `${tenantId}/${input.ownerType}/${ownerId}/${input.usage}/`;

  if (!objectPath.startsWith(expectedPrefix)) {
    throw new Error("Media object path does not match the current tenant owner.");
  }
}

export async function prepareMediaUpload(
  input: PrepareMediaUploadInput,
): Promise<PreparedMediaUpload> {
  assertImageUpload(input);

  const { tenantId } = await getAuthenticatedTenant();
  const ownerId = await resolveOwnerId(input, tenantId);
  const objectPath = createObjectPath(input, tenantId, ownerId);
  const supabase = await createClient();
  const bucket = supabase.storage.from(MEDIA_BUCKET);
  const { data: signedUpload, error } = await bucket.createSignedUploadUrl(objectPath);

  if (error) {
    throw new Error(error.message);
  }

  const {
    data: { publicUrl },
  } = bucket.getPublicUrl(objectPath);

  return {
    bucket: MEDIA_BUCKET,
    objectPath,
    publicUrl,
    token: signedUpload.token,
    signedUrl: signedUpload.signedUrl,
  };
}

export async function completeMediaUpload(input: CompleteMediaUploadInput) {
  assertImageUpload(input);

  const { tenantId } = await getAuthenticatedTenant();
  const ownerId = await resolveOwnerId(input, tenantId);
  assertOwnerObjectPath(input.objectPath, input, tenantId, ownerId);

  const supabase = await createClient();
  const {
    data: { publicUrl },
  } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(input.objectPath);

  const [asset] = await db
    .insert(mediaAssets)
    .values({
      tenantId,
      bucket: MEDIA_BUCKET,
      objectPath: input.objectPath,
      publicUrl,
      mediaType: "image",
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      ownerType: input.ownerType,
      ownerId,
      usage: input.usage,
    })
    .returning();

  if (input.ownerType === "tenant") {
    await db
      .update(tenants)
      .set({ businessImageUrl: publicUrl })
      .where(eq(tenants.id, tenantId));
    revalidatePath("/organisation");
  } else {
    await db
      .update(menuItems)
      .set({ imageUrl: publicUrl })
      .where(and(eq(menuItems.tenantId, tenantId), eq(menuItems.id, ownerId)));
  }

  return { asset };
}
