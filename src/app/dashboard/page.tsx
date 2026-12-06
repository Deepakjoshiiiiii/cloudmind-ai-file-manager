"use client";

import { useEffect, useState } from "react";
import {
  Cloud,
  Folder,
  FileText,
  HardDrive,
  Sparkles,
  LogOut,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

export default function Dashboard() {
  const [email, setEmail] = useState("");
  const [fileCount, setFileCount] = useState(0);
  const [folderCount, setFolderCount] = useState(0);
  const [storage, setStorage] = useState(0);
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      const supabase = createClient();

      const { data: { user } } =
        await supabase.auth.getUser();

      if (!user) return;

      setEmail(user.email || "");

      const files = await supabase
        .from("files")
        .select("size")
        .is("deleted_at", null);

      const folders = await supabase
        .from("folders")
        .select("id");

      if (files.error || folders.error) {
        setMessage("Could not load workspace statistics.");
        return;
      }

      setFileCount(files.data.length);
      setFolderCount(folders.data.length);

      setStorage(
        files.data.reduce(
          (total, file) => total + Number(file.size),
          0
        )
      );
    }

    loadDashboard();
  }, []);

  async function logout() {
    const supabase = createClient();

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
      return;
    }

    window.location.href = "/login";
  }

  const stats = [
    {
      name: "Total Files",
      value: fileCount,
      icon: FileText,
    },
    {
      name: "Folders",
      value: folderCount,
      icon: Folder,
    },
    {
      name: "Active File Storage",
      value: `${(storage / 1048576).toFixed(2)} MB`,
      icon: HardDrive,
    },
    {
      name: "AI Assistant",
      value: "Coming soon",
      icon: Sparkles,
    },
  ];

  return (
    <main className="min-h-screen bg-slate-950 text-white">

      <header className="border-b border-slate-800 flex flex-wrap justify-between items-center gap-4 p-6">

        <div className="flex items-center gap-3">
          <Cloud size={32} className="text-blue-500" />
          <h1 className="text-2xl font-bold">
            CloudMind
          </h1>
        </div>

        <button
          onClick={logout}
          className="flex items-center gap-2 bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg"
        >
          <LogOut size={18} />
          Logout
        </button>

      </header>

      <section className="p-8">

        <h2 className="text-3xl font-bold">
          Welcome to CloudMind
        </h2>

        <p className="text-slate-400 mt-2">
          Signed in as {email}
        </p>

        {message && <p role="status">{message}</p>}

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-8">

          {stats.map((stat) => (
            <div
              key={stat.name}
              className="bg-slate-900 border border-slate-800 p-6 rounded-xl"
            >
              <stat.icon
                size={30}
                className="text-blue-400 mb-4"
              />

              <p className="text-slate-400">
                {stat.name}
              </p>

              <h3 className="text-2xl font-bold mt-2">
                {stat.value}
              </h3>
            </div>
          ))}

        </div>

        <div className="mt-10 border border-dashed border-slate-700 rounded-xl p-12 text-center">

          <Folder
            size={50}
            className="mx-auto text-slate-500 mb-4"
          />

          <h2 className="text-xl font-bold">
            Your Cloud Workspace
          </h2>

          <p className="text-slate-400 mt-2">
            File uploading and AI tools will be added
            in the upcoming development phases.
          </p>

        </div>

      </section>

    </main>
  );
}
