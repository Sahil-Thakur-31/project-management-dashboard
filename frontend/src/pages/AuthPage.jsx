import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import toast from 'react-hot-toast';
import { FiCamera } from 'react-icons/fi';

export default function AuthPage() {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [profileImage, setProfileImage] = useState(null);
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);

  const getISTDateTime = () => {
    const now = new Date();
    const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
    return ist.toISOString();
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let profileImageUrl = null;

      // Profile image upload
      if (profileImage) {
        const fileExt = profileImage.name.split('.').pop();
        const fileName = `${Date.now()}.${fileExt}`;
        const filePath = `${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('profile_image')
          .upload(filePath, profileImage, { upsert: true });
        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from('profile_image')
          .getPublicUrl(filePath);
        profileImageUrl = publicUrlData.publicUrl;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      if (signUpError) throw signUpError;

      const user = data.user;
      if (!user) throw new Error('Signup failed');

      const { error: upsertError } = await supabase
        .from('users')
        .upsert([
          {
            id: user.id,
            email,
            full_name: fullName,
            profile_image_url: profileImageUrl,
            created_at: getISTDateTime(),
          },
        ]);
      if (upsertError) throw upsertError;

      toast.success('Signup successful! Check your email to confirm.');
      setMode('login');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      toast.success('Logged in successfully!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleImagePick = () => {
    document.getElementById('fileInput').click();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-100 to-purple-200 transition-all duration-500">
      <div className="p-8 bg-white rounded-3xl shadow-2xl w-full max-w-md animate-fadeIn">
        <h1 className="text-3xl font-bold mb-6 text-center text-indigo-700">CollabSphere</h1>

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-5">
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border-2 border-gray-300 p-3 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-300 transition"
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border-2 border-gray-300 p-3 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-300 transition"
            />
            <button
              type="submit"
              disabled={loading}
              className={`w-full p-3 rounded-xl text-white font-semibold ${
                loading ? 'bg-indigo-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'
              } transition`}
            >
              {loading ? 'Logging in...' : 'Log in'}
            </button>
            <div className="text-center text-gray-500">
              Don&apos;t have an account?{' '}
              <button type="button" onClick={() => setMode('register')} className="text-indigo-600 font-medium hover:underline">
                Register
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-5">
            <div className="flex justify-center">
              <div
                onClick={handleImagePick}
                className="w-24 h-24 rounded-full bg-gray-100 flex items-center justify-center cursor-pointer hover:ring-4 hover:ring-indigo-300 transition relative overflow-hidden"
              >
                {profileImage ? (
                  <img src={URL.createObjectURL(profileImage)} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <FiCamera className="text-3xl text-gray-400" />
                )}
                <input
                  type="file"
                  id="fileInput"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setProfileImage(e.target.files[0])}
                />
              </div>
            </div>
            <input
              type="text"
              placeholder="Full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full border-2 border-gray-300 p-3 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-300 transition"
            />
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border-2 border-gray-300 p-3 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-300 transition"
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border-2 border-gray-300 p-3 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-300 transition"
            />
            <button
              type="submit"
              disabled={loading}
              className={`w-full p-3 rounded-xl text-white font-semibold ${
                loading ? 'bg-green-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'
              } transition`}
            >
              {loading ? 'Registering...' : 'Register'}
            </button>
            <div className="text-center text-gray-500">
              Already have an account?{' '}
              <button type="button" onClick={() => setMode('login')} className="text-indigo-600 font-medium hover:underline">
                Login
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
