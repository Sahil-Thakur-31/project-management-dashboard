const express = require("express");
const { createClient } = require("@supabase/supabase-js");
require("dotenv").config();

const router = express.Router();

// Supabase admin client (Service Role Key required)
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

router.post("/delete-account", async (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ message: "Missing userId" });

  try {
    // 1️⃣ Fetch user data to get profile_image_url
    const { data: userData, error: fetchError } = await supabaseAdmin
      .from("users")
      .select("profile_image_url")
      .eq("id", userId)
      .single();
    if (fetchError) throw fetchError;

    // 2️⃣ Delete profile image from storage if it exists
    if (userData?.profile_image_url) {
      try {
        const url = new URL(userData.profile_image_url);
        const pathParts = url.pathname.split("/profile_image/");
        const pathInBucket = pathParts[1]; 
        if (pathInBucket) {
          const { error: delError } = await supabaseAdmin.storage
            .from("profile_image")
            .remove([pathInBucket]);
          if (delError) console.warn("Failed to delete profile image:", delError.message);
        }
      } catch (err) {
        console.warn("Error parsing profile image URL:", err.message);
      }
    }

    // 3️⃣ Delete all projects owned by the user
    const { error: projError } = await supabaseAdmin
      .from("projects")
      .delete()
      .eq("owner_id", userId);
    if (projError) throw projError;

    // 4️⃣ Delete user record from public.users table
    const { error: userError } = await supabaseAdmin
      .from("users")
      .delete()
      .eq("id", userId);
    if (userError) throw userError;

    // 5️⃣ Delete user from Supabase Auth
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (authError) throw authError;

    return res.status(200).json({ message: "Account deleted successfully" });
  } catch (err) {
    console.error("Delete account error:", err);
    return res.status(500).json({ message: "Failed to delete account", error: err.message });
  }
});

module.exports = router;
