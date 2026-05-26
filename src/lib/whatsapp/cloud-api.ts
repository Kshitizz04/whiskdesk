import { createHmac, timingSafeEqual } from "node:crypto";
import type { TemplateMessage, TextMessage, WaMessage, WaSendResult } from "./types";

const META_API_VERSION = process.env.META_API_VERSION ?? "v19.0";
const BASE_URL = `https://graph.facebook.com/${META_API_VERSION}`;

export async function sendMessage(
  phoneNumberId: string,
  accessToken: string,
  message: WaMessage,
): Promise<WaSendResult> {
  const body = buildRequestBody(message);

  try {
    const res = await fetch(`${BASE_URL}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(body),
    });

    const data: unknown = await res.json();

    if (!res.ok) {
      return {
        success: false,
        error: getMetaErrorMessage(data) ?? `HTTP ${res.status}`,
      };
    }

    return {
      success: true,
      messageId: getMessageId(data),
    };
  } catch (err) {
    const messageText = err instanceof Error ? err.message : "Unknown error";
    return { success: false, error: messageText };
  }
}

export async function sendTextMessage(
  phoneNumberId: string,
  accessToken: string,
  to: string,
  text: string,
): Promise<WaSendResult> {
  return sendMessage(phoneNumberId, accessToken, { type: "text", to, body: text });
}

export async function sendTemplateMessage(
  phoneNumberId: string,
  accessToken: string,
  to: string,
  templateName: string,
  variables: string[],
  languageCode = "en",
): Promise<WaSendResult> {
  return sendMessage(phoneNumberId, accessToken, {
    type: "template",
    to,
    templateName,
    languageCode,
    components:
      variables.length > 0
        ? [
            {
              type: "body",
              parameters: variables.map((text) => ({ type: "text", text })),
            },
          ]
        : undefined,
  });
}

export function interpolate(template: string, variables: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => variables[key] ?? `{{${key}}}`);
}

export function verifyWebhook(mode: string, token: string, challenge: string): string | null {
  if (mode === "subscribe" && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    return challenge;
  }

  return null;
}

export function isValidMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.META_APP_SECRET;

  if (!appSecret || !signatureHeader?.startsWith("sha256=")) {
    return false;
  }

  const receivedHex = signatureHeader.slice("sha256=".length);
  const expectedHex = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");

  try {
    const received = Buffer.from(receivedHex, "hex");
    const expected = Buffer.from(expectedHex, "hex");
    return received.length === expected.length && timingSafeEqual(received, expected);
  } catch {
    return false;
  }
}

function buildRequestBody(message: WaMessage): object {
  const base = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: normalizePhone(message.to),
  };

  if (message.type === "text") {
    const m = message as TextMessage;
    return { ...base, type: "text", text: { preview_url: false, body: m.body } };
  }

  if (message.type === "template") {
    const m = message as TemplateMessage;
    return {
      ...base,
      type: "template",
      template: {
        name: m.templateName,
        language: { code: m.languageCode },
        ...(m.components ? { components: m.components } : {}),
      },
    };
  }

  throw new Error(`Unsupported message type: ${(message as WaMessage).type}`);
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length === 12) return digits;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function getMetaErrorMessage(data: unknown): string | undefined {
  if (
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    typeof data.error === "object" &&
    data.error !== null &&
    "message" in data.error &&
    typeof data.error.message === "string"
  ) {
    return data.error.message;
  }

  return undefined;
}

function getMessageId(data: unknown): string | undefined {
  if (
    typeof data === "object" &&
    data !== null &&
    "messages" in data &&
    Array.isArray(data.messages) &&
    typeof data.messages[0] === "object" &&
    data.messages[0] !== null &&
    "id" in data.messages[0] &&
    typeof data.messages[0].id === "string"
  ) {
    return data.messages[0].id;
  }

  return undefined;
}
