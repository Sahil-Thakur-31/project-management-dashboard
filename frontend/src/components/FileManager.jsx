import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

export default function FileManager({ projectId, currentUser }) {
  const [files, setFiles] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [fileObj, setFileObj] = useState(null);
  const [fileName, setFileName] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [uploading, setUploading] = useState(false);

  const currentUserId = currentUser?.user?.id || currentUser?.id;

  useEffect(() => {
    fetchFiles();
    fetchTasks();
  }, [projectId]);

  async function fetchFiles() {
    try {
      const { data, error } = await supabase
        .from('files')
        .select('*, uploader:users(full_name, profile_image_url)')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setFiles(data || []);
    } catch (err) {
      console.error('Error fetching files:', err);
      setFiles([]);
    }
  }

  async function fetchTasks() {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      setTasks(data || []);
    } catch (err) {
      console.error('Error fetching tasks:', err);
      setTasks([]);
    }
  }

  async function uploadFile() {
    if (!fileObj) return alert('Select a file');

    setUploading(true);
    try {
      const selectedTask = tasks.find(t => t.id === parseInt(selectedTaskId));
      const taskName = selectedTask?.name || selectedTask?.title || '';

      const bucket = 'project_files';
      const filePath = `${projectId}/${Date.now()}_${fileObj.name}`;

      const { error: uploadError } = await supabase
        .storage
        .from(bucket)
        .upload(filePath, fileObj, { upsert: false });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase
        .storage
        .from(bucket)
        .getPublicUrl(filePath);
      const publicUrl = urlData?.publicUrl;

      const { error: insertError } = await supabase.from('files').insert([{
        project_id: projectId,
        name: fileName || fileObj.name,
        url: publicUrl,
        path: filePath,
        size: fileObj.size,
        type: fileObj.type,
        uploaded_by: currentUserId,
        task: taskName
      }]);
      if (insertError) throw insertError;

      setFileObj(null);
      setFileName('');
      setSelectedTaskId('');
      setModalOpen(false);
      fetchFiles();
    } catch (err) {
      console.error('Upload error:', err);
      alert('Error uploading file');
    } finally {
      setUploading(false);
    }
  }

  async function deleteFile(file) {
    if (!window.confirm('Are you sure you want to delete this file?')) return;

    const bucket = 'project_files';
    try {
      const { error: storageError } = await supabase
        .storage
        .from(bucket)
        .remove([file.path]);
      if (storageError) throw storageError;

      await supabase.from('files').delete().eq('id', file.id);
      fetchFiles();
    } catch (err) {
      console.error('Error deleting file:', err);
      alert('Error deleting file');
    }
  }

  function formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleString('en-IN', { hour12: true });
  }

  async function downloadFile(file) {
    try {
      const response = await fetch(file.url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name; // filename for download
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download failed:', err);
      alert('Error downloading file');
    }
  }

  return (
    <div className="bg-white rounded-lg shadow w-full flex flex-col p-2 h-full">
      
      {/* Header: Non-scrollable */}
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold text-lg">Project Files</h3>
        <button
          onClick={() => setModalOpen(true)}
          className="px-2 py-1 rounded bg-indigo-600 text-white text-sm hover:bg-indigo-700"
        >
          Upload File
        </button>
      </div>

      {/* Scrollable file list */}
      <div className="flex-1 overflow-y-auto space-y-2">
        {files.length === 0 && <div className="text-gray-500 text-sm">No files uploaded yet.</div>}
        {files.map(f => (
          <div key={f.id} className="flex flex-col md:flex-row justify-between items-start md:items-center p-2 border rounded-lg hover:shadow transition bg-gray-50">
            <div className="flex items-center gap-2 w-full md:w-2/3">
              {f.uploader?.profile_image_url ? (
                <img src={f.uploader.profile_image_url} alt={f.uploader.full_name} className="w-8 h-8 rounded-full object-cover" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 font-medium">
                  {f.uploader?.full_name?.charAt(0).toUpperCase() || '?'}
                </div>
              )}
              <div className="flex flex-col w-full text-xs">
                <span className="font-medium text-gray-800">{f.name}</span>
                <span className="text-gray-500">
                  {f.task && <>Task: {f.task} • </>}Uploaded by {f.uploader?.full_name || 'Unknown'} • {formatTime(f.created_at)}
                </span>
              </div>
            </div>

            <div className="flex flex-col items-start mt-1 md:mt-0 gap-1 text-sm">
              <button
                onClick={() => downloadFile(f)}
                className="text-indigo-600 font-medium hover:underline"
              >
                Download
              </button>
              {currentUserId === f.uploaded_by && (
                <button
                  onClick={() => deleteFile(f)}
                  className="text-red-600 font-medium hover:underline"
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Upload Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-2">
          <div className="bg-white rounded w-full max-w-md p-4">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-semibold text-lg">Upload File</h3>
              <button onClick={() => setModalOpen(false)} className="text-gray-600 hover:text-gray-800">Close</button>
            </div>
            <div className="space-y-2 text-sm">
              <input
                type="text"
                placeholder="File Name (optional)"
                value={fileName}
                onChange={e => setFileName(e.target.value)}
                className="w-full border p-1 rounded text-sm"
              />

              <select
                value={selectedTaskId}
                onChange={e => setSelectedTaskId(e.target.value)}
                className="w-full border p-1 rounded text-sm"
              >
                <option value="">Select Task</option>
                {tasks.map(t => (
                  <option key={t.id} value={t.id}>{t.name || t.title}</option>
                ))}
              </select>

              <input
                type="file"
                onChange={e => setFileObj(e.target.files[0])}
                className="w-full border p-1 rounded text-sm"
              />

              <button
                onClick={uploadFile}
                disabled={uploading}
                className={`w-full px-3 py-1 rounded text-white text-sm ${uploading ? 'bg-gray-400' : 'bg-indigo-600'}`}
              >
                {uploading ? 'Uploading...' : 'Upload'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
