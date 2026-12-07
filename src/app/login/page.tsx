"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Cloud, Mail, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignup, setIsSignup] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();

    setLoading(true);
    setMessage("");

    try {
      const supabase = createClient();

      const { data, error } = isSignup
        ? await supabase.auth.signUp({
            email,
            password,
          })
        : await supabase.auth.signInWithPassword({
            email,
            password,
          });

      if (error) {
        throw error;
      }

      if (data.session) {
        router.replace("/dashboard");
        router.refresh();
      } else {
        setMessage(
          "Check your email to confirm your account."
        );
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Authentication failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">

      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8">

        <Cloud
          size={60}
          className="text-blue-500 mx-auto mb-5"
        />

        <h1 className="text-3xl font-bold text-center">
          CloudMind
        </h1>

        <p className="text-slate-400 text-center mb-8 mt-2">
          {isSignup
            ? "Create your account"
            : "Welcome back"}
        </p>

        <form
          onSubmit={handleAuth}
          className="space-y-5"
        >

          {/* Email address */}

          <div className="flex items-center bg-slate-800 rounded-lg px-3">

            <Mail size={20} />

            <input
              type="email"
              aria-label="Email address"
              placeholder="Email address"
              autoComplete="email"
              required
              disabled={loading}
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              className="w-full bg-transparent p-3 outline-none"
            />

          </div>

          {/* Password */}

          <div className="flex items-center bg-slate-800 rounded-lg px-3">

            <Lock size={20} />

            <input
              type="password"
              aria-label="Password"
              placeholder="Password"
              autoComplete={
                isSignup
                  ? "new-password"
                  : "current-password"
              }
              required
              minLength={8}
              disabled={loading}
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              className="w-full bg-transparent p-3 outline-none"
            />

          </div>

          {/* Authentication button */}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg p-3 font-semibold transition"
          >
            {loading
              ? "Please wait..."
              : isSignup
              ? "Create Account"
              : "Sign In"}
          </button>

        </form>

        {/* Authentication message */}

        {message && (
          <p
            role="status"
            className="text-blue-400 mt-4 break-words"
          >
            {message}
          </p>
        )}

        {/* Switch between login and signup */}

        <button
          type="button"
          disabled={loading}
          onClick={() => {
            setIsSignup(!isSignup);
            setMessage("");
          }}
          className="text-blue-400 hover:text-blue-300 mt-6 w-full text-center"
        >
          {isSignup
            ? "Already have an account? Sign In"
            : "Don't have an account? Sign Up"}
        </button>

      </div>

    </main>
  );
}
