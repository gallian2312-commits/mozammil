import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  CheckCircle2,
  FileCheck,
  FileText,
  FileUp,
  Image as ImageIcon,
  Mic,
  Paperclip,
  Plus,
  Square,
  X,
} from "lucide-react";
import type { AttachmentItem } from "../types/chat";

interface ComposerProps {
  draft: string;
  onDraftChange: (value: string) => void;
  attachments: AttachmentItem[];
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  isStreaming: boolean;
  onSend: (overrideText?: string, fromVoice?: boolean) => void;
  onStopStreaming: () => void;
  isWelcome?: boolean;
  triggerFileRef?: React.MutableRefObject<((kind: "any" | "image" | "pdf") => void) | null>;
  clientIdentity?: { clientId: string; userName: string; userEmail: string };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatVoiceTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export const Composer: React.FC<ComposerProps> = ({
  draft,
  onDraftChange,
  attachments,
  onAddFiles,
  onRemoveAttachment,
  isStreaming,
  onSend,
  onStopStreaming,
  isWelcome,
  triggerFileRef,
  clientIdentity,
}) => {
  const fileAnyRef = useRef<HTMLInputElement>(null);
  const fileImageRef = useRef<HTMLInputElement>(null);
  const filePdfRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [isDragging, setIsDragging] = useState(false);

  // Voice recording state
  const [voiceMode, setVoiceMode] = useState<"idle" | "listening" | "confirm" | "transcribing">("idle");
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const finalSpeechTextRef = useRef<string>("");

  useEffect(() => {
    if (triggerFileRef) {
      triggerFileRef.current = (kind) => {
        if (kind === "image") fileImageRef.current?.click();
        else if (kind === "pdf") filePdfRef.current?.click();
        else fileAnyRef.current?.click();
      };
    }
  }, [triggerFileRef]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [draft]);

  useEffect(() => {
    return () => {
      cleanupVoiceResources();
    };
  }, []);

  const cleanupVoiceResources = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      speechRecRef.current?.stop();
    } catch {
      // ignore
    }
    speechRecRef.current = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
  };

  const startVoiceRecording = async () => {
    setVoiceError(null);
    setVoiceTranscript("");
    finalSpeechTextRef.current = "";
    setVoiceSeconds(0);
    setVoiceMode("listening");

    timerRef.current = window.setInterval(() => {
      setVoiceSeconds((prev) => prev + 1);
    }, 1000);

    // Try Web Speech API for real-time interim captions
    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;

    if (SpeechRecCtor) {
      try {
        const rec = new SpeechRecCtor();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = "en-US";
        rec.onresult = (event) => {
          let combined = "";
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript;
          }
          finalSpeechTextRef.current = combined.trim();
          setVoiceTranscript(combined.trim());
        };
        rec.onerror = () => {
          // Non-fatal: MediaRecorder fallback handles transcription
        };
        rec.start();
        speechRecRef.current = rec;
      } catch {
        // ignore
      }
    }

    // Also capture audio via MediaRecorder for Gemini transcription
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        audioChunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
      } catch {
        if (!SpeechRecCtor) {
          setVoiceError("Microphone access was denied. You can still type your prompt below.");
        }
      }
    }
  };

  const stopVoiceRecording = async () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    try {
      speechRecRef.current?.stop();
    } catch {
      // ignore
    }
    speechRecRef.current = null;

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      setVoiceMode("transcribing");
      const audioBlob = await new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" }));
        };
        recorder.stop();
      });
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      mediaRecorderRef.current = null;

      // If Web Speech API didn't capture text, transcribe on the server via gemini-3.5-transcribe
      if (!finalSpeechTextRef.current && audioBlob.size > 100) {
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const res = String(reader.result || "");
              const comma = res.indexOf(",");
              resolve(comma >= 0 ? res.slice(comma + 1) : res);
            };
            reader.onerror = reject;
            reader.readAsDataURL(audioBlob);
          });

          const resp = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: audioBlob.type || "audio/webm",
              clientId: clientIdentity?.clientId,
              userName: clientIdentity?.userName,
              userEmail: clientIdentity?.userEmail,
            }),
          });
          if (resp.ok) {
            const data = (await resp.json()) as { text?: string };
            if (data.text) {
              setVoiceTranscript(data.text);
            }
          }
        } catch {
          // Leave editable transcript ready
        }
      }
    } else {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    setVoiceMode("confirm");
  };

  const handleDiscardVoice = () => {
    cleanupVoiceResources();
    setVoiceMode("idle");
    setVoiceTranscript("");
    setVoiceError(null);
    setVoiceSeconds(0);
  };

  const handleConfirmVoiceSend = () => {
    const text = voiceTranscript.trim();
    if (!text) return;
    handleDiscardVoice();
    onSend(text, true);
  };

  const imageAttachments = attachments.filter((a) => a.kind === "image");
  const pdfAttachments = attachments.filter((a) => a.kind === "pdf");
  const hasUploading = attachments.some((a) => a.status === "uploading");
  const canSend =
    !isStreaming && !hasUploading && (draft.trim().length > 0 || attachments.length > 0);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) onSend();
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  return (
    <footer className="px-4 sm:px-6 pb-4 sm:pb-6 pt-2 bg-background">
      <input
        ref={fileAnyRef}
        type="file"
        multiple
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) onAddFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={fileImageRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) onAddFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={filePdfRef}
        type="file"
        multiple
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) onAddFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <div className="w-full max-w-3xl mx-auto flex flex-col items-center gap-2">
        {voiceMode !== "idle" ? (
          /* Voice Listening & Confirmation Panel */
          <div className="w-full rounded-2xl bg-surface-elevated border border-primary shadow-lg p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full bg-primary ${
                    voiceMode === "listening" ? "animate-pulse" : ""
                  }`}
                />
                <span className="text-sm font-medium text-primary">
                  {voiceMode === "listening"
                    ? "Listening..."
                    : voiceMode === "transcribing"
                    ? "Transcribing..."
                    : "Voice captured"}
                </span>
                <span className="text-xs text-text-secondary tabular-nums">
                  {formatVoiceTimer(voiceSeconds)}
                </span>
              </div>

              {/* Animated Waveform Bars */}
              <div className="flex items-center gap-1 h-6" aria-hidden="true">
                {[0.5, 0.85, 1, 0.65, 0.95, 0.55, 0.8, 0.6].map((scale, idx) => (
                  <span
                    key={idx}
                    style={{
                      height: `${Math.round(scale * 24)}px`,
                      animationDelay: `${idx * 95}ms`,
                    }}
                    className={`w-1 rounded-full bg-primary ${
                      voiceMode === "listening" ? "animate-voice-bar" : "opacity-60"
                    }`}
                  />
                ))}
              </div>

              {voiceMode === "listening" ? (
                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-error-container text-on-error-container hover:opacity-90 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span className="text-xs font-medium whitespace-nowrap">Stop voice</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startVoiceRecording}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary-container text-on-primary-container hover:opacity-90 cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="text-xs font-medium whitespace-nowrap">Re-record</span>
                </button>
              )}
            </div>

            {voiceError && (
              <p className="text-xs text-on-error-container bg-error-container px-3 py-2 rounded">
                {voiceError}
              </p>
            )}

            <div className="p-3 rounded-md bg-sidebar border border-border">
              <textarea
                rows={2}
                value={voiceTranscript}
                onChange={(e) => setVoiceTranscript(e.target.value)}
                placeholder={
                  voiceMode === "listening"
                    ? "Speak naturally — your transcript will appear here..."
                    : "Edit or type your voice prompt before sending..."
                }
                aria-label="Voice transcript"
                className="w-full bg-transparent border-0 resize-none text-base text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-0 p-0"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-text-secondary">
                {voiceMode === "listening"
                  ? "Recording live audio · Click Stop voice when finished"
                  : voiceTranscript.trim()
                  ? "Voice input captured · Ready to confirm"
                  : "Type or record a voice prompt to send"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDiscardVoice}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-sidebar border border-border text-sm font-medium text-text-primary hover:bg-surface-hover cursor-pointer"
                >
                  <X className="w-4 h-4 text-text-secondary" aria-hidden="true" />
                  <span>Discard</span>
                </button>
                <button
                  type="button"
                  disabled={!voiceTranscript.trim() || voiceMode === "transcribing"}
                  onClick={handleConfirmVoiceSend}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-on-primary text-sm font-medium hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Confirm &amp; Send</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Standard Multimodal Floating Composer */
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`w-full rounded-2xl bg-surface-elevated border shadow-lg p-3 flex flex-col gap-2.5 transition-colors ${
              isDragging || attachments.length > 0
                ? "border-primary/60"
                : "border-border focus-within:border-primary/70"
            }`}
          >
            {/* Image Attachment Preview Strip */}
            {imageAttachments.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 pb-2.5 border-b border-border">
                {imageAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-3 p-2 rounded-md bg-sidebar border border-border"
                  >
                    {att.previewUrl && (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="w-16 h-12 object-cover rounded border border-border shrink-0"
                      />
                    )}
                    <div className="flex flex-col gap-0.5 pr-1 min-w-0 max-w-[180px]">
                      <span className="text-xs font-medium text-text-primary truncate">
                        {att.name}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-text-secondary tabular-nums">
                          {formatSize(att.sizeBytes)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-primary">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Uploaded</span>
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface-elevated text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* PDF Attachment Cards Grid */}
            {pdfAttachments.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2.5 border-b border-border">
                {pdfAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex flex-col justify-between gap-2 p-3 rounded-md bg-sidebar border border-border"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded flex items-center justify-center shrink-0 ${
                            att.status === "ready"
                              ? "bg-primary-container text-on-primary-container"
                              : "bg-error-container text-on-error-container"
                          }`}
                        >
                          {att.status === "ready" ? (
                            <FileCheck className="w-5 h-5" aria-hidden="true" />
                          ) : (
                            <FileText className="w-5 h-5" aria-hidden="true" />
                          )}
                        </div>
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="text-xs font-medium text-text-primary truncate">
                            {att.name}
                          </span>
                          <span
                            className={`text-xs tabular-nums ${
                              att.status === "ready" ? "text-primary" : "text-text-secondary"
                            }`}
                          >
                            {att.status === "ready"
                              ? `${formatSize(att.sizeBytes)} · Ready${
                                  att.pageCount ? ` (${att.pageCount} pages)` : ""
                                }`
                              : `${formatSize(att.sizeBytes)} · Uploading ${att.uploadProgress}%`}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveAttachment(att.id)}
                        aria-label={`Remove ${att.name}`}
                        className="inline-flex items-center justify-center w-7 h-7 rounded-full text-text-secondary hover:text-text-primary hover:bg-surface-elevated cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {att.status === "uploading" && (
                      <div
                        className="w-full h-1.5 rounded-full bg-surface-elevated overflow-hidden"
                        role="progressbar"
                        aria-valuenow={att.uploadProgress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          style={{ width: `${att.uploadProgress}%` }}
                          className="h-full bg-primary rounded-full transition-all duration-150"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <textarea
              ref={textareaRef}
              rows={isWelcome ? 2 : 1}
              value={draft}
              onChange={(e) => onDraftChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Message MI AI..."
              aria-label="Message MI AI"
              className="w-full bg-transparent border-0 resize-none text-[15px] sm:text-base leading-6 text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-0 px-1.5 py-1"
            />

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => fileAnyRef.current?.click()}
                  aria-label="Attach file"
                  className="inline-flex items-center justify-center w-9 h-9 sm:w-8 sm:h-8 rounded-full text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                >
                  <Paperclip className="w-4 h-4 hidden sm:block" />
                  <Plus className="w-5 h-5 sm:hidden" />
                </button>
                <button
                  type="button"
                  onClick={() => fileImageRef.current?.click()}
                  aria-label="Upload image"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    imageAttachments.length > 0
                      ? "bg-primary-container text-on-primary-container"
                      : "text-text-secondary hover:text-text-primary hover:bg-surface-hover"
                  }`}
                >
                  <ImageIcon className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Image</span>
                </button>
                <button
                  type="button"
                  onClick={() => filePdfRef.current?.click()}
                  aria-label="Upload PDF"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    pdfAttachments.length > 0
                      ? "bg-primary-container text-on-primary-container"
                      : "text-text-secondary hover:text-text-primary hover:bg-surface-hover"
                  }`}
                >
                  <FileUp className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">PDF</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={startVoiceRecording}
                  aria-label="Voice input"
                  className="inline-flex items-center justify-center w-10 h-10 sm:w-9 sm:h-9 rounded-full text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                </button>

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={onStopStreaming}
                    aria-label="Stop generating"
                    className="inline-flex items-center justify-center w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-text-primary text-background hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canSend}
                    onClick={() => onSend()}
                    aria-label="Send message"
                    className="inline-flex items-center justify-center w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-primary text-on-primary hover:opacity-90 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-opacity cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <p className="text-xs text-text-secondary text-center">
          MI AI can make mistakes. Verify important information.
        </p>
      </div>
    </footer>
  );
};
