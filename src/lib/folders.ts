import { createClient } from "@/lib/supabase/client";

export type CloudFolder = {
  id: string;
  name: string;
  created_at: string;
};

export async function createFolder(name: string) {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  const cleaned = name.trim();

  if (!cleaned || cleaned.length > 100) {
    throw new Error("Invalid folder name.");
  }

  const { error } = await supabase
    .from("folders")
    .insert({
      name: cleaned,
      user_id: user.id,
    });

  if (error) throw error;
}

export async function getFolders() {
  const { data, error } = await createClient()
    .from("folders")
    .select("*")
    .order("name");

  if (error) throw error;

  return data as CloudFolder[];
}

export async function renameFolder(
  id: string,
  name: string
) {
  const cleaned = name.trim();

  if (!cleaned || cleaned.length > 100) {
    throw new Error("Invalid folder name.");
  }

  const { error } = await createClient()
    .from("folders")
    .update({ name: cleaned })
    .eq("id", id);

  if (error) throw error;
}

export async function moveFile(
  fileId: string,
  folderId: string | null
) {
  const { error } = await createClient()
    .from("files")
    .update({ folder_id: folderId })
    .eq("id", fileId);

  if (error) throw error;
}

export async function deleteFolder(id: string) {
  const { error } = await createClient()
    .from("folders")
    .delete()
    .eq("id", id);

  if (error) throw error;
}
