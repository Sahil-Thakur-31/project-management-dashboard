// src/App.jsx
import React, { useEffect, useState, useRef } from "react";
import { supabase } from "./supabaseClient";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import ProjectPage from "./pages/ProjectPage";
import Profile from "./pages/Profile";
import Layout from "./components/Layout";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from 'react-hot-toast';

export default function App() {
  const [session, setSession] = useState(null);
  const projectRefreshRef = useRef(null); // shared ref to refresh projects in Dashboard

  useEffect(() => {
    supabase.auth.getSession().then((r) => {
      if (r.data?.session) setSession(r.data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, sess) => {
        setSession(sess);
      }
    );

    return () => listener?.subscription?.unsubscribe();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            session ? (
              <Layout
                session={session}
                projectRefreshRef={projectRefreshRef}
              />
            ) : (
              <>
                <AuthPage />
                <Toaster position="bottom-right" reverseOrder={false} />
              </>
            )
          }
        >
          {/* Dashboard passes fetchProjects callback via ref */}
          <Route
            index
            element={<Dashboard session={session} refreshRef={projectRefreshRef} />}
          />
          <Route path="project/:id" element={<ProjectPage session={session} />} />
          <Route path="profile" element={<Profile session={session} />} />
          <Route path="/notifications" element={<Notification session={session} />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
