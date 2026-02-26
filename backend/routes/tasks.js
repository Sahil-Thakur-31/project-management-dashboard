const express = require('express');
const router = express.Router();
const supabase = require('../utils/supabaseClient');

/**
 * Helper: fetch project by ID
 */
async function getProject(project_id) {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('id', project_id)
    .single();
  if (error) throw error;
  return data;
}

/**
 * Helper: fetch task by ID
 */
async function getTask(task_id) {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('id', task_id)
    .single();
  if (error) throw error;
  return data;
}

/**
 * Create task
 * Only project owner can create
 * body: { project_id, title, description, category, assignee_id, deadline, created_by }
 */
router.post('/create', async (req, res) => {
  try {
    const { project_id, title, description, category, assignee_id, deadline, created_by } = req.body;
    if (!project_id || !title || !created_by || !assignee_id) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Fetch project
    const project = await getProject(project_id);
    if (project.owner_id !== created_by) {
      return res.status(403).json({ error: 'Only project owner can create tasks' });
    }

    // Insert task
    const { data: task, error } = await supabase
      .from('tasks')
      .insert([{ project_id, title, description, category, assignee_id, deadline, created_by, status: 'assigned' }])
      .select('*')
      .single();
    if (error) throw error;

    // Fetch assignee's name
    const { data: assignee, error: assigneeErr } = await supabase
      .from('users')
      .select('id, full_name')
      .eq('id', assignee_id)
      .single();
    if (assigneeErr) throw assigneeErr;

    // Log activity
    await supabase.from('activities').insert([{
      project_id,
      user_id: created_by,
      content: `Task '${title}' created and assigned to ${assignee.full_name}`,
      type: 'task_create'
    }]);

    res.json({ task });
  } catch (err) {
    console.error('Create task failed:', err);
    res.status(500).json({ error: err.message || err });
  }
});

/**
 * Update task status/details
 * Only assigned user can update status/details
 */
// Update task status
router.put('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { status, updated_by } = req.body;

    if (!status) return res.status(400).json({ error: 'Status is required' });

    // Fetch task
    const { data: task, error: fetchErr } = await supabase
      .from('tasks')
      .select('*')
      .eq('id', id)
      .single();
    if (fetchErr) throw fetchErr;

    // Only assignee can update
    if (task.assignee_id !== updated_by) {
      return res.status(403).json({ error: 'Only assignee can update status' });
    }

    const { data, error } = await supabase
      .from('tasks')
      .update({ status, updated_by })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;

    res.json({ task: data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || err });
  }
});

/**
 * Delete task
 * Only project owner can delete
 */
router.delete('/:id', async (req, res) => {
  try {
    const { user_id, project_owner_id } = req.body; // pass both from frontend

    if (user_id !== project_owner_id) return res.status(403).json({ error: 'Only owner can delete' });

    const id = parseInt(req.params.id);
    const { data, error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;
    res.json({ deleted: data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || err });
  }
});

/**
 * Edit task details
 * Only project owner or assignee can edit
 * PUT /api/tasks/:id
 * body: { title, description, category, assignee_id, deadline, updated_by }
 */
router.put('/:id/edit', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { title, description, category, assignee_id, deadline, updated_by } = req.body;

    if (!updated_by) return res.status(400).json({ error: 'updated_by is required' });

    // Fetch task
    const { data: task, error: fetchErr } = await supabase
      .from('tasks')
      .select('*')
      .eq('id', id)
      .single();
    if (fetchErr) throw fetchErr;

    // Fetch project
    const project = await getProject(task.project_id);

    // Only owner or current assignee can edit
    if (updated_by !== project.owner_id && updated_by !== task.assignee_id) {
      return res.status(403).json({ error: 'Only owner or assignee can edit this task' });
    }

    // Prepare update payload (ignore undefined fields)
    const updatePayload = {};
    if (title !== undefined) updatePayload.title = title;
    if (description !== undefined) updatePayload.description = description;
    if (category !== undefined) updatePayload.category = category;
    if (assignee_id !== undefined) updatePayload.assignee_id = assignee_id;
    if (deadline !== undefined) updatePayload.deadline = deadline;
    updatePayload.updated_by = updated_by;

    // Update task
    const { data, error } = await supabase
      .from('tasks')
      .update(updatePayload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;

    // Fetch assignee's name
    const { data: assignee, error: assigneeErr } = await supabase
      .from('users')
      .select('id, full_name')
      .eq('id', assignee_id)
      .single();
    if (assigneeErr) throw assigneeErr;

    // Log activity
    await supabase.from('activities').insert([{
      project_id: task.project_id,
      user_id: updated_by,
      content: `Task '${task.title}' updated and assigned to ${assignee.full_name}`,
      type: 'task_update'
    }]);

    res.json({ task: data });

  } catch (err) {
    console.error('Edit task failed:', err);
    res.status(500).json({ error: err.message || err });
  }
});

module.exports = router;
