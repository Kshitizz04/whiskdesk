export interface TextMessage {
  type: "text";
  to: string;
  body: string;
}

export interface TemplateMessage {
  type: "template";
  to: string;
  templateName: string;
  languageCode: string;
  components?: TemplateComponent[];
}

export interface TemplateComponent {
  type: "body" | "header" | "button";
  parameters: Array<{ type: "text"; text: string }>;
}

export type WaMessage = TextMessage | TemplateMessage;

export interface WaSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface WaWebhookPayload {
  object: "whatsapp_business_account";
  entry: WaWebhookEntry[];
}

export interface WaWebhookEntry {
  id: string;
  changes: WaWebhookChange[];
}

export interface WaWebhookChange {
  value: {
    messaging_product: "whatsapp";
    metadata?: {
      display_phone_number?: string;
      phone_number_id?: string;
    };
    statuses?: WaMessageStatus[];
    messages?: WaIncomingMessage[];
  };
  field: "messages";
}

export interface WaMessageStatus {
  id: string;
  status: "sent" | "delivered" | "read" | "failed";
  timestamp: string;
  recipient_id: string;
}

export interface WaIncomingMessage {
  from: string;
  id: string;
  timestamp: string;
  type: "text" | "image" | "audio";
  text?: { body: string };
}
