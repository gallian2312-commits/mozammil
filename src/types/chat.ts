export type ModelId = "MI-4o" | "MI-4 Reasoning" | "MI-4 Mini";

export type VoiceOption =
  | "Nova — Warm & Clear"
  | "Orion — Crisp & Direct"
  | "Lyra — Calm & Measured";

export type InterfaceLanguage =
  | "English (US)"
  | "Spanish"
  | "French"
  | "Japanese";

export type HistoryGroup =
  | "Today"
  | "Yesterday"
  | "Previous 7 days"
  | "Previous 30 days";

export interface AttachmentItem {
  id: string;
  kind: "image" | "pdf";
  name: string;
  sizeBytes: number;
  mimeType: string;
  previewUrl?: string; // Object URL or data URL for rendering in thread/composer
  dataBase64?: string; // Base64 payload sent to server
  uploadProgress: number; // 0..100
  status: "uploading" | "ready" | "error";
  pageCount?: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  modelId?: ModelId;
  attachments?: AttachmentItem[];
  durationMs?: number;
  tokenCount?: number;
  interactionId?: string;
  feedback?: "like" | "dislike" | null;
  isStreaming?: boolean;
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  updatedAt: number;
  updatedLabel: string;
  groupOverride?: HistoryGroup;
  modelId: ModelId;
  messages: ChatMessage[];
}

export interface UserSettings {
  name: string;
  email: string;
  plan: string;
  avatarInitials: string;
  theme: "dark" | "light";
  defaultModel: ModelId;
  language: InterfaceLanguage;
  voice: VoiceOption;
  autoReadResponses: boolean;
  improveModel: boolean;
}
