import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import {
  Commissioner,
  Noto_Naskh_Arabic,
  Noto_Nastaliq_Urdu,
  Red_Hat_Display,
} from "next/font/google";

// Existing boilerplate fonts
export const geistSans = GeistSans;
export const geistMono = GeistMono;

// NeuroVox Radiology Workstation typography (self-hosted via next/font)
export const neurovoxDisplayFont = Red_Hat_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-nv-display",
  display: "swap",
});

export const neurovoxBodyFont = Commissioner({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-nv-body",
  display: "swap",
});

// Urdu font - Noto Nastaliq Urdu for Urdu language
export const urduFont = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-urdu",
  display: "swap",
});

// Arabic font - Noto Naskh Arabic for Arabic language
export const arabicFont = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});
