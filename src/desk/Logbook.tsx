"use client";
// The Dropbook logbook. Every tap asks for the next page; the old page flips up over the
// spiral while the new one streams in. "live" asks the model through /api/page;
// "replay" plays the hand-written pages in fixtures.ts (no model, labelled as replay).
import { Renderer } from "@openuidev/react-lang";
import { useCallback, useEffect, useRef, useState } from "react";
import { programs, route } from "./fixtures";
import { library } from "./library";
import { tools } from "./tools";

type Mode = "live" | "replay";

export function Logbook({ mode }: { mode: Mode }) {
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [screen, setScreen] = useState("start");
  const [flip, setFlip] = useState<{ id: number; html: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const run = useRef(0);
  const pageRef = useRef<HTMLDivElement>(null);

  const open = useCallback(
    async (request: string, turnPage = true) => {
      const id = ++run.current;
      // Copy the page as it looks now; the copy swings up while the next page streams in below.
      if (turnPage && pageRef.current) setFlip({ id: Date.now(), html: pageRef.current.innerHTML });
      setScreen(`${request}:${Date.now()}`);
      setText("");
      setProblem(null);
      setStreaming(true);
      try {
        if (mode === "replay") {
          const r = route(request);
          const full = programs[r.key].replaceAll("{{id}}", r.id ?? "d1");
          for (let i = 24; i < full.length + 24 && run.current === id; i += 24) {
            setText(full.slice(0, i));
            await new Promise((res) => setTimeout(res, 30));
          }
        } else {
          const res = await fetch("/api/page", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ request }),
          });
          if (!res.ok || !res.body) throw new Error(`The page couldn't be written (${res.status}).`);
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let acc = "";
          for (;;) {
            const { done, value } = await reader.read();
            if (done || run.current !== id) break;
            acc += decoder.decode(value, { stream: true });
            setText(acc);
          }
        }
      } catch (e) {
        if (run.current === id) setProblem((e as Error).message);
      } finally {
        if (run.current === id) setStreaming(false);
      }
    },
    [mode],
  );

  useEffect(() => {
    open("Show today", false);
  }, [open]);

  const today = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div>
      <div className="d-phone">
        <div className="d-spiral" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => <i key={i} />)}
        </div>
        <div className="d-book">
          <div className="d-page" ref={pageRef}>
            <div className="d-top">
              <span className="d-display" style={{ fontSize: 15 }}>DROPBOOK · LEKKI HUB</span>
              <span className="d-hand" style={{ fontSize: 17 }}>{streaming ? "writing…" : today}</span>
            </div>
            <Renderer
              key={screen}
              response={text}
              library={library}
              isStreaming={streaming}
              toolProvider={tools}
              onAction={(e) => {
                // @OpenUrl comes to the host; only https links open, in a new tab.
                if (e.type === "open_url") {
                  const url = String(e.params?.url ?? "");
                  if (url.startsWith("https://")) window.open(url, "_blank", "noopener");
                  return;
                }
                if (e.type === "continue_conversation") open(String(e.humanFriendlyMessage ?? "Show today"));
              }}
              onError={(errs) => errs.length && console.warn("openui", errs)}
            />
            {problem ? (
              <div className="d-problem">
                <p className="d-note">{problem}</p>
                <button className="d-btn" onClick={() => open("Show today")}>Try again</button>
              </div>
            ) : null}
          </div>
          {flip ? (
            <div
              key={flip.id}
              className="d-page d-flip"
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: flip.html }}
              onAnimationEnd={(e) => e.target === e.currentTarget && setFlip(null)}
            />
          ) : null}
        </div>
        <div className="d-nav">
          <button className="d-btn d-btn-paper" onClick={() => open("Show today")}>Today</button>
          <button className="d-btn" onClick={() => open("Show open drops")}>On the road</button>
        </div>
      </div>
      <p className="d-label">
        {mode === "live" ? "Live · pages written by the model through OpenUI Gateway" : "Replay · hand-written pages, no model"} · demo company and data
      </p>
    </div>
  );
}
