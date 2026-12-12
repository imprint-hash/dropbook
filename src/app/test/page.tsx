// Replay mode: the hand-written pages, no model call. Useful offline and for the checks.
import { Logbook } from "@/desk/Logbook";
import { fontVars } from "@/desk/fonts";
import "@/desk/desk.css";

export default function ReplayPage() {
  return (
    <main className={`desk ${fontVars}`}>
      <Logbook mode="replay" />
    </main>
  );
}
