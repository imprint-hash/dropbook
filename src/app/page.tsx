// Dropbook, live: every page is written by AI in OpenUI Lang (OpenUI Gateway first, Nebius as backup).
import { Logbook } from "@/desk/Logbook";
import { fontVars } from "@/desk/fonts";
import "@/desk/desk.css";

export default function Home() {
  return (
    <main className={`desk ${fontVars}`}>
      <Logbook mode="live" />
    </main>
  );
}
