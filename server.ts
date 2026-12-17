import "dotenv/config";
import crypto from "crypto";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const apiKey = process.env.GEMINI_API_KEY;
const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

const DATA_DIR = path.resolve(__dirname, "data");
const USAGE_STORE_FILE = path.resolve(DATA_DIR, "usage-store.json");

// Ensure resolved store path remains strictly inside DATA_DIR
if (!USAGE_STORE_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error("Invalid usage store path configuration.");
}

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

// Audio transcription and TTS require v1beta
const audioAi = new GoogleGenAI({
  apiKey,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface IncomingAttachment {
  kind: "image" | "pdf";
  name: string;
  mimeType: string;
  dataBase64: string;
}

interface IncomingHistoryItem {
  role: "user" | "assistant";
  content: string;
}

interface ClientIdentityPayload {
  clientId?: string;
  userName?: string;
  userEmail?: string;
}

interface ChatRequestBody extends ClientIdentityPayload {
  prompt: string;
  history?: IncomingHistoryItem[];
  previousInteractionId?: string;
  modelId?: "MI-4o" | "MI-4 Reasoning" | "MI-4 Mini";
  language?: string;
  attachments?: IncomingAttachment[];
}

interface TrackedUserRecord {
  clientId: string;
  userName: string;
  userEmail: string;
  deviceSummary: string;
  maskedIp: string;
  firstSeenAt: number;
  lastSeenAt: number;
  totalRequests: number;
  totalTokens: number;
  modelsUsed: string[];
}

interface UsageEventRecord {
  id: string;
  timestamp: number;
  clientId: string;
  userName: string;
  userEmail: string;
  endpoint: "chat" | "transcribe" | "tts";
  modelId: string;
  promptPreview: string;
  tokenEstimate: number;
  durationMs: number;
  outcome: "success" | "error";
}

interface UsageStoreData {
  adminHash?: string;
  adminSalt?: string;
  users: Record<string, TrackedUserRecord>;
  events: UsageEventRecord[];
}

const MAX_EVENTS = 250;

function readUsageStore(): UsageStoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(USAGE_STORE_FILE)) {
      return { users: {}, events: [] };
    }
    const raw = fs.readFileSync(USAGE_STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<UsageStoreData>;
    return {
      adminHash: typeof parsed.adminHash === "string" ? parsed.adminHash : undefined,
      adminSalt: typeof parsed.adminSalt === "string" ? parsed.adminSalt : undefined,
      users: parsed.users && typeof parsed.users === "object" ? parsed.users : {},
      events: Array.isArray(parsed.events) ? parsed.events : [],
    };
  } catch {
    return { users: {}, events: [] };
  }
}

