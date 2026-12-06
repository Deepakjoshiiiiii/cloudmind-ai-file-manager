"use client";

import { useEffect, useState, useCallback } from "react";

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

type View = "files" | "trash";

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
  const [email, setEmail] = useState("");
  const [files, setFiles] = useState<CloudFile[]>([]);
  const [folders, setFolders] = useState<CloudFolder[]>([]);
  const [view, setView] = useState<View>("files");
  const [query, setQuery] = useState("");
  const [selectedFolder, setSelectedFolder] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [fileData, folderData] = await Promise.all([
      getFiles(view === "trash"),
      getFolders(),
    ]);

    setFiles(fileData);
    setFolders(folderData);
  }, [view]);

  useEffect(() => {
    async function initialize() {
      try {
        const supabase = createClient();

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          window.location.href = "/login";
          return;
        }

        setEmail(user.email || "");

        await refresh();
      } catch (error) {
        setMessage(errorMessage(error));
      }
    }

    void initialize();
  }, [refresh]);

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

  async function handleUpload(list: FileList) {
    const selected = Array.from(list);

    await run(async () => {
      let uploaded = 0;
      const errors: string[] = [];

      for (const file of selected) {
        try {
          await uploadFile(
            file,
            selectedFolder || null
          );

          uploaded++;
        } catch (error) {
          errors.push(
            `${file.name}: ${errorMessage(error)}`
          );
        }
      }

      setMessage(
        `${uploaded} file(s) uploaded. ${errors.join(" | ")}`
      );
    });
  }

  async function logout() {
    const { error } =
      await createClient().auth.signOut();

    if (error) {
      setMessage(error.message);
      return;
    }

    window.location.href = "/login";
  }

  const visibleFiles = files.filter((file) => {
    const matchesName = file.name
      .toLowerCase()
      .includes(query.toLowerCase());

    const matchesFolder =
      !selectedFolder ||
      file.folder_id === selectedFolder;

    return matchesName && matchesFolder;
  });

  const storageUsed = files.reduce(
    (total, file) => total + Number(file.size),
    0
  );

  return (
    <main className="min-h-screen bg-slate-950 text-white flex flex-col md:flex-row">

      {/* Sidebar */}
      <aside className="md:w-64 bg-slate-900 border-r border-slate-800 p-6 space-y-5">

        <div className="flex items-center gap-3 mb-8">
          <Cloud size={32} className="text-blue-500" />
          <h1 className="text-2xl font-bold">CloudMind</h1>
        </div>

        <button
          disabled={busy}
          onClick={() => {
            setView("files");
            setSelectedFolder("");
            setQuery("");
          }}
          className={`flex items-center gap-3 w-full p-3 rounded-lg ${
            view === "files"
              ? "bg-blue-600"
              : "hover:bg-slate-800"
          }`}
        >
          <LayoutDashboard size={20} />
          My Files
        </button>

        <button
          disabled={busy}
          onClick={() => {
            setView("trash");
            setSelectedFolder("");
            setQuery("");
          }}
          className={`flex items-center gap-3 w-full p-3 rounded-lg ${
            view === "trash"
              ? "bg-blue-600"
              : "hover:bg-slate-800"
          }`}
        >
          <Trash2 size={20} />
          Trash
        </button>

        <div className="flex items-center gap-3 p-3 text-slate-500">
          <Sparkles size={20} />
          AI Tools — Coming soon
        </div>

        <hr className="border-slate-800" />

        <div className="flex justify-between items-center">
          <h2 className="font-semibold">Folders</h2>

          <button
            disabled={busy}
            aria-label="Create folder"
            onClick={() =>
              run(async () => {
                const name = prompt("Enter folder name");

                if (name?.trim()) {
                  await createFolder(name);
                }
              })
            }
          >
            <FolderPlus size={20} />
          </button>
        </div>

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
              }}
              className="flex flex-1 items-center gap-2 text-left p-2 rounded hover:bg-slate-800"
            >
              <Folder size={17} className="text-yellow-400" />
              {folder.name}
            </button>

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
                    await renameFolder(folder.id, name);
                  }
                })
              }
            >
              <Pencil size={15} />
            </button>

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
                  }
                })
              }
            >
              <Trash2 size={15} className="text-red-400" />
            </button>
          </div>
        ))}

        <hr className="border-slate-800" />

        <button
          onClick={logout}
          className="flex items-center gap-3 text-red-400 p-3"
        >
          <LogOut size={20} />
          Logout
        </button>

      </aside>

      {/* Main workspace */}
      <section className="flex-1 min-w-0 p-6 md:p-8 space-y-6">

        <header>
          <h2 className="text-3xl font-bold">
            {view === "trash"
              ? "Trash"
              : folders.find(
                  (folder) => folder.id === selectedFolder
                )?.name || "My Files"}
          </h2>

          <p className="text-slate-400 mt-2">
            Signed in as {email}
          </p>
        </header>

        {message && (
          <p
            role="status"
            className="bg-slate-800 p-4 rounded-lg"
          >
            {message}
          </p>
        )}

        {busy && (
          <p className="text-blue-400">Processing...</p>
        )}

        {/* Dashboard statistics */}
        <div className="grid sm:grid-cols-3 gap-4">

          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
            <FileText className="text-blue-400 mb-3" />
            <p className="text-slate-400">
              {view === "trash" ? "Trashed Files" : "Active Files"}
            </p>
            <h3 className="text-3xl font-bold">
              {files.length}
            </h3>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
            <Folder className="text-yellow-400 mb-3" />
            <p className="text-slate-400">Folders</p>
            <h3 className="text-3xl font-bold">
              {folders.length}
            </h3>
          </div>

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

        </div>

        {/* Upload area */}
        {view === "files" && (
          <div
            onDragOver={(event) => event.preventDefault()}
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
                    void handleUpload(event.target.files);
                  }

                  event.target.value = "";
                }}
              />
            </label>

            <p className="text-sm text-slate-500 mt-4">
              PDF, DOCX, TXT, CSV, JPG, PNG — Max 4 MB
            </p>
          </div>
        )}

        {/* Search */}
        <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 p-3 rounded-xl">
          <Search size={20} className="text-slate-400" />

          <input
            value={query}
            onChange={(event) =>
              setQuery(event.target.value)
            }
            placeholder="Search filenames..."
            className="bg-transparent outline-none w-full"
          />
        </div>

        {/* File list */}
        <div className="space-y-3">

          {visibleFiles.length === 0 && (
            <div className="text-center p-10 text-slate-400">
              <Folder size={45} className="mx-auto mb-3" />
              No files found.
            </div>
          )}

          {visibleFiles.map((file) => (
            <article
              key={file.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-5"
            >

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

              </div>

              {view === "trash" ? (
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await restoreFile(file.id);
                    })
                  }
                  className="flex items-center gap-2 text-green-400 mt-4"
                >
                  <RotateCcw size={18} />
                  Restore
                </button>
              ) : (
                <div className="flex flex-wrap gap-5 mt-4">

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
                    className="flex items-center gap-2 text-blue-400"
                  >
                    <Download size={18} />
                    Download
                  </button>

                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const name = prompt(
                          "New filename",
                          file.name
                        );

                        if (name?.trim()) {
                          await renameFile(file.id, name);
                        }
                      })
                    }
                    className="flex items-center gap-2 text-yellow-400"
                  >
                    <Pencil size={18} />
                    Rename
                  </button>

                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        if (confirm("Move file to Trash?")) {
                          await trashFile(file.id);
                        }
                      })
                    }
                    className="flex items-center gap-2 text-red-400"
                  >
                    <Trash2 size={18} />
                    Trash
                  </button>

                  <select
                    disabled={busy}
                    aria-label={`Move ${file.name}`}
                    value={file.folder_id || ""}
                    onChange={(event) => {
                      const id = event.target.value;

                      void run(async () => {
                        await moveFile(file.id, id || null);
                      });
                    }}
                    className="bg-slate-800 rounded-lg px-3 py-2"
                  >
                    <option value="">No folder</option>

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
