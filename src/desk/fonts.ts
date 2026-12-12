import { Caveat, Fraunces, Manrope } from "next/font/google";

const display = Fraunces({ weight: ["700", "900"], style: ["normal", "italic"], subsets: ["latin"], variable: "--font-display" });
const body = Manrope({ subsets: ["latin"], variable: "--font-body" });
const hand = Caveat({ subsets: ["latin"], variable: "--font-hand" });

export const fontVars = `${display.variable} ${body.variable} ${hand.variable}`;
