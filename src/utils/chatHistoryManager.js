/**
 * Chat History Manager
 * Handles persistent storage of chat conversations with localStorage
 */

const STORAGE_KEY = "trac_chat_history";
const MAX_CONVERSATIONS = 20;
const MAX_HISTORY_ITEMS_PER_CONVERSATION = 100;

/**
 * Generate a unique ID for conversations
 */
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

/**
 * Get all saved conversations
 */
export const getAllConversations = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error("Failed to retrieve chat history:", error);
    return [];
  }
};

/**
 * Save a new conversation or update existing
 */
export const saveConversation = (conversationId, messages, title = null) => {
  try {
    const conversations = getAllConversations();
    const index = conversations.findIndex((c) => c.id === conversationId);

    const conversation = {
      id: conversationId || generateId(),
      title:
        title ||
        `Conversation ${new Date(Number(conversationId?.split("-")[0])).toLocaleDateString()}`,
      messages: messages.slice(-MAX_HISTORY_ITEMS_PER_CONVERSATION),
      createdAt: index >= 0 ? conversations[index].createdAt : Date.now(),
      updatedAt: Date.now(),
    };

    if (index >= 0) {
      conversations[index] = conversation;
    } else {
      conversations.unshift(conversation);
      if (conversations.length > MAX_CONVERSATIONS) {
        conversations.pop();
      }
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    return conversation.id;
  } catch (error) {
    console.error("Failed to save conversation:", error);
    return null;
  }
};

/**
 * Load a specific conversation by ID
 */
export const loadConversation = (conversationId) => {
  try {
    const conversations = getAllConversations();
    return conversations.find((c) => c.id === conversationId) || null;
  } catch (error) {
    console.error("Failed to load conversation:", error);
    return null;
  }
};

/**
 * Delete a conversation
 */
export const deleteConversation = (conversationId) => {
  try {
    const conversations = getAllConversations().filter(
      (c) => c.id !== conversationId,
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    return true;
  } catch (error) {
    console.error("Failed to delete conversation:", error);
    return false;
  }
};

/**
 * Create a new conversation with initial message
 */
export const createNewConversation = (initialMessage = null) => {
  const conversationId = generateId();
  const messages = initialMessage
    ? [initialMessage]
    : [
        {
          role: "assistant",
          text: "I am your TRAC chatbot. Ask me questions about indicators, sources, years, and state-level trends from TRAC data.",
        },
      ];

  saveConversation(conversationId, messages);
  return conversationId;
};

/**
 * Update conversation title
 */
export const updateConversationTitle = (conversationId, newTitle) => {
  try {
    const conversations = getAllConversations();
    const conversation = conversations.find((c) => c.id === conversationId);

    if (conversation) {
      conversation.title = newTitle;
      conversation.updatedAt = Date.now();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
      return true;
    }
    return false;
  } catch (error) {
    console.error("Failed to update conversation title:", error);
    return false;
  }
};

/**
 * Clear all conversations (dangerous operation)
 */
export const clearAllConversations = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch (error) {
    console.error("Failed to clear chat history:", error);
    return false;
  }
};

/**
 * Export conversation as JSON
 */
export const exportConversation = (conversationId) => {
  const conversation = loadConversation(conversationId);
  if (!conversation) return null;

  const jsonStr = JSON.stringify(conversation, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `trac-chat-${conversation.id}.json`;
  link.click();
  URL.revokeObjectURL(url);

  return true;
};

/**
 * Get formatted date string for display
 */
export const formatConversationDate = (timestamp) => {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.toDateString() === today.toDateString()) {
    return `Today ${date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`;
  } else if (date.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  } else {
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    });
  }
};
