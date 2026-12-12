"use client";
// Day-1 test: our library + Query/Mutation + taps + streaming, with hand-written screens
// standing in for the model (no API key needed yet). Each new screen flips the logbook page.
import { Renderer } from "@openuidev/react-lang";
import { Archivo_Black, Caveat, Space_Grotesk } from "next/font/google";
import { useCallback, useEffect, useRef, useState } from "react";
import { programs, route } from "@/desk/fixtures";
import { library } from "@/desk/library";
import { tools } from "@/desk/tools";
import "@/desk/desk.css";

const display = Archivo_Black({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const body = Space_Grotesk({ subsets: ["latin"], variable: "--font-body" });
const hand = Caveat({ subsets: ["latin"], variable: "--font-hand" });

export default function TestPage() {
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [screen, setScreen] = useState("today");
  const [flip, setFlip] = useState<{ id: number; html: string } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);

  // Feed the program in small chunks to mimic a model streaming it.
  const play = useCallback((key: string, turnPage = true, id = "d1") => {
    if (timer.current) clearInterval(timer.current);
    // Copy the page as it looks now; the copy swings up over the spiral while the next page streams in below.
    if (turnPage && pageRef.current) setFlip({ id: Date.now(), html: pageRef.current.innerHTML });
    const full = programs[key].replaceAll("{{id}}", id);
    let i = 0;
    setScreen(`${key}:${id}:${Date.now()}`);
    setText("");
    setStreaming(true);
    timer.current = setInterval(() => {
      i += 24;
      setText(full.slice(0, i));
      if (i >= full.length) {
        clearInterval(timer.current!);
        setStreaming(false);
      }
    }, 30);
  }, []);

  useEffect(() => {
    play("today", false);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [play]);

  return (
    <main className={`desk ${display.variable} ${body.variable} ${hand.variable}`}>
      <div>
        <div className="d-phone">
          <div className="d-spiral" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => <i key={i} />)}
          </div>
          <div className="d-book">
            <div className="d-page" ref={pageRef}>
              <div className="d-top">
                <span className="d-display" style={{ fontSize: 15 }}>DROPBOOK · LEKKI HUB</span>
                <span className="d-hand" style={{ fontSize: 17 }}>{streaming ? "writing…" : "Fri 11 Dec"}</span>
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
                  if (e.type === "continue_conversation") {
                    const r = route(String(e.humanFriendlyMessage ?? ""));
                    play(r.key, true, r.id);
                  }
                }}
                onError={(errs) => errs.length && console.warn("openui", errs)}
              />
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
            <button className="d-btn d-btn-paper" onClick={() => play("today")}>Today</button>
            <button className="d-btn" onClick={() => play("drops")}>On the road</button>
          </div>
        </div>
        <p className="d-label">Day-1 test · demo company and data · screens hand-written until the model is connected</p>
      </div>
    </main>
  );
}