function writeUsageStore(store: UsageStoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(DATA_DIR, `usage-store.${process.pid}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error("Invalid temp file path.");
  }
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), "utf8");
  fs.renameSync(tmpFile, USAGE_STORE_FILE);
}

let usageStore: UsageStoreData = readUsageStore();

function sanitizeShortText(value: unknown, fallback: string, maxLen = 80): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\r\n\t]+/g, " ").trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function maskClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  const raw =
    (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0]) ||
    req.socket.remoteAddress ||
    "unknown";
  const cleaned = raw.replace(/^::ffff:/, "").trim();
  if (cleaned === "::1" || cleaned === "127.0.0.1") return "127.0.0.1";
  const ipv4Parts = cleaned.split(".");
  if (ipv4Parts.length === 4) {
    return `${ipv4Parts[0]}.${ipv4Parts[1]}.x.x`;
  }
  const ipv6Parts = cleaned.split(":");
  if (ipv6Parts.length > 2) {
    return `${ipv6Parts.slice(0, 2).join(":")}::`;
  }
  return "client";
}

function parseDeviceSummary(uaHeader: string | undefined): string {
  const ua = uaHeader || "";
  let browser = "Browser";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("Chrome/")) browser = "Chrome";
  else if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Safari/")) browser = "Safari";
  else if (ua.includes("curl/")) browser = "curl";

  let os = "Desktop";
  if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("Mac OS X")) os = "macOS";
  else if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Linux")) os = "Linux";

  return `${browser} · ${os}`;
}

function recordUserPresence(req: Request, identity: ClientIdentityPayload): TrackedUserRecord {
  const clientId = sanitizeShortText(identity.clientId, "anon-session", 64);
  const userName = sanitizeShortText(identity.userName, "Guest User", 60);
  const userEmail = sanitizeShortText(identity.userEmail, "guest@local", 80);
  const now = Date.now();
  const existing = usageStore.users[clientId];

  const updated: TrackedUserRecord = existing
    ? {
        ...existing,
        userName,
        userEmail,
        deviceSummary: parseDeviceSummary(req.headers["user-agent"]),
        maskedIp: maskClientIp(req),
        lastSeenAt: now,
      }
    : {
        clientId,
        userName,
        userEmail,
        deviceSummary: parseDeviceSummary(req.headers["user-agent"]),
        maskedIp: maskClientIp(req),
        firstSeenAt: now,
        lastSeenAt: now,
        totalRequests: 0,
        totalTokens: 0,
        modelsUsed: [],
      };

  usageStore.users[clientId] = updated;
  writeUsageStore(usageStore);
  return updated;
}

function recordAiUsageEvent(
  req: Request,
  identity: ClientIdentityPayload,
  details: {
    endpoint: "chat" | "transcribe" | "tts";
    modelId: string;
    promptPreview: string;
    tokenEstimate: number;
    durationMs: number;
    outcome: "success" | "error";
  }
): void {
  const user = recordUserPresence(req, identity);
  const now = Date.now();

  user.totalRequests += 1;
  user.totalTokens += Math.max(0, details.tokenEstimate);
  user.lastSeenAt = now;
  if (details.modelId && !user.modelsUsed.includes(details.modelId)) {
    user.modelsUsed = [...user.modelsUsed, details.modelId].slice(0, 10);
  }
  usageStore.users[user.clientId] = user;

  const event: UsageEventRecord = {
    id: `evt-${now}-${crypto.randomBytes(3).toString("hex")}`,
    timestamp: now,
    clientId: user.clientId,
    userName: user.userName,
    userEmail: user.userEmail,
    endpoint: details.endpoint,
    modelId: details.modelId,
    promptPreview: sanitizeShortText(details.promptPreview, "(attachment)", 80),
    tokenEstimate: Math.max(0, details.tokenEstimate),
    durationMs: Math.max(0, details.durationMs),
    outcome: details.outcome,
  };

  usageStore.events = [event, ...usageStore.events].slice(0, MAX_EVENTS);
  writeUsageStore(usageStore);
}

function hashPasscode(passcode: string, saltHex: string): Buffer {
  return crypto.scryptSync(passcode, Buffer.from(saltHex, "hex"), 64);
}

function verifyPasscodeAgainstStore(passcode: string): boolean {
  const envPasscode = (process.env.ADMIN_PASSCODE || "").trim();
  if (envPasscode) {
    const a = Buffer.from(passcode, "utf8");
    const b = Buffer.from(envPasscode, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  if (usageStore.adminHash && usageStore.adminSalt) {
    const derived = hashPasscode(passcode, usageStore.adminSalt);
    const stored = Buffer.from(usageStore.adminHash, "hex");
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  }

  return false;
}

function issueAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: "admin",
      iat: Date.now(),
      exp: Date.now() + 12 * 3600 * 1000,
    }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SIGNING_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", SESSION_SIGNING_SECRET)
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === "admin" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) {
    res.status(401).json({ error: "Admin authentication required." });
    return;
  }
  const token = auth.slice(7).trim();
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: "Invalid or expired admin session." });
    return;
  }
  next();
}

function resolveModelConfig(modelId?: string): {
  model: string;
  thinkingLevel: "low" | "medium" | "high" | "minimal";
} {
  switch (modelId) {
    case "MI-4 Reasoning":
      return { model: "gemini-4-hydrogen", thinkingLevel: "high" };
    case "MI-4 Mini":
      return { model: "gemini-3.5-flash-lite", thinkingLevel: "minimal" };
    case "MI-4o":
    default:
      return { model: "gemini-4-hydrogen", thinkingLevel: "medium" };
  }
}

function resolveVoiceName(voice?: string): string {
  if (voice?.startsWith("Orion")) return "Fenrir";
  if (voice?.startsWith("Lyra")) return "Zephyr";
  return "Kore"; // Nova — Warm & Clear
}

function resolveLanguageCode(language?: string): string {
  switch (language) {
    case "Spanish":
      return "es-ES";
    case "French":
      return "fr-FR";
    case "Japanese":
      return "ja-JP";
    case "English (US)":
    default:
      return "en-US";
  }
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  if (err && typeof err === "object") {
    const anyErr = err as { status?: number; message?: string; error?: { message?: string } };
    const status = typeof anyErr.status === "number" ? anyErr.status : 500;
    const rawMsg = anyErr.error?.message || anyErr.message || "Unexpected server error";
    if (status === 403 || rawMsg.includes("PERMISSION_DENIED") || rawMsg.includes("API_KEY_INVALID")) {
      return {
        status: 400,
        message:
          "Invalid or missing Gemini API key. Please verify your GEMINI_API_KEY in Settings > Secrets.",
      };
    }
    if (status === 429 || rawMsg.includes("RESOURCE_EXHAUSTED")) {
      return {
        status: 429,
        message:
          "Rate limit or quota reached. Please wait a moment or check your billing tier in Settings > Secrets.",
      };
    }
    return { status, message: rawMsg };
  }
  return { status: 500, message: "Unexpected error communicating with Gemini." };
}

function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " Code snippet omitted for audio playback. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>]/g, "")
    .replace(/\|/g, " ")
    .replace(/\n{2,}/g, ". ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2800);
}

const app = express();
app.set("trust proxy", true);
app.use(express.json({ limit: "25mb" }));

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
});

// Client session heartbeat so backend tracks active users
app.post("/api/session/ping", (req: Request, res: Response) => {
  const body = (req.body || {}) as ClientIdentityPayload;
  recordUserPresence(req, body);
  res.json({ ok: true });
});

// Admin Usage & Active Users Auth Endpoints
app.get("/api/admin/usage/status", (_req: Request, res: Response) => {
  const envPasscodeSet = Boolean((process.env.ADMIN_PASSCODE || "").trim());
  const claimed = Boolean(usageStore.adminHash && usageStore.adminSalt);
  res.json({
    envConfigured: envPasscodeSet,
    claimed: envPasscodeSet || claimed,
  });
});

app.post("/api/admin/usage/claim", (req: Request, res: Response) => {
  const envPasscodeSet = Boolean((process.env.ADMIN_PASSCODE || "").trim());
  if (envPasscodeSet || (usageStore.adminHash && usageStore.adminSalt)) {
    res.status(409).json({ error: "Admin passcode is already configured." });
    return;
  }

  const passcode = typeof req.body?.passcode === "string" ? req.body.passcode.trim() : "";
  if (passcode.length < 6) {
    res.status(400).json({ error: "Passcode must be at least 6 characters." });
    return;
  }

  const saltHex = crypto.randomBytes(16).toString("hex");
  const hashHex = hashPasscode(passcode, saltHex).toString("hex");
  usageStore.adminSalt = saltHex;
  usageStore.adminHash = hashHex;
  writeUsageStore(usageStore);

  res.json({ token: issueAdminToken() });
});

app.post("/api/admin/usage/login", (req: Request, res: Response) => {
  const passcode = typeof req.body?.passcode === "string" ? req.body.passcode.trim() : "";
  if (!passcode) {
    res.status(400).json({ error: "Passcode is required." });
    return;
  }

  if (!verifyPasscodeAgainstStore(passcode)) {
    res.status(401).json({ error: "Incorrect admin passcode." });
    return;
  }

  res.json({ token: issueAdminToken() });
});

app.get("/api/admin/usage", requireAdminAuth, (_req: Request, res: Response) => {
  const usersList = Object.values(usageStore.users).sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  const now = Date.now();
  const activeLast15m = usersList.filter((u) => now - u.lastSeenAt <= 15 * 60 * 1000).length;
  const totalRequests = usersList.reduce((acc, u) => acc + u.totalRequests, 0);
  const totalTokens = usersList.reduce((acc, u) => acc + u.totalTokens, 0);

  res.json({
    summary: {
      totalUsers: usersList.length,
      activeLast15m,
      totalRequests,
      totalTokens,
    },
    users: usersList,
    events: usageStore.events,
  });
});

app.delete("/api/admin/usage", requireAdminAuth, (_req: Request, res: Response) => {
  usageStore.users = {};
  usageStore.events = [];
  writeUsageStore(usageStore);
  res.json({ ok: true });
});

app.post("/api/chat", async (req: Request, res: Response) => {
  const body = (req.body || {}) as ChatRequestBody;
  const identity: ClientIdentityPayload = {
    clientId: body.clientId,
    userName: body.userName,
    userEmail: body.userEmail,
  };

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
    });
    return;
  }

  const prompt = (body.prompt || "").trim();
  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  const history = Array.isArray(body.history) ? body.history : [];

  if (!prompt && attachments.length === 0) {
    res.status(400).json({ error: "Please provide a message or attachment." });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  let clientClosed = false;
  req.on("close", () => {
    clientClosed = true;
  });

  const sendEvent = (payload: Record<string, unknown>) => {
    if (!clientClosed && !res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  const startedAt = Date.now();
  const { model, thinkingLevel } = resolveModelConfig(body.modelId);
  const langNote =
    body.language && body.language !== "English (US)"
      ? ` Respond primarily in ${body.language} unless the user writes in another language.`
      : "";

  const systemInstruction = `You are MI AI, a calm, precise, helpful multimodal intelligence assistant. Format responses cleanly with Markdown headings, bullet lists, tables, and fenced code blocks with language tags when helpful.${langNote}`;

  const buildInputBlocks = (includeHistoryText: boolean) => {
    const blocks: Array<
      | { type: "image"; mime_type: string; data: string }
      | { type: "document"; mime_type: string; data: string }
      | { type: "text"; text: string }
    > = [];

    for (const att of attachments) {
      if (!att.dataBase64) continue;
      if (att.kind === "image") {
        blocks.push({
          type: "image",
          mime_type: att.mimeType || "image/png",
          data: att.dataBase64,
        });
      } else if (att.kind === "pdf") {
        blocks.push({
          type: "document",
          mime_type: "application/pdf",
          data: att.dataBase64,
        });
      }
    }

    let textPayload = prompt || "Please analyze the attached file(s).";
    if (includeHistoryText && history.length > 0) {
      const recentHistory = history.slice(-10);
      const formattedHistory = recentHistory
        .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
        .join("\n\n");
      textPayload = `Previous conversation context:\n${formattedHistory}\n\nCurrent user message:\n${textPayload}`;
    }

    blocks.push({ type: "text", text: textPayload });
    return blocks;
  };

  const runStream = async (usePreviousId: boolean) => {
    const canChain = Boolean(usePreviousId && body.previousInteractionId);
    const inputBlocks = buildInputBlocks(!canChain);

    const commonOptions = {
      model,
      input: inputBlocks,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: thinkingLevel,
      },
      stream: true as const,
    };

    const stream = canChain
      ? await ai.interactions.create({
          ...commonOptions,
          previous_interaction_id: body.previousInteractionId,
        })
      : await ai.interactions.create({
          ...commonOptions,
          store: true,
        });

    let interactionId = "";
    let fullText = "";

    for await (const event of stream) {
      if (clientClosed) break;
      if (event.event_type === "interaction.created" || event.event_type === "interaction.completed") {
        if (event.interaction?.id) {
          interactionId = event.interaction.id;
        }
      } else if (event.event_type === "step.delta" && event.delta?.type === "text" && event.delta.text) {
        fullText += event.delta.text;
        sendEvent({ type: "delta", text: event.delta.text });
      }
    }

    const durationMs = Date.now() - startedAt;
    const tokenEstimate = Math.max(1, Math.round(fullText.trim().split(/\s+/).length * 1.35));

    recordAiUsageEvent(req, identity, {
      endpoint: "chat",
      modelId: body.modelId || "MI-4o",
      promptPreview: prompt || attachments.map((a) => a.name).join(", "),
      tokenEstimate,
      durationMs,
      outcome: "success",
    });

    sendEvent({
      type: "done",
      interactionId,
      durationMs,
      tokenEstimate,
    });
  };

  try {
    try {
      await runStream(Boolean(body.previousInteractionId));
    } catch (err: unknown) {
      const parsed = extractErrorMessage(err);
      if (body.previousInteractionId && (parsed.status === 400 || parsed.status === 404)) {
        await runStream(false);
      } else {
        throw err;
      }
    }
  } catch (err: unknown) {
    const { message } = extractErrorMessage(err);
    recordAiUsageEvent(req, identity, {
      endpoint: "chat",
      modelId: body.modelId || "MI-4o",
      promptPreview: prompt || "chat error",
      tokenEstimate: 0,
      durationMs: Date.now() - startedAt,
      outcome: "error",
    });
    sendEvent({ type: "error", error: message });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

app.post("/api/transcribe", async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: "GEMINI_API_KEY is not configured." });
    return;
  }

  const { audioBase64, mimeType, clientId, userName, userEmail } = (req.body || {}) as {
    audioBase64?: string;
    mimeType?: string;
    clientId?: string;
    userName?: string;
    userEmail?: string;
  };

  if (!audioBase64) {
    res.status(400).json({ error: "Audio payload is required." });
    return;
  }

  const startedAt = Date.now();
  try {
    const interaction = await audioAi.interactions.create({
      model: "gemini-3.5-transcribe",
      input: [
        {
          type: "audio",
          data: audioBase64,
          mime_type: mimeType || "audio/webm",
        },
        {
          type: "text",
          text: "Transcribe this spoken audio accurately. Return only the clean transcript text without quotes or commentary.",
        },
      ],
      store: false,
    });

    const text = (interaction.output_text || "").trim();
    recordAiUsageEvent(req, { clientId, userName, userEmail }, {
      endpoint: "transcribe",
      modelId: "gemini-3.5-transcribe",
      promptPreview: text || "Audio transcription",
      tokenEstimate: Math.max(1, text.split(/\s+/).length),
      durationMs: Date.now() - startedAt,
      outcome: "success",
    });

    res.json({ text });
  } catch (err: unknown) {
    const { status, message } = extractErrorMessage(err);
    recordAiUsageEvent(req, { clientId, userName, userEmail }, {
      endpoint: "transcribe",
      modelId: "gemini-3.5-transcribe",
      promptPreview: "Audio transcription failed",
      tokenEstimate: 0,
      durationMs: Date.now() - startedAt,
      outcome: "error",
    });
    res.status(status).json({ error: message });
  }
});

app.post("/api/tts", async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: "GEMINI_API_KEY is not configured." });
    return;
  }

  const { text, voice, language, clientId, userName, userEmail } = (req.body || {}) as {
    text?: string;
    voice?: string;
    language?: string;
    clientId?: string;
    userName?: string;
    userEmail?: string;
  };

  const cleanText = stripMarkdownForSpeech(text || "");
  if (!cleanText) {
    res.status(400).json({ error: "Text is required for speech generation." });
    return;
  }

  const startedAt = Date.now();
  try {
    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: cleanText,
          annotations: [
            {
              type: "speech_metadata",
              style: "Clear, natural, calm assistant narration",
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: resolveLanguageCode(language),
            voice: resolveVoiceName(voice),
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(500).json({ error: "No audio output returned from TTS model." });
      return;
    }

    recordAiUsageEvent(req, { clientId, userName, userEmail }, {
      endpoint: "tts",
      modelId: "gemini-3.8-flash-lite-tts",
      promptPreview: cleanText,
      tokenEstimate: Math.max(1, cleanText.split(/\s+/).length),
      durationMs: Date.now() - startedAt,
      outcome: "success",
    });

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
    });
  } catch (err: unknown) {
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`MI AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
