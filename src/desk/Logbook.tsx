"use client";
// The Dropbook logbook. Every tap asks for the next page; the old page flips up over the
// spiral while the new one streams in. "live" asks the model through /api/page;
// "replay" plays the hand-written pages in fixtures.ts (no model, labelled as replay).
// The Morning book shows the pages the dispatcher pinned: each one's program runs again
// against the data when the book opens, so the numbers are fresh and no model is asked.
import { Renderer } from "@openuidev/react-lang";
import { useCallback, useEffect, useRef, useState } from "react";
import { programs, route } from "./fixtures";
import { library } from "./library";
import { isGoodPage, linksIn, preload, rememberedPage, writePage } from "./pages";
import { addPin, isPinned, loadPins, MAX_PINS, pinnedLabel, readsLiveData, removePin, savePins, type Pin } from "./pins";
import { tools } from "./tools";

type Mode = "live" | "replay";

export function Logbook({ mode }: { mode: Mode }) {
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [screen, setScreen] = useState("start");
  const [flip, setFlip] = useState<{ id: number; html: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [cover, setCover] = useState<"open" | "closing" | "closed" | "opening">("open");
  const [saved, setSaved] = useState(false);
  const [view, setView] = useState<"page" | "morning">("page");
  const [request, setRequest] = useState("Show today");
  const [pins, setPins] = useState<Pin[]>([]);
  const [morningAt, setMorningAt] = useState(0);
  const run = useRef(0);
  const pageRef = useRef<HTMLDivElement>(null);

  const open = useCallback(
    async (request: string, turnPage = true) => {
      const id = ++run.current;
      // Copy the page as it looks now; the copy swings up while the next page streams in below.
      if (turnPage && pageRef.current) setFlip({ id: Date.now(), html: pageRef.current.innerHTML });
      setScreen(`${request}:${Date.now()}`);
      setView("page");
      setRequest(request);
      setText("");
      setProblem(null);
      setSaved(false);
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
          // A page written before opens at once (its numbers still load fresh);
          // otherwise the model writes it now and it streams in.
          const known = rememberedPage(request);
          let program: string;
          if (known) {
            for (let i = 1; i <= 4 && run.current === id; i++) {
              setText(known.slice(0, Math.ceil((known.length * i) / 4)));
              await new Promise((res) => setTimeout(res, 40));
            }
            program = known;
          } else {
            program = await writePage(request, (soFar) => run.current === id && setText(soFar));
            if (run.current === id) setText(program);
          }
          // While the dispatcher reads this page, write the ones it links to.
          if (run.current === id) void preload(linksIn(program));
        }
      } catch (e) {
        if (run.current !== id) return;
        // The model couldn't write it (out of free quota, or down): open the hand-written
        // version of this page instead of a blank one, and say so under the book.
        const r = route(request);
        const fallback = programs[r.key]?.replaceAll("{{id}}", r.id ?? "d1");
        if (fallback) {
          setText(fallback);
          setSaved(true);
        } else setProblem((e as Error).message);
      } finally {
        if (run.current === id) setStreaming(false);
      }
    },
    [mode],
  );

  const openMorning = useCallback((turnPage = true) => {
    if (turnPage && pageRef.current) setFlip({ id: Date.now(), html: pageRef.current.innerHTML });
    run.current++;
    setStreaming(false);
    setProblem(null);
    setPins(loadPins());
    setMorningAt(Date.now());
    setView("morning");
  }, []);

  const onAction = useCallback(
    (e: { type: string; params?: Record<string, unknown>; humanFriendlyMessage?: string }) => {
      // @OpenUrl comes to the host; only https links open, in a new tab.
      if (e.type === "open_url") {
        const url = String(e.params?.url ?? "");
        if (!url.startsWith("https://")) return;
        // Phones often block a new tab here; then open it in this tab.
        // Paystack sends the buyer back to this drop when they've paid.
        const tab = window.open(url, "_blank", "noopener");
        if (!tab) window.location.assign(url);
        return;
      }
      if (e.type === "continue_conversation") open(String(e.humanFriendlyMessage ?? "Show today"));
    },
    [open],
  );

  const togglePin = () => {
    // Start from what's saved, so pinning on a page reached another way never drops older pins.
    const saved = loadPins();
    const next = isPinned(saved, request) ? removePin(saved, request) : addPin(saved, request, text);
    setPins(next);
    savePins(next);
  };
  const unpin = (pin: Pin) => {
    const next = removePin(loadPins(), pin.request);
    setPins(next);
    savePins(next);
  };

  useEffect(() => {
    // Back from Paystack (?paid=d3): ask Paystack at once, then open that drop's page.
    const params = new URLSearchParams(window.location.search);
    const back = params.get("paid");
    if (back && /^d\d{1,4}$/.test(back)) {
      params.delete("paid");
      params.delete("trxref");
      params.delete("reference");
      const rest = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
      tools.check_payment({ delivery: back }).catch(() => undefined).finally(() => open(`Collect drop ${back}`, false));
      return;
    }
    // A book with pinned pages opens on them: the dispatcher's morning, ready at once.
    if (loadPins().length) openMorning(false);
    else open("Show today", false);
  }, [open, openMorning]);

  // Left alone, the book closes so nobody at the counter reads the cash figures.
  // ?idle=10 shortens the wait (seconds) for demos; the default is two minutes.
  useEffect(() => {
    const secs = Number(new URLSearchParams(window.location.search).get("idle")) || 120;
    let t = setTimeout(() => setCover((c) => (c === "open" ? "closing" : c)), secs * 1000);
    const awake = () => {
      clearTimeout(t);
      t = setTimeout(() => setCover((c) => (c === "open" ? "closing" : c)), secs * 1000);
    };
    const events = ["pointerdown", "keydown", "input", "wheel"] as const;
    events.forEach((e) => window.addEventListener(e, awake, { passive: true }));
    return () => {
      clearTimeout(t);
      events.forEach((e) => window.removeEventListener(e, awake));
    };
  }, []);

  const today = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="d-wrap">
      <div className="d-phone">
        <div className="d-spiral" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => <i key={i} />)}
        </div>
        <div className="d-book">
          <div className="d-page" ref={pageRef}>
            <div className="d-top">
              <span className="d-display" style={{ fontSize: 15 }}>DROPBOOK · LEKKI HUB</span>
              <span className="d-top-right">
                {view === "page" && !streaming && !problem && readsLiveData(text) && isGoodPage(text) ? (
                  <button
                    className={`d-pin ${isPinned(pins, request) ? "on" : ""}`}
                    onClick={togglePin}
                    aria-pressed={isPinned(pins, request)}
                    title={isPinned(pins, request) ? "Take this page out of the Morning book" : "Pin this page to the Morning book"}
                  >
                    {isPinned(pins, request) ? "Pinned ✓" : "📌 Pin"}
                  </button>
                ) : null}
                <span className="d-hand" style={{ fontSize: 17 }}>{streaming ? "writing…" : view === "morning" ? "good morning" : today}</span>
              </span>
            </div>
            {view === "morning" ? (
              <div className="d-morning">
                <div className="d-morning-head">
                  <span className="d-display d-morning-title">Morning book</span>
                  <span className="d-morning-sub">Your pinned pages with today&apos;s numbers. Nothing is rewritten, so they open at once.</span>
                </div>
                {pins.length === 0 ? (
                  <div className="d-card d-morning-empty">
                    <p className="d-note">Nothing pinned yet.</p>
                    <p>Open any page, like Late or On the road, and tap <b>📌 Pin</b>. It waits here every morning with fresh numbers.</p>
                    <div className="d-btnbar">
                      <button className="d-btn" onClick={() => {
                        const starter = addPin(addPin([], "Show today", programs.today), "Show late deliveries", programs.late);
                        setPins(starter);
                        savePins(starter);
                      }}>Pin Today + Late</button>
                    </div>
                  </div>
                ) : (
                  pins.map((pin) => (
                    <section className="d-pinned" key={pin.key + morningAt} aria-label={pin.title}>
                      <div className="d-pinned-head">
                        <button className="d-pinned-title" onClick={() => open(pin.request)}>{pin.title} →</button>
                        <span className="d-hand d-pinned-when">{pinnedLabel(pin)}</span>
                        <button className="d-pinned-x" aria-label={`Unpin ${pin.title}`} title="Unpin" onClick={() => unpin(pin)}>✕</button>
                      </div>
                      <Renderer response={pin.program} library={library} isStreaming={false} toolProvider={tools} onAction={onAction} />
                    </section>
                  ))
                )}
                {pins.length > 0 && pins.length < MAX_PINS ? <p className="d-note d-morning-tip">Pin more pages with 📌 (up to {MAX_PINS}).</p> : null}
              </div>
            ) : (
            <>
            <Renderer
              key={screen}
              response={text}
              library={library}
              isStreaming={streaming}
              toolProvider={tools}
              onAction={onAction}
              onError={(errs) => errs.length && console.warn("openui", errs)}
            />
            {streaming && text.length < 40 ? (
              <div className="d-writing" aria-label="Writing the page">
                <i /><i /><i /><i />
              </div>
            ) : null}
            {problem ? (
              <div className="d-problem">
                <p className="d-note">{problem}</p>
                <button className="d-btn" onClick={() => open("Show today")}>Try again</button>
              </div>
            ) : null}
            </>
            )}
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
          {cover !== "open" ? (
            <button
              className={`d-cover d-cover-${cover}`}
              aria-label="Open the logbook"
              onClick={() => cover === "closed" && setCover("opening")}
              onAnimationEnd={(e) => e.target === e.currentTarget && setCover(cover === "closing" ? "closed" : "open")}
            >
              <span className="d-cover-band" aria-hidden="true" />
              <span className="d-display d-cover-title">Dropbook</span>
              <span className="d-cover-sub">Lekki Hub · dispatch logbook</span>
              <span className="d-hand d-cover-tap">Tap to open</span>
            </button>
          ) : null}
        </div>
        <div className="d-nav">
          <button className={`d-btn d-btn-paper ${view === "morning" ? "d-btn-on" : ""}`} onClick={() => openMorning()}>☀ Morning</button>
          <button className="d-btn d-btn-paper" onClick={() => open("Show today")}>Today</button>
          <button className="d-btn d-btn-paper" onClick={() => open("Show open drops")}>On road</button>
          <button className="d-btn" onClick={() => open("New order")}>+ Order</button>
          <button className="d-btn d-btn-paper d-btn-icon" aria-label="Close the book" title="Close the book" onClick={() => setCover("closing")}>
            ✕
          </button>
        </div>
      </div>
      <p className="d-label">
        {view === "morning"
          ? "Morning book · pinned pages re-run on today's data, no model call"
          : mode === "replay"
          ? "Replay · hand-written pages, no model"
          : saved
            ? "The page writer is busy, so this is our hand-written page"
            : "Live · pages written by the model through OpenUI Gateway"}{" "}
        · demo company and data
      </p>
    </div>
  );
}
