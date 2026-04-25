import { toast } from "sonner";

export const t = {
  // ── Actions ──────────────────────────────────────────────────────────────
  created: (title: string) => toast.success(`Night out created! 🎉`, { description: title }),
  joined:  (name: string)  => toast.success(`You're in, ${name}! 🎉`, { description: "Pay your share to confirm your spot." }),

  planGenerating: () => toast.loading("AI is planning your night…", { id: "plan", duration: 60_000 }),
  planReady:      () => toast.success("Plan ready! 🗺", { id: "plan" }),
  planFailed:     () => toast.error("Plan generation failed.", { id: "plan" }),

  settlementRunning: () => toast.loading("Executing settlement…", { id: "settle", duration: 30_000 }),
  settlementDone:    (refunded: string) => toast.success(`Settlement done! ${refunded} refunded.`, { id: "settle" }),
  settlementFailed:  () => toast.error("Settlement failed. Try again.", { id: "settle" }),

  receiptUploaded: () => toast.success("Receipt uploaded!"),
  receiptParsed:   () => toast.success("AI parsed the receipt ✓"),
  receiptFailed:   () => toast.error("Could not parse receipt."),

  spendRecorded:  (desc: string) => toast.success(`Spend recorded`, { description: desc }),
  copied:         ()             => toast.success("Link copied to clipboard"),
  confirmed:      (name: string) => toast.success(`${name} confirmed ✓`),
  withdrawn:      (name: string) => toast.info(`${name} withdrew`),

  reservationMessage: () => toast.success("Booking message generated"),
  reservationUpdated: () => toast.success("Reservation updated"),

  topupNeeded: (balance: string) => toast.warning(`Pool running low — ${balance} left`, { duration: 6000 }),

  // ── Errors ───────────────────────────────────────────────────────────────
  balanceLow:  (have: string, need: string) =>
    toast.error("Balance too low to join", { description: `You have ${have}, need ${need}.`, duration: 6000 }),
  networkErr:  (msg?: string) => toast.error(msg ?? "Something went wrong. Is the backend running?"),
  notFound:    ()             => toast.error("Not found."),
};
