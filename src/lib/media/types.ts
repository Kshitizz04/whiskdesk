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
  cleanupPrevious?: boolean;
};

export type RemoveMediaImageInput = {
  ownerType: MediaOwnerType;
  ownerId?: string;
  usage: MediaUsage;
};

export type PreparedMediaUpload = {
  bucket: typeof MEDIA_BUCKET;
  objectPath: string;
  publicUrl: string;
  token: string;
  signedUrl: string;
};
