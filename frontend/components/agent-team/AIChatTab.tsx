'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Check,
  Copy,
  Database,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import type { ConversationMessage, ConversationSummary, Role, WorkspaceTab } from './types';

interface Props {
  role: Role;
  groupId: string;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
  onSwitchTab: (tab: WorkspaceTab) => void;
  onActionsUpdated?: () => void;
}

const ROLE_PROMPTS: Record<Role, string[]> = {
  student: [
    'Review my current project state and list what is blocking approval.',
    'What should our team prioritize this week before submitting the logbook?',
    'List missing documentation and outline our next milestone.',
  ],
  mentor: [
    'Summarize this group’s weekly progress, overdue deadlines, and risk drivers.',
    'Draft constructive mentor review feedback grounded in their logbooks.',
    'Suggest focused viva questions based on missing project evidence.',
  ],
  admin: [
    'Why is this project flagged or needing attention under institution rules?',
    'Audit topic approval, mentor assignment, and logbook compliance.',
    'Summarize unresolved readiness blockers before final evaluation.',
  ],
};

export function AIChatTab({
  role,
  groupId,
  initialPrompt,
  onConsumeInitialPrompt,
  onSwitchTab,
  onActionsUpdated,
}: Props) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    if (!groupId) return;
    try {
      const { data } = await api.get(`/agent-team/conversations?group_id=${encodeURIComponent(groupId)}`);
      setConversations(data.data || []);
    } catch {
      setConversations([]);
    }
  }, [groupId]);

  const loadConversationMessages = useCallback(async (convId: string) => {
    setLoadingConv(true);
    try {
      const { data } = await api.get(`/agent-team/conversations/${convId}`);
      setActiveConvId(convId);
      setMessages(data.data?.messages || []);
    } catch {
      toast.error('Failed to load conversation history.');
    } finally {
      setLoadingConv(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const fetchConvs = async () => {
      if (!groupId) return;
      try {
        const { data } = await api.get(`/agent-team/conversations?group_id=${encodeURIComponent(groupId)}`);
        if (active) setConversations(data.data || []);
      } catch {
        if (active) setConversations([]);
      }
    };
    void fetchConvs();
    return () => {
      active = false;
    };
  }, [groupId]);

  const sendMessage = useCallback(
    async (textToSend: string) => {
      const trimmed = textToSend.trim();
      if (!trimmed || !groupId || sending) return;
      setSending(true);
      const optimisticMsg: ConversationMessage = {
        id: `temp-${Date.now()}`,
        role: 'user',
        content: trimmed,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticMsg]);
      setInput('');

      try {
        const { data } = await api.post('/agent-team/assistant/chat', {
          group_id: groupId,
          conversation_id: activeConvId,
          message: trimmed,
        });
        const payload = data.data;
        setActiveConvId(payload.conversation_id);
        setMessages((prev) => [
          ...prev,
          {
            id: payload.message?.id || `resp-${Date.now()}`,
            role: 'assistant',
            content: payload.response?.reply || payload.message?.content || '',
            created_at: new Date().toISOString(),
            structured_json: payload.response,
          },
        ]);
        loadConversations();
        onActionsUpdated?.();
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data?.error ||
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Assistant request failed.';
        toast.error(msg);
      } finally {
        setSending(false);
      }
    },
    [activeConvId, groupId, loadConversations, onActionsUpdated, sending],
  );

  useEffect(() => {
    if (!initialPrompt || !groupId) return;
    const timer = setTimeout(() => {
      void sendMessage(initialPrompt);
      onConsumeInitialPrompt?.();
    }, 0);
    return () => clearTimeout(timer);
  }, [groupId, initialPrompt, onConsumeInitialPrompt, sendMessage]);

  const copyReply = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error('Clipboard unavailable.');
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Sidebar: Past Conversations */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-3">
        <button
          type="button"
          onClick={() => {
            setActiveConvId(null);
            setMessages([]);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Conversation
        </button>

        <div className="space-y-1">
          <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Recent Threads ({conversations.length})
          </p>
          {conversations.length === 0 ? (
            <p className="px-1 py-3 text-xs text-slate-500">No saved conversations for this group yet.</p>
          ) : (
            <div className="max-h-96 space-y-1 overflow-y-auto">
              {conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => loadConversationMessages(conv.id)}
                  className={`w-full rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    activeConvId === conv.id
                      ? 'bg-indigo-50 font-semibold text-indigo-700'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="truncate">{conv.title}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {new Date(conv.updated_at).toLocaleDateString()}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Conversational Panel */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-9">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              CapstoneX AI Project Partner
            </h2>
            <p className="text-xs text-slate-500">
              Grounded in verified database records with source citations and explicit gap flags.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            <Database className="h-3.5 w-3.5" />
            Role: {role}
          </span>
        </div>

        {/* Messages Feed */}
        <div className="min-h-[360px] max-h-[520px] flex-1 space-y-4 overflow-y-auto p-5">
          {loadingConv ? (
            <div className="flex h-48 items-center justify-center text-xs text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading thread...
            </div>
          ) : messages.length === 0 ? (
            <div className="space-y-4 py-6">
              <p className="text-center text-xs text-slate-500">
                Ask anything about project progress, missing artifacts, risks, or review preparation:
              </p>
              <div className="mx-auto grid max-w-2xl gap-2.5">
                {ROLE_PROMPTS[role].map((promptText, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendMessage(promptText)}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/50"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const meta = msg.structured_json;
              return (
                <div key={msg.id} className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  {!isUser && (
                    <span className="mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <Bot className="h-4 w-4" />
                    </span>
                  )}

                  <div
                    className={`max-w-3xl rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-200 bg-slate-50/70 text-slate-800'
                    }`}
                  >
                    {!isUser && meta?.model_mode && (
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                          {meta.model_mode.replaceAll('_', ' ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyReply(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800"
                        >
                          {copiedId === msg.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          {copiedId === msg.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    )}

                    <div className="whitespace-pre-wrap">{msg.content}</div>

                    {!isUser && meta?.missing_information && meta.missing_information.length > 0 && (
                      <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/80 p-2.5 text-[11px] text-amber-900">
                        <p className="flex items-center gap-1 font-semibold">
                          <AlertCircle className="h-3.5 w-3.5" />
                          Missing Verification Evidence:
                        </p>
                        <ul className="mt-1 list-disc pl-4">
                          {meta.missing_information.slice(0, 4).map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {!isUser && meta?.citations && meta.citations.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {meta.citations.slice(0, 5).map((cit, i) => (
                          <span
                            key={i}
                            title={cit.detail || cit.title}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] text-slate-600"
                          >
                            [{cit.id}] {cit.title}
                          </span>
                        ))}
                      </div>
                    )}

                    {!isUser && meta?.proposed_actions && meta.proposed_actions.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-slate-700">Suggested Actions</span>
                          <button
                            type="button"
                            onClick={() => onSwitchTab('actions')}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-700"
                          >
                            Action Center <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                        {meta.proposed_actions.map((act, i) => (
                          <div key={i} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px]">
                            <p className="font-semibold text-slate-800">{act.title}</p>
                            <p className="text-slate-500">{act.reason}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <span className="mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700">
                      <User className="h-4 w-4" />
                    </span>
                  )}
                </div>
              );
            })
          )}
          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              Checking verified project records and formulating grounded reply...
            </div>
          )}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-slate-100 p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={!groupId || sending}
            placeholder={
              groupId
                ? 'Ask a question about this project (e.g., "What blockers need mentor attention?")'
                : 'Select a project group first...'
            }
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={!groupId || !input.trim() || sending}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
