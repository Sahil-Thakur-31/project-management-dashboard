import React, { useState, useMemo } from 'react';
import axios from 'axios';

const statusColors = {
  assigned: 'bg-blue-100 text-blue-800',
  analysis: 'bg-yellow-100 text-yellow-800',
  working: 'bg-orange-100 text-orange-800',
  testing: 'bg-purple-100 text-purple-800',
  completed: 'bg-green-100 text-green-800',
};

export default function TaskList({ tasks, projectId, members, currentUser, refreshTasks, isOwner }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', category: '', assignee: '', deadline: '', id: null });
  const [filterCategory, setFilterCategory] = useState('');
  const [showAll, setShowAll] = useState(false); // toggle for "See All"

  const handleChange = e => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const createTask = async () => {
    if (!form.title || !form.assignee) return alert('Title and Assignee are required');
    try {
      const payload = {
        project_id: projectId,
        title: form.title,
        description: form.description || null,
        category: form.category || null,
        assignee_id: form.assignee,
        deadline: form.deadline || null,
        created_by: currentUser?.id || currentUser?.user?.id,
      };
      await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/tasks/create`, payload);
      setForm({ title: '', description: '', category: '', assignee: '', deadline: '', id: null });
      setModalOpen(false);
      refreshTasks();
    } catch (err) {
      console.error('Create task failed:', err);
      alert('Could not create task');
    }
  };

  const editTask = async () => {
    if (!form.id) return alert('No task selected for editing');
    if (!form.title || !form.assignee) return alert('Title and Assignee are required');
    try {
      const payload = {
        title: form.title,
        description: form.description || null,
        category: form.category || null,
        assignee_id: form.assignee,
        deadline: form.deadline || null,
        updated_by: currentUser?.id || currentUser?.user?.id,
      };
      await axios.put(`${import.meta.env.VITE_BACKEND_URL}/api/tasks/${form.id}/edit`, payload);
      setForm({ title: '', description: '', category: '', assignee: '', deadline: '', id: null });
      setModalOpen(false);
      refreshTasks();
    } catch (err) {
      console.error('Edit task failed:', err);
      alert('Could not edit task');
    }
  };

  const handleEditClick = task => {
    setForm({
      id: task.id,
      title: task.title,
      description: task.description || '',
      category: task.category || '',
      assignee: task.assignee_id || '',
      deadline: task.deadline || '',
    });
    setModalOpen(true);
  };

  const updateTaskStatus = async (task, newStatus) => {
    if (task.assignee_id !== (currentUser?.id || currentUser?.user?.id)) return alert('You are not assigned to this task');
    try {
      await axios.put(`${import.meta.env.VITE_BACKEND_URL}/api/tasks/${task.id}`, {
        status: newStatus,
        updated_by: currentUser?.id || currentUser?.user?.id,
      });
      refreshTasks();
    } catch (err) {
      console.error(err);
      alert('Could not update task status');
    }
  };

  const deleteTask = async taskId => {
    if (!isOwner) return alert('Only project owner can delete tasks');
    if (!window.confirm('Delete this task?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_BACKEND_URL}/api/tasks/${taskId}`);
      refreshTasks();
    } catch (err) {
      console.error(err);
      alert('Could not delete task');
    }
  };

  // Filter by category
  const categoryFilteredTasks = useMemo(() => !filterCategory ? tasks : tasks.filter(t => t.category === filterCategory), [tasks, filterCategory]);

  // Show only assigned tasks for non-owners unless "See All" is clicked
  const filteredTasks = useMemo(() => {
    let tasksToShow = isOwner || showAll
      ? categoryFilteredTasks
      : categoryFilteredTasks.filter(t => t.assignee_id === (currentUser?.id || currentUser?.user?.id));

    // Sort by deadline (ascending). Tasks without deadline go to the bottom
    return tasksToShow.sort((a, b) => {
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return a.deadline.localeCompare(b.deadline);
    });
  }, [categoryFilteredTasks, showAll, currentUser, isOwner]);

  const categories = useMemo(() => Array.from(new Set(tasks.map(t => t.category).filter(Boolean))), [tasks]);
  const statusFlow = ['assigned', 'analysis', 'working', 'testing', 'completed'];

  return (
    <div className="bg-white p-4 rounded-lg shadow-md">
      {/* Header + Filter + See All toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
        <h3 className="font-semibold text-lg">Tasks</h3>
        <div className="flex gap-2 items-center w-full sm:w-auto">
          <select
            value={filterCategory}
            onChange={e => setFilterCategory(e.target.value)}
            className="border p-1 rounded text-sm"
          >
            <option value="">All Categories</option>
            {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
          </select>
          {!isOwner && tasks.length > 0 && (
            <button
              onClick={() => setShowAll(!showAll)}
              className="px-3 py-1 bg-gray-200 text-sm rounded hover:bg-gray-300 transition"
            >
              {showAll ? 'Show My Tasks' : 'See All'}
            </button>
          )}
          {isOwner && (
            <button
              onClick={() => setModalOpen(true)}
              className="px-3 py-1 bg-indigo-600 text-white text-sm rounded hover:bg-indigo-700 transition"
            >
              + Add Task
            </button>
          )}
        </div>
      </div>

      {/* Task cards */}
      {filteredTasks.length === 0 ? (
        <div className="text-gray-500 text-sm">No tasks available.</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {filteredTasks.map(t => {
            const assigneeMe = t.assignee_id === (currentUser?.id || currentUser?.user?.id);
            const completed = t.status === 'completed';
            return (
              <div key={t.id} className="border p-3 rounded-lg shadow-sm hover:shadow-lg transition flex flex-col justify-between">
                <div className="flex-1">
                  <div className="font-medium text-sm">{t.title}</div>
                  {t.description && <div className="text-xs text-gray-500 mt-1">{t.description}</div>}
                  <div className="flex flex-wrap gap-1 mt-2 text-xs text-gray-400">
                    {t.category && <span>Category: {t.category}</span>}
                    <span>Status: {t.status}</span>
                    {t.assignee_id && <span>Assignee: {members.find(m => m.id === t.assignee_id)?.name || 'Unknown'}</span>}
                    {t.deadline && <span>Deadline: {t.deadline}</span>}
                  </div>
                </div>

                <div className="flex flex-col gap-1 mt-2">
                  <div className="flex flex-wrap gap-1">
                    {assigneeMe && !completed && statusFlow.map(status =>
                      status !== t.status && (
                        <button
                          key={status}
                          onClick={() => updateTaskStatus(t, status)}
                          className={`text-xs px-2 py-1 rounded font-medium ${statusColors[status]} hover:opacity-80`}
                        >
                          {status === 'completed' ? 'Mark Complete' : status}
                        </button>
                      )
                    )}
                    {assigneeMe && completed && (
                      <button
                        onClick={() => updateTaskStatus(t, 'working')}
                        className={`text-xs px-2 py-1 rounded font-medium ${statusColors['working']} hover:opacity-80`}
                      >
                        Resume
                      </button>
                    )}

                    {isOwner && (
                      <>
                        <button
                          onClick={() => handleEditClick(t)}
                          className="text-xs px-2 py-1 rounded font-medium text-white bg-yellow-500 hover:bg-yellow-600"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => deleteTask(t.id)}
                          className="text-xs px-2 py-1 rounded font-medium text-white bg-red-600 hover:bg-red-700"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {isOwner && modalOpen && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-md p-6 relative">
            <h3 className="text-lg font-semibold mb-4">{form.id ? 'Edit Task' : 'Add Task'}</h3>
            <form onSubmit={e => { e.preventDefault(); form.id ? editTask() : createTask(); }} className="space-y-3">
              <input name="title" value={form.title} onChange={handleChange} placeholder="Task Title" className="w-full border p-2 rounded" required />
              <textarea name="description" value={form.description} onChange={handleChange} placeholder="Description" className="w-full border p-2 rounded" />
              <input name="category" value={form.category} onChange={handleChange} placeholder="Category" className="w-full border p-2 rounded" />
              <select name="assignee" value={form.assignee} onChange={handleChange} className="w-full border p-2 rounded" required>
                <option value="">Select Assignee</option>
                {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <input type="date" name="deadline" value={form.deadline} onChange={handleChange} className="w-full border p-2 rounded" />
              <div className="flex justify-end gap-2 mt-2">
                <button type="button" onClick={() => { setModalOpen(false); setForm({ title: '', description: '', category: '', assignee: '', deadline: '', id: null }); }} className="px-3 py-1 bg-gray-300 rounded hover:bg-gray-400 transition">Cancel</button>
                <button type="submit" className="px-3 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition">{form.id ? 'Update' : 'Add'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
