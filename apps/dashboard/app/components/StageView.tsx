"use client";
// Loads the WebGL scene on the client only; falls back to the CSS stage if WebGL fails.
import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";
import type { Story } from "../lib";
import { Stage } from "../Stage";
import type { SceneProps } from "./Scene3D";

const Scene3D = dynamic(() => import("./Scene3D"), { ssr: false, loading: () => <div className="scene-loading" /> });

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function webgl(): boolean {
  if (typeof document === "undefined") return true;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function StageView(props: SceneProps & { coords?: string }) {
  const fallback = <Stage story={props.story as Story} coords={props.coords ?? ""} />;
  if (!webgl()) return fallback;
  return (
    <Boundary fallback={fallback}>
      <Scene3D {...props} />
    </Boundary>
  );
}
