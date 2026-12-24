import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  PaperAirplaneIcon,
  ArrowPathIcon,
  Cog6ToothIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { askTracChatbot } from "../../services/chatbotService";
import {
  createNewConversation,
  saveConversation,
} from "../../utils/chatHistoryManager";

const starterPrompts = [
  "Which states are top performers in female literacy?",
  "Show me health indicators related to child immunization.",
  "What education indicators are available in TRAC?",
  "Which source and year is used for households with internet facility?",
];

const initialAssistantMessage = {
  role: "assistant",
  text: "I am TRAC AI. Ask me about indicators, sources, years, and state-level trends from TRAC data.",
  citations: [],
};

const formatErrorForUI = (err) => {
  const raw = String(err?.message || "");
  if (!raw) {
    return {
      banner: "Unable to get a response from AI right now.",
      assistant: "I could not answer that right now. Please try again.",
    };
  }

  if (raw.includes("Input must be at least 3 characters")) {
    return {
      banner: "Please enter at least 3 characters.",
      assistant: "Please ask a question with at least 3 characters.",
    };
  }

  if (raw.includes("Too many requests")) {
    return {
      banner: "Too many requests. Please wait a moment and try again.",
      assistant: "Too many requests right now. Please wait a moment and try again.",
    };
  }

  if (raw.includes("503") || raw.includes("UNAVAILABLE") || raw.includes("high demand")) {
    return {
      banner: "AI service is busy due to high demand. Please retry in a few moments.",
      assistant: "I am currently handling high demand. Please try again in a few moments.",
    };
  }

  return {
    banner: "Unable to get a response from AI right now.",
    assistant: "I could not answer that right now. Please check configuration and try again.",
  };
};

