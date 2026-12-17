import React, { useState } from "react";
import {
  Check,
  Code2,
  Copy,
  FileText,
  Image as ImageIcon,
  Keyboard,
  Mic,
  PenLine,
  X,
} from "lucide-react";
import type { Conversation } from "../types/chat";

interface ExploreModalProps {
  onClose: () => void;
  onUsePrompt: (prompt: string) => void;
}

const FEATURES = [
  {
    title: "Image & UI Inspection",
    description: "Upload screenshots, diagrams, or charts for layout, contrast, and code audits.",
    prompt: "Review an attached interface screenshot for typography contrast, spacing rhythm, and accessibility issues.",
    icon: ImageIcon,
  },
  {
    title: "PDF Document Synthesis",
    description: "Attach multi-page PDF reports to extract risks, metrics, and executive summaries.",
    prompt: "Extract key risks, metrics, and action items from an attached PDF document into a structured summary table.",
    icon: FileText,
  },
  {
    title: "Systems & Code Engineering",
    description: "Generate idiomatic Go, TypeScript, SQL, and infrastructure configs with explanations.",
    prompt: "Design a production-ready webhook signature verification middleware in TypeScript with replay protection.",
    icon: Code2,
  },
  {
    title: "Voice Capture & Read Aloud",
    description: "Dictate prompts hands-free and listen to responses read aloud in natural voices.",
    prompt: "Summarize the trade-offs between eventual consistency and strong consistency in 3 concise spoken paragraphs.",
    icon: Mic,
  },
  {
    title: "Executive Writing",
    description: "Draft memos, release notes, and architectural RFCs tailored to your audience.",
    prompt: "Write a crisp engineering RFC summary proposing a zero-downtime database migration strategy.",
    icon: PenLine,
  },
];

export const ExploreModal: React.FC<ExploreModalProps> = ({ onClose, onUsePrompt }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-xl bg-surface-elevated border border-border p-6 flex flex-col gap-5 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-xl font-semibold text-text-primary">
              Explore MI AI Capabilities
            </h2>
            <p className="text-sm text-text-secondary">
              Select a workflow below to start a tailored conversation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close explore modal"
            className="w-8 h-8 rounded flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface-hover cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <button
                key={feat.title}
                type="button"
                onClick={() => {
                  onUsePrompt(feat.prompt);
                  onClose();
                }}
                className="text-left p-4 rounded-xl bg-sidebar border border-border hover:border-primary/60 hover:bg-surface-hover transition-colors flex flex-col gap-2 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="font-title text-sm font-semibold text-text-primary">
                    {feat.title}
                  </span>
                </div>
                <p className="text-xs leading-5 text-text-secondary">{feat.description}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface ShareModalProps {
  conversation: Conversation;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ conversation, onClose }) => {
  const [copied, setCopied] = useState(false);

  const transcript = conversation.messages
    .map((m) => `### ${m.role === "user" ? "Alex Rivera" : "MI AI"}\n${m.content}`)
    .join("\n\n---\n\n");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`# ${conversation.title}\n\n${transcript}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-surface-elevated border border-border p-6 flex flex-col gap-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-lg font-semibold text-text-primary">
            Share Conversation
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="w-8 h-8 rounded flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface-hover cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 rounded-md bg-sidebar border border-border flex flex-col gap-1">
          <span className="text-sm font-medium text-text-primary">{conversation.title}</span>
          <span className="text-xs text-text-secondary tabular-nums">
            {conversation.messages.length} messages · Model: {conversation.modelId}
          </span>
        </div>

        <div className="max-h-48 overflow-y-auto p-3 rounded-md bg-sidebar border border-border font-code text-xs text-text-secondary whitespace-pre-wrap">
          {transcript}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-sidebar border border-border text-sm text-text-primary hover:bg-surface-hover cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary text-sm font-medium hover:opacity-90 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? "Copied Markdown" : "Copy Markdown"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const HelpModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-surface-elevated border border-border p-6 flex flex-col gap-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="font-headline text-lg font-semibold text-text-primary">
              Shortcuts &amp; Tips
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help modal"
            className="w-8 h-8 rounded flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-surface-hover cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <div className="flex items-center justify-between py-2 border-b border-border-subtle">
            <span className="text-text-secondary">New Chat</span>
            <kbd className="font-code text-xs px-2 py-0.5 rounded bg-sidebar border border-border text-text-primary">
              ⌘ / Ctrl + K
            </kbd>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-border-subtle">
            <span className="text-text-secondary">Send Message</span>
            <kbd className="font-code text-xs px-2 py-0.5 rounded bg-sidebar border border-border text-text-primary">
              Enter
            </kbd>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-border-subtle">
            <span className="text-text-secondary">Insert New Line</span>
            <kbd className="font-code text-xs px-2 py-0.5 rounded bg-sidebar border border-border text-text-primary">
              Shift + Enter
            </kbd>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-text-secondary">Attach Images or PDFs</span>
            <span className="text-xs text-primary font-medium">Drag &amp; drop onto composer</span>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-primary text-on-primary text-sm font-medium hover:opacity-90 cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
