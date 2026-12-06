import Link from "next/link";
import { Cloud, BrainCircuit, Search, Shield } from "lucide-react";

export default function Home() {
  const features = [
    {
      icon: Cloud,
      title: "Cloud Storage",
      description: "Store and manage your files securely.",
    },
    {
      icon: BrainCircuit,
      title: "AI Analysis",
      description: "Automatically summarize and organize files.",
    },
    {
      icon: Search,
      title: "Semantic Search",
      description: "Find documents using natural language.",
    },
    {
      icon: Shield,
      title: "Secure Access",
      description: "Keep your personal documents protected.",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-8">

      <Cloud size={80} className="text-blue-500 mb-6" />

      <h1 className="text-5xl font-bold mb-4">
        CloudMind
      </h1>

      <p className="text-xl text-slate-400 text-center mb-12">
        AI-Powered Cloud File Management System
      </p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl">

        {features.map((feature) => (
          <div
            key={feature.title}
            className="bg-slate-900 border border-slate-800 p-8 rounded-2xl hover:border-blue-500 transition"
          >
            <feature.icon
              size={36}
              className="text-blue-400 mb-4"
            />

            <h2 className="text-xl font-bold mb-2">
              {feature.title}
            </h2>

            <p className="text-slate-400">
              {feature.description}
            </p>
          </div>
        ))}

      </div>

      <p className="mt-12 text-slate-500">
        Your files. Your intelligence. Your cloud.
      </p>

      <Link
        href="/login"
        className="mt-8 bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-lg font-semibold"
      >
        Get Started
      </Link>

    </main>
  );
}
