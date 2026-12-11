"use client";
// Day-1 test: our library + Query/Mutation + taps + streaming, with hand-written screens
// standing in for the model (no API key needed yet).
import { Renderer } from "@openuidev/react-lang";
import { Anton, Bricolage_Grotesque, Shantell_Sans } from "next/font/google";
import { useCallback, useEffect, useRef, useState } from "react";
import { programs, route } from "@/desk/fixtures";
import { library } from "@/desk/library";
import { tools } from "@/desk/tools";
import "@/desk/desk.css";

const display = Anton({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const body = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-body" });
const hand = Shantell_Sans({ subsets: ["latin"], variable: "--font-hand" });

export default function TestPage() {
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [screen, setScreen] = useState("today");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Feed the program in small chunks to mimic a model streaming it.
  const play = useCallback((key: string) => {
    if (timer.current) clearInterval(timer.current);
    const full = programs[key];
    let i = 0;
    setScreen(key);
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
    play("today");
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [play]);

  return (
    <main className={`desk ${display.variable} ${body.variable} ${hand.variable}`}>
      <div>
        <div className="d-phone">
          <div className="d-stripe" />
          <div className="d-top">
            <span className="d-display" style={{ fontSize: 20 }}>Lekki hub</span>
            <span className="d-hand" style={{ fontSize: 13 }}>{streaming ? "drawing…" : screen}</span>
          </div>
          <Renderer
            key={screen}
            response={text}
            library={library}
            isStreaming={streaming}
            toolProvider={tools}
            onAction={(e) => {
              if (e.type === "continue_conversation") play(route(String(e.humanFriendlyMessage ?? "")));
            }}
            onError={(errs) => errs.length && console.warn("openui", errs)}
          />
          <div className="d-nav">
            <button className="d-btn d-btn-paper" onClick={() => play("today")}>Today</button>
            <button className="d-btn" onClick={() => play("payouts")}>Pay sellers</button>
          </div>
        </div>
        <p className="d-label">Day-1 test · demo company and data · screens hand-written until the model is connected</p>
      </div>
    </main>
  );
}
