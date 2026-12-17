import React, { useEffect, useRef, useState } from "react";
import {
  Compass,
  HelpCircle,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Settings,
  Share,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import type { Conversation, HistoryGroup, UserSettings } from "../types/chat";
import { LogoMark } from "./LogoMark";

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  activeView: "chat" | "settings";
  settings: UserSettings;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isSearchOpen: boolean;
  onToggleSearch: (open: boolean) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  onShareConversation: (id: string) => void;
  onOpenSettings: () => void;
  onOpenExplore: () => void;
  onOpenHelp: () => void;
}

const GROUPS_ORDER: HistoryGroup[] = [
  "Today",
  "Yesterday",
  "Previous 7 days",
  "Previous 30 days",
];

function getHistoryGroup(conv: Conversation): HistoryGroup {
  if (conv.groupOverride) return conv.groupOverride;
  const ageMs = Date.now() - conv.updatedAt;
  const day = 24 * 3600 * 1000;
  if (ageMs < day) return "Today";
  if (ageMs < 2 * day) return "Yesterday";
  if (ageMs < 7 * day) return "Previous 7 days";
  return "Previous 30 days";
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeConversationId,
  activeView,
  settings,
  searchQuery,
  onSearchChange,
  isSearchOpen,
  onToggleSearch,
  isCollapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onShareConversation,
  onOpenSettings,
  onOpenExplore,
  onOpenHelp,
}) => {
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [isSearchOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpenId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredConversations = conversations.filter((conv) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      conv.title.toLowerCase().includes(q) ||
      conv.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  });

  const grouped = GROUPS_ORDER.map((group) => ({
    group,
    items: filteredConversations.filter((c) => getHistoryGroup(c) === group),
  })).filter((g) => g.items.length > 0);

  const handleStartRename = (conv: Conversation) => {
    setMenuOpenId(null);
    setRenamingId(conv.id);
    setRenameValue(conv.title);
  };

  const handleCommitRename = (id: string) => {
    const trimmed = renameValue.trim();
    if (trimmed) {
      onRenameConversation(id, trimmed);
    }
    setRenamingId(null);
  };

  const renderSidebarBody = (isMobileDrawer: boolean) => (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col gap-4 min-h-0 flex-1">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-2 py-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              if (isMobileDrawer) onCloseMobile();
            }}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <LogoMark size={isMobileDrawer ? 26 : 28} />
            <span className="font-headline text-[16px] font-semibold text-text-primary tracking-tight whitespace-nowrap">
              MI AI
            </span>
          </button>
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation drawer"
              className="inline-flex items-center justify-center w-10 h-10 rounded text-text-secondary hover:text-text-primary hover:bg-surface-elevated transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:text-text-primary hover:bg-surface-elevated transition-colors cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Primary Navigation */}
        <nav className="flex flex-col gap-1.5 shrink-0" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              if (isMobileDrawer) onCloseMobile();
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded bg-surface-elevated text-text-primary border border-border hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <SquarePen className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span className="text-sm font-medium whitespace-nowrap">New Chat</span>
            </span>
            {isMobileDrawer ? (
              <Plus className="w-4 h-4 text-text-secondary" aria-hidden="true" />
            ) : (
              <span className="font-code text-xs text-text-secondary">⌘K</span>
            )}
          </button>

          {isSearchOpen || isMobileDrawer ? (
            <div className="relative flex items-center">
              <Search
                className={`w-4 h-4 absolute left-3 pointer-events-none ${
                  searchQuery ? "text-primary" : "text-text-secondary"
                }`}
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && !searchQuery) {
                    onToggleSearch(false);
                  }
                }}
                aria-label="Search chats"
                placeholder="Search chats..."
                className={`w-full pl-9 pr-8 py-2 rounded bg-surface-elevated text-sm text-text-primary placeholder:text-text-secondary focus:outline-none ${
                  searchQuery
                    ? "border border-primary ring-1 ring-primary"
                    : "border border-border focus:border-primary focus:ring-1 focus:ring-primary"
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    onSearchChange("");
                    if (!isMobileDrawer) onToggleSearch(false);
                  }}
                  className="absolute right-2 text-text-secondary hover:text-text-primary p-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onToggleSearch(true)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded text-text-secondary hover:text-text-primary hover:bg-surface-elevated transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-sm font-medium whitespace-nowrap">Search chats</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenExplore();
              if (isMobileDrawer) onCloseMobile();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded text-text-secondary hover:text-text-primary hover:bg-surface-elevated transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="text-sm font-medium whitespace-nowrap">Explore features</span>
          </button>
        </nav>

        {/* Chat History List */}
        <div className="flex flex-col gap-4 mt-1 overflow-y-auto pr-0.5 flex-1 min-h-0">
          {grouped.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-text-secondary">
              {searchQuery ? `No chats matching "${searchQuery}"` : "No conversations yet"}
            </div>
          ) : (
            grouped.map(({ group, items }) => (
              <div key={group} className="flex flex-col gap-1">
                <span className="px-3 text-xs font-medium text-text-secondary">{group}</span>
                {items.map((conv) => {
                  const isActive = activeView === "chat" && activeConversationId === conv.id;
                  const isMenuOpen = menuOpenId === conv.id;
                  const isRenaming = renamingId === conv.id;

                  return (
                    <div
                      key={conv.id}
                      className={`group relative flex items-center justify-between px-3 py-2 rounded transition-colors ${
                        isActive
                          ? "bg-surface-elevated border border-border text-text-primary"
                          : "hover:bg-surface-elevated text-text-primary border border-transparent"
                      }`}
                    >
                      {isRenaming ? (
                        <input
                          type="text"
                          value={renameValue}
                          autoFocus
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={() => handleCommitRename(conv.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleCommitRename(conv.id);
                            if (e.key === "Escape") setRenamingId(null);
                          }}
                          className="w-full bg-sidebar border border-primary rounded px-2 py-0.5 text-sm text-text-primary focus:outline-none"
                        />
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectConversation(conv.id);
                              if (isMobileDrawer) onCloseMobile();
                            }}
                            className={`flex-1 text-left text-sm truncate pr-2 cursor-pointer ${
                              isActive ? "font-medium" : "font-normal"
                            }`}
                          >
                            {conv.title}
                          </button>

                          <button
                            type="button"
                            aria-label={`Conversation options for ${conv.title}`}
                            aria-expanded={isMenuOpen}
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuOpenId(isMenuOpen ? null : conv.id);
                            }}
                            className={`p-1 rounded text-text-secondary hover:text-text-primary transition-opacity cursor-pointer shrink-0 ${
                              isMenuOpen || isActive || isMobileDrawer
                                ? "opacity-100"
                                : "opacity-0 group-hover:opacity-100 focus:opacity-100"
                            } ${isMenuOpen ? "bg-surface-hover text-text-primary" : ""}`}
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </>
                      )}

                      {isMenuOpen && (
                        <div
                          ref={menuRef}
                          role="menu"
                          className="absolute right-0 top-10 z-30 w-40 rounded-md bg-surface-elevated border border-border shadow-xl p-1 flex flex-col gap-1"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleStartRename(conv)}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded text-sm text-text-primary hover:bg-surface-hover text-left cursor-pointer"
                          >
                            <Pencil className="w-4 h-4 text-text-secondary" aria-hidden="true" />
                            <span>Rename</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuOpenId(null);
                              onShareConversation(conv.id);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded text-sm text-text-primary hover:bg-surface-hover text-left cursor-pointer"
                          >
                            <Share className="w-4 h-4 text-text-secondary" aria-hidden="true" />
                            <span>Share</span>
                          </button>
                          <div className="h-px bg-border my-0.5" />
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuOpenId(null);
                              onDeleteConversation(conv.id);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded text-sm bg-error-container text-on-error-container hover:opacity-90 text-left cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Bottom User & Utility Section */}
      <div className="flex flex-col gap-1 pt-3 border-t border-border-subtle shrink-0">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            if (isMobileDrawer) onCloseMobile();
          }}
          className={`w-full flex items-center gap-2 px-3 py-2 rounded transition-colors cursor-pointer ${
            activeView === "settings"
              ? "bg-surface-elevated text-text-primary border border-border font-medium"
              : "text-text-secondary hover:text-text-primary hover:bg-surface-elevated border border-transparent"
          }`}
        >
          <Settings
            className={`w-4 h-4 shrink-0 ${activeView === "settings" ? "text-primary" : ""}`}
            aria-hidden="true"
          />
          <span className="text-sm font-medium">Settings</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenHelp();
            if (isMobileDrawer) onCloseMobile();
          }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded text-text-secondary hover:text-text-primary hover:bg-surface-elevated transition-colors cursor-pointer"
        >
          <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-sm font-medium">Help</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            if (isMobileDrawer) onCloseMobile();
          }}
          className="w-full flex items-center gap-3 px-2 py-2 mt-1 rounded hover:bg-surface-elevated cursor-pointer transition-colors text-left"
        >
          <div
            role="img"
            aria-label={settings.name}
            className="w-8 h-8 rounded-full bg-primary-container border border-primary/40 flex items-center justify-center text-on-primary-container shrink-0"
          >
            <span className="text-xs font-semibold">{settings.avatarInitials}</span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-medium text-text-primary truncate">{settings.name}</span>
            <span className="text-xs text-text-secondary truncate">{settings.plan}</span>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      {!isCollapsed && (
        <aside className="hidden md:flex w-[260px] shrink-0 h-screen sticky top-0 bg-sidebar border-r border-border flex-col p-3">
          {renderSidebarBody(false)}
        </aside>
      )}

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[312px] max-w-[85vw] h-full bg-sidebar border-r border-border flex flex-col p-4 shadow-2xl">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
