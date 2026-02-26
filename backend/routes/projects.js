// backend/routes/projects.js
const express = require('express');
const router = express.Router();
const supabase = require('../utils/supabaseClient');
const { v4: uuidv4 } = require('uuid');

/**
 * Determine project status based on start_date and optionally completed
 */
const getStatus = (start_date, completed = false) => {
  if (completed) return 'completed';
  const today = new Date();
  if (!start_date) return 'ongoing';
  const start = new Date(start_date);
  return start > today ? 'upcoming' : 'ongoing';
};

/**
 * Create a new project
 * Expects: { name, description, image_url, start_date, deadline, priority, tags, owner_id, folder_ids }
 */
router.post('/create', async (req, res) => {
  try {
    const { name, description, image_url, start_date, deadline, priority = 'Medium', tags = [], owner_id, folder_ids = [] } = req.body;
    if (!name || !owner_id) return res.status(400).json({ error: 'Missing required fields' });

    // Generate unique invite code
    let invite_code = Math.random().toString(36).substring(2, 8).toUpperCase();
    let collision = true;
    while (collision) {
      const { data } = await supabase.from('projects').select('id').eq('invite_code', invite_code).limit(1);
      if (data && data.length > 0) invite_code = Math.random().toString(36).substring(2, 8).toUpperCase();
      else collision = false;
    }

    // Calculate status
    const status = getStatus(start_date);

    // Insert project
    const { data: project, error } = await supabase
      .from('projects')
      .insert([{ name, description, image_url, start_date, deadline, priority, tags, owner_id, invite_code, status }])
      .select('*')
      .single();
    if (error) throw error;

    // Add owner as leader
    await supabase.from('project_members').insert([{ project_id: project.id, user_id: owner_id, role: 'leader' }]);
    await supabase.from('activities').insert([{ project_id: project.id, user_id: owner_id, content: `Project '${name}' created`, type: 'project_create' }]);

    // Assign project to folders
    if (folder_ids.length > 0) {
      const folderMappings = folder_ids.map(folder_id => ({ project_id: project.id, folder_id }));
      await supabase.from('project_folders').insert(folderMappings);
    }

    res.json({ project });
  } catch (err) {
    console.error('Create project error:', err);
    res.status(500).json({ error: err.message || err });
  }
});

/**
 * Update a project
 */
router.put('/update/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, image_url, start_date, deadline, priority, tags, owner_id, folder_ids = [], completed = false } = req.body;

    // Calculate status dynamically
    const status = getStatus(start_date, completed);

    // Update project
    const { data: project, error } = await supabase
      .from('projects')
      .update({ name, description, image_url, start_date, deadline, priority, tags, status })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;

    // Update folders
    await supabase.from('project_folders').delete().eq('project_id', id);
    if (folder_ids.length > 0) {
      const folderMappings = folder_ids.map(folder_id => ({ project_id: id, folder_id }));
      await supabase.from('project_folders').insert(folderMappings);
    }

    // Log activity
    if (owner_id) {
      await supabase.from('activities').insert([{ project_id: id, user_id: owner_id, content: `Project "${name}" updated`, type: 'project_update' }]);
    }

    res.json({ project });
  } catch (err) {
    console.error('Update project error:', err);
    res.status(500).json({ error: err.message || err });
  }
});

/**
 * Mark project as complete
 */
router.put('/complete/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.body;
    const { data: project, error } = await supabase
      .from('projects')
      .update({ status: 'completed' })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;

    // Log activity
    if (user_id) {
      await supabase.from('activities').insert([{ project_id: id, user_id, content: `Project "${project.name}" marked as completed`, type: 'complete' }]);
    }

    res.json({ project });
  } catch (err) {
    console.error('Complete project error:', err);
    res.status(500).json({ error: err.message || err });
  }
});

