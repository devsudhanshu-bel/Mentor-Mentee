import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

import { MessageCircle } from "lucide-react";
import api from "../../../api/axios";

import ChatHeader from "./ChatHeader";
import ChatMessages from "./ChatMessages";
import ChatInput from "./ChatInput";

import authStorage from "../../../utils/storage";
const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.DEV ? "http://localhost:5000" : window.location.origin);

// Fallback refresh while the live connection is down.
const POLL_INTERVAL_MS = 15000;

// Append a message once, even if it arrives over both REST and the socket.
const appendUnique = (previous, message) =>
  message?.id && previous.some((item) => item.id === message.id)
    ? previous
    : [...previous, message];

const unwrapResponse = (response) => {
  const body = response?.data;

  if (body?.success === false) {
    throw new Error(body.message || "Request failed.");
  }

  return body?.data ?? body ?? null;
};

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Unable to load messages. Please try again.";

const getCurrentUserId = () => {
  try {
    const user = JSON.parse(authStorage.getItem("user") || "{}");

    return user.id || user.userId || user.userAccountId || null;
  } catch {
    return null;
  }
};

const ChatWindow = ({
  conversation = null,
  conversationId: conversationIdProp = null,
  onConversationUpdated,
}) => {
  const conversationId =
    conversationIdProp ?? conversation?.id ?? null;

  const currentUserId = getCurrentUserId();

  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messageError, setMessageError] = useState("");
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(async () => {
    if (!conversationId) {
      setMessages([]);
      setMessageError("");
      setLoadingMessages(false);
      return;
    }

    setLoadingMessages(true);
    setMessageError("");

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

      setMessages(items);

      try {
        await api.patch(
          `/chat/conversations/${conversationId}/read`
        );

        onConversationUpdated?.({
          id: conversationId,
          unreadCount: 0,
        });
      } catch (error) {
        console.warn(
          "Unable to update conversation read status:",
          error.response?.data || error.message
        );
      }
    } catch (error) {
      console.error(
        "Unable to load conversation messages:",
        error.response?.data || error
      );

      setMessages([]);
      setMessageError(getErrorMessage(error));
    } finally {
      setLoadingMessages(false);
    }
  }, [conversationId, onConversationUpdated]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  // Live updates: join this conversation's room and append incoming messages.
  const socketRef = useRef(null);

  useEffect(() => {
    const token = authStorage.getItem("accessToken");

    if (!conversationId || !token) return undefined;

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    socketRef.current = socket;

    const join = () =>
      socket.emit("chat:join", { conversationId });

    const handleIncoming = (incoming) => {
      if (String(incoming?.conversationId) !== String(conversationId)) {
        return;
      }

      setMessages((previous) => appendUnique(previous, incoming));
    };

    socket.on("connect", join);
    socket.on("chat:message", handleIncoming);

    const poll = setInterval(() => {
      if (!socket.connected) loadMessages();
    }, POLL_INTERVAL_MS);

    return () => {
      clearInterval(poll);
      socket.emit("chat:leave", { conversationId });
      socket.off("connect", join);
      socket.off("chat:message", handleIncoming);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [conversationId, loadMessages]);

  const handleSend = async (content) => {
    if (!conversationId || !content.trim() || sending) {
      return;
    }

    setSending(true);
    setMessageError("");

    try {
      const response = await api.post(
        `/chat/conversations/${conversationId}/messages`,
        {
          content: content.trim(),
        }
      );

      const savedMessage = unwrapResponse(response);

      if (!savedMessage?.id) {
        throw new Error(
          "The server did not return the saved message."
        );
      }

      setMessages((previous) =>
        appendUnique(previous, savedMessage)
      );

      onConversationUpdated?.({
        id: conversationId,
        lastMessage: savedMessage,
        updatedAt: savedMessage.createdAt,
        unreadCount: 0,
      });

      try {
        await api.patch(
          `/chat/conversations/${conversationId}/read`
        );
      } catch (error) {
        console.warn(
          "Unable to update read status:",
          error.response?.data || error.message
        );
      }
    } catch (error) {
      console.error(
        "Unable to send message:",
        error.response?.data || error
      );

      setMessageError(getErrorMessage(error));
      throw error;
    } finally {
      setSending(false);
    }
  };

  if (!conversationId) {
    return (
      <div className="flex h-full min-h-0 min-w-0 flex-col">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center bg-slate-50 px-4 py-5 text-center sm:p-6">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 sm:mb-5 sm:h-20 sm:w-20">
            <MessageCircle
              size={38}
              className="text-blue-600 sm:hidden"
            />
          </div>

          <h3 className="text-base font-semibold text-slate-800 sm:text-lg">
            Welcome to Discussions
          </h3>

          <p className="mt-2 w-full max-w-sm break-words text-xs leading-5 text-slate-500 sm:text-sm sm:leading-6">
            Select a mentee from the sidebar to view messages and
            start a conversation.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 w-full flex-col overflow-hidden">
      <ChatHeader conversation={conversation} />

      <ChatMessages
        messages={messages}
        loading={loadingMessages}
        error={messageError}
        currentUserId={currentUserId}
        onRetry={loadMessages}
      />

      <ChatInput
        onSend={handleSend}
        sending={sending}
        disabled={!conversationId || loadingMessages}
        placeholder="Type a message..."
      />
    </div>
  );
};

export default ChatWindow;