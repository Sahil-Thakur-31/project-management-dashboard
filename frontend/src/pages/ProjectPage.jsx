import React, { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { useParams, useNavigate } from "react-router-dom";
import TaskList from "../components/TaskList";
import ChatBox from "../components/ChatBox";
import FileManager from "../components/FileManager";
import MembersModal from "../components/MembersModal";
import ActivityFeed from "../components/ActivityFeed";

export default function ProjectPage({ session }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeSidebar, setActiveSidebar] = useState("chat"); // chat/files/members
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const user = session?.user;

  useEffect(() => {
    fetchProject();
    fetchMembers();
    fetchTasks();
    fetchMessages();

    const tasksSub = supabase
      .channel(`public:tasks:project=${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks", filter: `project_id=eq.${id}` },
        fetchTasks
      )
      .subscribe();

    const messagesSub = supabase
      .channel(`public:messages:project=${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages", filter: `project_id=eq.${id}` },
        fetchMessages
      )
      .subscribe();

    return () => {
      supabase.removeChannel(tasksSub);
      supabase.removeChannel(messagesSub);
    };
  }, [id]);

  async function fetchProject() {
    const { data } = await supabase.from("projects").select("*").eq("id", id).single();
    setProject(data);
  }

  async function fetchMembers() {
    const { data, error } = await supabase
      .from("project_members")
      .select("user_id, user:users(id, full_name)")
      .eq("project_id", id);

    if (error) {
      console.error("Error fetching members:", error);
      setMembers([]);
      return;
    }

    const mappedMembers = data.map((m) => ({
      id: m.user_id,
      name: m.user?.full_name || "Unknown",
    }));

    setMembers(mappedMembers);
  }

  async function fetchTasks() {
    const { data } = await supabase
      .from("tasks")
      .select("*")
      .eq("project_id", id)
      .order("created_at", { ascending: false });
    setTasks(data || []);
  }

  async function fetchMessages() {
    const { data } = await supabase
      .from("messages")
      .select("*, sender:users(id, full_name)")
      .eq("project_id", id)
      .order("created_at", { ascending: true });
    setMessages(data || []);
  }

  if (!project) return <div className="p-4">Loading...</div>;

  const daysLeft = project.deadline
    ? Math.ceil((new Date(project.deadline) - new Date()) / (1000 * 60 * 60 * 24))
    : null;
  const isOwner = user?.id === project.owner_id;

  const completedTasks = tasks.filter((t) => t.status === "completed").length;
  const totalTasks = tasks.length;
  const progressPercent = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <div className="flex flex-col bg-gray-50">
      {/* === Top Project Header === */}
      <header className="flex items-center justify-between bg-white border-b border-gray-200 px-4 py-3">
        <div className="flex items-start gap-4 flex-1">
          {project.image_url && (
            <img src={project.image_url} alt="Project" className="w-14 h-14 rounded-full object-cover" />
          )}
          <div className="flex-1 flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-gray-800">{project.name}</h1>
              {project.description && <span className="text-gray-600">{project.description}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-sm">
              <span
                className={`px-2 py-1 rounded ${
                  project.status === "completed" ? "bg-green-200 text-green-800" : "bg-gray-200 text-gray-800"
                }`}
              >
                {project.status}
              </span>
              {project.priority && (
                <span className="px-2 py-1 bg-red-200 text-red-800 rounded">{project.priority} Priority</span>
              )}
              {daysLeft !== null && (
                <span
                  className={`px-2 py-1 rounded ${
                    daysLeft < 0 ? "bg-red-300 text-red-800" : "bg-blue-200 text-blue-800"
                  }`}
                >
                  {daysLeft < 0 ? `Overdue by ${Math.abs(daysLeft)} day(s)` : `${daysLeft} day(s) left`}
                </span>
              )}
              {project.tags?.map((tag, i) => (
                <span key={i} className="px-2 py-1 bg-green-200 text-green-800 rounded">
                  {tag}
                </span>
              ))}
              {isOwner && project.invite_code && (
                <span className="px-2 py-1 bg-yellow-200 text-yellow-800 rounded">Invite: {project.invite_code}</span>
              )}
            </div>
            {totalTasks > 0 && (
              <div className="mt-2 w-full max-w-xl">
                <div className="flex justify-between text-sm text-gray-600 mb-1">
                  <span>
                    {completedTasks} of {totalTasks} tasks completed
                  </span>
                  <span>{progressPercent}%</span>
                </div>
                <div className="w-full bg-gray-200 h-3 rounded-full">
                  <div className="bg-blue-600 h-3 rounded-full transition-all" style={{ width: `${progressPercent}%` }} />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Dashboard + Activity Buttons */}
        <div className="flex flex-col gap-2">
          <button
            onClick={() => navigate("/")}
            className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
          >
            ← Dashboard
          </button>
          <button
            onClick={() => setActivityModalOpen(true)}
            className="px-3 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition"
          >
            Show Activity
          </button>
        </div>
      </header>

      {/* === Main Content === */}
      <div className="flex flex-1 overflow-hidden px-4 py-2 gap-4">
        {/* Left/Main Section */}
        <main className="flex-1 overflow-y-auto space-y-6 ">
          <TaskList tasks={tasks} projectId={id} currentUser={user} refreshTasks={fetchTasks} members={members} isOwner={isOwner} />
        </main>

        {/* Sidebar */}
        <aside className="w-96 max-h-[65vh] min-h-[65vh] bg-white border-l border-gray-200 flex flex-col overflow-hidden rounded-lg shadow">
          <div className="flex border-b">
            <button
              className={`flex-1 py-2 text-center ${activeSidebar === "chat" ? "bg-gray-100" : ""}`}
              onClick={() => setActiveSidebar("chat")}
            >
              Chat
            </button>
            <button
              className={`flex-1 py-2 text-center ${activeSidebar === "files" ? "bg-gray-100" : ""}`}
              onClick={() => setActiveSidebar("files")}
            >
              Files
            </button>
            <button
              className={`flex-1 py-2 text-center ${activeSidebar === "members" ? "bg-gray-100" : ""}`}
              onClick={() => setActiveSidebar("members")}
            >
              Members
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {activeSidebar === "chat" && <ChatBox messages={messages} projectId={id} currentUser={user} />}
            {activeSidebar === "files" && <FileManager projectId={id} currentUser={user} />}
            {activeSidebar === "members" && <MembersModal projectId={id} currentUser={user} ownerId={project.owner_id} />}
          </div>
        </aside>
      </div>

      {/* Activity Modal */}
      {activityModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded w-full max-w-2xl p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-lg">Project Activity</h3>
              <button
                onClick={() => setActivityModalOpen(false)}
                className="text-gray-600 hover:text-gray-800"
              >
                Close
              </button>
            </div>
            <ActivityFeed projectId={id} />
          </div>
        </div>
      )}
    </div>
  );
}
