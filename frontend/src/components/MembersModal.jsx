import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export default function MembersList({ projectId }) {
  const [members, setMembers] = useState([]);
  const [currentUserId, setCurrentUserId] = useState(null);

  useEffect(() => {
    fetchCurrentUser();
    fetchMembers();
  }, [projectId]);

  async function fetchCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) setCurrentUserId(user.id);
  }

  async function fetchMembers() {
    try {
      const { data: memberData, error: memberError } = await supabase
        .from('project_members')
        .select(`
          role,
          user:users(
            id,
            full_name,
            email,
            profile_image_url
          )
        `)
        .eq('project_id', projectId);

      if (memberError) throw memberError;

      const users = memberData.map(m => ({
        id: m.user.id,
        name: m.user.full_name || 'Unknown',
        email: m.user.email || '',
        role: m.role || 'member',
        profile_image_url: m.user.profile_image_url || null
      }));

      const userIds = users.map(u => u.id);
      const { data: tasksData } = await supabase
        .from('tasks')
        .select('assignee_id, status')
        .eq('project_id', projectId);

      const taskMap = {};
      userIds.forEach(id => taskMap[id] = { total: 0, completed: 0 });
      tasksData?.forEach(t => {
        if (taskMap[t.assignee_id]) {
          taskMap[t.assignee_id].total += 1;
          if (t.status === 'completed') taskMap[t.assignee_id].completed += 1;
        }
      });

      const finalMembers = users.map(u => ({
        ...u,
        totalTasks: taskMap[u.id].total,
        completedTasks: taskMap[u.id].completed
      }));

      setMembers(finalMembers);
    } catch (err) {
      console.error('Error fetching members:', err);
      setMembers([]);
    }
  }

  async function removeMember(memberId) {
    if (!window.confirm('Are you sure you want to remove this member?')) return;

    try {
      const { error } = await supabase
        .from('project_members')
        .delete()
        .eq('project_id', projectId)
        .eq('user_id', memberId);

      if (error) throw error;

      setMembers(prev => prev.filter(m => m.id !== memberId));
    } catch (err) {
      console.error('Error removing member:', err);
      alert('Failed to remove member.');
    }
  }

  const isLeader = members.find(m => m.id === currentUserId)?.role === 'leader';

  return (
    <div className="bg-white rounded-lg shadow w-full p-3">
      <h3 className="font-semibold text-lg mb-3">Project Members</h3>
      <div className="flex flex-col gap-2 max-h-[60vh] overflow-y-auto">
        {members.length === 0 && <div className="text-gray-500 text-sm">No members found.</div>}

        {members.map(m => (
          <div
            key={m.id}
            className="flex items-center justify-between p-2 border rounded-md hover:shadow transition w-full bg-gray-50"
          >
            {/* Left: Profile + Info */}
            <div className="flex items-center gap-2">
              {m.profile_image_url ? (
                <img src={m.profile_image_url} alt={m.name} className="w-8 h-8 rounded-full object-cover" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 font-medium text-sm">
                  {m.name?.charAt(0).toUpperCase() || '?'}
                </div>
              )}
              <div className="flex flex-col">
                <span className="font-medium text-gray-800 text-sm">
                  {m.name} <span className="text-xs text-gray-500">({m.email})</span>
                </span>
                <span className="text-xs text-gray-500">Role: {m.role}</span>
              </div>
            </div>

            {/* Right: Task count and Remove button stacked vertically */}
            <div className="flex flex-col items-end gap-1">
              <span className="text-xs text-gray-500">
                {m.completedTasks}/{m.totalTasks} tasks
              </span>
              {isLeader && m.role !== 'leader' && (
                <button
                  onClick={() => removeMember(m.id)}
                  className="px-2 py-1 text-xs text-white bg-red-600 rounded hover:bg-red-700 transition"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
