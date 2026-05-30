import "server-only";

import { and, eq, inArray, isNull, lte } from "drizzle-orm";

import { db, mediaAssets } from "@/lib/db";
import { MEDIA_BUCKET, type MediaOwnerType, type MediaUsage } from "@/lib/media/types";
import { createAdminClient } from "@/lib/supabase/admin";

const MEDIA_DELETE_GRACE_MS = 60 * 60 * 1000;
const MAX_STORAGE_REMOVE_BATCH = 1000;

export function mediaDeleteAfter() {
  return new Date(Date.now() + MEDIA_DELETE_GRACE_MS);
}

type QueueMediaAssetDeletionByPublicUrlInput = {
  tenantId: string;
  ownerType: MediaOwnerType;
  ownerId: string;
  usage: MediaUsage;
  publicUrl: string | null;
};

export async function queueMediaAssetDeletionByPublicUrl(
  input: QueueMediaAssetDeletionByPublicUrlInput,
) {
  if (!input.publicUrl) {
    return;
  }

  await db
    .update(mediaAssets)
    .set({
      status: "pending_delete",
      deleteAfter: mediaDeleteAfter(),
      deletedAt: null,
      deleteError: null,
    })
    .where(
      and(
        eq(mediaAssets.tenantId, input.tenantId),
        eq(mediaAssets.ownerType, input.ownerType),
        eq(mediaAssets.ownerId, input.ownerId),
        eq(mediaAssets.usage, input.usage),
        eq(mediaAssets.publicUrl, input.publicUrl),
        isNull(mediaAssets.deletedAt),
      ),
    );
}

type QueueMediaAssetDeletionByOwnerIdsInput = {
  tenantId: string;
  ownerType: MediaOwnerType;
  ownerIds: string[];
  usage: MediaUsage;
};

export async function queueMediaAssetDeletionByOwnerIds(
  input: QueueMediaAssetDeletionByOwnerIdsInput,
) {
  if (input.ownerIds.length === 0) {
    return;
  }

  await db
    .update(mediaAssets)
    .set({
      status: "pending_delete",
      deleteAfter: mediaDeleteAfter(),
      deletedAt: null,
      deleteError: null,
    })
    .where(
      and(
        eq(mediaAssets.tenantId, input.tenantId),
        eq(mediaAssets.ownerType, input.ownerType),
        inArray(mediaAssets.ownerId, input.ownerIds),
        eq(mediaAssets.usage, input.usage),
        isNull(mediaAssets.deletedAt),
      ),
    );
}

export async function runPendingMediaCleanup(limit = MAX_STORAGE_REMOVE_BATCH) {
  const safeLimit = Math.min(Math.max(limit, 1), MAX_STORAGE_REMOVE_BATCH);
  const dueAssets = await db
    .select({
      id: mediaAssets.id,
      bucket: mediaAssets.bucket,
      objectPath: mediaAssets.objectPath,
    })
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.status, "pending_delete"),
        lte(mediaAssets.deleteAfter, new Date()),
        isNull(mediaAssets.deletedAt),
      ),
    )
    .limit(safeLimit);

  if (dueAssets.length === 0) {
    return { deleted: 0, failed: 0 };
  }

  const supabase = createAdminClient();
  let deleted = 0;
  let failed = 0;

  for (const bucket of new Set(dueAssets.map((asset) => asset.bucket || MEDIA_BUCKET))) {
    const bucketAssets = dueAssets.filter((asset) => asset.bucket === bucket);
    const { error } = await supabase.storage
      .from(bucket)
      .remove(bucketAssets.map((asset) => asset.objectPath));

    if (error) {
      failed += bucketAssets.length;
      await db
        .update(mediaAssets)
        .set({
          status: "delete_failed",
          deleteError: error.message,
        })
        .where(
          and(
            inArray(
              mediaAssets.id,
              bucketAssets.map((asset) => asset.id),
            ),
            isNull(mediaAssets.deletedAt),
          ),
        );
      continue;
    }

    deleted += bucketAssets.length;
    await db
      .update(mediaAssets)
      .set({
        deletedAt: new Date(),
        deleteError: null,
      })
      .where(
        and(
          inArray(
            mediaAssets.id,
            bucketAssets.map((asset) => asset.id),
          ),
          isNull(mediaAssets.deletedAt),
        ),
      );
  }

  return { deleted, failed };
}
