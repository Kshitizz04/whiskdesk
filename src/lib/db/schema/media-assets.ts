import { integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

export const mediaTypeEnum = pgEnum("media_type", ["image"]);
export const mediaOwnerTypeEnum = pgEnum("media_owner_type", ["tenant", "menu_item"]);
export const mediaUsageEnum = pgEnum("media_usage", ["business_image", "menu_item_image"]);
export const mediaAssetStatusEnum = pgEnum("media_asset_status", [
  "active",
  "pending_delete",
  "delete_failed",
]);

export const mediaAssets = pgTable("media_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  bucket: text("bucket").notNull(),
  objectPath: text("object_path").notNull(),
  publicUrl: text("public_url").notNull(),
  mediaType: mediaTypeEnum("media_type").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  ownerType: mediaOwnerTypeEnum("owner_type").notNull(),
  ownerId: uuid("owner_id").notNull(),
  usage: mediaUsageEnum("usage").notNull(),
  status: mediaAssetStatusEnum("status").notNull().default("active"),
  deleteAfter: timestamp("delete_after", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  deleteError: text("delete_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export type MediaAsset = typeof mediaAssets.$inferSelect;
export type NewMediaAsset = typeof mediaAssets.$inferInsert;
