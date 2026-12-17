import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  FileCheck,
  FileText,
  Pause,
  Play,
  RefreshCw,
  Square,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  AlertCircle,
} from "lucide-react";
import type { ChatMessage, Conversation, UserSettings } from "../types/chat";
import { LogoMark } from "./LogoMark";
import { MarkdownRenderer } from "./MarkdownRenderer";

export interface ReadAloudState {
  messageId: string | null;
  status: "idle" | "loading" | "playing" | "paused";
  currentSec: number;
  durationSec: number;
  rate: number;
}

interface MessageThreadProps {
  conversation: Conversation;
  settings: UserSettings;
  searchQuery: string;
  readAloud: ReadAloudState;
  onCopyMessage: (msg: ChatMessage) => void;
  onFeedback: (msgId: string, feedback: "like" | "dislike") => void;
  onRegenerate: (assistantMsgId: string) => void;
  onStartReadAloud: (msg: ChatMessage) => void;
  onTogglePlayPauseReadAloud: () => void;
  onCycleReadAloudRate: () => void;
  onStopReadAloud: () => void;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, "0")}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const MessageThread: React.FC<MessageThreadProps> = ({
  conversation,
  settings,
  searchQuery,
  readAloud,
  onCopyMessage,
  onFeedback,
  onRegenerate,
  onStartReadAloud,
  onTogglePlayPauseReadAloud,
  onCycleReadAloudRate,
  onStopReadAloud,
}) => {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [conversation.messages.length, conversation.messages[conversation.messages.length - 1]?.content]);

  const handleCopy = (msg: ChatMessage) => {
    onCopyMessage(msg);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1800);
  };

  const voiceShortName = settings.voice.split(" ")[0] || "Nova";

  return (
    <section className="flex-1 px-4 sm:px-6 py-6 sm:py-8 overflow-y-auto">
      <div className="w-full max-w-3xl mx-auto flex flex-col gap-8">
        {/* Optional Search Filter Summary Header */}
        {searchQuery.trim() && (
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border-subtle">
            <div className="flex flex-col gap-0.5">
              <h1 className="font-headline text-[20px] leading-7 font-semibold text-text-primary">
                {conversation.title}
              </h1>
              <span className="text-xs text-text-secondary tabular-nums">
                {conversation.messages.length} messages · Updated {conversation.updatedLabel}
              </span>
            </div>
            <span className="px-2.5 py-1 rounded bg-primary-container text-on-primary-container text-xs font-medium">
              Filtered by &ldquo;{searchQuery.trim()}&rdquo;
            </span>
          </div>
        )}

        {conversation.messages.map((msg) => {
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex flex-col items-end gap-1.5">
                <div className="hidden sm:flex items-center gap-2">
                  <span className="text-xs text-text-secondary tabular-nums">{msg.timestamp}</span>
                  <span className="text-sm font-medium text-text-primary">{settings.name}</span>
                  <div
                    role="img"
                    aria-label={settings.name}
                    className="w-7 h-7 rounded-full bg-primary-container border border-primary/40 flex items-center justify-center text-on-primary-container shrink-0"
                  >
                    <span className="text-xs font-semibold">{settings.avatarInitials}</span>
                  </div>
                </div>

                <div className="px-4 py-3 rounded-xl rounded-tr-sm bg-surface-elevated border border-border text-text-primary max-w-[88%] sm:max-w-xl flex flex-col gap-2.5">
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-col gap-2">
                      {msg.attachments.map((att) =>
                        att.kind === "image" && att.previewUrl ? (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => setLightboxUrl(att.previewUrl || null)}
                            className="block rounded overflow-hidden border border-border cursor-zoom-in text-left"
                          >
                            <img
                              src={att.previewUrl}
                              alt={att.name}
                              referrerPolicy="no-referrer"
                              className="w-full max-h-60 object-cover"
                            />
                          </button>
                        ) : (
                          <div
                            key={att.id}
                            className="flex items-center gap-3 p-2.5 rounded-md bg-sidebar border border-border"
                          >
                            <div className="w-9 h-9 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                              {att.kind === "pdf" ? (
                                <FileCheck className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <FileText className="w-4 h-4" aria-hidden="true" />
                              )}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="text-xs font-medium text-text-primary truncate">
                                {att.name}
                              </span>
                              <span className="text-xs text-text-secondary tabular-nums">
                                {formatFileSize(att.sizeBytes)}
                                {att.pageCount ? ` · ${att.pageCount} pages` : ""}
                              </span>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  )}

                  {msg.content && (
                    <p className="text-[15px] sm:text-[16px] leading-6 sm:leading-[26px] text-pretty whitespace-pre-wrap">
                      {msg.content}
                    </p>
                  )}
                </div>
                <span className="sm:hidden text-xs text-text-secondary tabular-nums">
                  {msg.timestamp}
                </span>
              </div>
            );
          }

          // Assistant Message
          const isReadingThis = readAloud.messageId === msg.id && readAloud.status !== "idle";

          return (
            <div key={msg.id} className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center shrink-0">
                    <LogoMark size={16} variant="glyph" />
                  </div>
                  <span className="text-sm font-medium text-text-primary">MI AI</span>
                  <span className="px-2 py-0.5 rounded bg-surface-elevated border border-border text-xs font-medium text-text-secondary">
                    {msg.modelId || conversation.modelId}
                  </span>
                  {msg.isStreaming ? (
                    <span className="text-xs font-medium text-primary flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                      <span>Streaming response...</span>
                    </span>
                  ) : (
                    <span className="text-xs text-text-secondary tabular-nums">{msg.timestamp}</span>
                  )}
                </div>

                {!msg.isStreaming && msg.durationMs && msg.tokenCount && (
                  <span className="hidden sm:inline text-xs text-text-secondary tabular-nums">
                    {(msg.durationMs / 1000).toFixed(1)}s · {msg.tokenCount} tokens
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-4 pl-3 sm:pl-4 border-l border-border-subtle">
                {msg.error ? (
                  <div className="flex items-start gap-2.5 p-3 rounded-md bg-error-container border border-error/40 text-on-error-container text-sm">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <div className="flex flex-col gap-1">
                      <span>{msg.error}</span>
                      <button
                        type="button"
                        onClick={() => onRegenerate(msg.id)}
                        className="self-start text-xs font-medium underline hover:opacity-80 cursor-pointer"
                      >
                        Try again
                      </button>
                    </div>
                  </div>
                ) : (
                  <MarkdownRenderer content={msg.content} isStreaming={msg.isStreaming} />
                )}

                {/* Active Read-Aloud Controls Bar */}
                {isReadingThis && (
                  <div className="inline-flex items-center justify-between gap-4 px-3 py-2 rounded-md bg-surface-elevated border border-border w-full max-w-md">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={onTogglePlayPauseReadAloud}
                        aria-label={
                          readAloud.status === "playing" ? "Pause read aloud" : "Resume read aloud"
                        }
                        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary text-on-primary hover:opacity-90 shrink-0 cursor-pointer"
                      >
                        {readAloud.status === "loading" ? (
                          <span className="w-3.5 h-3.5 rounded-full border-2 border-on-primary border-t-transparent animate-spin" />
                        ) : readAloud.status === "playing" ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 ml-0.5" />
                        )}
                      </button>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-medium text-text-primary truncate">
                          {readAloud.status === "loading"
                            ? `Preparing audio · ${voiceShortName}`
                            : `Reading aloud · ${voiceShortName}`}
                        </span>
                        <span className="text-xs text-text-secondary tabular-nums">
                          {formatTimer(readAloud.currentSec)} / {formatTimer(readAloud.durationSec)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={onCycleReadAloudRate}
                        className="px-2 py-1 rounded bg-sidebar border border-border text-xs font-medium text-text-primary tabular-nums hover:bg-surface-hover cursor-pointer"
                      >
                        {readAloud.rate.toFixed(readAloud.rate % 1 === 0 ? 1 : 2)}x
                      </button>
                      <button
                        type="button"
                        onClick={onStopReadAloud}
                        aria-label="Stop read aloud"
                        className="inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:text-text-primary hover:bg-surface-hover cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Message Action Toolbar */}
              {!msg.isStreaming && !msg.error && (
                <div className="flex items-center pl-3 sm:pl-4">
                  <div className="inline-flex items-center gap-1 p-1 rounded-md bg-surface-elevated border border-border">
                    <button
                      type="button"
                      onClick={() => handleCopy(msg)}
                      aria-label="Copy response"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                          <span className="hidden sm:inline text-primary">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span className="hidden sm:inline">Copy</span>
                        </>
                      )}
                    </button>

                    <div className="w-px h-4 bg-border" />

                    <button
                      type="button"
                      onClick={() => onFeedback(msg.id, "like")}
                      aria-label="Like response"
                      aria-pressed={msg.feedback === "like"}
                      className={`inline-flex items-center justify-center w-8 h-8 sm:w-7 sm:h-7 rounded transition-colors cursor-pointer ${
                        msg.feedback === "like"
                          ? "text-primary bg-primary-container"
                          : "text-text-secondary hover:text-primary hover:bg-surface-hover"
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onFeedback(msg.id, "dislike")}
                      aria-label="Dislike response"
                      aria-pressed={msg.feedback === "dislike"}
                      className={`inline-flex items-center justify-center w-8 h-8 sm:w-7 sm:h-7 rounded transition-colors cursor-pointer ${
                        msg.feedback === "dislike"
                          ? "text-on-error-container bg-error-container"
                          : "text-text-secondary hover:text-text-primary hover:bg-surface-hover"
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                    </button>

                    <div className="w-px h-4 bg-border" />

                    <button
                      type="button"
                      onClick={() => onRegenerate(msg.id)}
                      aria-label="Regenerate response"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Regenerate</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartReadAloud(msg)}
                      aria-label="Read aloud"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                        isReadingThis
                          ? "text-primary bg-primary-container"
                          : "text-text-secondary hover:text-text-primary hover:bg-surface-hover"
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Read aloud</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <div ref={bottomRef} />
      </div>

      {/* Image Lightbox Modal */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <img
            src={lightboxUrl}
            alt="Full size preview"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[85vh] rounded-lg border border-border shadow-2xl"
          />
        </div>
      )}
    </section>
  );
};
