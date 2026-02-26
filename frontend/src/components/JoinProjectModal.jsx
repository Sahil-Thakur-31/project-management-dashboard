import React, { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";

export default function JoinProjectModal({ isOpen, onClose, userId, onJoined }) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleJoin = async () => {
    if (!code.trim()) {
      toast.error("Please enter a project code");
      return;
    }
    setLoading(true);
    try {
      const res = await axios.post("http://localhost:4000/api/projects/join", {
        invite_code: code,
        user_id: userId,
      });
      if (res.data?.project) {
        toast.success(`Joined ${res.data.project.name}`);
        onJoined?.();
        onClose();
      } else {
        toast.error(res.data.error || "Failed to join project");
      }
    } catch (err) {
      console.error("Join error:", err);
      toast.error(err.response?.data?.error || "Error joining project");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-40 z-50">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-md p-6">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Join a Project</h2>
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Enter project code"
          className="w-full border rounded px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300 transition"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            onClick={handleJoin}
            className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 transition disabled:opacity-50"
            disabled={loading}
          >
            {loading ? "Joining..." : "Join"}
          </button>
        </div>
      </div>
    </div>
  );
}