/**
 * Delete a project and all related items
 */
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    await supabase.from('tasks').delete().eq('project_id', id);
    await supabase.from('project_members').delete().eq('project_id', id);
    await supabase.from('files').delete().eq('project_id', id);
    await supabase.from('messages').delete().eq('project_id', id);
    await supabase.from('activities').delete().eq('project_id', id);
    await supabase.from('project_folders').delete().eq('project_id', id);

    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (error) throw error;

    res.json({ message: 'Project deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || err });
  }
});

/**
 * Get all projects for a user
 */
router.get('/my-projects', async (req, res) => {
  try {
    const user_id = req.query.user_id;
    if (!user_id) return res.status(400).json({ error: 'user_id required' });

    const { data: projects, error } = await supabase
      .from('project_members')
      .select(`
        project:projects(
          id,
          name,
          description,
          start_date,
          deadline,
          status,
          priority,
          tags,
          owner_id,
          image_url,
          tasks_total,
          tasks_completed,
          folders:project_folders(folder_id, folder:folders(name))
        ),
        role
      `)
      .eq('user_id', user_id);

    if (error) throw error;

    const projectList = projects.map(p => {
      const folders = (p.project.project_folders || []).map(f => ({ id: f.folder_id, name: f.folders.name }));
      return { ...p.project, folders, role: p.role };
    });

    res.json({ projects: projectList });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || err });
  }
});

/**
 * Invite a user to a project by email
 * POST /projects/:id/invite
 * Expects: { email, role = 'member' }
 */
router.post('/:id/invite', async (req, res) => {
  try {
    const { id } = req.params;
    const { email, role = 'member' } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });

    // Fetch user by email
    const { data: users, error: userErr } = await supabase
      .from('users')
      .select('id, full_name')
      .eq('email', email)
      .limit(1);
    if (userErr) throw userErr;
    if (!users || users.length === 0) return res.status(404).json({ error: 'User not found' });

    const invitedUser = users[0];

    // Check if user already member
    const { data: existing } = await supabase
      .from('project_members')
      .select('*')
      .eq('project_id', id)
      .eq('user_id', invitedUser.id)
      .limit(1);
    if (existing && existing.length > 0) return res.status(200).json({ message: 'User already a member' });

    // Add user as project member
    await supabase.from('project_members').insert([{ project_id: id, user_id: invitedUser.id, role }]);

    // Log activity
    await supabase.from('activities').insert([{
      project_id: id,
      user_id: invitedUser.id,
      content: `Invited ${invitedUser.full_name || email} as ${role}`,
      type: 'invite'
    }]);

    res.json({ message: 'Invitation successful' });
  } catch (err) {
    console.error('Invite user error:', err);
    res.status(500).json({ error: err.message || err });
  }
});


/**
 * Join a project using invite code
 * POST /projects/join
 * Expects: { invite_code, user_id, role = 'member' }
 */
router.post('/join', async (req, res) => {
  try {
    const { invite_code, user_id, role = 'member' } = req.body;
    if (!invite_code || !user_id) return res.status(400).json({ error: 'Missing fields' });

    // Find project by invite code
    const { data: projects } = await supabase
      .from('projects')
      .select('*')
      .eq('invite_code', invite_code)
      .limit(1);
    if (!projects || projects.length === 0) return res.status(404).json({ error: 'Invalid invite code' });

    const project = projects[0];

    // Check if already a member
    const { data: existing } = await supabase
      .from('project_members')
      .select('*')
      .eq('project_id', project.id)
      .eq('user_id', user_id)
      .limit(1);
    if (existing && existing.length > 0) return res.status(200).json({ message: 'Already a member', project });

    const { data: users, error: userErr } = await supabase
      .from('users')
      .select('id, full_name')
      .eq('id', user_id)
      .single();
    
    if (userErr) throw userErr;

    // Add as member
    await supabase.from('project_members').insert([{ project_id: project.id, user_id, role }]);

    // Log activity
    await supabase.from('activities').insert([{
      project_id: project.id,
      user_id,
      content: `${users.full_name} Joined project ${project.name}`,
      type: 'join'
    }]);

    res.json({ project });
  } catch (err) {
    console.error('Join project error:', err);
    res.status(500).json({ error: err.message || err });
  }
});

module.exports = router;
