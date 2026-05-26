import { after, NextRequest, NextResponse } from "next/server";
import { isValidMetaSignature, verifyWebhook } from "@/lib/whatsapp/cloud-api";
import type { WaWebhookPayload } from "@/lib/whatsapp/types";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const challenge = verifyWebhook(
    searchParams.get("hub.mode") ?? "",
    searchParams.get("hub.verify_token") ?? "",
    searchParams.get("hub.challenge") ?? "",
  );

  if (challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");

  if (!isValidMetaSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: WaWebhookPayload;

  try {
    payload = JSON.parse(rawBody) as WaWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  after(async () => {
    await processWebhookPayload(payload);
  });

  return NextResponse.json({ status: "ok" });
}

async function processWebhookPayload(payload: WaWebhookPayload) {
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const { messages, metadata, statuses } = change.value;
      const phoneNumberId = metadata?.phone_number_id ?? "unknown";

      for (const status of statuses ?? []) {
        console.info("[WhatsApp] status", {
          phoneNumberId,
          messageId: status.id,
          status: status.status,
        });
      }

      for (const message of messages ?? []) {
        console.info("[WhatsApp] incoming", {
          phoneNumberId,
          from: message.from,
          messageId: message.id,
          type: message.type,
        });
      }
    }
  }
}
