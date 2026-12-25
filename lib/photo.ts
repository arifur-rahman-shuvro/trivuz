"use client";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

// The photo lives in a private bucket: only its owner can read it. Everyone else sees the emoji picture.
const cache = new Map<string, Promise<string | null>>();
const listeners = new Set<() => void>();
const bucket = () => supabase.storage.from("avatars");

export const photoPath = (id: string) => `${id}/photo.jpg`;

function load(path: string) {
  if (!cache.has(path)) cache.set(path, bucket().download(path).then(({ data }) => (data ? URL.createObjectURL(data) : null)));
  return cache.get(path)!;
}

export function useMyPhoto(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const again = () => setVersion((v) => v + 1);
    listeners.add(again);
    return () => { listeners.delete(again); };
  }, []);
  useEffect(() => {
    let live = true;
    if (!path) setUrl(null);
    else load(path).then((u) => live && setUrl(u));
    return () => { live = false; };
  }, [path, version]);
  return url;
}

/** Cuts the middle square out of the picture and shrinks it, so uploads stay tiny. */
async function square(file: File) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256);
  return new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("This picture could not be read."))), "image/jpeg", 0.82));
}

const changed = (path: string) => { cache.delete(path); listeners.forEach((f) => f()); };

export async function savePhoto(id: string, file: File) {
  const path = photoPath(id);
  const { error } = await bucket().upload(path, await square(file), { upsert: true, contentType: "image/jpeg" });
  if (error) throw error;
  const saved = await supabase.from("profiles").update({ photo_path: path }).eq("id", id);
  if (saved.error) throw saved.error;
  changed(path);
}

export async function removePhoto(id: string) {
  const path = photoPath(id);
  const { error } = await bucket().remove([path]);
  if (error) throw error;
  const saved = await supabase.from("profiles").update({ photo_path: null }).eq("id", id);
  if (saved.error) throw saved.error;
  changed(path);
}
