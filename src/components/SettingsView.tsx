import React, { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Menu,
  Moon,
  Pencil,
  Settings as SettingsIcon,
  Sun,
} from "lucide-react";
import type { InterfaceLanguage, ModelId, UserSettings, VoiceOption } from "../types/chat";

interface SettingsViewProps {
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onBackToChat: () => void;
  onOpenMobileMenu: () => void;
  onExportData: () => void;
  onResetAllData: () => void;
  onOpenUsageConsole: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onBackToChat,
  onOpenMobileMenu,
  onExportData,
  onResetAllData,
  onOpenUsageConsole,
}) => {
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(settings.name);
  const [profileEmail, setProfileEmail] = useState(settings.email);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = profileName.trim() || "Alex Rivera";
    const cleanEmail = profileEmail.trim() || "alex.rivera@miai.app";
    const initials = cleanName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("");
    onUpdateSettings({
      name: cleanName,
      email: cleanEmail,
      avatarInitials: initials || "AR",
    });
    setEditingProfile(false);
  };

  return (
    <div className="flex-1 min-h-screen flex flex-col bg-background">
      {/* Settings Header */}
      <header className="h-14 px-4 sm:px-6 flex items-center justify-between border-b border-border-subtle shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation drawer"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded text-text-primary hover:bg-surface-elevated cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <SettingsIcon className="w-5 h-5 text-primary" aria-hidden="true" />
          <h1 className="font-headline text-[16px] font-semibold text-text-primary">Settings</h1>
        </div>
        <button
          type="button"
          onClick={onBackToChat}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-surface-elevated border border-border text-sm font-medium text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-text-secondary" aria-hidden="true" />
          <span>Back to chat</span>
        </button>
      </header>

      <section className="flex-1 px-4 sm:px-6 py-8 overflow-y-auto">
        <div className="w-full max-w-3xl mx-auto flex flex-col gap-6">
          {/* Account Settings Identity Block */}
          <div className="p-5 sm:p-6 rounded-xl bg-surface-elevated border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {editingProfile ? (
              <form onSubmit={handleSaveProfile} className="w-full flex flex-col sm:flex-row gap-3 items-end">
                <label className="flex-1 flex flex-col gap-1 w-full">
                  <span className="text-xs text-text-secondary">Display name</span>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="px-3 py-2 rounded bg-sidebar border border-border text-sm text-text-primary focus:border-primary focus:outline-none"
                  />
                </label>
                <label className="flex-1 flex flex-col gap-1 w-full">
                  <span className="text-xs text-text-secondary">Email address</span>
                  <input
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    className="px-3 py-2 rounded bg-sidebar border border-border text-sm text-text-primary focus:border-primary focus:outline-none"
                  />
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="px-3 py-2 rounded bg-sidebar border border-border text-sm text-text-secondary hover:text-text-primary cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded bg-primary text-on-primary text-sm font-medium hover:opacity-90 cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileName(settings.name);
                      setProfileEmail(settings.email);
                      setEditingProfile(true);
                    }}
                    aria-label="Edit profile"
                    className="relative w-14 h-14 rounded-full bg-primary-container border border-primary/40 flex items-center justify-center text-on-primary-container shrink-0 cursor-pointer"
                  >
                    <span className="font-title text-base font-semibold">{settings.avatarInitials}</span>
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-sidebar border border-border flex items-center justify-center text-text-primary"
                    >
                      <Pencil className="w-3 h-3" />
                    </span>
                  </button>
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-headline text-[20px] leading-7 font-semibold text-text-primary truncate">
                        {settings.name}
                      </h2>
                      <span className="px-2 py-0.5 rounded bg-primary-container text-on-primary-container text-xs font-medium">
                        {settings.plan}
                      </span>
                    </div>
                    <span className="text-sm text-text-secondary truncate">{settings.email}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSubscriptionModal(true)}
                  className="px-4 py-2 rounded bg-sidebar border border-border text-sm font-medium text-text-primary hover:bg-surface-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Manage subscription
                </button>
              </>
            )}
          </div>

          {/* Appearance */}
          <div className="p-5 sm:p-6 rounded-xl bg-surface-elevated border border-border flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h3 className="font-title text-base font-semibold text-text-primary">Appearance</h3>
              <p className="text-sm text-text-secondary">Choose how MI AI looks on your device.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: "dark" })}
                className={`p-4 rounded-xl bg-sidebar flex items-center justify-between text-left transition-colors cursor-pointer ${
                  settings.theme === "dark"
                    ? "border-2 border-primary"
                    : "border border-border hover:border-text-secondary"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Moon
                    className={`w-5 h-5 ${
                      settings.theme === "dark" ? "text-primary" : "text-text-secondary"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-text-primary">Dark theme</span>
                    <span className="text-xs text-text-secondary">Charcoal &amp; emerald</span>
                  </div>
                </div>
                {settings.theme === "dark" && (
                  <CheckCircle2 className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: "light" })}
                className={`p-4 rounded-xl bg-sidebar flex items-center justify-between text-left transition-colors cursor-pointer ${
                  settings.theme === "light"
                    ? "border-2 border-primary"
                    : "border border-border hover:border-text-secondary"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Sun
                    className={`w-5 h-5 ${
                      settings.theme === "light" ? "text-primary" : "text-text-secondary"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-text-primary">Light theme</span>
                    <span className="text-xs text-text-secondary">High-key daylight</span>
                  </div>
                </div>
                {settings.theme === "light" && (
                  <CheckCircle2 className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* General & Language Preferences */}
          <div className="p-5 sm:p-6 rounded-xl bg-surface-elevated border border-border flex flex-col gap-4">
            <h3 className="font-title text-base font-semibold text-text-primary">
              General &amp; Language
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-text-secondary">Default model</span>
                <select
                  value={settings.defaultModel}
                  onChange={(e) => onUpdateSettings({ defaultModel: e.target.value as ModelId })}
                  className="px-3 py-2 rounded bg-sidebar border border-border text-sm text-text-primary focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  <option value="MI-4o">MI-4o (Balanced &amp; Fast)</option>
                  <option value="MI-4 Reasoning">MI-4 Reasoning</option>
                  <option value="MI-4 Mini">MI-4 Mini</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-text-secondary">Interface language</span>
                <select
                  value={settings.language}
                  onChange={(e) =>
                    onUpdateSettings({ language: e.target.value as InterfaceLanguage })
                  }
                  className="px-3 py-2 rounded bg-sidebar border border-border text-sm text-text-primary focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  <option value="English (US)">English (US)</option>
                  <option value="Spanish">Spanish</option>
                  <option value="French">French</option>
                  <option value="Japanese">Japanese</option>
                </select>
              </label>
            </div>
          </div>

          {/* Voice Preferences */}
          <div className="p-5 sm:p-6 rounded-xl bg-surface-elevated border border-border flex flex-col gap-4">
            <h3 className="font-title text-base font-semibold text-text-primary">
              Voice Preferences
            </h3>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-text-primary">Assistant voice</span>
                <span className="text-xs text-text-secondary">
                  Used for read-aloud and live voice mode.
                </span>
              </div>
              <select
                value={settings.voice}
                onChange={(e) => onUpdateSettings({ voice: e.target.value as VoiceOption })}
                className="w-full sm:w-56 px-3 py-2 rounded bg-sidebar border border-border text-sm text-text-primary focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                <option value="Nova — Warm & Clear">Nova — Warm &amp; Clear</option>
                <option value="Orion — Crisp & Direct">Orion — Crisp &amp; Direct</option>
                <option value="Lyra — Calm & Measured">Lyra — Calm &amp; Measured</option>
              </select>
            </div>

            <div className="h-px bg-border" />

            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-text-primary">
                  Auto-read AI responses
                </span>
                <span className="text-xs text-text-secondary">
                  Automatically play voice output after voice prompts.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.autoReadResponses}
                aria-label="Auto-read AI responses"
                onClick={() =>
                  onUpdateSettings({ autoReadResponses: !settings.autoReadResponses })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border p-0.5 transition-colors ${
                  settings.autoReadResponses
                    ? "border-primary bg-primary"
                    : "border-border bg-sidebar"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 rounded-full transition-transform ${
                    settings.autoReadResponses
                      ? "translate-x-5 bg-on-primary"
                      : "translate-x-0 bg-text-secondary"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Privacy & Data */}
          <div className="p-5 sm:p-6 rounded-xl bg-surface-elevated border border-border flex flex-col gap-4">
            <h3 className="font-title text-base font-semibold text-text-primary">
              Privacy &amp; Data
            </h3>
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-text-primary">
                  Improve the model for everyone
                </span>
                <span className="text-xs text-text-secondary">
                  Allow anonymized conversations to help train future MI AI models.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.improveModel}
                aria-label="Improve the model for everyone"
                onClick={() => onUpdateSettings({ improveModel: !settings.improveModel })}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border p-0.5 transition-colors ${
                  settings.improveModel
                    ? "border-primary bg-primary"
                    : "border-border bg-sidebar"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 rounded-full transition-transform ${
                    settings.improveModel
                      ? "translate-x-5 bg-on-primary"
                      : "translate-x-0 bg-text-secondary"
                  }`}
                />
              </button>
            </div>

            <div className="h-px bg-border" />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-text-primary">
                  Backend usage &amp; active users
                </span>
                <span className="text-xs text-text-secondary">
                  View who is using this AI, request counts, and recent model activity.
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenUsageConsole}
                className="px-4 py-2 rounded bg-sidebar border border-border text-sm font-medium text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
              >
                Open usage console
              </button>
            </div>

            <div className="h-px bg-border" />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={onExportData}
                className="px-4 py-2 rounded bg-sidebar border border-border text-sm font-medium text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
              >
                Export account data
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-4 py-2 rounded bg-error text-on-error text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
              >
                Delete account
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Manage Subscription Modal */}
      {showSubscriptionModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-surface-elevated border border-border p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-lg font-semibold text-text-primary">
                MI AI Pro Plan
              </h2>
              <span className="px-2 py-0.5 rounded bg-primary-container text-on-primary-container text-xs font-medium">
                Active
              </span>
            </div>
            <p className="text-sm text-text-secondary">
              Your workspace includes priority access to MI-4o, MI-4 Reasoning, multimodal PDF and
              image analysis, and voice synthesis.
            </p>
            <div className="p-3 rounded-md bg-sidebar border border-border flex items-center justify-between text-sm">
              <span className="text-text-secondary">Billing cycle</span>
              <span className="text-text-primary font-medium tabular-nums">$20 / month</span>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSubscriptionModal(false)}
                className="px-4 py-2 rounded bg-primary text-on-primary text-sm font-medium hover:opacity-90 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Account Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-surface-elevated border border-border p-6 flex flex-col gap-4 shadow-2xl">
            <h2 className="font-headline text-lg font-semibold text-text-primary">
              Reset &amp; Clear Workspace Data?
            </h2>
            <p className="text-sm text-text-secondary">
              This will clear all locally saved chat history and restore default MI AI settings.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded bg-sidebar border border-border text-sm text-text-primary hover:bg-surface-hover cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  onResetAllData();
                }}
                className="px-4 py-2 rounded bg-error text-on-error text-sm font-medium hover:opacity-90 cursor-pointer"
              >
                Confirm reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
