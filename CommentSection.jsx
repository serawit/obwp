import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Typography,
  TextField,
  Button,
  List,
  ListItemText,
  Divider,
  Paper,
  CircularProgress,
  Alert,
} from "@mui/material";
import api from "../services/api"; // Your configured Axios instance
import moment from "moment";

const CommentItem = ({ comment, onReply, level = 0 }) => {
  const [replyContent, setReplyContent] = useState("");
  const [showReplyForm, setShowReplyForm] = useState(false);

  const handleReplySubmit = (e) => {
    e.preventDefault();
    if (replyContent.trim()) {
      onReply(comment._id, replyContent);
      setReplyContent("");
      setShowReplyForm(false);
    }
  };

  return (
    <Paper
      elevation={level > 0 ? 0 : 1} // No elevation for replies, or subtle
      sx={{
        mb: 2,
        p: 2,
        ml: level * 3, // Indentation for replies
        borderLeft: level > 0 ? `2px solid #eee` : "none",
        pl: level > 0 ? 2 : 0,
      }}
    >
      <ListItemText
        primary={comment.content}
        secondary={
          <>
            <Typography component="span" variant="body2" color="text.primary">
              {comment.user?.name || "Anonymous"}
            </Typography>
            {` — ${moment(comment.createdAt).fromNow()}`}
          </>
        }
      />
      <Button
        size="small"
        onClick={() => setShowReplyForm(!showReplyForm)}
        sx={{ mt: 1 }}
      >
        {showReplyForm ? "Cancel" : "Reply"}
      </Button>
      {showReplyForm && (
        <Box component="form" onSubmit={handleReplySubmit} sx={{ mt: 1 }}>
          <TextField
            fullWidth
            multiline
            rows={2}
            variant="outlined"
            size="small"
            placeholder="Write a reply..."
            value={replyContent}
            onChange={(e) => setReplyContent(e.target.value)}
            sx={{ mb: 1 }}
          />
          <Button type="submit" variant="contained" size="small">
            Post Reply
          </Button>
        </Box>
      )}
    </Paper>
  );
};

const CommentSection = ({ reportId }) => {
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchComments = useCallback(async () => {
    if (!reportId) return;
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.get(`/comments/${reportId}`);
      setComments(response.data || []);
    } catch (err) {
      console.error("Failed to fetch comments:", err);
      setError(err.response?.data?.message || "Could not load comments.");
    } finally {
      setIsLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const handlePostComment = async (parentCommentId = null, content) => {
    if (!content.trim()) return;
    // For simplicity, we'll refetch comments after posting.
    // For a more optimized UX, you could add the new comment to local state immediately.
    try {
      await api.post(`/comments/${reportId}`, {
        content,
        parentCommentId,
      });
      setNewComment(""); // Clear top-level comment input
      fetchComments(); // Refetch all comments
    } catch (err) {
      console.error("Failed to post comment:", err);
      setError(err.response?.data?.message || "Could not post comment.");
    }
  };

  const handleSubmitNewComment = (e) => {
    e.preventDefault();
    handlePostComment(null, newComment);
  };

  const renderComments = (commentList, parentId = null, level = 0) => {
    return commentList
      .filter(
        (comment) =>
          comment.parentComment?._id === parentId ||
          (comment.parentComment === null && parentId === null)
      )
      .map((comment) => (
        <React.Fragment key={comment._id}>
          <CommentItem
            comment={comment}
            onReply={handlePostComment}
            level={level}
          />
          {/* Recursively render replies */}
          {renderComments(commentList, comment._id, level + 1)}
        </React.Fragment>
      ));
  };

  if (!reportId) return null; // Don't render if no reportId

  return (
    <Box sx={{ mt: 3, p: 2 }}>
      <Typography variant="h6" gutterBottom>
        Comments
      </Typography>
      <Divider sx={{ mb: 2 }} />

      {isLoading && <CircularProgress />}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box component="form" onSubmit={handleSubmitNewComment} sx={{ mb: 3 }}>
        <TextField
          fullWidth
          multiline
          rows={3}
          variant="outlined"
          label="Add a comment..."
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          sx={{ mb: 1 }}
        />
        <Button type="submit" variant="contained">
          Post Comment
        </Button>
      </Box>

      <List>
        {comments.length > 0
          ? renderComments(comments)
          : !isLoading && <Typography>No comments yet.</Typography>}
      </List>
    </Box>
  );
};

export default CommentSection;
