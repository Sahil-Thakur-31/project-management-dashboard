import React, { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { supabase } from "../supabaseClient";
import FolderSelector from "./FolderSelector";

export default function CreateProjectModal({
  isOpen,
  onClose,
  userId,
  onCreated,
  existingProject = null,
  onRefresh
}) {
  const isEdit = !!existingProject;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [startDate, setStartDate] = useState("");
  const [deadline, setDeadline] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [tags, setTags] = useState("");
  const [loading, setLoading] = useState(false);

  const [folders, setFolders] = useState([]);
  const [folderIds, setFolderIds] = useState([]);

  // Prefill form if editing
  useEffect(() => {
    if (existingProject) {
      setName(existingProject.name || "");
      setDescription(existingProject.description || "");
      setPreviewUrl(existingProject.image_url || "");
      setStartDate(existingProject.start_date?.split("T")[0] || "");
      setDeadline(existingProject.deadline?.split("T")[0] || "");
      setPriority(existingProject.priority || "Medium");
      setTags((existingProject.tags || []).join(","));
      setFolderIds((existingProject.folders || []).map(f => f?.id.toString()).filter(Boolean));
    }
  }, [existingProject]);

  // Fetch folders
  useEffect(() => {
    if (!userId) return;
    supabase
      .from("folders")
      .select("*")
      .eq("user_id", userId)
      .then(({ data, error }) => {
        if (error) console.error(error);
        else setFolders(data || []);
      });
  }, [userId]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    setFile(selectedFile);
    setPreviewUrl(selectedFile ? URL.createObjectURL(selectedFile) : existingProject?.image_url || "");
  };

  const uploadFile = async () => {
    if (!file) return existingProject?.image_url || null;

    const fileName = `${Date.now()}_${file.name}`;
    const { error } = await supabase.storage
      .from("project-images")
      .upload(fileName, file, { cacheControl: "3600", upsert: true });

    if (error) {
      toast.error("File upload failed");
      return existingProject?.image_url || null;
    }

    const { data: publicData } = supabase.storage
      .from("project-images")
      .getPublicUrl(fileName);

    return publicData.publicUrl;
  };

  const determineStatus = () => {
    if (existingProject?.status === "completed") return "completed";
    const today = new Date();
    const sDate = new Date(startDate);
    return sDate > today ? "upcoming" : "ongoing";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name) return toast.error("Project name is required");

    setLoading(true);
    try {
      const image_url = await uploadFile();
      const status = determineStatus();

      const body = {
        name,
        description,
        start_date: startDate,
        deadline,
        priority,
        tags: tags.split(",").map(t => t.trim()).filter(Boolean),
        owner_id: userId,
        folder_ids: folderIds,
        image_url,
        status,
      };

      const url = isEdit
        ? `${import.meta.env.VITE_BACKEND_URL}/api/projects/update/${existingProject.id}`
        : `${import.meta.env.VITE_BACKEND_URL}/api/projects/create`;
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (res.ok) {
        toast.success(
          isEdit
            ? `Project "${data.project.name}" updated successfully!`
            : `Project "${data.project.name}" created successfully!`
        );
        onCreated && onCreated();
        onRefresh && onRefresh();
        onClose();
      } else toast.error(data.error || "Failed to save project");
    } catch (err) {
      console.error(err);
      toast.error("Error saving project");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
      <div className="bg-white p-6 rounded-lg shadow-lg w-96 max-h-[90vh] overflow-auto animate-fade-in">
        <h2 className="text-xl font-bold mb-4">{isEdit ? "Edit Project" : "Create Project"}</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            placeholder="Project Name"
            value={name}
            onChange={e => setName(e.target.value)}
            required
            className="w-full border rounded px-3 py-2 focus:ring-2 focus:ring-blue-300"
          />
          <textarea
            placeholder="Description"
            value={description}
            onChange={e => setDescription(e.target.value)}
            className="w-full border rounded px-3 py-2 focus:ring-2 focus:ring-blue-300"
          />

          <FolderSelector
            folders={folders}
            selectedFolderIds={folderIds}
            onChange={setFolderIds}
          />

          {/* Image upload as circle */}
          <div className="flex justify-center mt-2">
            <label className="w-24 h-24 rounded-full border-2 border-dashed border-gray-400 flex items-center justify-center cursor-pointer overflow-hidden hover:border-blue-500 transition">
              {previewUrl ? (
                <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <span className="text-gray-400 text-center text-sm">Choose Image</span>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
            </label>
          </div>

          <div className="flex gap-2">
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="w-1/2 border rounded px-3 py-2 focus:ring-2 focus:ring-blue-300"
              required
            />
            <input
              type="date"
              value={deadline}
              onChange={e => setDeadline(e.target.value)}
              className="w-1/2 border rounded px-3 py-2 focus:ring-2 focus:ring-blue-300"
              required
            />
          </div>

          <div className="flex gap-2">
            <select
              value={priority}
              onChange={e => setPriority(e.target.value)}
              className="w-1/2 border rounded px-3 py-2 focus:ring-2 focus:ring-blue-300"
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <input
              type="text"
              placeholder="Tags (comma separated)"
              value={tags}
              onChange={e => setTags(e.target.value)}
              className="w-1/2 border rounded px-3 py-2 focus:ring-2 focus:ring-blue-300"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className={`px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 transition ${
                loading ? "opacity-50 cursor-not-allowed" : ""
              }`}
            >
              {loading ? (isEdit ? "Updating..." : "Creating...") : (isEdit ? "Update" : "Create")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
