/**
 * Comments Section Component
 * Displays and manages comments with @mention support
 * Implements requirements: REQ 44, 55, 134
 */

import { useState, useEffect, useRef } from 'react';
import { commentsApi, lookupsApi } from '../services/api';

const CommentsSection = ({ issueId, fieldName = null }) => {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState('');
  const [replyingTo, setReplyingTo] = useState(null);
  const [users, setUsers] = useState([]);
  const [showMentionDropdown, setShowMentionDropdown] = useState(false);
  const [mentionSearch, setMentionSearch] = useState('');
  const [mentionPosition, setMentionPosition] = useState(0);
  const textareaRef = useRef(null);

  useEffect(() => {
    loadComments();
    loadUsers();
  }, [issueId, fieldName]);

  const loadComments = async () => {
    try {
      setLoading(true);
      let response;
      if (fieldName) {
        response = await commentsApi.getByField(issueId, fieldName);
      } else {
        response = await commentsApi.getByIssue(issueId);
      }
      setComments(response.data || []);
    } catch (error) {
      console.error('Failed to load comments:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const response = await lookupsApi.getUsers();
      setUsers(response.data || []);
    } catch (error) {
      console.error('Failed to load users:', error);
    }
  };

  const handleCommentChange = (e) => {
    const value = e.target.value;
    setNewComment(value);

    // Check for @mention trigger
    const cursorPos = e.target.selectionStart;
    const textBeforeCursor = value.substring(0, cursorPos);
    const atMatch = textBeforeCursor.match(/@(\w*)$/);

    if (atMatch) {
      setShowMentionDropdown(true);
      setMentionSearch(atMatch[1].toLowerCase());
      setMentionPosition(atMatch.index);
    } else {
      setShowMentionDropdown(false);
    }
  };

  const insertMention = (user) => {
    const beforeMention = newComment.substring(0, mentionPosition);
    const afterMention = newComment.substring(mentionPosition + mentionSearch.length + 1);
    setNewComment(`${beforeMention}@${user.name} ${afterMention}`);
    setShowMentionDropdown(false);
    textareaRef.current?.focus();
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim()) return;

    try {
      await commentsApi.create({
        issueId,
        content: newComment,
        parentCommentId: replyingTo,
        fieldName
      });
      setNewComment('');
      setReplyingTo(null);
      loadComments();
    } catch (error) {
      console.error('Failed to add comment:', error);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!confirm('Are you sure you want to delete this comment?')) return;
    
    try {
      await commentsApi.delete(commentId);
      loadComments();
    } catch (error) {
      console.error('Failed to delete comment:', error);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return date.toLocaleDateString();
  };

  const highlightMentions = (content) => {
    // Replace @mentions with highlighted spans
    return content.replace(/@(\w+(?:\s\w+)?)/g, '<span class="text-blue-600 font-medium">@$1</span>');
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(mentionSearch.toLowerCase())
  ).slice(0, 5);

  // Build threaded comment tree
  const buildCommentTree = (comments) => {
    const map = {};
    const roots = [];
    
    comments.forEach(comment => {
      map[comment.id] = { ...comment, replies: [] };
    });
    
    comments.forEach(comment => {
      if (comment.parentCommentId && map[comment.parentCommentId]) {
        map[comment.parentCommentId].replies.push(map[comment.id]);
      } else {
        roots.push(map[comment.id]);
      }
    });
    
    return roots;
  };

  const CommentItem = ({ comment, depth = 0 }) => (
    <div className={`${depth > 0 ? 'ml-8 border-l-2 border-gray-200 pl-4' : ''}`}>
      <div className="py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center text-sm font-medium">
              {comment.authorName?.charAt(0) || 'U'}
            </div>
            <span className="font-medium">{comment.authorName || 'Unknown User'}</span>
            <span className="text-gray-500 text-sm">{formatDate(comment.createdAt)}</span>
            {comment.isEdited && (
              <span className="text-gray-400 text-xs">(edited)</span>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setReplyingTo(comment.id)}
              className="text-xs text-blue-600 hover:text-blue-800"
            >
              Reply
            </button>
            <button
              onClick={() => handleDeleteComment(comment.id)}
              className="text-xs text-red-600 hover:text-red-800"
            >
              Delete
            </button>
          </div>
        </div>
        <div 
          className="mt-2 text-gray-700"
          dangerouslySetInnerHTML={{ __html: highlightMentions(comment.content) }}
        />
      </div>

      {comment.replies?.map(reply => (
        <CommentItem key={reply.id} comment={reply} depth={depth + 1} />
      ))}
    </div>
  );

  if (loading) {
    return <div className="p-4 text-center">Loading comments...</div>;
  }

  const commentTree = buildCommentTree(comments);

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-4 border-b">
        <h3 className="text-lg font-semibold">
          {fieldName ? `Comments on ${fieldName}` : 'Comments'} ({comments.length})
        </h3>
      </div>

      {/* Comments List */}
      <div className="divide-y max-h-96 overflow-y-auto">
        {commentTree.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No comments yet. Be the first to comment!
          </div>
        ) : (
          commentTree.map((comment) => (
            <CommentItem key={comment.id} comment={comment} />
          ))
        )}
      </div>

      {/* Add Comment Form */}
      <div className="p-4 border-t bg-gray-50">
        {replyingTo && (
          <div className="mb-2 flex items-center justify-between bg-blue-50 p-2 rounded">
            <span className="text-sm text-blue-700">
              Replying to comment...
            </span>
            <button
              onClick={() => setReplyingTo(null)}
              className="text-blue-700 hover:text-blue-900"
            >
              Cancel
            </button>
          </div>
        )}
        
        <div className="relative">
          <textarea
            ref={textareaRef}
            value={newComment}
            onChange={handleCommentChange}
            placeholder="Add a comment... Use @name to mention someone"
            className="w-full px-3 py-2 border rounded-md resize-none"
            rows={3}
          />

          {/* Mention Dropdown */}
          {showMentionDropdown && filteredUsers.length > 0 && (
            <div className="absolute bottom-full left-0 mb-1 bg-white border rounded-md shadow-lg z-10 w-64">
              {filteredUsers.map((user) => (
                <button
                  key={user.id}
                  onClick={() => insertMention(user)}
                  className="w-full px-3 py-2 text-left hover:bg-gray-100 flex items-center gap-2"
                >
                  <div className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs">
                    {user.name.charAt(0)}
                  </div>
                  <span>{user.name}</span>
                  <span className="text-gray-500 text-xs">{user.role}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-2 flex justify-between items-center">
          <span className="text-xs text-gray-500">
            Tip: Use @name to mention and notify team members
          </span>
          <button
            onClick={handleSubmitComment}
            disabled={!newComment.trim()}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            Post Comment
          </button>
        </div>
      </div>
    </div>
  );
};

export default CommentsSection;
