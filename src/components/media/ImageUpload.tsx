"use client";

import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChangeEvent, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { MediaOwnerType, MediaUsage } from "@/lib/media/types";
import { cn } from "@/lib/utils";
import { useImageRemove, useImageUpload } from "@/queries/use-media-upload";

type ImageUploadProps = {
  value: string | null;
  alt: string;
  ownerType: MediaOwnerType;
  ownerId?: string;
  usage: MediaUsage;
  label?: string;
  helperText?: string;
  disabled?: boolean;
  cleanupPrevious?: boolean;
  className?: string;
};

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

function validateImage(file: File) {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return "Only JPG, PNG, WebP, and GIF images are supported.";
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return "Images must be 5 MB or smaller.";
  }

  return null;
}

export function ImageUpload({
  alt,
  className,
  cleanupPrevious = true,
  disabled = false,
  helperText = "JPG, PNG, WebP, or GIF up to 5 MB.",
  label = "Business image",
  ownerId,
  ownerType,
  usage,
  value,
}: ImageUploadProps) {
  const inputId = useId();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedImage, setUploadedImage] = useState<{ ownerValue: string | null; url: string } | null>(null);
  const [localObjectUrl, setLocalObjectUrl] = useState<string | null>(null);
  const [removedValue, setRemovedValue] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uploadMutation = useImageUpload();
  const removeMutation = useImageRemove();
  const uploading = uploadMutation.isPending;
  const removing = removeMutation.isPending;
  const pending = uploading || removing;
  const optimisticUploadedUrl = uploadedImage?.ownerValue === value ? uploadedImage.url : null;
  const previewUrl = localObjectUrl ?? optimisticUploadedUrl ?? (removedValue === value ? null : value);

  useEffect(() => {
    return () => {
      if (localObjectUrl) {
        URL.revokeObjectURL(localObjectUrl);
      }
    };
  }, [localObjectUrl]);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    const validationError = validateImage(file);

    if (validationError) {
      setError(validationError);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setError(null);
    setLocalObjectUrl((previousUrl) => {
      if (previousUrl) {
        URL.revokeObjectURL(previousUrl);
      }

      return objectUrl;
    });

    try {
      const result = await uploadMutation.mutateAsync({
        cleanupPrevious,
        file,
        ownerId,
        ownerType,
        usage,
      });
      setUploadedImage({ ownerValue: value, url: result.asset.publicUrl });
      setRemovedValue(null);
      toast.success("Image uploaded.");
      router.refresh();
      setLocalObjectUrl((previousUrl) => {
        if (previousUrl) {
          URL.revokeObjectURL(previousUrl);
        }

        return null;
      });
    } catch (uploadError) {
      const message = uploadError instanceof Error ? uploadError.message : "Image upload failed.";
      setError(message);
      toast.error(message);
      setLocalObjectUrl((previousUrl) => {
        if (previousUrl) {
          URL.revokeObjectURL(previousUrl);
        }

        return null;
      });
    }
  }

  async function handleRemoveImage() {
    setError(null);

    try {
      await removeMutation.mutateAsync({ ownerId, ownerType, usage });
      setUploadedImage(null);
      setRemovedValue(value);
      toast.success("Image removed.");
      router.refresh();
    } catch (removeError) {
      const message = removeError instanceof Error ? removeError.message : "Image removal failed.";
      setError(message);
      toast.error(message);
    }
  }

  return (
    <div className={cn("grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-center", className)}>
      <div className="relative size-32 overflow-hidden rounded-xl border border-border bg-muted sm:size-40">
        {previewUrl ? (
          <Image alt={alt} className="object-cover" fill sizes="(min-width: 640px) 160px, 128px" src={previewUrl} />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <ImageIcon aria-hidden="true" className="size-10" />
          </div>
        )}
        {pending ? (
          <div className="absolute inset-0 grid place-items-center bg-background/70">
            <Loader2 aria-hidden="true" className="size-6 animate-spin text-primary" />
          </div>
        ) : null}
      </div>

      <div className="grid gap-3">
        <div>
          <p className="text-sm font-bold text-foreground">{label}</p>
          <p className="mt-1 text-sm text-muted-foreground">{helperText}</p>
        </div>
        <input
          accept={ACCEPTED_IMAGE_TYPES.join(",")}
          className="sr-only"
          disabled={disabled || pending}
          id={inputId}
          onChange={handleFileChange}
          ref={fileInputRef}
          type="file"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            className="w-fit cursor-pointer"
            disabled={disabled || pending}
            onClick={() => fileInputRef.current?.click()}
            type="button"
            variant="outline"
          >
            {uploading ? (
              <>
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                Uploading
              </>
            ) : (
              <>
                <Upload aria-hidden="true" className="size-4" />
                Upload image
              </>
            )}
          </Button>
          {previewUrl ? (
            <Button
              className="w-fit"
              disabled={disabled || pending}
              onClick={handleRemoveImage}
              type="button"
              variant="destructive-outline"
            >
              {removing ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Trash2 aria-hidden="true" className="size-4" />
              )}
              Remove image
            </Button>
          ) : null}
        </div>
        {error ? <p className="text-sm font-semibold text-red-600">{error}</p> : null}
      </div>
    </div>
  );
}
