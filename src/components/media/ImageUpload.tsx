"use client";

import { ImageIcon, Loader2, Upload } from "lucide-react";
import Image from "next/image";
import { ChangeEvent, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { MediaOwnerType, MediaUsage } from "@/lib/media/types";
import { cn } from "@/lib/utils";
import { useImageUpload } from "@/queries/use-media-upload";

type ImageUploadProps = {
  value: string | null;
  alt: string;
  ownerType: MediaOwnerType;
  ownerId?: string;
  usage: MediaUsage;
  label?: string;
  helperText?: string;
  disabled?: boolean;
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
  disabled = false,
  helperText = "JPG, PNG, WebP, or GIF up to 5 MB.",
  label = "Business image",
  ownerId,
  ownerType,
  usage,
  value,
}: ImageUploadProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [localObjectUrl, setLocalObjectUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uploadMutation = useImageUpload();
  const uploading = uploadMutation.isPending;
  const previewUrl = localObjectUrl ?? uploadedUrl ?? value;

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
      const result = await uploadMutation.mutateAsync({ file, ownerId, ownerType, usage });
      setUploadedUrl(result.asset.publicUrl);
      toast.success("Image uploaded.");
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
        {uploading ? (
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
          disabled={disabled || uploading}
          id={inputId}
          onChange={handleFileChange}
          ref={fileInputRef}
          type="file"
        />
        <Button
          className="w-fit cursor-pointer"
          disabled={disabled || uploading}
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
        {error ? <p className="text-sm font-semibold text-red-600">{error}</p> : null}
      </div>
    </div>
  );
}
