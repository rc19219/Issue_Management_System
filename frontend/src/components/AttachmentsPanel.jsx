/**
 * Attachments Panel Component
 * Displays and manages file attachments for an issue
 * Implements requirement: REQ 3
 */

import { useState, useEffect, useRef } from 'react';
import { attachmentsApi } from '../services/api';

const AttachmentsPanel = ({ issueId, canViewACP = false }) => {
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [newAttachment, setNewAttachment] = useState({
    file: null,
    description: '',
    isACP: false
  });
  const fileInputRef = useRef(null);

  useEffect(() => {
    loadAttachments();
  }, [issueId, canViewACP]);

  const loadAttachments = async () => {
    try {
      setLoading(true);
      const response = await attachmentsApi.getByIssue(issueId, canViewACP);
      setAttachments(response.data || []);
    } catch (error) {
      console.error('Failed to load attachments:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setNewAttachment({ ...newAttachment, file });
    }
  };

  const handleUpload = async () => {
    if (!newAttachment.file) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', newAttachment.file);
      formData.append('issueId', issueId);
      formData.append('description', newAttachment.description);
      formData.append('isACP', newAttachment.isACP);

      await attachmentsApi.upload(formData);
      
      setNewAttachment({ file: null, description: '', isACP: false });
      setShowUpload(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      loadAttachments();
    } catch (error) {
      console.error('Failed to upload file:', error);
      alert('Failed to upload file. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (attachmentId) => {
    if (!confirm('Are you sure you want to delete this attachment?')) return;

    try {
      await attachmentsApi.delete(attachmentId);
      loadAttachments();
    } catch (error) {
      console.error('Failed to delete attachment:', error);
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return 'Unknown';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileIcon = (fileName) => {
    const ext = fileName?.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'pdf':
        return '📄';
      case 'doc':
      case 'docx':
        return '📝';
      case 'xls':
      case 'xlsx':
        return '📊';
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'gif':
        return '🖼️';
      case 'zip':
      case 'rar':
        return '📦';
      default:
        return '📎';
    }
  };

  if (loading) {
    return <div className="p-4 text-center">Loading attachments...</div>;
  }

  const regularAttachments = attachments.filter(a => !a.isACP);
  const acpAttachments = attachments.filter(a => a.isACP);

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-4 border-b flex justify-between items-center">
        <h3 className="text-lg font-semibold">Attachments ({attachments.length})</h3>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
        >
          {showUpload ? 'Cancel' : '+ Upload File'}
        </button>
      </div>

      {/* Upload Form */}
      {showUpload && (
        <div className="p-4 bg-gray-50 border-b">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Select File *
              </label>
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileSelect}
                className="w-full px-3 py-2 border rounded-md"
              />
              {newAttachment.file && (
                <p className="mt-1 text-sm text-gray-600">
                  Selected: {newAttachment.file.name} ({formatFileSize(newAttachment.file.size)})
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <input
                type="text"
                value={newAttachment.description}
                onChange={(e) => setNewAttachment({ ...newAttachment, description: e.target.value })}
                placeholder="Brief description of the file..."
                className="w-full px-3 py-2 border rounded-md"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isACP"
                checked={newAttachment.isACP}
                onChange={(e) => setNewAttachment({ ...newAttachment, isACP: e.target.checked })}
                className="w-4 h-4 rounded"
              />
              <label htmlFor="isACP" className="text-sm text-gray-700">
                Mark as Attorney-Client Privileged (ACP)
              </label>
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleUpload}
                disabled={!newAttachment.file || uploading}
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
              >
                {uploading ? 'Uploading...' : 'Upload'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Regular Attachments */}
      <div className="divide-y">
        {regularAttachments.length === 0 && acpAttachments.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No attachments yet. Click "Upload File" to add one.
          </div>
        ) : (
          <>
            {regularAttachments.map((attachment) => (
              <div key={attachment.id} className="p-4 hover:bg-gray-50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{getFileIcon(attachment.originalName)}</span>
                  <div>
                    <a
                      href={attachmentsApi.download(attachment.id)}
                      className="font-medium text-blue-600 hover:text-blue-800"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {attachment.originalName}
                    </a>
                    {attachment.description && (
                      <p className="text-sm text-gray-600">{attachment.description}</p>
                    )}
                    <div className="text-xs text-gray-500 mt-1">
                      {formatFileSize(attachment.size)} • 
                      Uploaded by {attachment.uploadedByName || 'Unknown'} • 
                      {new Date(attachment.uploadedAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(attachment.id)}
                  className="text-red-600 hover:text-red-800 text-sm"
                >
                  Delete
                </button>
              </div>
            ))}

            {/* ACP Attachments (if user can view) */}
            {canViewACP && acpAttachments.length > 0 && (
              <>
                <div className="p-2 bg-yellow-50 border-y border-yellow-200">
                  <span className="text-sm font-medium text-yellow-800">
                    🔒 Attorney-Client Privileged Documents
                  </span>
                </div>
                {acpAttachments.map((attachment) => (
                  <div key={attachment.id} className="p-4 bg-yellow-50/50 hover:bg-yellow-100/50 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">🔒</span>
                      <div>
                        <a
                          href={attachmentsApi.download(attachment.id)}
                          className="font-medium text-blue-600 hover:text-blue-800"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {attachment.originalName}
                        </a>
                        <span className="ml-2 px-2 py-0.5 bg-yellow-200 text-yellow-800 text-xs rounded">
                          ACP
                        </span>
                        {attachment.description && (
                          <p className="text-sm text-gray-600">{attachment.description}</p>
                        )}
                        <div className="text-xs text-gray-500 mt-1">
                          {formatFileSize(attachment.size)} • 
                          Uploaded by {attachment.uploadedByName || 'Unknown'} • 
                          {new Date(attachment.uploadedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(attachment.id)}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default AttachmentsPanel;