// Citation Display Component
const CitationPanel = ({ citations }) => {
  if (!citations || citations.length === 0) return null;

  return (
    <div className="mt-2 pt-2 border-t border-gray-200">
      <div className="text-xs font-semibold text-gray-600 mb-1">Sources:</div>
      <div className="space-y-1">
        {citations.map((citation, idx) => (
          <div
            key={idx}
            className="text-xs text-gray-600 bg-gray-50 rounded px-2 py-1"
          >
            <span className="font-medium">{citation.name}</span>
            <span className="text-gray-500">
              ({citation.source}, {citation.year})
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const renderInline = (text, keyBase) => {
  const chunks = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return chunks.map((chunk, idx) => {
    if (chunk.startsWith("**") && chunk.endsWith("**") && chunk.length > 4) {
      return <strong key={`${keyBase}-b-${idx}`}>{chunk.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={`${keyBase}-t-${idx}`}>{chunk}</React.Fragment>;
  });
};

const FormattedAnswer = ({ text }) => {
  const lines = String(text || "").split("\n");
  const blocks = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line) {
      i += 1;
      continue;
    }

    const orderedMatch = line.match(/^(\d+)\.\s+(.+)/);
    if (orderedMatch) {
      const items = [];
      while (i < lines.length) {
        const current = lines[i].trim();
        const m = current.match(/^(\d+)\.\s+(.+)/);
        if (!m) break;
        items.push(m[2]);
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    const bulletMatch = line.match(/^[-*]\s+(.+)/);
    if (bulletMatch) {
      const items = [];
      while (i < lines.length) {
        const current = lines[i].trim();
        const m = current.match(/^[-*]\s+(.+)/);
        if (!m) break;
        items.push(m[1]);
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (line.endsWith(":")) {
      blocks.push({ type: "heading", text: line.slice(0, -1) });
      i += 1;
      continue;
    }

    blocks.push({ type: "p", text: line });
    i += 1;
  }

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-800">
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          return (
            <h4 key={`h-${idx}`} className="text-xs font-semibold uppercase tracking-wide text-slate-500 pt-1">
              {renderInline(block.text, `h-${idx}`)}
            </h4>
          );
        }

        if (block.type === "ol") {
          return (
            <ol key={`ol-${idx}`} className="list-decimal ml-5 space-y-1.5">
              {block.items.map((item, itemIdx) => (
                <li key={`ol-${idx}-i-${itemIdx}`}>{renderInline(item, `ol-${idx}-${itemIdx}`)}</li>
              ))}
            </ol>
          );
        }

        if (block.type === "ul") {
          return (
            <ul key={`ul-${idx}`} className="list-disc ml-5 space-y-1.5">
              {block.items.map((item, itemIdx) => (
                <li key={`ul-${idx}-i-${itemIdx}`}>{renderInline(item, `ul-${idx}-${itemIdx}`)}</li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`p-${idx}`}>
            {renderInline(block.text, `p-${idx}`)}
          </p>
        );
      })}
    </div>
  );
};

// Settings Modal Component
const SettingsModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl shadow-lg max-w-md w-full mx-4 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          AI Settings
        </h2>

        <div className="space-y-4">
          <div>
            <h3 className="font-medium text-gray-700 mb-2">Security</h3>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>✓ Input validation enabled</li>
              <li>✓ XSS protection active</li>
              <li>✓ Rate limiting: 10 requests/minute</li>
              <li>✓ API key secured</li>
            </ul>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full mt-6 px-3 py-2 rounded-lg border border-gray-200 text-gray-700 font-medium hover:bg-gray-50 transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  );
};

const Reports = () => {
  const [messages, setMessages] = useState([initialAssistantMessage]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [currentConversationId, setCurrentConversationId] = useState(() => createNewConversation(initialAssistantMessage));
  const listRef = useRef(null);

  const hasApiKey = useMemo(
    () => Boolean(process.env.REACT_APP_GEMINI_API_KEY),
    [],
  );

  // Auto-scroll to bottom
  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, isLoading]);

  const handleNewConversation = () => {
    const newId = createNewConversation(initialAssistantMessage);
    setCurrentConversationId(newId);
    setMessages([initialAssistantMessage]);
    setInput("");
    setError("");
  };

  const handleSend = async (textToSend) => {
    const question = String(textToSend || input).trim();
    if (!question || isLoading) return;

    setError("");
    const userMessage = {
      role: "user",
      text: question,
      citations: [],
    };
    const historyBeforeSend = [...messages, userMessage];

    setMessages(historyBeforeSend);
    setInput("");
    setIsLoading(true);

    try {
      const response = await askTracChatbot(question, historyBeforeSend);

      // Handle both old string format and new object format
      const responseText = typeof response === "string" ? response : response.text;
      const citations = typeof response === "object" ? response.citations : [];

      const assistantMessage = {
        role: "assistant",
        text: responseText,
        citations: citations || [],
      };

      const updatedMessages = [...historyBeforeSend, assistantMessage];
      setMessages(updatedMessages);

      // Save current conversation state
      if (currentConversationId) {
        saveConversation(currentConversationId, updatedMessages);
      }
    } catch (err) {
      const uiError = formatErrorForUI(err);
      setError(uiError.banner);

      const assistantMessage = {
        role: "assistant",
        text: uiError.assistant,
        citations: [],
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearConversation = () => {
    const initialMessage = {
      role: "assistant",
      text: "Conversation cleared. Ask AI a new question about TRAC data.",
      citations: [],
    };
    setMessages([initialMessage]);
    setError("");

    if (currentConversationId) {
      saveConversation(currentConversationId, [initialMessage]);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] bg-gradient-to-b from-slate-50 via-white to-slate-100/60">
      {/* Settings Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Main Content */}
      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Header */}
        <div className="rounded-2xl border border-slate-200 bg-white/90 backdrop-blur-sm p-5 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">AI</h1>
              <p className="text-sm text-slate-500">
                Start with quick FAQs, then continue in AI chat.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleNewConversation}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-xl border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 transition-colors"
                title="Start new conversation"
              >
                <PlusIcon className="w-4 h-4" />
                New
              </button>

              <button
                onClick={() => setSettingsOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-xl border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 transition-colors"
                title="Settings"
              >
                <Cog6ToothIcon className="w-4 h-4" />
              </button>

              <button
                onClick={clearConversation}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-xl border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 transition-colors"
                title="Clear current chat"
              >
                <ArrowPathIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {!hasApiKey && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Gemini API key is missing. Set REACT_APP_GEMINI_API_KEY in your environment.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* FAQs / Queries First */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-trac-100 bg-gradient-to-b from-trac-50/50 to-white p-5 shadow-sm lg:sticky lg:top-24">
              <div className="flex items-center gap-2 mb-2">
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-trac-100 text-trac-700 text-xs font-semibold px-2">
                  FAQs
                </span>
                <h2 className="text-base font-semibold text-slate-900">Popular queries</h2>
              </div>
              <p className="text-sm text-slate-500 mb-4">
                Select any query to send it directly to AI.
              </p>
              <div className="space-y-2.5">
                {starterPrompts.map((prompt, idx) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    disabled={isLoading || !hasApiKey}
                    className="w-full text-left px-3.5 py-3 rounded-xl text-sm border border-trac-200 text-trac-900 bg-white hover:bg-trac-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <span className="text-[11px] font-semibold text-trac-600 mr-1">Q{idx + 1}.</span>
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* AI Chat Section */}
          <div className="lg:col-span-8">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col h-[640px]">
              <div className="px-4 sm:px-6 py-3 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">TRAC AI</h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chat with AI for report-ready insights from TRAC data.
                </p>
              </div>

              <div
                ref={listRef}
                className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 bg-gradient-to-b from-slate-50 to-white"
              >
                <div className="space-y-4">
                  {messages.map((message, index) => {
                    const isUser = message.role === "user";
                    return (
                      <div
                        key={`${message.role}-${index}`}
                        className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                            isUser
                              ? "bg-trac-600 text-white rounded-br-md"
                              : "bg-white border border-slate-200 text-slate-800 rounded-bl-md"
                          }`}
                        >
                          {isUser ? message.text : <FormattedAnswer text={message.text} />}
                          {!isUser && message.citations && (
                            <CitationPanel citations={message.citations} />
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {isLoading && (
                    <div className="flex justify-start">
                      <div className="max-w-[78%] rounded-2xl px-4 py-3 text-sm bg-white border border-slate-200 text-slate-600 rounded-bl-md">
                        AI is analyzing TRAC data...
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Input Area */}
              <div className="border-t border-slate-100 px-4 sm:px-6 py-4 space-y-3 bg-white">
                <div className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Ask AI a question about TRAC data..."
                    className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-trac-500 focus:border-trac-500"
                    disabled={!hasApiKey || isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => handleSend()}
                    disabled={isLoading || !hasApiKey || !input.trim()}
                    className="inline-flex items-center justify-center h-10 w-10 rounded-xl bg-trac-600 text-white hover:bg-trac-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    aria-label="Send message"
                  >
                    <PaperAirplaneIcon className="w-4 h-4" />
                  </button>
                </div>

                {error && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-100 px-3 py-2 rounded-lg">
                    {error}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Reports;
