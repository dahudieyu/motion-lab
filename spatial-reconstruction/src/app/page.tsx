"use client";

import dynamic from "next/dynamic";

const Flora = dynamic(() => import("@/flora/App"), {
  ssr: false,
  loading: () => <div role="status" className="flora-loading">FLORA // MORPH</div>,
});

export default function HomePage() {
  return <div id="root"><Flora /></div>;
}
