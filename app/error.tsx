"use client";
import { useEffect } from "react";
import { report } from "@/ui/ErrorReport";

/** Anything that crashes lands here. Answers already sent are safe on the server. */
export default function Error({ error, reset }: { error: globalThis.Error; reset: () => void }) {
  useEffect(() => report("error", error.message), [error]);
  return (
    <main className="mx-auto max-w-md p-6 space-y-3 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="muted">Your saved answers are safe.</p>
      <button className="btn btn-primary w-full" onClick={reset}>Try again</button>
      <button className="btn w-full" onClick={() => location.assign("/")}>Go to Home</button>
    </main>
  );
}
