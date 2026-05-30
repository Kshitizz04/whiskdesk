"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  completeMediaUpload,
  prepareMediaUpload,
  removeMediaImage,
} from "@/actions/media.actions";
import { createClient } from "@/lib/supabase/client";
import type { MediaOwnerType, MediaUsage } from "@/lib/media/types";
import { tenantQueryKey } from "@/queries/use-tenants";

type UploadImageInput = {
  file: File;
  ownerType: MediaOwnerType;
  ownerId?: string;
  usage: MediaUsage;
  cleanupPrevious?: boolean;
};

export function useImageUpload() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ cleanupPrevious = true, file, ownerType, ownerId, usage }: UploadImageInput) => {
      const prepared = await prepareMediaUpload({
        ownerType,
        ownerId,
        usage,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      });

      const supabase = createClient();
      const { error } = await supabase.storage
        .from(prepared.bucket)
        .uploadToSignedUrl(prepared.objectPath, prepared.token, file, {
          contentType: file.type,
          upsert: false,
        });

      if (error) {
        throw new Error(error.message);
      }

      return completeMediaUpload({
        ownerType,
        ownerId,
        usage,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        objectPath: prepared.objectPath,
        cleanupPrevious,
      });
    },
    onSuccess: (_data, variables) => {
      if (variables.ownerType === "tenant") {
        void queryClient.invalidateQueries({ queryKey: tenantQueryKey });
      }
    },
  });
}

type RemoveImageInput = {
  ownerType: MediaOwnerType;
  ownerId?: string;
  usage: MediaUsage;
};

export function useImageRemove() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: RemoveImageInput) => removeMediaImage(input),
    onSuccess: (_data, variables) => {
      if (variables.ownerType === "tenant") {
        void queryClient.invalidateQueries({ queryKey: tenantQueryKey });
      }
    },
  });
}
