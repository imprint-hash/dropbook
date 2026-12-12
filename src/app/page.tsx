// Dropbook, live: every page is written by the model through OpenUI Gateway.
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
