"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  Check,
  Lock,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { paymentRecipient, accounts } from "@/lib/mock-data";
import { formatCurrency, cn } from "@/lib/utils";

export default function PaymentScreen() {
  const router = useRouter();
  const [selectedAccount, setSelectedAccount] = useState(0);
  const [note, setNote] = useState(paymentRecipient.description);
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);

  const fromAccount = accounts[selectedAccount];

  function handlePay() {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setConfirmed(true);
      setTimeout(() => router.push("/home"), 1800);
    }, 1200);
  }

  if (confirmed) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#2CC263] px-6">
        <div className="flex flex-col items-center gap-5 text-white text-center">
          <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center">
            <Check className="w-10 h-10 text-white" strokeWidth={3} />
          </div>
          <div>
            <p className="text-2xl font-extrabold">Payment sent!</p>
            <p className="text-white/70 mt-1">
              {formatCurrency(paymentRecipient.amount)} to{" "}
              {paymentRecipient.name}
            </p>
          </div>
          <p className="text-sm text-white/50">Returning to home…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#F5F5F7]">
      {/* ── Header ── */}
      <header className="sticky top-0 z-30 bg-[#F5F5F7] px-5 pt-12 pb-3">
        <div className="max-w-sm mx-auto flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="w-9 h-9 rounded-full bg-white shadow-sm flex items-center justify-center hover:bg-gray-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-gray-700" strokeWidth={2} />
          </button>
          <h1 className="text-base font-bold text-gray-900">
            Confirm Payment
          </h1>
        </div>
      </header>

      <div className="flex-1 px-5 max-w-sm mx-auto w-full space-y-4 pb-8">
        {/* ── Recipient card ── */}
        <div className="bg-white rounded-3xl p-6 shadow-[0_1px_6px_rgba(0,0,0,0.07)] flex flex-col items-center gap-3">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center text-white text-xl font-bold shadow-sm"
            style={{ backgroundColor: paymentRecipient.avatarBg }}
          >
            {paymentRecipient.avatarInitials}
          </div>
          <div className="text-center">
            <p className="font-bold text-gray-900 text-base">
              {paymentRecipient.name}
            </p>
            <p className="text-sm text-gray-400">{paymentRecipient.email}</p>
          </div>

          {/* Amount */}
          <div className="mt-1">
            <p className="text-4xl font-extrabold text-gray-900 text-center tracking-tight">
              {formatCurrency(paymentRecipient.amount, paymentRecipient.currency)}
            </p>
            <p className="text-xs text-gray-400 text-center mt-1">
              {paymentRecipient.currency} · Instant transfer
            </p>
          </div>
        </div>

        {/* ── From account ── */}
        <div className="bg-white rounded-2xl overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
          <div className="px-4 py-3 border-b border-gray-50">
            <p className="text-xs text-gray-400 uppercase tracking-wide font-medium">
              Pay from
            </p>
          </div>
          {accounts.map((acc, i) => (
            <button
              key={acc.id}
              onClick={() => setSelectedAccount(i)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3.5 transition-colors text-left",
                selectedAccount === i ? "bg-[#2CC263]/5" : "hover:bg-gray-50"
              )}
            >
              <div
                className="w-9 h-9 rounded-xl flex-shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${acc.color}, ${acc.color}88)`,
                }}
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900">
                  {acc.name}
                </p>
                <p className="text-xs text-gray-400">
                  {formatCurrency(acc.balance)} available
                </p>
              </div>
              {selectedAccount === i && (
                <Check
                  className="w-4 h-4 text-[#2CC263] flex-shrink-0"
                  strokeWidth={2.5}
                />
              )}
            </button>
          ))}
        </div>

        {/* ── Note ── */}
        <div className="bg-white rounded-2xl overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
          <div className="px-4 py-3 border-b border-gray-50">
            <p className="text-xs text-gray-400 uppercase tracking-wide font-medium">
              Note
            </p>
          </div>
          <div className="px-4 py-3">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full text-sm text-gray-900 bg-transparent outline-none placeholder-gray-300"
              placeholder="Add a note…"
              maxLength={140}
            />
          </div>
        </div>

        {/* ── Summary row ── */}
        <div className="bg-white rounded-2xl px-4 py-4 shadow-[0_1px_4px_rgba(0,0,0,0.06)] space-y-2.5">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">Recipient</span>
            <span className="text-sm font-semibold text-gray-900">
              {paymentRecipient.name}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">Amount</span>
            <span className="text-sm font-semibold text-gray-900">
              {formatCurrency(paymentRecipient.amount)}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">Fee</span>
            <span className="text-sm font-semibold text-[#2CC263]">Free</span>
          </div>
          <div className="h-px bg-gray-100" />
          <div className="flex justify-between items-center">
            <span className="text-sm font-bold text-gray-900">Total</span>
            <span className="text-sm font-extrabold text-gray-900">
              {formatCurrency(paymentRecipient.amount)}
            </span>
          </div>
        </div>

        {/* ── Security note ── */}
        <div className="flex items-start gap-2.5 px-1">
          <Lock className="w-3.5 h-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-gray-400 leading-snug">
            Payment is protected by bunq&apos;s 256-bit encryption and requires
            biometric or PIN confirmation.
          </p>
        </div>
      </div>

      {/* ── CTA ── */}
      <div className="sticky bottom-16 left-0 right-0 px-5 pb-4 pt-2 bg-gradient-to-t from-[#F5F5F7] to-transparent max-w-sm mx-auto w-full">
        <Button
          onClick={handlePay}
          disabled={loading}
          size="lg"
          className="w-full text-base font-bold"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              Processing…
            </span>
          ) : (
            `Pay ${formatCurrency(paymentRecipient.amount)}`
          )}
        </Button>
      </div>
    </div>
  );
}
