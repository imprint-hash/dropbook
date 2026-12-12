import { Archivo_Black, Caveat, Space_Grotesk } from "next/font/google";

const display = Archivo_Black({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const body = Space_Grotesk({ subsets: ["latin"], variable: "--font-body" });
const hand = Caveat({ subsets: ["latin"], variable: "--font-hand" });

export const fontVars = `${display.variable} ${body.variable} ${hand.variable}`;
