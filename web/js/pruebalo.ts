/**
 * /pruebalo (v1 chapter 5, its own page since v2 2026-12-18): Luca's real reader (vendor/luca-tell.js, decision 0011)
 * in the visitor's browser, with the default example accounts. Nothing is sent or stored.
 */
import { mount } from "./tell";

document.documentElement.classList.add("js");
const root = document.querySelector<HTMLElement>("[data-try]");
const ACCOUNTS = [
  { id: "nequi", name: "Nequi", kind: "wallet", institution: "nequi" },
  { id: "davivienda", name: "Davivienda", kind: "savings", institution: "davivienda" },
  { id: "nu", name: "Tarjeta Nu", kind: "credit_card", institution: "nu" },
  { id: "rappicard", name: "RappiCard", kind: "credit_card", institution: "rappicard" },
  { id: "cash", name: "Efectivo", kind: "cash", institution: null as unknown as string },
];
if (root) {
  try {
    mount(root, { accounts: () => ACCOUNTS as never });
  } catch {
    const p = document.createElement("p");
    p.className = "msg msg-error";
    p.textContent = "No pudimos cargar el lector. Recarga la página para probarlo.";
    root.querySelector("[data-try-out]")?.prepend(p);
  }
}
