/**
 * ChatInterface.jsx
 * A React component for a real-time chat interface using Socket.IO.
 * Supports message sending, receiving, file uploads, media previews, and robust connection management with accessibility and error handling.
 *
 * @module ChatInterface
 * @requires React
 * @requires @mui/material
 * @requires socket.io-client
 * @requires moment
 * @requires ../services/socket
 * @requires ../services/api
 */

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
  forwardRef,
} from "react";
import {
  Box,
  Paper,
  List,
  ListItem,
  ListItemText,
  TextField,
  Button,
  Typography,
  Divider,
  CircularProgress,
  ThemeProvider,
  createTheme,
  Snackbar,
  Alert as MuiAlert,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem as MuiMenuItem,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import CloseIcon from "@mui/icons-material/Close";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import MinimizeIcon from "@mui/icons-material/Minimize";
import {
  connectSocket,
  disconnectSocket,
  sendMessage,
  subscribeToMessages,
} from "../services/socket";
import moment from "moment";
import api from "../services/api";
import Draggable from "react-draggable";

// --- Theme Configuration ---
const theme = createTheme({
  palette: {
    primary: { main: "#1976d2" },
    secondary: { main: "#dc004e" },
    success: { main: "#2e7d32" },
    error: { main: "#d32f2f" },
    background: { default: "#f5f5f5" },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          borderRadius: 8,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 12,
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          padding: 6,
        },
      },
    },
  },
});

// --- Constants ---
const MAX_MESSAGE_LENGTH = 500;
const MAX_USERNAME_LENGTH = 15;
const RECONNECT_DELAY = 3000;
const MAX_RECONNECT_ATTEMPTS = 3;
const MAX_FILE_SIZE_MB = 10;
const ALLOWED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "application/pdf",
];
const SNACKBAR_AUTO_HIDE = 6000;
const MESSAGE_SEND_COOLDOWN = 2000;
const DEFAULT_CHAT_WIDTH = 400;
const DEFAULT_CHAT_HEIGHT = 500;

// --- Utility Components ---
const Alert = forwardRef(function Alert(props, ref) {
  return <MuiAlert elevation={6} ref={ref} variant="filled" {...props} />;
});

// --- Utility Functions ---
/**
 * Formats a username for display, truncating if necessary.
 * @param {string} name - The username to format.
 * @returns {string} Formatted username.
 */
const formatUsername = (name) =>
  name.length > MAX_USERNAME_LENGTH
    ? `${name.slice(0, MAX_USERNAME_LENGTH - 3)}...`
    : name;

/**
 * Formats an error message for display.
 * @param {Error} error - The error object.
 * @param {string} defaultMessage - Fallback message if no specific message is available.
 * @returns {string} Formatted error message.
 */
const formatError = (error, defaultMessage) =>
  error?.message || error?.response?.data?.message || defaultMessage;

/**
 * Generates a unique key for messages, prioritizing _id from DB.
 * @param {object} msg - The message object.
 * @returns {string} Unique key for the message.
 */
const getMessageKey = (msg) =>
  msg._id ||
  (msg.id ? String(msg.id) : `${msg.timestamp}-${msg.senderId || "unknown"}`);

/**
 * ChatInterface Component
 * Renders a real-time chat interface with Socket.IO integration and file upload support.
 * @returns The chat interface component.
 */
