import { createClient } from "@/lib/supabase/client";

export type CloudFile = {
  id: string;
  name: string;
  size: number;
  storage_path: string;
  mime_type: string;
  folder_id: string | null;
  summary: string | null;
  category: string | null;
  tags: string[];
  suggested_folder: string | null;
  created_at: string;
  deleted_at: string | null;
};

const allowedTypes: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  csv: "text/csv",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

export async function uploadFile(
  file: File,
  folderId: string | null = null
) {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Please login first.");
  }

  const extension =
    file.name.split(".").pop()?.toLowerCase() || "";

  const mimeType = allowedTypes[extension];

  if (!mimeType) {
    throw new Error("Unsupported file type.");
  }

  if (file.size === 0) {
    throw new Error("Cannot upload an empty file.");
  }

  if (file.size > 4 * 1024 * 1024) {
    throw new Error("Maximum file size is 4 MB.");
  }

  // Generate SHA-256 hash for duplicate detection.
  const buffer = await file.arrayBuffer();

  const hashBuffer = await crypto.subtle.digest(
    "SHA-256",
    buffer
  );

  const hash = Array.from(new Uint8Array(hashBuffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

  const { data: duplicate, error: duplicateError } =
    await supabase
      .from("files")
      .select("id, name")
      .eq("user_id", user.id)
      .eq("file_hash", hash)
      .maybeSingle();

  if (duplicateError) throw duplicateError;

  if (duplicate) {
    throw new Error(
      `Duplicate file detected: ${duplicate.name}`
    );
  }

  const storagePath =
    `${user.id}/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("user-files")
    .upload(storagePath, file, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from("files")
    .insert({
      user_id: user.id,
      name: file.name,
      storage_path: storagePath,
      mime_type: mimeType,
      size: file.size,
      file_hash: hash,
      folder_id: folderId,
    })
    .select()
    .single();

  if (error) {
    await supabase.storage
      .from("user-files")
      .remove([storagePath]);

    throw error;
  }

  return data as CloudFile;
}

export async function getFiles(trash = false) {
  const supabase = createClient();

  let query = supabase.from("files").select("*");

  query = trash
    ? query.not("deleted_at", "is", null)
    : query.is("deleted_at", null);

  const { data, error } = await query.order(
    "created_at",
    { ascending: false }
  );

  if (error) throw error;

  return data as CloudFile[];
}

export async function renameFile(
  id: string,
  name: string
) {
  const cleaned = name.trim();

  if (!cleaned || cleaned.length > 255) {
    throw new Error("Invalid filename.");
  }

  const { error } = await createClient()
    .from("files")
    .update({ name: cleaned })
    .eq("id", id);

  if (error) throw error;
}

export async function trashFile(id: string) {
  const { error } = await createClient()
    .from("files")
    .update({
      deleted_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw error;
}

export async function restoreFile(id: string) {
  const { error } = await createClient()
    .from("files")
    .update({ deleted_at: null })
    .eq("id", id);

  if (error) throw error;
}

export async function downloadFile(
  path: string,
  name: string
) {
  const { data, error } = await createClient()
    .storage
    .from("user-files")
    .createSignedUrl(path, 60, {
      download: name,
    });

  if (error) throw error;

  window.location.href = data.signedUrl;
}
