import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  MessageCircle,
  X,
  RefreshCw,
  Send,
  LoaderCircle,
} from "lucide-react";

import { io } from "socket.io-client";

import api from "../../../api/axios";
import defaultProfile from "../../../assets/profile.jpg";
import StudentList from "./StudentList";

import authStorage from "../../../utils/storage";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.DEV ? "http://localhost:5000" : window.location.origin);

/* =========================================================
   HELPERS
========================================================= */

const unwrapResponse = (response) => {
  const body = response?.data;

  if (body?.success === false) {
    throw new Error(body.message || "Request failed.");
  }

  return body?.data ?? body ?? null;
};

const getErrorMessage = (error) => {
  if (error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT") {
    return "The chat service is taking too long to respond. Please try again.";
  }

  if (error?.code === "ERR_NETWORK") {
    return "Unable to reach the chat service. Check your connection and try again.";
  }

  return (
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
};

const getStoredUser = () => {
  try {
    return JSON.parse(authStorage.getItem("user") || "{}");
  } catch (error) {
    console.error(
      "[DiscussionDrawer] Unable to read stored user:",
      error
    );

    return {};
  }
};

const getCurrentUserId = () => {
  const user = getStoredUser();

  return (
    user.id ??
    user.userId ??
    user.userAccountId ??
    null
  );
};

const getMentee = (conversation) =>
  conversation?.mentee ||
  conversation?.student ||
  conversation?.menteeProfile ||
  conversation?.students ||
  null;

const getMenteeName = (conversation) => {
  const mentee = getMentee(conversation);

  const user =
    mentee?.userAccount ||
    mentee?.user ||
    {};

  return (
    mentee?.fullName ||
    mentee?.name ||
    mentee?.studentName ||
    [
      mentee?.firstName,
      mentee?.lastName,
    ]
      .filter(Boolean)
      .join(" ") ||
    user?.fullName ||
    user?.name ||
    [
      user?.firstName,
      user?.lastName,
    ]
      .filter(Boolean)
      .join(" ") ||
    conversation?.menteeName ||
    conversation?.studentName ||
    "Mentee"
  );
};

const getMenteeImage = (conversation) => {
  const mentee = getMentee(conversation);

  const user =
    mentee?.userAccount ||
    mentee?.user ||
    {};

  return (
    mentee?.profileImage ||
    mentee?.profilePicture ||
    mentee?.avatar ||
    user?.profileImage ||
    user?.profilePicture ||
    user?.avatar ||
    defaultProfile
  );
};

const getMessageContent = (message) =>
  message?.content ??
  message?.message ??
  "";

const getMessageTime = (message) => {
  if (!message?.createdAt) return "";

  const date = new Date(message.createdAt);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

// Safely calculate total unread messages.
const calculateUnreadCount = (conversations) =>
  conversations.reduce((total, conversation) => {
    const count = Number(conversation?.unreadCount);

    return total + (
      Number.isFinite(count) && count > 0
        ? count
        : 0
    );
  }, 0);

/* =========================================================
   DISCUSSION DRAWER
========================================================= */

const DiscussionDrawer = ({
  isOpen,
  setIsDiscussionOpen,
  onUnreadCountChange,
  // "drawer" (floating, Meetings page) or "page" (/mentor/discussions).
  variant = "drawer",
}) => {
  const [conversations, setConversations] = useState([]);

  const [selectedConversationId, setSelectedConversationId] =
    useState(null);

  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");

  const [loadingConversations, setLoadingConversations] =
    useState(false);

  const [loadingMessages, setLoadingMessages] =
    useState(false);

  const [sending, setSending] = useState(false);

  const [conversationError, setConversationError] =
    useState("");

  const [messageError, setMessageError] =
    useState("");

  const messagesEndRef = useRef(null);
  const conversationRequestRef = useRef(0);
  const conversationInFlightRef = useRef(false);
  const messageRequestRef = useRef(0);

  // Live updates (Socket.IO) for the open conversation.
  const socketRef = useRef(null);
  const joinedConversationRef = useRef(null);
  const selectedConversationIdRef = useRef(null);

  const currentUserId = getCurrentUserId();

  const selectedConversation =
    conversations.find(
      (conversation) =>
        String(conversation.id) ===
        String(selectedConversationId)
    ) || null;

  // A past (transferred) mentee: history stays readable, sending is blocked
  // by the server, so hide the message box.
  const isReadOnly = selectedConversation?.readOnly === true;

  /* =======================================================
     REPORT TOTAL UNREAD COUNT TO PARENT
  ======================================================= */

  useEffect(() => {
    const totalUnread = calculateUnreadCount(conversations);

    onUnreadCountChange?.(totalUnread);
  }, [conversations, onUnreadCountChange]);

  /* =======================================================
     LOAD CONVERSATIONS
  ======================================================= */

  const loadConversations = useCallback(async (showLoading = isOpen) => {
    if (!isOpen || conversationInFlightRef.current) return;

    conversationInFlightRef.current = true;
    const requestId = ++conversationRequestRef.current;

    if (showLoading) {
      setLoadingConversations(true);
    }
    setConversationError("");

    try {
      console.info(
        "[DiscussionDrawer] GET /api/chat/conversations"
      );

      const response = await api.get("/chat/conversations", {
        timeout: 20000,
      });
      const payload = unwrapResponse(response);

      console.info(
        "[DiscussionDrawer] API response:",
        payload
      );

      if (!Array.isArray(payload)) {
        throw new Error(
          "The conversations endpoint did not return an array."
        );
      }

      if (requestId !== conversationRequestRef.current) {
        return;
      }

      const sorted = payload
        .filter((conversation) => conversation?.id != null)
        .sort(
          (a, b) =>
            new Date(b.updatedAt || 0).getTime() -
            new Date(a.updatedAt || 0).getTime()
        );

      setConversations(sorted);

      setSelectedConversationId((previousId) => {
        if (
          previousId != null &&
          sorted.some(
            (conversation) =>
              String(conversation.id) === String(previousId)
          )
        ) {
          return previousId;
        }

        // Automatically select only when there is one conversation.
        return sorted.length === 1 ? sorted[0].id : null;
      });
    } catch (error) {
      console.error(
        "[DiscussionDrawer] Failed to load conversations:",
        error.response?.data || error
      );

      if (requestId === conversationRequestRef.current) {
        setConversationError(getErrorMessage(error));
      }
    } finally {
      conversationInFlightRef.current = false;
      if (requestId === conversationRequestRef.current) {
        setLoadingConversations(false);
      }
    }
  }, [isOpen]);

  /* =======================================================
     LOAD AND REFRESH ONLY WHILE THE DRAWER IS OPEN
  ======================================================= */

  useEffect(() => {
    if (!isOpen) return undefined;

    loadConversations(true);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadConversations(true);
      }
    }, 30000);

    const handleWindowFocus = () => {
      loadConversations(true);
    };

    window.addEventListener("focus", handleWindowFocus);

    return () => {
      window.clearInterval(intervalId);

      window.removeEventListener(
        "focus",
        handleWindowFocus
      );

      messageRequestRef.current += 1;
    };
  }, [isOpen, loadConversations]);

  /* =======================================================
     LOAD MESSAGES
  ======================================================= */

  const loadMessages = useCallback(async (conversationId) => {
    const requestId = ++messageRequestRef.current;

    if (conversationId == null) {
      setMessages([]);
      setLoadingMessages(false);
      setMessageError("");
      return;
    }

    setLoadingMessages(true);
    setMessageError("");
    setMessages([]);

    try {
      const response = await api.get(
        `/chat/conversations/${conversationId}/messages`,
        {
          params: {
            page: 1,
            limit: 50,
          },
        }
      );

      const payload = unwrapResponse(response);

      const items = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.items)
          ? payload.items
          : Array.isArray(payload?.messages)
            ? payload.messages
            : [];

      // Ignore an older request if the user selected another student.
      if (requestId !== messageRequestRef.current) {
        return;
      }

      setMessages(items);

      try {
        await api.patch(
          `/chat/conversations/${conversationId}/read`
        );

        if (requestId === messageRequestRef.current) {
          setConversations((previous) =>
            previous.map((conversation) =>
              String(conversation.id) === String(conversationId)
                ? { ...conversation, unreadCount: 0 }
                : conversation
            )
          );
        }
      } catch (error) {
        console.warn(
          "[DiscussionDrawer] Read-status update failed:",
          error.response?.data || error.message
        );
      }
    } catch (error) {
      console.error(
        "[DiscussionDrawer] Failed to load messages:",
        error.response?.data || error
      );

      if (requestId === messageRequestRef.current) {
        setMessageError(getErrorMessage(error));
      }
    } finally {
      if (requestId === messageRequestRef.current) {
        setLoadingMessages(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isOpen || selectedConversationId == null) {
      messageRequestRef.current += 1;
      setMessages([]);
      setMessageError("");
      setLoadingMessages(false);
      return;
    }

    loadMessages(selectedConversationId);
  }, [
    isOpen,
    selectedConversationId,
    loadMessages,
  ]);

  /* =======================================================
     LIVE UPDATES (SOCKET.IO) WHILE THE DRAWER IS OPEN
  ======================================================= */

  useEffect(() => {
    selectedConversationIdRef.current = selectedConversationId;
  }, [selectedConversationId]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const token = authStorage.getAccessToken();
    if (!token) return undefined;

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;
    let hasConnected = false;

    const joinSelectedConversation = () => {
      const conversationId = selectedConversationIdRef.current;

      if (conversationId != null) {
        socket.emit("chat:join", { conversationId });
        joinedConversationRef.current = conversationId;

        // After a reconnect, catch up on messages missed meanwhile.
        if (hasConnected) loadMessages(conversationId);
      }

      hasConnected = true;
    };

    const handleIncomingMessage = (incoming) => {
      if (incoming?.conversationId == null) return;

      const isOpenConversation =
        String(incoming.conversationId) ===
        String(selectedConversationIdRef.current);

      const isOwnMessage =
        currentUserId != null &&
        String(incoming.senderId) === String(currentUserId);

      if (isOpenConversation) {
        setMessages((previous) =>
          previous.some((item) => String(item.id) === String(incoming.id))
            ? previous
            : [...previous, incoming]
        );

        if (!isOwnMessage) {
          api
            .patch(`/chat/conversations/${incoming.conversationId}/read`)
            .catch(() => {});
        }
      }

      setConversations((previous) =>
        previous.map((conversation) =>
          String(conversation.id) === String(incoming.conversationId)
            ? {
              ...conversation,
              lastMessage: incoming,
              updatedAt: incoming.createdAt,
              unreadCount:
                isOpenConversation || isOwnMessage
                  ? 0
                  : (Number(conversation.unreadCount) || 0) + 1,
            }
            : conversation
        )
      );
    };

    socket.on("connect", joinSelectedConversation);
    socket.on("chat:message", handleIncomingMessage);

    return () => {
      if (joinedConversationRef.current != null) {
        socket.emit("chat:leave", {
          conversationId: joinedConversationRef.current,
        });
      }

      socket.off("connect", joinSelectedConversation);
      socket.off("chat:message", handleIncomingMessage);
      socket.disconnect();

      socketRef.current = null;
      joinedConversationRef.current = null;
    };
  }, [isOpen, currentUserId, loadMessages]);

  // Switch rooms when the mentor opens a different conversation.
  useEffect(() => {
    const socket = socketRef.current;

    if (!socket?.connected || selectedConversationId == null) return;

    const previousId = joinedConversationRef.current;

    if (
      previousId != null &&
      String(previousId) !== String(selectedConversationId)
    ) {
      socket.emit("chat:leave", { conversationId: previousId });
    }

    socket.emit("chat:join", { conversationId: selectedConversationId });
    joinedConversationRef.current = selectedConversationId;
  }, [selectedConversationId]);

  /* =======================================================
     SCROLL TO LATEST MESSAGE
  ======================================================= */

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages]);

  /* =======================================================
     SELECT CONVERSATION
  ======================================================= */

  const handleSelectConversation = useCallback(
    (conversation) => {
      if (conversation?.id == null) return;

      setSelectedConversationId(conversation.id);
      setMessageText("");
      setMessageError("");
    },
    []
  );

  /* =======================================================
     SEND MESSAGE
  ======================================================= */

  const handleSend = async (event) => {
    event.preventDefault();

    const content = messageText.trim();
    const conversationId = selectedConversationId;

    if (
      !content ||
      conversationId == null ||
      sending
    ) {
      return;
    }

    setSending(true);
    setMessageError("");
    setMessageText("");

    try {
      const response = await api.post(
        `/chat/conversations/${conversationId}/messages`,
        { content }
      );

      const savedMessage = unwrapResponse(response);

      if (!savedMessage?.id) {
        throw new Error(
          "The server did not return the saved message."
        );
      }

      // Do not add a message to a different conversation.
      if (
        String(selectedConversationId) ===
        String(conversationId)
      ) {
        // The live (socket) copy may already have arrived.
        setMessages((previous) =>
          previous.some(
            (item) => String(item.id) === String(savedMessage.id)
          )
            ? previous
            : [...previous, savedMessage]
        );
      }

      setConversations((previous) =>
        previous.map((conversation) =>
          String(conversation.id) === String(conversationId)
            ? {
              ...conversation,
              lastMessage: savedMessage,
              updatedAt: savedMessage.createdAt,
              unreadCount: 0,
            }
            : conversation
        )
      );

      try {
        await api.patch(
          `/chat/conversations/${conversationId}/read`
        );
      } catch (error) {
        console.warn(
          "[DiscussionDrawer] Read-status update failed:",
          error.response?.data || error.message
        );
      }
    } catch (error) {
      console.error(
        "[DiscussionDrawer] Failed to send message:",
        error.response?.data || error
      );

      setMessageError(getErrorMessage(error));
      setMessageText(content);
    } finally {
      setSending(false);
    }
  };

  /* =======================================================
     CLOSED DRAWER
  ======================================================= */

  if (!isOpen) return null;

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div className={variant === "page"
      ? "no-lift flex h-[calc(100dvh-6rem-2rem)] min-h-[480px] w-full flex-col overflow-hidden rounded-xl border border-line bg-surface lg:h-[calc(100dvh-6rem-4rem)]"
      : "fixed inset-x-2 bottom-2 top-2 z-[9998] flex min-h-0 w-auto flex-col overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-2xl sm:inset-x-auto sm:bottom-24 sm:right-6 sm:top-auto sm:h-[650px] sm:max-h-[calc(100vh-120px)] sm:w-[min(920px,calc(100vw-48px))] sm:rounded-3xl"}>
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-surface px-3 sm:h-16 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 sm:h-10 sm:w-10">
            <MessageCircle
              size={20}
              className="text-accent"
            />
          </div>

          <div>
            <h2 className="text-sm font-semibold text-slate-800 sm:text-[17px]">
              Discussions
            </h2>

            <p className="text-[11px] text-slate-500 sm:text-[12px]">
              Chat with your mentees
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={loadConversations}
            disabled={loadingConversations}
            aria-label="Refresh conversations"
            title="Refresh conversations"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw
              size={18}
              className={
                loadingConversations ? "animate-spin" : ""
              }
            />
          </button>

          {variant !== "page" && (
          <button
            type="button"
            onClick={() => setIsDiscussionOpen(false)}
            aria-label="Close discussions"
            className="rounded-lg p-2 transition hover:bg-slate-100"
          >
            <X size={22} className="text-slate-600" />
          </button>
          )}
        </div>
      </div>

      {/* Main Body */}
      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-[minmax(112px,34%)_minmax(0,1fr)] md:grid-cols-[minmax(220px,300px)_minmax(0,1fr)] md:grid-rows-1">
        {/* Sidebar */}
        <div className="flex min-h-0 min-w-0 flex-col border-b border-slate-200 bg-surface md:border-b-0 md:border-r">
          {conversationError && (
            <div className="border-b border-red-100 bg-red-50 p-3 text-xs text-red-700">
              <p className="break-words">
                {conversationError}
              </p>

              <button
                type="button"
                onClick={loadConversations}
                className="mt-2 font-semibold underline"
              >
                Try again
              </button>
            </div>
          )}

          <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
            <StudentList
              conversations={conversations}
              selectedConversationId={selectedConversationId}
              onSelectConversation={handleSelectConversation}
              loading={loadingConversations}
              error={conversationError}
              onRefresh={loadConversations}
            />
          </div>
        </div>

        {/* Chat Panel */}
        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-slate-50">
          {!selectedConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-blue-100">
                {loadingConversations ? (
                  <LoaderCircle
                    size={42}
                    className="animate-spin text-accent"
                  />
                ) : (
                  <MessageCircle
                    size={46}
                    className="text-accent"
                  />
                )}
              </div>

              <h3 className="mt-6 text-xl font-semibold text-slate-800">
                {loadingConversations
                  ? "Loading discussions..."
                  : conversationError
                    ? "Unable to load discussions"
                    : conversations.length
                      ? "Welcome to Discussions"
                      : "No assigned mentees found"}
              </h3>

              <p className="mt-3 max-w-sm break-words text-sm leading-6 text-slate-500">
                {loadingConversations
                  ? "Fetching your assigned mentees."
                  : conversationError
                    ? "The request failed. Check the error displayed in the sidebar."
                    : conversations.length
                      ? "Select a student from the left panel to start chatting."
                      : "No conversations were returned by the chat API. Check the backend request and assignment lookup."}
              </p>

              {!loadingConversations && (
                <button
                  type="button"
                  onClick={loadConversations}
                  className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  Refresh
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Selected Mentee Header */}
              <div className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-surface px-4 py-3">
                <img
                  src={getMenteeImage(selectedConversation)}
                  alt={getMenteeName(selectedConversation)}
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = defaultProfile;
                  }}
                  className="h-10 w-10 rounded-full border border-slate-100 object-cover"
                />

                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-slate-800">
                    {getMenteeName(selectedConversation)}
                  </h3>

                  <p className="text-xs text-slate-500">
                    Assigned mentee
                  </p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {loadingMessages ? (
                  <div className="flex justify-center py-10">
                    <LoaderCircle
                      size={24}
                      className="animate-spin text-accent"
                    />
                  </div>
                ) : messageError ? (
                  <div className="break-words py-8 text-center text-sm text-red-600">
                    <p>{messageError}</p>

                    <button
                      type="button"
                      onClick={() =>
                        loadMessages(selectedConversationId)
                      }
                      className="mt-3 font-semibold underline"
                    >
                      Retry
                    </button>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-10 text-center">
                    <MessageCircle
                      size={28}
                      className="mx-auto mb-3 text-slate-300"
                    />

                    <p className="text-sm font-medium text-slate-700">
                      No messages yet
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Send a message to start the conversation.
                    </p>
                  </div>
                ) : (
                  messages.map((message, index) => {
                    const senderId = message?.senderId;

                    const ownMessage =
                      currentUserId != null &&
                      senderId != null &&
                      String(senderId) ===
                      String(currentUserId);

                    return (
                      <div
                        key={message.id ?? `${message.createdAt}-${index}`}
                        className={`flex ${ownMessage
                            ? "justify-end"
                            : "justify-start"
                          }`}
                      >
                        <div
                          className={`max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-sm ${ownMessage
                              ? "rounded-br-sm bg-blue-600 text-white"
                              : "rounded-bl-sm border border-slate-200 bg-surface text-slate-700"
                            }`}
                        >
                          <p className="whitespace-pre-wrap">
                            {getMessageContent(message)}
                          </p>

                          <p
                            className={`mt-1 text-[10px] ${ownMessage
                                ? "text-blue-100"
                                : "text-slate-400"
                              }`}
                          >
                            {getMessageTime(message)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer (hidden for past mentees) */}
              {isReadOnly ? (
                <p className="shrink-0 border-t border-slate-200 bg-slate-50 p-3 text-center text-sm text-slate-500">
                  This student is no longer assigned to you. The conversation is read-only.
                </p>
              ) : (
              <form
                onSubmit={handleSend}
                className="shrink-0 border-t border-slate-200 bg-surface p-3"
              >
                {messageError && (
                  <p className="mb-2 break-words text-xs text-red-600">
                    {messageError}
                  </p>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={messageText}
                    onChange={(event) =>
                      setMessageText(event.target.value)
                    }
                    placeholder={`Message ${getMenteeName(
                      selectedConversation
                    )}...`}
                    maxLength={10000}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />

                  <button
                    type="submit"
                    disabled={!messageText.trim() || sending}
                    aria-label="Send message"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {sending ? (
                      <LoaderCircle
                        size={18}
                        className="animate-spin"
                      />
                    ) : (
                      <Send size={18} />
                    )}
                  </button>
                </div>
              </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default DiscussionDrawer;
