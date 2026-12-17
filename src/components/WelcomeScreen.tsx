import React from "react";
import { BookOpen, Code2, FileText, PenLine } from "lucide-react";
import { LogoMark } from "./LogoMark";

interface WelcomeScreenProps {
  onSelectSuggestion: (prompt: string, action?: "pdf") => void;
}

const SUGGESTIONS = [
  {
    id: "write",
    title: "Write anything",
    description: "Draft a concise product launch memo or executive summary.",
    prompt: "Draft a concise product launch memo for our upcoming Q1 developer API release.",
    icon: PenLine,
  },
  {
    id: "learn",
    title: "Learn something new",
    description: "Break down distributed consensus algorithms with clear examples.",
    prompt: "Break down distributed consensus algorithms like Raft vs Paxos with clear examples.",
    icon: BookOpen,
  },
  {
    id: "code",
    title: "Generate code",
    description: "Build a type-safe REST client in TypeScript with retry logic.",
    prompt: "Build a type-safe REST client in TypeScript with exponential backoff retry logic.",
    icon: Code2,
  },
  {
    id: "analyze",
    title: "Analyze documents",
    description: "Extract key risks, metrics, and action items from a PDF report.",
    prompt: "Summarize the top 3 strategic risks and key financial metrics in the attached PDF.",
    icon: FileText,
    action: "pdf" as const,
  },
];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onSelectSuggestion }) => {
  return (
    <section className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8">
      <div className="w-full max-w-3xl flex flex-col items-center gap-8">
        {/* Brand Mark & Heading */}
        <div className="flex flex-col items-center text-center gap-3">
          <div className="w-14 h-14 rounded-lg bg-surface-elevated border border-border flex items-center justify-center">
            <LogoMark size={32} />
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-xs font-medium text-primary tracking-wider uppercase">
              MI AI · Your Intelligence. Your Assistant.
            </span>
            <h1 className="font-headline text-[28px] leading-[34px] sm:text-[36px] sm:leading-[44px] tracking-tight font-semibold text-text-primary text-balance">
              What can I help you with today?
            </h1>
            <p className="text-base text-text-secondary text-pretty">
              Ask anything. Learn everything.
            </p>
          </div>
        </div>

        {/* Suggestion Cards Grid */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
          {SUGGESTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSuggestion(item.prompt, item.action)}
                className="h-full text-left p-4 rounded-xl bg-surface-elevated border border-border hover:bg-surface-hover hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors flex flex-col gap-2 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <h2 className="font-title text-[16px] leading-6 font-semibold text-text-primary">
                    {item.title}
                  </h2>
                </div>
                <p className="text-sm leading-[22px] text-text-secondary text-balance">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
