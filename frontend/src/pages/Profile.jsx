import React, { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import CreateProfileModal from "../components/CreateProfileModal"; // New modal component for editing

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [projectsCount, setProjectsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        const user = authData.user;
        if (!user) throw new Error("User not logged in");

        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();
        if (userError) throw userError;

        setProfile(userData);

        const { count: projectCount, error: countError } = await supabase
          .from("projects")
          .select("id", { count: "exact", head: true })
          .eq("owner_id", user.id);
        if (countError) throw countError;

        setProjectsCount(projectCount || 0);
      } catch (err) {
        console.error(err);
        toast.error(err.message || "Failed to load profile");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleDeleteAccount = async () => {
    if (!window.confirm("Are you sure you want to permanently delete your account?")) return;

    setLoading(true);
    try {
      toast.promise(
        fetch("http://localhost:4000/api/delete-account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: profile.id }),
        }).then(async (res) => {
          if (!res.ok) {
            const err = await res.json();
            throw new Error(err.message || "Failed to delete account");
          }
          await supabase.auth.signOut();
          navigate("/");
        }),
        {
          loading: "Deleting account...",
          success: "Account deleted successfully!",
          error: "Failed to delete account",
        }
      );
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Error deleting account");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <p className="text-gray-600 text-center mt-10">Loading profile...</p>;
  if (!profile) return <p className="text-gray-600 text-center mt-10">No profile found.</p>;

  return (
    <div className="relative max-w-lg mx-auto mt-10 bg-white shadow-xl rounded-2xl p-6 border border-gray-200">
      
      {/* Small Dashboard Button in corner */}
      <button
        onClick={() => navigate("/")}
        className="absolute top-4 right-4 bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded-full text-xs shadow-md"
        title="Go to Dashboard"
      >
        Dashboard
      </button>

      {/* Profile Picture */}
      <div className="flex justify-center mb-4">
        <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-gray-300 shadow-md">
          <img
            src={profile.profile_image_url || "/default-avatar.png"}
            alt="Profile"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Profile Info */}
      <h2 className="text-2xl font-bold text-center mb-2">{profile.full_name || "-"}</h2>
      <p className="text-gray-500 text-center mb-4">{profile.email}</p>

      <div className="flex justify-around bg-gray-50 rounded-lg py-3 mb-4 shadow-inner">
        <div className="flex flex-col items-center">
          <span className="text-gray-400 text-sm">Projects</span>
          <span className="font-semibold text-lg">{projectsCount}</span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-between gap-3">
        <button
          onClick={() => setEditModalOpen(true)}
          className="flex-1 bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-600 hover:to-indigo-600 text-white py-2 rounded-xl shadow-md transition"
        >
          Edit Profile
        </button>
        <button
          onClick={handleDeleteAccount}
          className="flex-1 bg-red-500 hover:bg-red-600 text-white py-2 rounded-xl shadow-md transition"
          disabled={loading}
        >
          Delete Account
        </button>
      </div>

      {/* Edit Profile Modal */}
      {editModalOpen && (
        <CreateProfileModal
          isOpen={editModalOpen}
          onClose={() => setEditModalOpen(false)}
          profile={profile}
          onUpdated={(updatedProfile) => setProfile(updatedProfile)}
        />
      )}
    </div>
  );
}
