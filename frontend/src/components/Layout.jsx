import React, { useState, useEffect, useCallback } from "react";
import { supabase } from "../supabaseClient";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import CreateProjectModal from "./CreateProjectModal";
import { Toaster, toast } from "react-hot-toast";
import JoinProjectModal from "./JoinProjectModal"; // NEW COMPONENT

export default function Layout({ session, projectRefreshRef }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [userId, setUserId] = useState(null);

  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    completed: 0,
    upcoming: 0,
    highPriority: 0,
    overdue: 0,
  });

const fetchStats = useCallback(async (uid) => {
  try {
    // get projects where user is owner or member
    const { data, error } = await supabase
      .from("project_members")
      .select(`
        project:projects(id, start_date, deadline, priority, status)
      `)
      .eq("user_id", uid);

    if (error) throw error;

    const today = new Date();
    const projects = data.map(p => p.project);

    const total = projects.length;
    const completed = projects.filter(p => p.status === "completed").length;
    const upcoming = projects.filter(
      p => p.status !== "completed" && new Date(p.start_date) > today
    ).length;
    const active = projects.filter(
      p => p.status !== "completed" && new Date(p.start_date) <= today
    ).length;
    const overdue = projects.filter(
      p => p.status !== "completed" && p.status !== "upcoming" && new Date(p.deadline) < today
    ).length;
    const highPriority = projects.filter(
      p => p.status !== "completed" && p.status !== "upcoming" && p.priority === "High"
    ).length;

    setStats({ total, active, completed, upcoming, highPriority, overdue });
  } catch (err) {
    console.error("Error fetching stats:", err.message);
  }
}, []);

  useEffect(() => {
    if (session?.user?.id) {
      setUserId(session.user.id);
      fetchStats(session.user.id);

      if (projectRefreshRef) {
        projectRefreshRef.current = () => fetchStats(session.user.id);
      }
    }
  }, [session, fetchStats, projectRefreshRef]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const isDashboard = location.pathname === "/";

  const handleProjectCreated = () => {
    toast.success("Project created successfully!");
    if (projectRefreshRef?.current) projectRefreshRef.current();
  };

  return (
    <div className="h-screen flex flex-col">
      {/* Navbar */}
      <nav className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-2 flex justify-between items-center shadow-md">
        <div
          className="text-lg font-bold cursor-pointer hover:opacity-90 transition"
          onClick={() => navigate("/")}
        >
          CollabSphere
        </div>

        <div className="flex items-center gap-4">
          {isDashboard && (
            <>
              <button
                onClick={() => setCreateModalOpen(true)}
                className="bg-white text-blue-600 px-4 py-1 rounded shadow hover:bg-gray-100 transition"
              >
                + Create Project
              </button>
              <button
                onClick={() => setJoinModalOpen(true)}
                className="bg-white text-blue-600 px-4 py-1 rounded shadow hover:bg-gray-100 transition"
              >
                🔑 Join Project
              </button>
            </>
          )}

          {/* Profile */}
          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="rounded-full w-8 h-8 bg-gray-200 text-black flex items-center justify-center hover:bg-gray-300 transition"
            >
              👤
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-2 w-40 bg-white text-black rounded shadow-lg z-50">
                <button
                  className="block px-4 py-2 hover:bg-gray-100 w-full text-left transition"
                  onClick={() => {
                    navigate("/profile");
                    setMenuOpen(false);
                  }}
                >
                  Profile
                </button>
                <button
                  onClick={handleSignOut}
                  className="block w-full text-left px-4 py-2 hover:bg-gray-100 transition"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Page Content */}
      <main className="flex-1 p-6 bg-gray-50 overflow-auto">
        <Outlet />
      </main>

      {/* Stats Footer */}
      {isDashboard && (
        <footer className="bg-white border-t py-3 px-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 shadow-inner rounded-t-lg text-sm text-gray-700">
          <div className="flex items-center gap-2">
            <span className="text-gray-400">Total:</span>
            <span className="font-semibold">{stats.total}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-400">Active:</span>
            <span className="font-semibold">{stats.active}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-400">Completed:</span>
            <span className="font-semibold">{stats.completed}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-400">Upcoming:</span>
            <span className="font-semibold">{stats.upcoming}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-400">High Priority:</span>
            <span className="font-semibold">{stats.highPriority}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-400">Overdue:</span>
            <span className="font-semibold text-red-600">{stats.overdue}</span>
          </div>
        </footer>
      )}

      {/* Global Toaster */}
      <Toaster position="bottom-right" reverseOrder={false} />

      {/* Create Project Modal */}
      <CreateProjectModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        userId={userId}
        onCreated={() => {
          handleProjectCreated();
          if (projectRefreshRef?.current) projectRefreshRef.current();
        }}
      />

      {/* Join Project Modal */}
      <JoinProjectModal
        isOpen={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
        userId={userId}
        onJoined={() => {
          toast.success("Joined project successfully!");
          if (projectRefreshRef?.current) projectRefreshRef.current();
        }}
      />
    </div>
  );
}
