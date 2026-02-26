import React, { useEffect, useState, useRef } from "react";
import { supabase } from "../supabaseClient";
import ProjectCard from "../components/ProjectCard";
import CreateProjectModal from "../components/CreateProjectModal";
import { motion, AnimatePresence } from "framer-motion";

export default function Dashboard({ session, refreshRef }) {
  const user = session?.user;
  const [projects, setProjects] = useState([]);
  const [tab, setTab] = useState("ongoing");
  const [search, setSearch] = useState("");
  const [folders, setFolders] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [editProject, setEditProject] = useState(null);
  const [sortBy, setSortBy] = useState("deadline");
  const [selectedTags, setSelectedTags] = useState([]);
  const [tagsDropdownOpen, setTagsDropdownOpen] = useState(false);

  const tagsDropdownRef = useRef(null);

  useEffect(() => {
    if (refreshRef) refreshRef.current = fetchProjects;
  }, [refreshRef]);

  useEffect(() => {
    if (user) {
      fetchProjects();
      fetchFolders();
    }
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (tagsDropdownRef.current && !tagsDropdownRef.current.contains(e.target)) {
        setTagsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function fetchFolders() {
    if (!user) return;
    const { data, error } = await supabase.from("folders").select("*").eq("user_id", user.id);
    if (!error) setFolders(data || []);
  }

  const fetchProjects = async () => {
    if (!user) return;
    
    // fetch all projects where user is owner or member
    const { data, error } = await supabase
      .from("project_members")
      .select(`
        project:projects(
          *,
          folders:project_folders!left(folder_id, folder:folders(*))
        ),
        role
      `)
      .eq("user_id", user.id);

    if (!error && data) {
      const projectWithFolders = data.map(p => ({
        ...p.project,
        status: (p.project.status || "ongoing").toLowerCase(),
        folders: (p.project.folders || []).map(f => ({ id: f.folder.id, name: f.folder.name })),
        role: p.role,
      }));
      setProjects(projectWithFolders);
    } else {
      console.error(error);
    }
  };

  const normalizeTags = (tags) => {
    if (!tags) return [];
    if (Array.isArray(tags)) return tags;
    if (typeof tags === "object") return Object.values(tags);
    if (typeof tags === "string") return tags.split(",").map(t => t.trim());
    return [];
  };

  const allTags = Array.from(new Set(projects.flatMap(p => normalizeTags(p.tags))));

const today = new Date();

const filteredProjects = projects
  .filter(p => {
    const start = p.start_date ? new Date(p.start_date) : null;

    // --- Tab filter ---
    switch (tab) {
      case "completed":
        if (p.status !== "completed") return false;
        break;
      case "ongoing":
        if (p.status === "completed") return false;
        if (start && start > today) return false; // started in future -> not ongoing
        break;
      case "upcoming":
        if (p.status === "completed") return false;
        if (!start || start <= today) return false; // already started -> not upcoming
        break;
      default:
        break;
    }

    // --- Search filter ---
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;

    // --- Tags filter ---
    if (selectedTags.length > 0) {
      const projectTags = normalizeTags(p.tags);
      if (!selectedTags.every(tag => projectTags.includes(tag))) return false;
    }

    // --- Folder filter ---
    if (selectedFolder) {
      const folderIds = p.folders?.map(f => f.id) || [];
      if (!folderIds.includes(selectedFolder)) return false;
    }

    return true;
  })
  .sort((a, b) => {
    switch (sortBy) {
      case "deadline":
        return new Date(a.deadline) - new Date(b.deadline);
      case "priority":
        const order = { high: 1, medium: 2, low: 3 };
        return (order[a.priority?.toLowerCase()] || 99) - (order[b.priority?.toLowerCase()] || 99);
      case "name":
        return a.name.localeCompare(b.name);
      case "start_date":
        return new Date(a.start_date) - new Date(b.start_date);
      default:
        return 0;
    }
  });

  const clearFilters = () => {
    setSearch("");
    setSortBy("deadline");
    setSelectedTags([]);
    setSelectedFolder(null);
  };

  return (
    <div className="px-6 max-w-7xl mx-auto flex flex-col h-full">
      {/* Tabs with animation */}
      <div className="relative w-full bg-gray-200 rounded-full mb-4 overflow-hidden">
        <motion.div
          className="absolute top-0 left-0 h-full bg-blue-600 rounded-full"
          animate={{
            x: `${["ongoing", "completed", "upcoming"].indexOf(tab) * 100}%`
          }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          style={{ width: `${100 / 3}%` }}
        />
        <div className="relative flex text-sm font-medium">
          {["ongoing", "completed", "upcoming"].map((t) => (
            <div
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 text-center py-2 cursor-pointer transition-colors duration-300 ${
                tab === t ? "text-white" : "text-gray-700 hover:text-blue-700"
              }`}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </div>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center mb-4">
        <input
          type="text"
          placeholder="Search projects..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 min-w-[200px] p-2 border rounded-lg shadow-sm focus:ring-2 focus:ring-blue-300 transition"
        />

        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value)}
          className="p-2 border rounded-lg shadow-sm focus:ring-2 focus:ring-blue-300 transition"
        >
          <option value="deadline">Deadline</option>
          <option value="priority">Priority</option>
          <option value="name">Name</option>
          <option value="start_date">Start Date</option>
        </select>

        <div className="relative" ref={tagsDropdownRef}>
          <button
            onClick={() => setTagsDropdownOpen(prev => !prev)}
            className="p-2 border rounded-lg shadow-sm flex items-center gap-1 focus:ring-2 focus:ring-blue-300 transition"
          >
            Tags {selectedTags.length > 0 && `(${selectedTags.length})`}
          </button>
          <AnimatePresence>
            {tagsDropdownOpen && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute top-full left-0 mt-1 w-48 bg-white border rounded shadow-lg z-10 p-2 max-h-60 overflow-auto"
              >
                {allTags.length === 0 ? (
                  <p className="text-sm text-gray-500">No tags</p>
                ) : (
                  allTags.map(tag => (
                    <label key={tag} className="flex items-center gap-1 mb-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedTags.includes(tag)}
                        onChange={() =>
                          setSelectedTags(prev =>
                            prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
                          )
                        }
                      />
                      <span className="text-sm">{tag}</span>
                    </label>
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="relative">
          <select
            value={selectedFolder || ""}
            onChange={e => setSelectedFolder(e.target.value || null)}
            className="p-2 border rounded-lg shadow-sm focus:ring-2 focus:ring-blue-300 transition"
          >
            <option value="">Select folder</option>
            {folders.map(f => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          {selectedFolder && (
            <button
              className="ml-2 px-2 py-1 rounded-full bg-red-500 text-white hover:bg-red-600 transition"
              onClick={async () => {
                const folderToDelete = folders.find(f => f.id === selectedFolder);
                if (!folderToDelete) return;
                const confirmDelete = window.confirm(
                  `Are you sure you want to delete folder "${folderToDelete.name}"?`
                );
                if (!confirmDelete) return;
                const { error } = await supabase
                  .from("folders")
                  .delete()
                  .eq("id", folderToDelete.id)
                  .eq("user_id", user.id);
                if (!error) {
                  fetchProjects();
                  fetchFolders();
                  setSelectedFolder(null);
                }
              }}
            >
              🗑
            </button>
          )}
        </div>

        <button
          className="px-3 py-1 rounded-lg text-white bg-green-500 hover:bg-green-600 transition"
          onClick={async () => {
            const name = prompt("Folder name");
            if (name) await supabase.from("folders").insert({ name, user_id: user.id });
            fetchFolders();
          }}
        >
          +📁
        </button>

        <button
          className="px-3 py-1 rounded-lg bg-red-500 text-white hover:bg-red-600 transition"
          onClick={clearFilters}
        >
          Clear Filters
        </button>
      </div>

      {/* Projects Grid */}
      <div className="flex-1 overflow-auto scrollbar-none">
        {filteredProjects.length === 0 ? (
          <p className="text-gray-500 text-center py-10 text-lg">No projects found.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-6">
            {filteredProjects.map((p) => (
              <motion.div
                key={p.id}
                whileHover={{ scale: 1.03 }}
                className="transition-shadow"
              >
                <ProjectCard
                  project={p}
                  currentUser={user}
                  onDeleted={fetchProjects}
                  onUpdated={fetchProjects}
                  onEdit={() => setEditProject(p)}
                  onRefresh={() => {
                    refreshRef?.current && refreshRef.current();
                    fetchProjects();
                  }}
                />
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editProject && (
        <CreateProjectModal
          isOpen={true}
          onClose={() => setEditProject(null)}
          userId={user.id}
          existingProject={editProject}
          onCreated={fetchProjects}
          onRefresh={() => {
            refreshRef?.current && refreshRef.current(); 
            fetchProjects(); 
          }}
        />
      )}
    </div>
  );
}
