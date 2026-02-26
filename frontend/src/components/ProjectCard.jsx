import React, { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

export default function ProjectCard({ project, currentUser, onDeleted, onEdit, onRefresh }) {
  const [loading, setLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const navigate = useNavigate();
  const isOwner = currentUser?.id === project.owner_id;

  // Fetch tasks for this project
  useEffect(() => {
    const fetchTasks = async () => {
      try {
        const { data, error } = await supabase
          .from("tasks")
          .select("id, status")
          .eq("project_id", project.id);

        if (error) throw error;

        setTasks(data);

        const total = data.length;
        const completed = data.filter((t) => t.status === "completed").length;
        setProgress({ completed, total });
      } catch (err) {
        console.error("Error fetching tasks:", err);
        toast.error("Could not load tasks");
      }
    };

    fetchTasks();
  }, [project.id]);

  // Calculate days remaining
  const calculateDaysRemaining = () => {
    if (project.status === "completed") return null;

    const today = new Date();
    const start = project.start_date ? new Date(project.start_date) : null;
    const end = project.deadline ? new Date(project.deadline) : null;

    if (start && start > today) {
      return Math.ceil((start - today) / (1000 * 60 * 60 * 24));
    }

    if (end) {
      return Math.ceil((end - today) / (1000 * 60 * 60 * 24));
    }

    return null;
  };

  const getBadgeProps = () => {
    const daysRemaining = calculateDaysRemaining();
    if (daysRemaining === null) return { text: "", gradient: "" };

    let text = "";
    let gradient = "bg-gradient-to-r from-green-400 to-blue-500";

    const today = new Date();
    const start = project.start_date ? new Date(project.start_date) : null;
    const end = project.deadline ? new Date(project.deadline) : null;

    if (start && start > today) {
      text = daysRemaining === 0 ? "Starts today" : `Starts in ${daysRemaining} days`;
      gradient = "bg-gradient-to-r from-purple-400 to-pink-500";
    } else if (end) {
      text =
        daysRemaining < 0
          ? `${Math.abs(daysRemaining)} days past`
          : daysRemaining === 0
          ? "Today"
          : `${daysRemaining} days left`;

      if (daysRemaining === 0) gradient = "bg-gradient-to-r from-orange-400 to-red-500";
      else if (daysRemaining < 0) gradient = "bg-gradient-to-r from-red-500 to-pink-500";
      else if (daysRemaining <= 5) gradient = "bg-gradient-to-r from-yellow-400 to-orange-400";
      else gradient = "bg-gradient-to-r from-green-400 to-blue-500";
    }

    return { text, gradient };
  };

  const daysRemaining = calculateDaysRemaining();
  const { text: badgeText, gradient: badgeGradient } = getBadgeProps();

  const markCompleted = async () => {
    toast.promise(
      new Promise(async (resolve, reject) => {
        if (!window.confirm(`Mark "${project.name}" as completed?`)) {
          reject("Cancelled");
          return;
        }
        setStatusLoading(true);
        try {
          const { error } = await supabase
            .from("projects")
            .update({ status: "completed" })
            .eq("id", project.id);
          if (error) throw error;

          if (onRefresh) onRefresh();
          resolve("Project marked completed!");
        } catch (err) {
          console.error(err);
          reject("Could not mark completed");
        } finally {
          setStatusLoading(false);
        }
      }),
      { loading: "Updating...", success: (msg) => msg, error: (err) => err }
    );
  };

  const resumeProject = async () => {
    toast.promise(
      new Promise(async (resolve, reject) => {
        if (!window.confirm(`Resume "${project.name}"?`)) {
          reject("Cancelled");
          return;
        }
        setStatusLoading(true);
        try {
          const { error } = await supabase
            .from("projects")
            .update({ status: "ongoing" })
            .eq("id", project.id);
          if (error) throw error;

          if (onRefresh) onRefresh();
          resolve("Project resumed!");
        } catch (err) {
          console.error(err);
          reject("Could not resume project");
        } finally {
          setStatusLoading(false);
        }
      }),
      { loading: "Updating...", success: (msg) => msg, error: (err) => err }
    );
  };

  const handleDelete = async () => {
    if (!isOwner) return;
    toast.promise(
      new Promise(async (resolve, reject) => {
        if (!window.confirm(`Delete project "${project.name}"?`)) {
          reject("Cancelled");
          return;
        }
        setLoading(true);
        try {
          await supabase.from("tasks").delete().eq("project_id", project.id);
          await supabase.from("project_members").delete().eq("project_id", project.id);
          await supabase.from("files").delete().eq("project_id", project.id);
          await supabase.from("messages").delete().eq("project_id", project.id);
          await supabase.from("activities").delete().eq("project_id", project.id);
          const { error } = await supabase.from("projects").delete().eq("id", project.id);
          if (error) throw error;

          if (onDeleted) onDeleted(project.id);
          if (onRefresh) onRefresh();
          resolve("Deleted successfully!");
        } catch (err) {
          console.error(err);
          reject("Error deleting project");
        } finally {
          setLoading(false);
        }
      }),
      { loading: "Deleting...", success: (msg) => msg, error: (err) => err }
    );
  };

  // Text colors
  const textPrimary = project.image_url ? "text-white" : "text-gray-900";
  const textSecondary = project.image_url ? "text-gray-200" : "text-gray-600";
  const textMuted = project.image_url ? "text-gray-100" : "text-gray-700";

  const { completed, total } = progress;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <motion.div
      className="relative w-90 h-60 cursor-pointer flex flex-col justify-between overflow-visible m-3"
      onClick={() => navigate(`/project/${project.id}`)}
      whileHover={{ scale: 1.03 }}
      transition={{ type: "spring", stiffness: 200, damping: 20 }}
    >
      <div
        className="border rounded-2xl shadow-md flex flex-col justify-between h-full overflow-hidden"
        style={{
          backgroundImage: project.image_url
            ? `linear-gradient(to bottom, rgba(0,0,0,0.3), rgba(0,0,0,0.75)), url(${project.image_url})`
            : "linear-gradient(to bottom, #f9fafb, #e5e7eb)",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="p-4 flex flex-col justify-between h-full pb-16">
        {/* Project Info */}
        <div className="relative">
          <h3 className={`text-lg font-semibold truncate ${textPrimary}`}>
            {project.name}
          </h3>
          <p className={`text-sm truncate ${textSecondary}`}>
            {project.description || "No description"}
          </p>

          {/* Priority + Status in top-right */}
          <div className="absolute top-0 right-0 flex flex-col items-end space-y-1">
            <span className="text-xs font-medium px-2 py-0.5 rounded bg-indigo-500 text-white shadow">
              Priority: {project.priority || "Medium"}
            </span>
            <span className="text-xs font-medium px-2 py-0.5 rounded bg-gray-700 text-white shadow">
              Status: {project.status || "Not set"}
            </span>
          </div>

          {/* Tags */}
          {project.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {project.tags.map((tag, i) => (
                <span
                  key={i}
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    project.image_url
                      ? "bg-gray-300 text-gray-800"
                      : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Folders */}
          {project.folders?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {project.folders.map((folder) => (
                <span
                  key={folder.id}
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    project.image_url
                      ? "bg-blue-300 text-blue-800"
                      : "bg-blue-200 text-blue-700"
                  }`}
                >
                  {folder.name}
                </span>
              ))}
            </div>
          )}

          {/* Mini Progress Bar */}
          {total > 0 && (
            <div className="mt-2">
              <div className="w-full bg-gray-300 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all ${
                    percent < 50
                      ? "bg-red-500"
                      : percent < 80
                      ? "bg-yellow-500"
                      : "bg-green-600"
                  }`}
                  style={{ width: `${percent}%` }}
                ></div>
              </div>
              <p className={`text-xs mt-1 ${textMuted}`}>
                {completed}/{total} tasks
              </p>
            </div>
          )}
        </div>

          {/* Bottom Section: Actions + Badge */}
          <div className="flex justify-between items-center mt-4 absolute bottom-4 left-4 right-4">
            {/* Action Buttons */}
            {isOwner && (
              <div className="flex gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit && onEdit(project);
                  }}
                  className="px-2 py-1 text-sm bg-purple-500 text-white rounded shadow hover:bg-purple-600 transition"
                >
                  Edit
                </button>
                {project.status !== "completed" && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      markCompleted();
                    }}
                    disabled={statusLoading}
                    className="px-2 py-1 text-xs bg-green-600 text-white rounded shadow hover:bg-green-700 transition"
                  >
                    {statusLoading ? "Updating..." : "Complete"}
                  </button>
                )}
                {project.status === "completed" && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      resumeProject();
                    }}
                    disabled={statusLoading}
                    className="px-2 py-1 text-xs bg-yellow-600 text-white rounded shadow hover:bg-yellow-700 transition"
                  >
                    {statusLoading ? "Updating..." : "Resume"}
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete();
                  }}
                  disabled={loading}
                  className="px-2 py-1 text-xs bg-red-600 text-white rounded shadow hover:bg-red-700 transition"
                >
                  {loading ? "Deleting..." : "Delete"}
                </button>
              </div>
            )}

            {/* Days Remaining Badge */}
            {daysRemaining !== null && project.status !== "completed" && (
              <motion.div
                className={`absolute right-0 bottom-1 px-3 py-1 text-xs font-medium text-white rounded-xl shadow-lg ${badgeGradient}`}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: [1, 1.05, 1] }}
              >
                {badgeText}
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
