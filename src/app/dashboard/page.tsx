"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

import {
  Cloud,
  Folder,
  FileText,
  HardDrive,
  LogOut,
  Upload,
  Search,
  Trash2,
  Download,
  Pencil,
  RotateCcw,
  FolderPlus,
  Sparkles,
  LayoutDashboard,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

import {
  uploadFile,
  getFiles,
  renameFile,
  trashFile,
  restoreFile,
  downloadFile,
  type CloudFile,
} from "@/lib/files";

import {
  createFolder,
  getFolders,
  renameFolder,
  deleteFolder,
  moveFile,
  type CloudFolder,
} from "@/lib/folders";

type View = "files" | "trash" | "ai";

function errorMessage(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error
  ) {
    return String(error.message);
  }

  return "Operation failed.";
}

export default function Dashboard() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [files, setFiles] = useState<CloudFile[]>([]);
  const [folders, setFolders] = useState<CloudFolder[]>([]);
  const [view, setView] = useState<View>("files");
  const [query, setQuery] = useState("");
  const [selectedFolder, setSelectedFolder] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [autoAnalyze, setAutoAnalyze] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);

  // Refresh files and folders
  const refresh = useCallback(async () => {
    const [fileData, folderData] = await Promise.all([
      getFiles(view === "trash"),
      getFolders(),
    ]);

    setFiles(fileData);
    setFolders(folderData);
  }, [view]);

  // Load authenticated user
  useEffect(() => {
    async function initialize() {
      try {
        const supabase = createClient();

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.replace("/login");
          return;
        }

        setEmail(user.email || "");

        await refresh();
      } catch (error) {
        setMessage(errorMessage(error));
      }
    }

    void initialize();
  }, [refresh, router]);

  // Change dashboard view
  function changeView(nextView: View) {
    setView(nextView);
    setSelectedFolder("");
    setQuery("");
    setMessage("");
  }

  // Execute operations
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setMessage("");

    try {
      await task();
      await refresh();
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  // Gemini AI document analysis
  async function analyzeFile(fileId: string) {
    setAnalyzingId(fileId);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fileId,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.error ||
          `AI analysis failed. HTTP ${response.status}`
        );
      }

      if (!data?.success) {
        throw new Error(
          "Invalid response from AI service."
        );
      }

      setMessage(
        "AI analysis completed successfully."
      );
    } finally {
      setAnalyzingId(null);
    }
  }

  // Upload multiple files
  async function handleUpload(list: FileList) {
    const selected = Array.from(list);

    await run(async () => {
      let uploaded = 0;
      let analyzed = 0;

      const errors: string[] = [];

      for (const file of selected) {
        try {
          const savedFile = await uploadFile(
            file,
            selectedFolder || null
          );

          uploaded++;

          if (autoAnalyze) {
            try {
              await analyzeFile(savedFile.id);
              analyzed++;
            } catch (error) {
              errors.push(
                `${file.name}: uploaded, but AI analysis failed. ${errorMessage(error)}`
              );
            }
          }
        } catch (error) {
          errors.push(
            `${file.name}: ${errorMessage(error)}`
          );
        }
      }

      setMessage(
        `${uploaded} file(s) uploaded. ${
          autoAnalyze
            ? `${analyzed} file(s) analyzed.`
            : ""
        } ${errors.join(" | ")}`
      );
    });
  }

  // Intelligent folder organization
  async function organizeFile(file: CloudFile) {
    const name = file.suggested_folder?.trim();

    if (!name) {
      throw new Error(
        "No suggested folder available."
      );
    }

    let target = folders.find(
      (folder) => folder.name === name
    );

    if (!target) {
      await createFolder(name);

      const updatedFolders = await getFolders();

      target = updatedFolders.find(
        (folder) => folder.name === name
      );
    }

    if (!target) {
      throw new Error(
        "Could not find the suggested folder."
      );
    }

    await moveFile(file.id, target.id);

    setMessage(`File organized into ${name}.`);
  }

  // Logout using Next.js router
  async function logout() {
    const { error } =
      await createClient().auth.signOut();

    if (error) {
      setMessage(error.message);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  // Search and filter files
  const visibleFiles = files.filter((file) => {
    const searchText = query.toLowerCase().trim();

    const matchesSearch =
      file.name.toLowerCase().includes(searchText) ||
      (file.category || "")
        .toLowerCase()
        .includes(searchText) ||
      (file.summary || "")
        .toLowerCase()
        .includes(searchText) ||
      (file.tags || []).some((tag) =>
        tag.toLowerCase().includes(searchText)
      );

    const matchesFolder =
      !selectedFolder ||
      file.folder_id === selectedFolder;

    const matchesView =
      view === "trash"
        ? Boolean(file.deleted_at)
        : !file.deleted_at;

    return (
      matchesSearch &&
      matchesFolder &&
      matchesView
    );
  });

  // Dashboard statistics
  const storageUsed = files.reduce(
    (total, file) => total + Number(file.size),
    0
  );

  const analyzedFiles = files.filter(
    (file) => Boolean(file.summary)
  ).length;

  const pendingFiles =
    files.length - analyzedFiles;

  return (
    <main className="min-h-screen bg-slate-950 text-white flex flex-col md:flex-row">

      {/* ================= SIDEBAR ================= */}

      <aside className="md:w-64 shrink-0 bg-slate-900 border-r border-slate-800 p-6 space-y-5">

        {/* Logo */}

        <div className="flex items-center gap-3 mb-8">

          <Cloud
            size={32}
            className="text-blue-500"
          />

          <h1 className="text-2xl font-bold">
            CloudMind
          </h1>

        </div>

        {/* My Files */}

        <button
          disabled={busy}
          onClick={() => changeView("files")}
          className={`flex items-center gap-3 w-full p-3 rounded-lg text-left ${
            view === "files"
              ? "bg-blue-600"
              : "hover:bg-slate-800"
          }`}
        >
          <LayoutDashboard size={20} />
          My Files
        </button>

        {/* AI Analysis */}

        <button
          disabled={busy}
          onClick={() => changeView("ai")}
          className={`flex items-center gap-3 w-full p-3 rounded-lg text-left ${
            view === "ai"
              ? "bg-purple-600 text-white"
              : "text-purple-400 hover:bg-slate-800"
          }`}
        >

          <Sparkles size={20} />

          <div>

            <p>AI Analysis</p>

            <p className="text-xs opacity-70">
              Analyze your documents
            </p>

          </div>

        </button>

        {/* Trash */}

        <button
          disabled={busy}
          onClick={() => changeView("trash")}
          className={`flex items-center gap-3 w-full p-3 rounded-lg text-left ${
            view === "trash"
              ? "bg-red-600"
              : "hover:bg-slate-800"
          }`}
        >
          <Trash2 size={20} />
          Trash
        </button>

        <hr className="border-slate-800" />

        {/* Folder Management */}

        <div className="flex justify-between items-center">

          <h2 className="font-semibold">
            Folders
          </h2>

          <button
            disabled={busy}
            aria-label="Create folder"
            title="Create folder"
            onClick={() =>
              run(async () => {
                const name = prompt(
                  "Enter folder name"
                );

                if (name?.trim()) {
                  await createFolder(name);

                  setMessage(
                    "Folder created successfully."
                  );
                }
              })
            }
          >
            <FolderPlus size={20} />
          </button>

        </div>

        {folders.length === 0 && (
          <p className="text-xs text-slate-500">
            No folders created yet.
          </p>
        )}

        {folders.map((folder) => (
          <div
            key={folder.id}
            className="flex items-center gap-2"
          >

            <button
              disabled={busy}
              onClick={() => {
                setView("files");
                setSelectedFolder(folder.id);
                setQuery("");
                setMessage("");
              }}
              className={`flex flex-1 min-w-0 items-center gap-2 text-left p-2 rounded ${
                selectedFolder === folder.id
                  ? "bg-slate-700"
                  : "hover:bg-slate-800"
              }`}
            >

              <Folder
                size={17}
                className="text-yellow-400 shrink-0"
              />

              <span className="truncate">
                {folder.name}
              </span>

            </button>

            {/* Rename Folder */}

            <button
              disabled={busy}
              aria-label={`Rename ${folder.name}`}
              onClick={() =>
                run(async () => {
                  const name = prompt(
                    "New folder name",
                    folder.name
                  );

                  if (name?.trim()) {
                    await renameFolder(
                      folder.id,
                      name
                    );

                    setMessage(
                      "Folder renamed successfully."
                    );
                  }
                })
              }
            >
              <Pencil size={15} />
            </button>

            {/* Delete Folder */}

            <button
              disabled={busy}
              aria-label={`Delete ${folder.name}`}
              onClick={() =>
                run(async () => {
                  if (
                    confirm(
                      "Delete this folder? Its files will remain."
                    )
                  ) {
                    await deleteFolder(folder.id);

                    setSelectedFolder("");

                    setMessage(
                      "Folder deleted successfully."
                    );
                  }
                })
              }
            >

              <Trash2
                size={15}
                className="text-red-400"
              />

            </button>

          </div>
        ))}

        <hr className="border-slate-800" />

        {/* Logout */}

        <button
          disabled={busy}
          onClick={logout}
          className="flex items-center gap-3 text-red-400 p-3 hover:bg-slate-800 rounded-lg w-full"
        >
          <LogOut size={20} />
          Logout
        </button>

      </aside>

      {/* ================= MAIN WORKSPACE ================= */}

      <section className="flex-1 min-w-0 p-6 md:p-8 space-y-6">

        {/* Header */}

        <header>

          <h2 className="text-3xl font-bold">

            {view === "ai"
              ? "AI Document Analysis"
              : view === "trash"
              ? "Trash"
              : folders.find(
                  (folder) =>
                    folder.id === selectedFolder
                )?.name || "My Files"}

          </h2>

          <p className="text-slate-400 mt-2 break-all">
            Signed in as {email}
          </p>

        </header>

        {/* Notifications */}

        {message && (
          <p
            role="status"
            className="bg-slate-800 p-4 rounded-lg break-words"
          >
            {message}
          </p>
        )}

        {/* Loading Indicator */}

        {busy && (
          <div className="flex items-center gap-3 text-blue-400">

            <div className="h-5 w-5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />

            {analyzingId
              ? "Gemini AI is analyzing your document..."
              : "Processing, please wait..."}

          </div>
        )}

        {/* ================= STATISTICS ================= */}

        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">

          {/* Total Files */}

          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">

            <FileText className="text-blue-400 mb-3" />

            <p className="text-slate-400">

              {view === "trash"
                ? "Trashed Files"
                : "Active Files"}

            </p>

            <h3 className="text-3xl font-bold">
              {files.length}
            </h3>

          </div>

          {/* Total Folders */}

          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">

            <Folder className="text-yellow-400 mb-3" />

            <p className="text-slate-400">
              Folders
            </p>

            <h3 className="text-3xl font-bold">
              {folders.length}
            </h3>

          </div>

          {/* Storage Used */}

          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">

            <HardDrive className="text-green-400 mb-3" />

            <p className="text-slate-400">

              {view === "trash"
                ? "Trash Size"
                : "Active File Size"}

            </p>

            <h3 className="text-3xl font-bold">
              {(storageUsed / 1048576).toFixed(2)} MB
            </h3>

          </div>

          {/* AI Analyzed Files */}

          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">

            <Sparkles className="text-purple-400 mb-3" />

            <p className="text-slate-400">
              AI Analyzed Files
            </p>

            <h3 className="text-3xl font-bold">
              {analyzedFiles}
            </h3>

          </div>

        </div>

        {/* ================= AI ANALYSIS VIEW ================= */}

        {view === "ai" && (
          <div className="bg-purple-950/30 border border-purple-800 rounded-xl p-6">

            <div className="flex items-center gap-3 mb-4">

              <Sparkles
                size={30}
                className="text-purple-400"
              />

              <h3 className="text-xl font-bold">
                CloudMind Intelligence
              </h3>

            </div>

            <p className="text-slate-300 leading-relaxed">
              Analyze your uploaded documents to
              automatically generate intelligent
              summaries, categories, tags and
              folder recommendations.
            </p>

            <p className="text-sm text-purple-400 mt-3">
              Powered by Google Gemini AI
            </p>

            <div className="grid sm:grid-cols-2 gap-4 mt-6">

              <div className="bg-slate-900 p-5 rounded-lg">

                <p className="text-slate-400">
                  Analyzed Documents
                </p>

                <h3 className="text-3xl font-bold text-purple-400 mt-2">
                  {analyzedFiles}
                </h3>

              </div>

              <div className="bg-slate-900 p-5 rounded-lg">

                <p className="text-slate-400">
                  Pending Analysis
                </p>

                <h3 className="text-3xl font-bold text-yellow-400 mt-2">
                  {pendingFiles}
                </h3>

              </div>

            </div>

            <p className="text-sm text-slate-400 mt-5">
              Select Analyze AI on any document below
              to begin processing.
            </p>

            <p className="text-xs text-purple-300 mt-3">
              Document content is sent to Google Gemini
              during analysis. Avoid analyzing
              confidential or sensitive documents.
            </p>

          </div>
        )}

        {/* ================= UPLOAD AREA ================= */}

        {view === "files" && (
          <div
            onDragOver={(event) =>
              event.preventDefault()
            }
            onDrop={(event) => {
              event.preventDefault();

              if (!busy) {
                void handleUpload(
                  event.dataTransfer.files
                );
              }
            }}
            className="border-2 border-dashed border-slate-700 hover:border-blue-500 rounded-xl p-10 text-center"
          >

            <Upload
              size={45}
              className="mx-auto text-blue-400 mb-4"
            />

            <h3 className="text-xl font-semibold">
              Upload Files
            </h3>

            <p className="text-slate-400 mt-2 mb-5">
              Drag and drop or browse your files
            </p>

            <label className="inline-block bg-blue-600 hover:bg-blue-700 px-5 py-3 rounded-lg cursor-pointer">

              Browse Files

              <input
                type="file"
                multiple
                disabled={busy}
                accept=".pdf,.docx,.txt,.csv,.jpg,.jpeg,.png"
                className="hidden"
                onChange={(event) => {
                  if (event.target.files?.length) {
                    void handleUpload(
                      event.target.files
                    );
                  }

                  event.target.value = "";
                }}
              />

            </label>

            <p className="text-sm text-slate-500 mt-4">
              PDF, DOCX, TXT, CSV, JPG, PNG — Max 4 MB
            </p>

            {/* Automatic AI Analysis */}

            <label className="flex items-center justify-center gap-2 mt-5 text-sm text-slate-300">

              <input
                type="checkbox"
                checked={autoAnalyze}
                disabled={busy}
                onChange={(event) =>
                  setAutoAnalyze(
                    event.target.checked
                  )
                }
                className="accent-purple-600"
              />

              <Sparkles
                size={16}
                className="text-purple-400"
              />

              Automatically analyze uploads using AI

            </label>

            {autoAnalyze && (
              <p className="text-xs text-purple-300 mt-2">
                Uploaded document content will be sent
                to Google Gemini and may consume your
                available API quota.
              </p>
            )}

          </div>
        )}

        {/* ================= SEARCH BAR ================= */}

        <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 p-3 rounded-xl">

          <Search
            size={20}
            className="text-slate-400 shrink-0"
          />

          <input
            value={query}
            onChange={(event) =>
              setQuery(event.target.value)
            }
            placeholder="Search filenames, summaries, categories or tags..."
            className="bg-transparent outline-none w-full"
          />

        </div>

        {/* ================= FILE LIST ================= */}

        <div className="space-y-3">

          {visibleFiles.length === 0 && (
            <div className="text-center p-10 text-slate-400">

              <Folder
                size={45}
                className="mx-auto mb-3"
              />

              {view === "trash"
                ? "Your trash is empty."
                : "No files found."}

            </div>
          )}

          {visibleFiles.map((file) => (
            <article
              key={file.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-5"
            >

              {/* File Information */}

              <div className="flex items-center gap-4">

                <FileText
                  size={32}
                  className="text-blue-400 shrink-0"
                />

                <div className="flex-1 min-w-0">

                  <h3 className="font-semibold break-all">
                    {file.name}
                  </h3>

                  <p className="text-sm text-slate-400">

                    {(file.size / 1024).toFixed(2)} KB

                    {" · "}

                    {new Date(
                      file.created_at
                    ).toLocaleDateString()}

                  </p>

                </div>

                {/* Analysis Status */}

                {file.summary ? (

                  <span className="flex items-center gap-1 text-purple-400 text-xs">

                    <Sparkles size={15} />

                    Analyzed

                  </span>

                ) : view === "ai" ? (

                  <span className="text-yellow-400 text-xs">
                    Pending
                  </span>

                ) : null}

              </div>

              {/* ================= AI SUMMARY ================= */}

              {file.summary && (
                <div className="mt-4 bg-slate-800 rounded-lg p-4">

                  <h4 className="flex items-center gap-2 text-purple-400 font-semibold mb-2">

                    <Sparkles size={18} />

                    AI Summary

                  </h4>

                  <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap break-words">
                    {file.summary}
                  </p>

                  {/* Category */}

                  {file.category && (
                    <p className="text-blue-400 mt-3">

                      Category: {file.category}

                    </p>
                  )}

                  {/* AI Tags */}

                  <div className="flex flex-wrap gap-2 mt-3">

                    {file.tags?.map(
                      (tag, index) => (
                        <span
                          key={index}
                          className="bg-purple-900 text-purple-200 px-3 py-1 rounded-full text-xs"
                        >
                          {tag}
                        </span>
                      )
                    )}

                  </div>

                  {/* Suggested Folder */}

                  {file.suggested_folder && (
                    <div className="flex items-center gap-2 text-yellow-400 text-sm mt-4">

                      <Folder
                        size={18}
                        className="shrink-0"
                      />

                      <span className="break-all">
                        Suggested folder:{" "}
                        {file.suggested_folder}
                      </span>

                    </div>
                  )}

                </div>
              )}

              {/* AI Organize Button */}

              {file.suggested_folder &&
                view !== "trash" && (

                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await organizeFile(file);
                      })
                    }
                    className="flex items-center gap-2 mt-4 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 px-4 py-2 rounded-lg"
                  >

                    <Sparkles size={18} />

                    AI Organize

                  </button>

                )}

              {/* ================= FILE ACTIONS ================= */}

              {view === "trash" ? (

                /* Restore File */

                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await restoreFile(file.id);

                      setMessage(
                        "File restored successfully."
                      );
                    })
                  }
                  className="flex items-center gap-2 text-green-400 mt-4"
                >

                  <RotateCcw size={18} />

                  Restore

                </button>

              ) : (

                <div className="flex flex-wrap items-center gap-5 mt-5">

                  {/* Download */}

                  <button
                    disabled={busy}
                    onClick={() =>
                      run(() =>
                        downloadFile(
                          file.storage_path,
                          file.name
                        )
                      )
                    }
                    className="flex items-center gap-2 text-blue-400 hover:text-blue-300"
                  >

                    <Download size={18} />

                    Download

                  </button>

                  {/* Analyze AI */}

                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        if (
                          confirm(
                            "Analyze this file using Google Gemini AI?"
                          )
                        ) {
                          await analyzeFile(file.id);
                        }
                      })
                    }
                    className="flex items-center gap-2 text-purple-400 hover:text-purple-300 disabled:opacity-50"
                  >

                    <Sparkles
                      size={18}
                      className={
                        analyzingId === file.id
                          ? "animate-pulse"
                          : ""
                      }
                    />

                    {analyzingId === file.id
                      ? "Analyzing..."
                      : file.summary
                      ? "Re-analyze AI"
                      : "Analyze AI"}

                  </button>

                  {/* Rename */}

                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const name = prompt(
                          "New filename",
                          file.name
                        );

                        if (name?.trim()) {
                          await renameFile(
                            file.id,
                            name
                          );

                          setMessage(
                            "File renamed successfully."
                          );
                        }
                      })
                    }
                    className="flex items-center gap-2 text-yellow-400 hover:text-yellow-300"
                  >

                    <Pencil size={18} />

                    Rename

                  </button>

                  {/* Trash */}

                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        if (
                          confirm(
                            "Move file to Trash?"
                          )
                        ) {
                          await trashFile(file.id);

                          setMessage(
                            "File moved to Trash."
                          );
                        }
                      })
                    }
                    className="flex items-center gap-2 text-red-400 hover:text-red-300"
                  >

                    <Trash2 size={18} />

                    Trash

                  </button>

                  {/* Move File To Folder */}

                  <select
                    disabled={busy}
                    aria-label={`Move ${file.name}`}
                    value={file.folder_id || ""}
                    onChange={(event) => {
                      const id = event.target.value;

                      void run(async () => {
                        await moveFile(
                          file.id,
                          id || null
                        );

                        setMessage(
                          "File moved successfully."
                        );
                      });
                    }}
                    className="bg-slate-800 rounded-lg px-3 py-2 max-w-full"
                  >

                    <option value="">
                      No folder
                    </option>

                    {folders.map((folder) => (
                      <option
                        key={folder.id}
                        value={folder.id}
                      >
                        {folder.name}
                      </option>
                    ))}

                  </select>

                </div>

              )}

            </article>
          ))}

        </div>

      </section>

    </main>
  );
}
