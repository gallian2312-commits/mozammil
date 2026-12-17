import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Download,
  Menu,
  MoreHorizontal,
  PanelLeftOpen,
  Share,
  SquarePen,
  Trash2,
} from "lucide-react";
import { Composer } from "./components/Composer";
import { MessageThread, type ReadAloudState } from "./components/MessageThread";
import { ExploreModal, HelpModal, ShareModal } from "./components/Modals";
import { SettingsView } from "./components/SettingsView";
import { Sidebar } from "./components/Sidebar";
import { UsageModal } from "./components/UsageModal";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { DEFAULT_SETTINGS, SEED_CONVERSATIONS } from "./data/seedConversations";
import type {
  AttachmentItem,
  ChatMessage,
  Conversation,
  ModelId,
  UserSettings,
} from "./types/chat";

const STORAGE_CONVS_KEY = "mi_ai_conversations_v1";
const STORAGE_SETTINGS_KEY = "mi_ai_settings_v1";
const STORAGE_CLIENT_ID_KEY = "mi_ai_client_id_v1";

function getOrCreateClientId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_CLIENT_ID_KEY);
    if (existing) return existing;
    const created = `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    localStorage.setItem(STORAGE_CLIENT_ID_KEY, created);
    return created;
  } catch {
    return `user-${Date.now().toString(36)}`;
  }
}

const MODELS: Array<{ id: ModelId; label: string; desc: string }> = [
  { id: "MI-4o", label: "MI-4o", desc: "Balanced & fast for everyday tasks" },
  { id: "MI-4 Reasoning", label: "MI-4 Reasoning", desc: "Deep multi-step analytical reasoning" },
  { id: "MI-4 Mini", label: "MI-4 Mini", desc: "Ultra-low-latency lightweight answers" },
];

function formatCurrentTime(): string {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_CONVS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Conversation[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((c) => ({
          ...c,
          messages: c.messages.map((m) => ({ ...m, isStreaming: false })),
        }));
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return SEED_CONVERSATIONS;
}

function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<UserSettings>) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_SETTINGS;
}

function readFileAsBase64(file: File): Promise<{ dataUrl: string; base64: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const comma = dataUrl.indexOf(",");
      resolve({
        dataUrl,
        base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(loadConversations);
  const [settings, setSettings] = useState<UserSettings>(loadSettings);

  // null = Welcome Screen (New Chat)
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<"chat" | "settings">("chat");
  const [selectedModel, setSelectedModel] = useState<ModelId>(settings.defaultModel);

  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [headerMoreOpen, setHeaderMoreOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [shareConvId, setShareConvId] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [usageOpen, setUsageOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [clientId] = useState<string>(getOrCreateClientId);

  // Read-aloud audio state
  const [readAloud, setReadAloud] = useState<ReadAloudState>({
    messageId: null,
    status: "idle",
    currentSec: 0,
    durationSec: 0,
    rate: 1.0,
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const triggerFileRef = useRef<((kind: "any" | "image" | "pdf") => void) | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const speechIntervalRef = useRef<number | null>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);
  const headerMoreRef = useRef<HTMLDivElement>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || null;

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [settings.theme]);

  // Persist conversations (omit raw base64 payloads from saved attachments so localStorage stays lean)
  useEffect(() => {
    try {
      const compact = conversations.map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          ...m,
          isStreaming: false,
          attachments: m.attachments?.map((a) => ({
            ...a,
            dataBase64: undefined,
          })),
        })),
      }));
      localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(compact));
    } catch {
      // ignore quota errors
    }
  }, [conversations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  // Register user session with backend tracking server
  useEffect(() => {
    fetch("/api/session/ping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId,
        userName: settings.name,
        userEmail: settings.email,
      }),
    }).catch(() => {
      // non-fatal
    });
  }, [clientId, settings.name, settings.email]);

  // Global Cmd/Ctrl + K shortcut for New Chat
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        handleNewChat();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settings.defaultModel]);

  // Close header dropdowns on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
      if (headerMoreRef.current && !headerMoreRef.current.contains(e.target as Node)) {
        setHeaderMoreOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2400);
  };

  const stopReadAloud = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.src = "";
      audioElRef.current = null;
    }
    if (speechIntervalRef.current) {
      window.clearInterval(speechIntervalRef.current);
      speechIntervalRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setReadAloud({ messageId: null, status: "idle", currentSec: 0, durationSec: 0, rate: 1.0 });
  };

  const startReadAloud = async (msg: ChatMessage) => {
    if (readAloud.messageId === msg.id && readAloud.status !== "idle") {
      togglePlayPauseReadAloud();
      return;
    }

    stopReadAloud();
    const estimatedSec = Math.max(4, Math.round(msg.content.split(/\s+/).length / 2.6));
    setReadAloud({
      messageId: msg.id,
      status: "loading",
      currentSec: 0,
      durationSec: estimatedSec,
      rate: 1.0,
    });

    try {
      const resp = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: msg.content,
          voice: settings.voice,
          language: settings.language,
          clientId,
          userName: settings.name,
          userEmail: settings.email,
        }),
      });

      if (resp.ok) {
        const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
        if (data.audioBase64) {
          const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
          audioElRef.current = audio;

          audio.onloadedmetadata = () => {
            setReadAloud((prev) =>
              prev.messageId === msg.id
                ? {
                    ...prev,
                    durationSec: Math.max(1, Math.round(audio.duration || estimatedSec)),
                  }
                : prev
            );
          };
          audio.ontimeupdate = () => {
            setReadAloud((prev) =>
              prev.messageId === msg.id
                ? {
                    ...prev,
                    currentSec: Math.floor(audio.currentTime),
                    durationSec: Math.max(1, Math.round(audio.duration || prev.durationSec)),
                  }
                : prev
            );
          };
          audio.onended = () => stopReadAloud();

          await audio.play();
          setReadAloud((prev) =>
            prev.messageId === msg.id ? { ...prev, status: "playing" } : prev
          );
          return;
        }
      }
    } catch {
      // Fall back to Web Speech API
    }

    // Browser Web Speech fallback
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(msg.content.replace(/[#`*]/g, ""));
      utterance.rate = 1.0;
      utterance.onend = () => stopReadAloud();
      utterance.onerror = () => stopReadAloud();
      window.speechSynthesis.speak(utterance);

      setReadAloud({
        messageId: msg.id,
        status: "playing",
        currentSec: 0,
        durationSec: estimatedSec,
        rate: 1.0,
      });

      speechIntervalRef.current = window.setInterval(() => {
        setReadAloud((prev) => {
          if (prev.status !== "playing") return prev;
          const next = prev.currentSec + 1;
          return { ...prev, currentSec: Math.min(next, prev.durationSec) };
        });
      }, 1000);
    } else {
      stopReadAloud();
      showToast("Audio playback is unavailable in this browser.");
    }
  };

  const togglePlayPauseReadAloud = () => {
    if (audioElRef.current) {
      if (readAloud.status === "playing") {
        audioElRef.current.pause();
        setReadAloud((prev) => ({ ...prev, status: "paused" }));
      } else if (readAloud.status === "paused") {
        void audioElRef.current.play();
        setReadAloud((prev) => ({ ...prev, status: "playing" }));
      }
      return;
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      if (readAloud.status === "playing") {
        window.speechSynthesis.pause();
        setReadAloud((prev) => ({ ...prev, status: "paused" }));
      } else if (readAloud.status === "paused") {
        window.speechSynthesis.resume();
        setReadAloud((prev) => ({ ...prev, status: "playing" }));
      }
    }
  };

  const cycleReadAloudRate = () => {
    const rates = [1.0, 1.25, 1.5, 0.75];
    const nextRate = rates[(rates.indexOf(readAloud.rate) + 1) % rates.length];
    if (audioElRef.current) {
      audioElRef.current.playbackRate = nextRate;
    }
    setReadAloud((prev) => ({ ...prev, rate: nextRate }));
  };

  const handleNewChat = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    setActiveView("chat");
    setActiveConversationId(null);
    setSelectedModel(settings.defaultModel);
    setDraft("");
    setAttachments([]);
  };

  const handleSelectConversation = (id: string) => {
    setActiveView("chat");
    setActiveConversationId(id);
    const found = conversations.find((c) => c.id === id);
    if (found) setSelectedModel(found.modelId);
  };

  const handleAddFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    for (const file of files) {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      const isImage = file.type.startsWith("image/");
      if (!isPdf && !isImage) {
        showToast(`Unsupported file type: ${file.name}`);
        continue;
      }

      const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const initialItem: AttachmentItem = {
        id,
        kind: isPdf ? "pdf" : "image",
        name: file.name,
        sizeBytes: file.size,
        mimeType: file.type || (isPdf ? "application/pdf" : "image/png"),
        uploadProgress: isPdf ? 35 : 100,
        status: isPdf ? "uploading" : "ready",
      };

      setAttachments((prev) => [...prev, initialItem]);

      try {
        const { dataUrl, base64 } = await readFileAsBase64(file);
        if (isPdf) {
          // Smooth progress tick for visual feedback
          setTimeout(() => {
            setAttachments((prev) =>
              prev.map((a) => (a.id === id ? { ...a, uploadProgress: 75 } : a))
            );
          }, 120);
          setTimeout(() => {
            setAttachments((prev) =>
              prev.map((a) =>
                a.id === id
                  ? {
                      ...a,
                      dataBase64: base64,
                      uploadProgress: 100,
                      status: "ready",
                    }
                  : a
              )
            );
          }, 260);
        } else {
          setAttachments((prev) =>
            prev.map((a) =>
              a.id === id
                ? {
                    ...a,
                    previewUrl: dataUrl,
                    dataBase64: base64,
                    uploadProgress: 100,
                    status: "ready",
                  }
                : a
            )
          );
        }
      } catch {
        setAttachments((prev) => prev.filter((a) => a.id !== id));
        showToast(`Could not read ${file.name}`);
      }
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const streamResponse = async (
    targetConvId: string,
    promptText: string,
    priorMessages: ChatMessage[],
    sentAttachments: AttachmentItem[],
    modelToUse: ModelId,
    assistantMsgId: string,
    fromVoice?: boolean
  ) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    const lastAssistantWithId = [...priorMessages]
      .reverse()
      .find((m) => m.role === "assistant" && m.interactionId);

    let accumulated = "";
    let finalDurationMs = 0;
    let finalTokenCount = 0;
    let finalInteractionId = "";

    try {
      const resp = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: promptText,
          history: priorMessages.map((m) => ({ role: m.role, content: m.content })),
          previousInteractionId: lastAssistantWithId?.interactionId,
          modelId: modelToUse,
          language: settings.language,
          clientId,
          userName: settings.name,
          userEmail: settings.email,
          attachments: sentAttachments
            .filter((a) => a.dataBase64)
            .map((a) => ({
              kind: a.kind,
              name: a.name,
              mimeType: a.mimeType,
              dataBase64: a.dataBase64,
            })),
        }),
      });

      if (!resp.ok || !resp.body) {
        let errText = `Request failed (${resp.status})`;
        try {
          const json = (await resp.json()) as { error?: string };
          if (json.error) errText = json.error;
        } catch {
          // ignore
        }
        throw new Error(errText);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const rawEvent of events) {
          const line = rawEvent.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const payload = JSON.parse(jsonStr) as {
              type: "delta" | "done" | "error";
              text?: string;
              interactionId?: string;
              durationMs?: number;
              tokenEstimate?: number;
              error?: string;
            };

            if (payload.type === "delta" && payload.text) {
              accumulated += payload.text;
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === targetConvId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId ? { ...m, content: accumulated } : m
                        ),
                      }
                    : c
                )
              );
            } else if (payload.type === "done") {
              finalInteractionId = payload.interactionId || "";
              finalDurationMs = payload.durationMs || 800;
              finalTokenCount = payload.tokenEstimate || 1;
            } else if (payload.type === "error") {
              throw new Error(payload.error || "Failed to generate response.");
            }
          } catch (innerErr) {
            if (innerErr instanceof Error && innerErr.message !== "Unexpected end of JSON input") {
              throw innerErr;
            }
          }
        }
      }

      const completedMsg: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: accumulated || "Done.",
        timestamp: formatCurrentTime(),
        modelId: modelToUse,
        durationMs: finalDurationMs || 900,
        tokenCount: finalTokenCount || Math.max(1, accumulated.split(/\s+/).length),
        interactionId: finalInteractionId || undefined,
        isStreaming: false,
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? {
                ...c,
                updatedAt: Date.now(),
                updatedLabel: `Today at ${formatCurrentTime()}`,
                messages: c.messages.map((m) => (m.id === assistantMsgId ? completedMsg : m)),
              }
            : c
        )
      );

      if (fromVoice && settings.autoReadResponses && accumulated.trim()) {
        void startReadAloud(completedMsg);
      }
    } catch (err: unknown) {
      const isAbort = err instanceof DOMException && err.name === "AbortError";
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        isStreaming: false,
                        content: accumulated,
                        error: isAbort
                          ? accumulated
                            ? undefined
                            : "Generation stopped."
                          : err instanceof Error
                          ? err.message
                          : "Unable to complete response.",
                      }
                    : m
                ),
              }
            : c
        )
      );
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleSend = (overrideText?: string, fromVoice?: boolean) => {
    const promptText = (overrideText !== undefined ? overrideText : draft).trim();
    const currentAttachments = overrideText !== undefined ? [] : attachments;
    if (!promptText && currentAttachments.length === 0) return;
    if (isStreaming) return;

    const nowLabel = formatCurrentTime();
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: "user",
      content: promptText || `Analyze ${currentAttachments.map((a) => a.name).join(", ")}`,
      timestamp: nowLabel,
      attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
    };

    const assistantMsgId = `msg-${Date.now()}-a`;
    const placeholderAssistant: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      timestamp: nowLabel,
      modelId: selectedModel,
      isStreaming: true,
    };

    if (overrideText === undefined) {
      setDraft("");
      setAttachments([]);
    }

    if (!activeConversation) {
      const newConvId = `conv-${Date.now()}`;
      const derivedTitle =
        promptText.slice(0, 42) + (promptText.length > 42 ? "..." : "") ||
        currentAttachments[0]?.name ||
        "New conversation";

      const newConv: Conversation = {
        id: newConvId,
        title: derivedTitle,
        updatedAt: Date.now(),
        updatedLabel: `Today at ${nowLabel}`,
        groupOverride: "Today",
        modelId: selectedModel,
        messages: [userMsg, placeholderAssistant],
      };

      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(newConvId);
      setActiveView("chat");
      void streamResponse(
        newConvId,
        userMsg.content,
        [],
        currentAttachments,
        selectedModel,
        assistantMsgId,
        fromVoice
      );
    } else {
      const priorMessages = activeConversation.messages;
      const targetId = activeConversation.id;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? {
                ...c,
                updatedAt: Date.now(),
                updatedLabel: `Today at ${nowLabel}`,
                groupOverride: "Today",
                modelId: selectedModel,
                messages: [...c.messages, userMsg, placeholderAssistant],
              }
            : c
        )
      );
      void streamResponse(
        targetId,
        userMsg.content,
        priorMessages,
        currentAttachments,
        selectedModel,
        assistantMsgId,
        fromVoice
      );
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const handleRegenerate = (assistantMsgId: string) => {
    if (!activeConversation || isStreaming) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === assistantMsgId);
    if (idx <= 0) return;

    // Find preceding user message
    let userMsg: ChatMessage | null = null;
    for (let i = idx - 1; i >= 0; i--) {
      if (activeConversation.messages[i].role === "user") {
        userMsg = activeConversation.messages[i];
        break;
      }
    }
    if (!userMsg) return;

    const priorMessages = activeConversation.messages.slice(0, idx - 1);
    const targetId = activeConversation.id;

    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetId
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, content: "", error: undefined, isStreaming: true }
                  : m
              ),
            }
          : c
      )
    );

    void streamResponse(
      targetId,
      userMsg.content,
      priorMessages,
      userMsg.attachments || [],
      selectedModel,
      assistantMsgId
    );
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      showToast("Response copied to clipboard");
    } catch {
      // ignore
    }
  };

  const handleFeedback = (msgId: string, feedback: "like" | "dislike") => {
    if (!activeConversation) return;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId
                  ? { ...m, feedback: m.feedback === feedback ? null : feedback }
                  : m
              ),
            }
          : c
      )
    );
  };

  const handleRenameConversation = (id: string, title: string) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
    }
    showToast("Conversation deleted");
  };

  const handleExportAccountData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      account: {
        name: settings.name,
        email: settings.email,
        plan: settings.plan,
      },
      settings,
      conversations: conversations.map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          ...m,
          attachments: m.attachments?.map((a) => ({ name: a.name, kind: a.kind, sizeBytes: a.sizeBytes })),
        })),
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mi-ai-account-export.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Account data exported");
  };

  const handleResetAllData = () => {
    localStorage.removeItem(STORAGE_CONVS_KEY);
    localStorage.removeItem(STORAGE_SETTINGS_KEY);
    setConversations(SEED_CONVERSATIONS);
    setSettings(DEFAULT_SETTINGS);
    setActiveConversationId(null);
    setActiveView("chat");
    showToast("Workspace reset to defaults");
  };

  const handleExportActiveMarkdown = () => {
    if (!activeConversation) return;
    const md = activeConversation.messages
      .map((m) => `### ${m.role === "user" ? settings.name : "MI AI"}\n\n${m.content}`)
      .join("\n\n---\n\n");
    const blob = new Blob([`# ${activeConversation.title}\n\n${md}`], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeConversation.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setHeaderMoreOpen(false);
    showToast("Conversation exported as Markdown");
  };

  const shareConversationObj = conversations.find((c) => c.id === shareConvId) || null;

  return (
    <div className="min-h-screen flex bg-background text-text-primary font-body">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        activeView={activeView}
        settings={settings}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isSearchOpen={isSearchOpen}
        onToggleSearch={setIsSearchOpen}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onShareConversation={(id) => setShareConvId(id)}
        onOpenSettings={() => setActiveView("settings")}
        onOpenExplore={() => setExploreOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
      />

      {activeView === "settings" ? (
        <SettingsView
          settings={settings}
          onUpdateSettings={(patch) => {
            setSettings((prev) => ({ ...prev, ...patch }));
            if (patch.defaultModel && !activeConversation) {
              setSelectedModel(patch.defaultModel);
            }
          }}
          onBackToChat={() => setActiveView("chat")}
          onOpenMobileMenu={() => setMobileDrawerOpen(true)}
          onExportData={handleExportAccountData}
          onResetAllData={handleResetAllData}
          onOpenUsageConsole={() => setUsageOpen(true)}
        />
      ) : (
        <main className="flex-1 min-h-screen flex flex-col justify-between bg-background min-w-0">
          {/* Top Navigation Bar */}
          <header className="h-14 px-4 sm:px-6 flex items-center justify-between border-b border-border-subtle sticky top-0 z-20 bg-background/95 backdrop-blur-xs shrink-0">
            <div className="flex items-center gap-1.5">
              {/* Mobile hamburger */}
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation drawer"
                className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded text-text-primary hover:bg-surface-elevated transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Desktop expand sidebar button when collapsed */}
              {sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(false)}
                  aria-label="Expand sidebar"
                  className="hidden md:inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:text-text-primary hover:bg-surface-elevated transition-colors cursor-pointer"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
              )}

              {/* Model Selector Dropdown */}
              <div ref={modelMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setModelMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded hover:bg-surface-elevated text-text-primary transition-colors cursor-pointer"
                >
                  <span className="font-title text-[16px] font-semibold whitespace-nowrap">
                    {selectedModel}
                  </span>
                  <ChevronDown className="w-4 h-4 text-text-secondary" aria-hidden="true" />
                </button>

                {modelMenuOpen && (
                  <div className="absolute left-0 top-11 z-30 w-64 rounded-xl bg-surface-elevated border border-border shadow-xl p-1.5 flex flex-col gap-1">
                    {MODELS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedModel(m.id);
                          setModelMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          selectedModel === m.id
                            ? "bg-primary-container text-on-primary-container"
                            : "hover:bg-surface-hover text-text-primary"
                        }`}
                      >
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">{m.label}</span>
                          <span className="text-xs opacity-80">{m.desc}</span>
                        </div>
                        {selectedModel === m.id && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {activeConversation && (
                <button
                  type="button"
                  onClick={() => setShareConvId(activeConversation.id)}
                  aria-label="Share conversation"
                  className="inline-flex items-center justify-center sm:justify-start gap-2 w-10 h-10 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded sm:bg-surface-elevated sm:border sm:border-border text-text-secondary sm:text-text-primary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                >
                  <Share className="w-4 h-4 sm:text-text-secondary" aria-hidden="true" />
                  <span className="hidden sm:inline text-sm font-medium">Share</span>
                </button>
              )}

              {/* Mobile Quick New Chat */}
              <button
                type="button"
                onClick={handleNewChat}
                aria-label="New chat"
                className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded text-text-primary hover:bg-surface-elevated transition-colors cursor-pointer"
              >
                <SquarePen className="w-5 h-5" />
              </button>

              {/* Desktop More Options */}
              <div ref={headerMoreRef} className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => setHeaderMoreOpen((v) => !v)}
                  aria-label="More options"
                  className="inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:text-text-primary hover:bg-surface-elevated transition-colors cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>

                {headerMoreOpen && (
                  <div className="absolute right-0 top-10 z-30 w-48 rounded-md bg-surface-elevated border border-border shadow-xl p-1 flex flex-col gap-1">
                    {activeConversation ? (
                      <>
                        <button
                          type="button"
                          onClick={handleExportActiveMarkdown}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded text-sm text-text-primary hover:bg-surface-hover text-left cursor-pointer"
                        >
                          <Download className="w-4 h-4 text-text-secondary" />
                          <span>Export Markdown</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setHeaderMoreOpen(false);
                            handleDeleteConversation(activeConversation.id);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded text-sm bg-error-container text-on-error-container hover:opacity-90 text-left cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Delete chat</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setHeaderMoreOpen(false);
                          setActiveView("settings");
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded text-sm text-text-primary hover:bg-surface-hover text-left cursor-pointer"
                      >
                        <span>Open Settings</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Workspace Area */}
          {activeConversation ? (
            <MessageThread
              conversation={activeConversation}
              settings={settings}
              searchQuery={searchQuery}
              readAloud={readAloud}
              onCopyMessage={handleCopyMessage}
              onFeedback={handleFeedback}
              onRegenerate={handleRegenerate}
              onStartReadAloud={startReadAloud}
              onTogglePlayPauseReadAloud={togglePlayPauseReadAloud}
              onCycleReadAloudRate={cycleReadAloudRate}
              onStopReadAloud={stopReadAloud}
            />
          ) : (
            <WelcomeScreen
              onSelectSuggestion={(prompt, action) => {
                if (action === "pdf") {
                  setDraft(prompt);
                  triggerFileRef.current?.("pdf");
                } else {
                  handleSend(prompt);
                }
              }}
            />
          )}

          <Composer
            draft={draft}
            onDraftChange={setDraft}
            attachments={attachments}
            onAddFiles={handleAddFiles}
            onRemoveAttachment={handleRemoveAttachment}
            isStreaming={isStreaming}
            onSend={handleSend}
            onStopStreaming={handleStopStreaming}
            isWelcome={!activeConversation}
            triggerFileRef={triggerFileRef}
            clientIdentity={{ clientId, userName: settings.name, userEmail: settings.email }}
          />
        </main>
      )}

      {/* Modals */}
      {exploreOpen && (
        <ExploreModal
          onClose={() => setExploreOpen(false)}
          onUsePrompt={(prompt) => {
            handleNewChat();
            setDraft(prompt);
          }}
        />
      )}

      {shareConversationObj && (
        <ShareModal
          conversation={shareConversationObj}
          onClose={() => setShareConvId(null)}
        />
      )}

      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}

      {usageOpen && <UsageModal onClose={() => setUsageOpen(false)} />}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-surface-elevated border border-border shadow-lg text-xs font-medium text-text-primary"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
