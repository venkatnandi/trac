/**
 * Security Utilities for Chat
 * Handles input validation, sanitization, and XSS prevention
 */

// Rate limiting manager
class RateLimiter {
  constructor(maxRequests = 10, windowMs = 60000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.requests = [];
  }

  isAllowed() {
    const now = Date.now();
    this.requests = this.requests.filter((time) => now - time < this.windowMs);

    if (this.requests.length < this.maxRequests) {
      this.requests.push(now);
      return true;
    }
    return false;
  }

  getRemainingTime() {
    if (this.requests.length === 0) return 0;
    const oldestRequest = this.requests[0];
    const timeSinceOldest = Date.now() - oldestRequest;
    return Math.max(0, this.windowMs - timeSinceOldest);
  }
}

// Create a global rate limiter (10 requests per minute)
export const chatRateLimiter = new RateLimiter(10, 60000);

/**
 * Sanitize user input to prevent XSS attacks
 * Escapes HTML special characters
 */
export const sanitizeInput = (input) => {
  if (typeof input !== "string") return "";

  const escapeMap = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#x27;",
    "/": "&#x2F;",
  };

  return input.replace(/[&<>"'/]/g, (char) => escapeMap[char]);
};

/**
 * Validate user input
 * Checks for length, format, and content
 */
export const validateUserInput = (input) => {
  if (!input) {
    return {
      valid: false,
      error: "Input cannot be empty",
    };
  }

  const trimmed = String(input).trim();

  if (trimmed.length === 0) {
    return {
      valid: false,
      error: "Input cannot be empty",
    };
  }

  if (trimmed.length < 3) {
    return {
      valid: false,
      error: "Input must be at least 3 characters",
    };
  }

  if (trimmed.length > 2000) {
    return {
      valid: false,
      error: "Input must not exceed 2000 characters",
    };
  }

  // Check for excessive special characters (potential attack vector)
  const specialCharRatio =
    (trimmed.match(/[!@#$%^&*()_+=[\]{};':"\\|,.<>?/]/g) || []).length /
    trimmed.length;
  if (specialCharRatio > 0.5) {
    return {
      valid: false,
      error: "Input contains too many special characters",
    };
  }

  return {
    valid: true,
    error: null,
    input: trimmed,
  };
};

/**
 * Mask sensitive information in logs
 * Hides API keys, tokens, etc.
 */
export const maskSensitiveInfo = (text) => {
  return String(text)
    .replace(/(api[_-]?key|token|secret|password):\s*[^\s,)]+/gi, "$1: ***")
    .replace(/key=[\w-]+/gi, "key=***");
};

/**
 * Check rate limit and throw error if exceeded
 */
export const checkRateLimit = () => {
  if (!chatRateLimiter.isAllowed()) {
    const remainingTime = chatRateLimiter.getRemainingTime();
    const secondsLeft = Math.ceil(remainingTime / 1000);
    throw new Error(
      `Too many requests. Please wait ${secondsLeft} seconds before sending another message.`,
    );
  }
};

/**
 * Validate conversation history to prevent oversized states
 */
export const validateConversationHistory = (messages, maxMessages = 100) => {
  if (!Array.isArray(messages)) {
    return [];
  }

  return messages
    .slice(-maxMessages)
    .filter(
      (msg) =>
        msg &&
        typeof msg === "object" &&
        msg.role &&
        msg.text &&
        typeof msg.text === "string",
    );
};

/**
 * Sanitize message content before display
 */
export const sanitizeMessage = (message) => {
  if (!message || typeof message !== "object") {
    return null;
  }

  return {
    role: message.role === "user" ? "user" : "assistant",
    text: String(message.text || "").substring(0, 10000),
    citations: Array.isArray(message.citations) ? message.citations : [],
    timestamp: message.timestamp || Date.now(),
  };
};