const ChatInterface = ({ onExplicitClose }) => {
  // Add onExplicitClose prop
  // --- State ---
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [isChatMinimized, setIsChatMinimized] = useState(false);
  const [isChatClosed, setIsChatClosed] = useState(false);
  const [chatPosition, setChatPosition] = useState(undefined);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [lastMessageSentTime, setLastMessageSentTime] = useState(0);
  const [editingMessage, setEditingMessage] = useState(null);
  const [anchorEl, setAnchorEl] = useState(null);
  const [messageOptionsMenuOpenFor, setMessageOptionsMenuOpenFor] =
    useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState({
    open: false,
    messageId: null,
  });

  // --- Refs and Memoized Values ---
  const messageListRef = useRef(null);
  const socketRef = useRef(null);
  const fileInputRef = useRef(null);
  const chatWindowRef = useRef(null);
  const userName = useMemo(
    () => localStorage.getItem("name") || "Anonymous",
    []
  );
  const userId = useMemo(() => localStorage.getItem("userId") || "", []);

  // --- Socket Connection Management ---
  const attemptConnection = useCallback(() => {
    if (socketRef.current?.connected) {
      console.log("Socket already connected:", socketRef.current.id);
      return () => {};
    }
    setIsLoading(true);
    setError(null);

    socketRef.current = connectSocket();
    if (!socketRef.current) {
      setError("Failed to initialize socket connection.");
      setIsLoading(false);
      setIsConnected(false);
      setSnackbar({
        open: true,
        message: "Unable to initialize chat. Please try again.",
        severity: "error",
      });
      return () => {};
    }

    const updateConnectionStatus = () => {
      const connected = socketRef.current?.connected || false;
      setIsConnected(connected);
      setIsLoading(false);
      if (!connected && reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        setReconnectAttempts((prev) => prev + 1);
      }
    };

    if (socketRef.current) {
      socketRef.current.on("connect", updateConnectionStatus);
      socketRef.current.on("disconnect", () => {
        updateConnectionStatus();
        setError("Disconnected from chat server.");
        setSnackbar({
          open: true,
          message: "Disconnected from chat. Attempting to reconnect...",
          severity: "warning",
        });
      });
      socketRef.current.on("connect_error", (err) => {
        updateConnectionStatus();
        setError(formatError(err, "Failed to connect to chat server."));
        setSnackbar({
          open: true,
          message: "Connection failed. Retrying...",
          severity: "warning",
        });
      });
    }

    const unsubscribe = subscribeToMessages((message) => {
      setMessages((prev) => [...prev, message]);
    });

    if (socketRef.current) {
      socketRef.current.on("messageUpdated", (updatedMessage) => {
        setMessages((prevMessages) =>
          prevMessages.map((msg) =>
            getMessageKey(msg) === getMessageKey(updatedMessage)
              ? updatedMessage
              : msg
          )
        );
      });

      socketRef.current.on("messageDeleted", (data) => {
        setMessages((prevMessages) =>
          prevMessages.filter((msg) => getMessageKey(msg) !== data.messageId)
        );
      });
    }

    updateConnectionStatus();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
      if (socketRef.current) {
        socketRef.current.off("connect", updateConnectionStatus);
        socketRef.current.off("disconnect");
        socketRef.current.off("connect_error");
        socketRef.current.off("messageUpdated");
        socketRef.current.off("messageDeleted");
      }
      disconnectSocket();
      socketRef.current = null;
    };
  }, [reconnectAttempts]);

  // --- Reconnect Logic ---
  useEffect(() => {
    if (!isConnected && reconnectAttempts < MAX_RECONNECT_ATTEMPTS && error) {
      const timer = setTimeout(attemptConnection, RECONNECT_DELAY);
      return () => clearTimeout(timer);
    }
  }, [isConnected, reconnectAttempts, error, attemptConnection]);

  // --- Initial Setup ---
  useEffect(() => {
    console.log("ChatInterface mounted");
    const fetchMessages = async () => {
      try {
        const response = await api.get("/messages");
        console.log("Fetched messages response:", response.data); // <-- ADD THIS LINE
        setMessages(response.data || []);
      } catch (err) {
        const errorMsg = formatError(err, "Failed to fetch chat history.");
        console.error("Fetch messages error:", err?.response?.data || err);
        setError(errorMsg);
        setSnackbar({
          open: true,
          message: "Failed to load chat history.",
          severity: "error",
        });
      }
    };

    fetchMessages();
    const cleanup = attemptConnection();
    return () => {
      console.log("ChatInterface unmounted");
      cleanup();
    };
  }, [attemptConnection]);

  // --- localStorage Persistence for Layout ---
  useEffect(() => {
    const savedPosition = localStorage.getItem("chatWidgetPosition");
    if (savedPosition) setChatPosition(JSON.parse(savedPosition));
    const savedMinimized = localStorage.getItem("chatWidgetMinimized");
    if (savedMinimized) setIsChatMinimized(JSON.parse(savedMinimized));
  }, []);

  useEffect(() => {
    if (chatPosition)
      localStorage.setItem("chatWidgetPosition", JSON.stringify(chatPosition));
  }, [chatPosition]);

  useEffect(() => {
    localStorage.setItem(
      "chatWidgetMinimized",
      JSON.stringify(isChatMinimized)
    );
  }, [isChatMinimized]);

  // --- Auto-Scroll to Bottom ---
  useEffect(() => {
    if (messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
    }
  }, [messages]);

  // --- File Handling ---
  const handleFileSelect = useCallback((event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setSnackbar({
        open: true,
        message: `File is too large. Max ${MAX_FILE_SIZE_MB}MB allowed.`,
        severity: "warning",
      });
      setSelectedFile(null);
      setFilePreview(null);
      return;
    }

    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      setSnackbar({
        open: true,
        message: `Unsupported file type. Allowed: ${ALLOWED_FILE_TYPES.map(
          (type) => type.split("/")[1]
        ).join(", ")}.`,
        severity: "warning",
      });
      setSelectedFile(null);
      setFilePreview(null);
      return;
    }

    setSelectedFile(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onloadend = () => setFilePreview(reader.result);
      reader.readAsDataURL(file);
    } else {
      setFilePreview(null);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const triggerFileSelect = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, []);

  const clearSelectedFile = useCallback(() => {
    setSelectedFile(null);
    setFilePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  // --- Message Sending ---
  const handleSendMessage = useCallback(
    async (event) => {
      event.preventDefault();
      if ((!newMessage.trim() && !selectedFile) || !isConnected) return;

      const now = Date.now();
      if (now - lastMessageSentTime < MESSAGE_SEND_COOLDOWN) {
        setSnackbar({
          open: true,
          message: "You're sending messages too quickly. Please wait a moment.",
          severity: "warning",
        });
        return;
      }

      if (newMessage.length > MAX_MESSAGE_LENGTH) {
        setSnackbar({
          open: true,
          message: "Message too long. Please shorten it.",
          severity: "warning",
        });
        return;
      }

      try {
        let mediaUrl, mediaType;

        setUploadProgress(0);
        if (selectedFile) {
          const formData = new FormData();
          formData.append("chatMediaFile", selectedFile);

          const uploadResponse = await api.post(
            "/uploads/chat-media", // Corrected path
            formData,
            {
              headers: { "Content-Type": "multipart/form-data" },
              onUploadProgress: (progressEvent) => {
                const total = progressEvent.total || selectedFile.size;
                const percentCompleted = Math.round(
                  (progressEvent.loaded * 100) / total
                );
                setUploadProgress(percentCompleted);
              },
            }
          );
          mediaUrl = uploadResponse.data.filePath;
          mediaType = uploadResponse.data.fileType;
        }

        const messageData = {
          text: newMessage.trim() || "",
          senderName: formatUsername(userName),
          senderId: userId,
          timestamp: new Date().toISOString(),
          mediaUrl,
          mediaType,
        };

        sendMessage(messageData);
        setNewMessage("");
        setError(null);
        clearSelectedFile();
        setLastMessageSentTime(Date.now());
        setUploadProgress(0);
      } catch (err) {
        const errorMsg = formatError(
          err,
          "Failed to send message or upload file."
        );
        console.error("Send message error:", err?.response?.data || err);
        setError(errorMsg);
        setSnackbar({ open: true, message: errorMsg, severity: "error" });
        setUploadProgress(0);
      }
    },
    [
      newMessage,
      isConnected,
      userName,
      userId,
      selectedFile,
      clearSelectedFile,
      lastMessageSentTime,
    ]
  );

  // --- Message Options Menu Handlers ---
  const handleMessageOptionsClick = (event, messageId) => {
    setAnchorEl(event.currentTarget);
    setMessageOptionsMenuOpenFor(messageId);
  };

  const handleMessageOptionsClose = () => {
    setAnchorEl(null);
    setMessageOptionsMenuOpenFor(null);
  };

  const handleEditMessage = (message) => {
    setEditingMessage(message);
    setNewMessage(message.text);
    handleMessageOptionsClose();
  };

  const handleSaveEdit = async () => {
    if (!editingMessage || !newMessage.trim()) return;
    try {
      await api.put(
        `/messages/${editingMessage._id || editingMessage.id}`, // Corrected path
        {
          text: newMessage.trim(),
        }
      );
      setNewMessage("");
      setEditingMessage(null);
      setSnackbar({
        open: true,
        message: "Message updated!",
        severity: "success",
      });
    } catch (err) {
      const errorMsg = formatError(err, "Failed to update message.");
      setError(errorMsg);
      setSnackbar({ open: true, message: errorMsg, severity: "error" });
    }
  };

  const handleDeleteMessageRequest = (messageId) => {
    handleMessageOptionsClose();
    setDeleteConfirmation({ open: true, messageId });
  };

  const confirmDeleteMessage = async () => {
    if (!deleteConfirmation.messageId) return;
    try {
      await api.delete(`/messages/${deleteConfirmation.messageId}`); // Corrected path
      setSnackbar({
        open: true,
        message: "Message deleted!",
        severity: "success",
      });
    } catch (err) {
      const errorMsg = formatError(err, "Failed to delete message.");
      setError(errorMsg);
      setSnackbar({ open: true, message: errorMsg, severity: "error" });
    }
    setDeleteConfirmation({ open: false, messageId: null });
  };

  const cancelDeleteMessage = () => {
    setDeleteConfirmation({ open: false, messageId: null });
  };

  const cancelEdit = () => {
    setEditingMessage(null);
    setNewMessage("");
  };

  // --- Snackbar Handler ---
  const handleSnackbarClose = useCallback((event, reason) => {
    if (reason === "clickaway") return;
    setSnackbar((prev) => ({ ...prev, open: false }));
  }, []);

  // --- Retry Connection ---
  const handleRetryConnection = useCallback(() => {
    setReconnectAttempts(0);
    attemptConnection();
  }, [attemptConnection]);

  const handleDragStop = (e, data) => {
    setChatPosition({ x: data.x, y: data.y });
  };

  const toggleMinimizeChat = () => {
    setIsChatMinimized(!isChatMinimized);
  };

  const closeChat = () => {
    setIsChatClosed(true);
    if (onExplicitClose) {
      onExplicitClose(); // Call the callback to notify the parent
    }
  };

  if (isChatClosed) {
    return null;
  }

  // --- Render ---
  return (
    <ThemeProvider theme={theme}>
      <Draggable
        handle=".chat-header"
        position={chatPosition}
        onStop={handleDragStop}
        nodeRef={chatWindowRef}
      >
        <Paper
          ref={chatWindowRef}
          elevation={6}
          sx={{
            position: "fixed",
            bottom: "20px",
            right: "20px",
            zIndex: 1301,
            boxShadow: "0px 8px 20px rgba(0,0,0,0.25)",
            overflow: "hidden",
            width: DEFAULT_CHAT_WIDTH,
            height: isChatMinimized ? 60 : DEFAULT_CHAT_HEIGHT,
            display: "flex",
            flexDirection: "column",
            bgcolor: "background.default",
            borderRadius: "12px",
          }}
          role="region"
          aria-label="Real-time Chat Interface"
        >
          {/* Header */}
          <Box
            className="chat-header"
            sx={{
              p: 1.5,
              borderBottom: 1,
              borderColor: "divider",
              bgcolor: "grey.100",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              cursor: "move",
              borderTopLeftRadius: "12px",
              borderTopRightRadius: "12px",
            }}
          >
            <Typography variant="h6" component="h1" sx={{ fontSize: "1.1rem" }}>
              Chat
            </Typography>
            <Box>
              {isLoading ? (
                <CircularProgress
                  size={20}
                  aria-label="Connecting to chat server"
                  sx={{ mr: 1 }}
                />
              ) : (
                <Typography
                  variant="caption"
                  color={isConnected ? "success.main" : "error.main"}
                  aria-live="polite"
                  sx={{ mr: 1 }}
                >
                  {isConnected ? "Connected" : "Disconnected"}
                </Typography>
              )}
              <IconButton
                size="small"
                onClick={toggleMinimizeChat}
                aria-label={isChatMinimized ? "Maximize chat" : "Minimize chat"}
              >
                <MinimizeIcon fontSize="small" />
              </IconButton>
              <IconButton
                size="small"
                onClick={closeChat}
                aria-label="Close chat"
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Box>
          </Box>

          {!isChatMinimized && (
            <>
              {/* Message List */}
              <List
                ref={messageListRef}
                sx={{ flexGrow: 1, overflowY: "auto", p: 2 }}
                role="log"
                aria-label="Chat messages"
              >
                {messages.length === 0 && !isLoading ? (
                  <Typography
                    sx={{ textAlign: "center", mt: 2, color: "text.secondary" }}
                  >
                    No messages yet. Start the conversation!
                  </Typography>
                ) : (
                  messages.map((msg) => (
                    <ListItem
                      key={getMessageKey(msg)}
                      sx={{
                        flexDirection: "column",
                        alignItems:
                          msg.senderId === userId ? "flex-end" : "flex-start",
                        mb: 1,
                        bgcolor:
                          msg.senderId === userId
                            ? "primary.light"
                            : "grey.200",
                        borderRadius: 2,
                        maxWidth: "75%",
                        alignSelf:
                          msg.senderId === userId ? "flex-end" : "flex-start",
                        p: 1.5,
                        boxShadow: 1,
                      }}
                      aria-label={`Message from ${msg.senderName} at ${moment(
                        msg.timestamp
                      ).format("HH:mm")}`}
                    >
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          width: "100%",
                        }}
                      >
                        <Box sx={{ display: "flex", alignItems: "center" }}>
                          <Typography variant="caption" fontWeight="bold">
                            {msg.senderName}{" "}
                            {msg.senderId === userId ? "(You)" : ""}
                          </Typography>
                          {msg.isEdited && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ ml: 0.5 }}
                            >
                              (edited)
                            </Typography>
                          )}
                        </Box>
                        <Box sx={{ display: "flex", alignItems: "center" }}>
                          {userId === msg.senderId && !editingMessage && (
                            <IconButton
                              size="small"
                              onClick={(e) =>
                                handleMessageOptionsClick(e, getMessageKey(msg))
                              }
                              aria-label={`Message options for message from ${msg.senderName}`}
                              sx={{ mr: 0.5, p: 0.25 }}
                            >
                              <MoreVertIcon fontSize="small" />
                            </IconButton>
                          )}
                          <Menu
                            anchorEl={anchorEl}
                            open={
                              messageOptionsMenuOpenFor === getMessageKey(msg)
                            }
                            onClose={handleMessageOptionsClose}
                          >
                            <MuiMenuItem onClick={() => handleEditMessage(msg)}>
                              Edit
                            </MuiMenuItem>
                            <MuiMenuItem
                              onClick={() =>
                                handleDeleteMessageRequest(getMessageKey(msg))
                              }
                            >
                              Delete
                            </MuiMenuItem>
                          </Menu>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ ml: editingMessage ? 0 : "auto" }}
                          >
                            {moment(msg.timestamp).format("HH:mm")}
                          </Typography>
                        </Box>
                      </Box>
                      {msg.text && (
                        <ListItemText
                          primary={msg.text}
                          sx={{
                            wordBreak: "break-word",
                            mt: 0.5,
                            width: "100%",
                          }}
                        />
                      )}
                      {msg.mediaUrl && (
                        <Box sx={{ mt: msg.text ? 1 : 0, maxWidth: "100%" }}>
                          {msg.mediaType?.startsWith("image/") ? (
                            <Box
                              component="img"
                              src={`${api.defaults.baseURL}${
                                msg.mediaUrl?.startsWith("/") ? "" : "/"
                              }${msg.mediaUrl}`}
                              alt={`Media from ${msg.senderName}`}
                              sx={{
                                maxWidth: "100%",
                                maxHeight: 250,
                                borderRadius: 2,
                                objectFit: "contain",
                                cursor: "pointer",
                              }}
                              onClick={() =>
                                msg.mediaUrl &&
                                window.open(
                                  `${api.defaults.baseURL}${
                                    msg.mediaUrl.startsWith("/") ? "" : "/"
                                  }${msg.mediaUrl}`,
                                  "_blank"
                                )
                              }
                              onError={(e) => {
                                e.currentTarget.alt = "Failed to load media";
                                e.currentTarget.style.display = "none";
                                if (e.currentTarget.nextSibling) {
                                  e.currentTarget.nextSibling.style.display =
                                    "block";
                                }
                              }}
                            />
                          ) : (
                            <Button
                              variant="outlined"
                              size="small"
                              href={`${api.defaults.baseURL}${
                                msg.mediaUrl?.startsWith("/") ? "" : "/"
                              }${msg.mediaUrl}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              download
                              sx={{ mt: 1 }}
                            >
                              Download{" "}
                              {msg.mediaType?.split("/")[1].toUpperCase()} File
                            </Button>
                          )}
                          <Typography
                            variant="caption"
                            color="error"
                            sx={{ display: "none", mt: 1 }}
                          >
                            Failed to load media
                          </Typography>
                        </Box>
                      )}
                    </ListItem>
                  ))
                )}
              </List>

              {/* Input Form */}
              <Divider />
              <Box
                component="form"
                onSubmit={handleSendMessage}
                sx={{ p: 1.5, display: "flex", alignItems: "center", gap: 1 }}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  style={{ display: "none" }}
                  onChange={handleFileSelect}
                  accept={ALLOWED_FILE_TYPES.join(",")}
                />
                <IconButton
                  onClick={triggerFileSelect}
                  color="primary"
                  aria-label="Attach file to message"
                  disabled={!isConnected || isLoading}
                >
                  <AttachFileIcon />
                </IconButton>
                <TextField
                  fullWidth
                  variant="outlined"
                  size="small"
                  placeholder="Type your message..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  disabled={!isConnected || isLoading}
                  inputProps={{
                    maxLength: MAX_MESSAGE_LENGTH,
                    "aria-label": "Type a chat message",
                  }}
                  FormHelperTextProps={{ sx: { textAlign: "right", mr: 1 } }}
                  helperText={`${newMessage.length}/${MAX_MESSAGE_LENGTH}`}
                />
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  disabled={
                    !isConnected ||
                    isLoading ||
                    editingMessage?.text === newMessage.trim() ||
                    (!editingMessage && !newMessage.trim() && !selectedFile)
                  }
                  aria-label={
                    editingMessage ? "Save edited message" : "Send chat message"
                  }
                  sx={{ minWidth: 70, px: 1.5 }}
                  onClick={editingMessage ? handleSaveEdit : undefined}
                >
                  {editingMessage ? "Save" : "Send"}
                </Button>
                {editingMessage && (
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={cancelEdit}
                    sx={{ ml: 1 }}
                  >
                    Cancel
                  </Button>
                )}
              </Box>

              {/* File Preview */}
              {selectedFile && (
                <Box
                  sx={{
                    p: 1,
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    borderTop: 1,
                    borderColor: "divider",
                    bgcolor: "grey.50",
                  }}
                >
                  {filePreview && selectedFile.type.startsWith("image/") ? (
                    <Box
                      component="img"
                      src={filePreview}
                      alt={`Preview of ${selectedFile.name}`}
                      sx={{
                        maxHeight: 40,
                        maxWidth: 40,
                        borderRadius: 1,
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <AttachFileIcon fontSize="small" color="action" />
                  )}
                  <Typography
                    variant="caption"
                    sx={{
                      flexGrow: 1,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {selectedFile.name}
                  </Typography>
                  <IconButton
                    onClick={clearSelectedFile}
                    aria-label={`Clear selected file ${selectedFile.name}`}
                    size="small"
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </Box>
              )}
              {/* Upload Progress Bar */}
              {uploadProgress > 0 && uploadProgress < 100 && (
                <LinearProgress
                  variant="determinate"
                  value={uploadProgress}
                  sx={{
                    width: "100%",
                    position: "absolute",
                    bottom: 0,
                    borderBottomLeftRadius: "12px",
                    borderBottomRightRadius: "12px",
                  }}
                />
              )}
            </>
          )}
        </Paper>
      </Draggable>

      {/* Snackbar for Notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={SNACKBAR_AUTO_HIDE}
        onClose={handleSnackbarClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={handleSnackbarClose}
          severity={snackbar.severity}
          sx={{ width: "100%" }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteConfirmation.open}
        onClose={cancelDeleteMessage}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
      >
        <DialogTitle id="alert-dialog-title">Confirm Deletion</DialogTitle>
        <DialogContent>
          <DialogContentText id="alert-dialog-description">
            Are you sure you want to delete this message? This action cannot be
            undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={cancelDeleteMessage}>Cancel</Button>
          <Button onClick={confirmDeleteMessage} color="error" autoFocus>
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Global Error Alert for connection issues */}
      {error && !isConnected && (
        <Alert
          severity="error"
          sx={{
            position: "fixed",
            bottom: "20px",
            left: "20px",
            zIndex: 1300,
          }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={handleRetryConnection}
              aria-label="Retry chat server connection"
            >
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}
    </ThemeProvider>
  );
};

// --- Exports ---
export default ChatInterface;
