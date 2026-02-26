import React, { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

export default function ActivityFeed({ projectId }) {
  const [activities, setActivities] = useState([]);

  useEffect(() => {
    fetchActivities();

    const sub = supabase
      .channel(`activities:project=${projectId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "activities",
          filter: `project_id=eq.${projectId}`,
        },
        fetchActivities
      )
      .subscribe();

    return () => supabase.removeChannel(sub);
  }, [projectId]);

  async function fetchActivities() {
    try {
      const { data, error } = await supabase
        .from("activities")
        .select(`
          *,
          user:users!activities_user_id_fkey(id, full_name, profile_image_url),
          target_user:users!activities_target_user_id_fkey(id, full_name, profile_image_url)
        `)
        .eq("project_id", projectId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setActivities(data || []);
    } catch (err) {
      console.error("Error fetching activities:", err);
      setActivities([]);
    }
  }

  function formatTime(timestamp) {
    return timestamp ? new Date(timestamp).toLocaleString() : "";
  }

  function renderMessage(a) {
    const userName = a.user?.full_name || "Someone";
    const targetName = a.target_user?.full_name || "Someone";
    const taskName = a.task_name || "Task";
    const resumeName = a.resume_name || "File";

    switch (a.type) {
      case "task_created":
        return (
          <>
            {userName} created task "{taskName}" and assigned to {targetName}
          </>
        );
      case "task_completed":
        return (
          <>
            {userName} completed task "{taskName}"
          </>
        );
      case "user_joined":
        return <>{userName} joined the project</>;
      case "resume_uploaded":
        return (
          <>
            {userName} uploaded resume "{resumeName}"
          </>
        );
      case "project_updated":
        return <>{userName} updated the project</>;
      default:
        return a.content || "Activity occurred";
    }
  }

  return (
    <div className="space-y-4 max-h-[70vh] overflow-y-auto">
      {activities.length === 0 ? (
        <div className="text-gray-500 text-sm">No activity yet</div>
      ) : (
        activities.map((a) => (
          <div key={a.id} className="flex gap-3 items-start">
            {a.user?.profile_image_url ? (
              <img
                src={a.user.profile_image_url}
                alt={a.user.full_name}
                className="w-10 h-10 rounded-full object-cover"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 text-lg">
                {a.user?.full_name?.charAt(0).toUpperCase() || "?"}
              </div>
            )}
            <div className="flex-1">
              <div className="text-sm text-gray-700">{renderMessage(a)}</div>
              <div className="text-xs text-gray-400">{formatTime(a.created_at)}</div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
