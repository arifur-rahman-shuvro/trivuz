"use client";
import Link from "next/link";
import Back from "./Back";

export default function Page() {
  return (
    <>
      <div className="pp-sub">
        <Back title="Image Based Qs" />
        <div className="pp-soon">
          <img src="/practice/i-picture.webp" alt="" aria-hidden="true" />
          <b>Coming soon</b>
          <p>Practising only picture questions is not ready yet. Picture questions still appear in your normal tests.</p>
          <Link href="/practice/custom" className="btn btn-primary">Build a test instead</Link>
        </div>
      </div>
    </>
  );
}
