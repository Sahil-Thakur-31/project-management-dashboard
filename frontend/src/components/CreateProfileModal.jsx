import React, { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";
import toast from "react-hot-toast";

export default function CreateProfileModal({ isOpen, onClose, profile, onUpdated }) {
  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(profile?.profile_image_url || "");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name || "");
    setPreviewUrl(profile?.profile_image_url || "");
    setFile(null);
  }, [profile]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    setFile(selectedFile);
    setPreviewUrl(selectedFile ? URL.createObjectURL(selectedFile) : profile?.profile_image_url);
  };

  const uploadFile = async () => {
    if (!file) return profile?.profile_image_url || null;

    // Delete old image if exists
    if (profile?.profile_image_url) {
      try {
        const oldFileName = profile.profile_image_url.split("/").pop();
        await supabase.storage.from("profile_image").remove([oldFileName]);
      } catch (err) {
        console.warn("Failed to delete old profile image:", err.message);
      }
    }

    // Upload new image
    const fileName = `${Date.now()}_${file.name}`;
    const { error } = await supabase.storage
      .from("profile_image") 
      .upload(fileName, file, { upsert: true });

    if (error) {
      toast.error("Image upload failed");
      throw error;
    }

    const { data: publicData } = supabase.storage.from("profile_image").getPublicUrl(fileName);
    return publicData.publicUrl;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName) return toast.error("Full name is required");

    setLoading(true);
    try {
      const image_url = await uploadFile();

      // Update users table only
      const { data: userData, error: userError } = await supabase
        .from("users")
        .update({ full_name: fullName, profile_image_url: image_url })
        .eq("id", profile.id)
        .select()
        .maybeSingle();

      if (userError) throw userError;

      toast.success("Profile updated successfully!");
      onUpdated && onUpdated(userData);
      onClose();
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
      <div className="bg-white p-6 rounded-lg shadow-xl w-96 max-h-[90vh] overflow-auto animate-fade-in">
        <h2 className="text-xl font-bold mb-4">Edit Profile</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            className="w-full border rounded px-3 py-2 focus:ring-2 focus:ring-blue-300"
          />

          {/* Profile Image */}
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

          <div className="flex justify-end gap-2 mt-4">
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
              {loading ? "Updating..." : "Update"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
