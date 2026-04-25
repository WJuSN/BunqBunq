"use client";

import { use, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { Loader2, ChevronLeft } from "lucide-react";
import { api, type Receipt } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import { t } from "@/lib/toast";
import { PageTransition } from "@/components/motion/page-transition";
import { FadeList, FadeItem } from "@/components/motion/fade-stagger";

function ReceiptCard({
  receipt,
  nightId,
  onUpdate,
}: {
  receipt: Receipt;
  nightId: string;
  onUpdate: () => void;
}) {
  const [parsing, setParsing] = useState(false);

  async function parseAI() {
    setParsing(true);
    try {
      await api.receipts.parseAI(nightId, receipt.id);
      onUpdate();
      t.receiptParsed();
    } catch {
      t.receiptFailed();
    } finally {
      setParsing(false);
    }
  }

  return (
    <div className="bg-[#1C1C1E] rounded-2xl p-4">
      <div className="flex justify-between items-start mb-3">
        <div className="flex-1 min-w-0">
          <p className="text-white font-bold text-[15px] leading-snug">{receipt.filename}</p>
          <p className="text-[#7A7A7A] text-[12px] mt-0.5">uploaded by {receipt.uploaded_by}</p>
        </div>
        <div className="text-right flex-shrink-0 ml-2">
          <p className="text-white font-bold text-[16px] tabular-nums">{formatCents(receipt.total_cents)}</p>
          <p className="text-[#7A7A7A] text-[11px]">total</p>
        </div>
      </div>

      <div className="h-px bg-[#2C2C2E] mb-3" />

      {receipt.line_items && receipt.line_items.length > 0 ? (
        <div className="bg-[#2A2A2A] rounded-xl p-3">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-2">Line items</p>
          {receipt.line_items.map((item, i) => (
            <div
              key={i}
              className="flex justify-between items-center py-1.5 border-b border-[#333] last:border-0 text-[12px]"
            >
              <span className="text-[#7A7A7A]">{item.description}</span>
              <span className="text-white font-bold tabular-nums">{formatCents(item.amount_cents)}</span>
            </div>
          ))}
        </div>
      ) : (
        <button
          onClick={parseAI}
          disabled={parsing}
          className="py-2 px-4 rounded-xl text-[13px] font-semibold disabled:opacity-40"
          style={{ backgroundColor: "#4A8FF520", color: "#4A8FF5" }}
        >
          {parsing ? (
            <Loader2 className="animate-spin w-4 h-4 inline-block mr-1" />
          ) : (
            "✨"
          )}{" "}
          Parse with AI
        </button>
      )}
    </div>
  );
}

export default function ReceiptsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadForm, setUploadForm] = useState({ uploaded_by: "", total_cents: "" });
  const [fileName, setFileName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => {
    api.receipts.list(id).then(setReceipts).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!uploadForm.uploaded_by) {
      t.networkErr("Enter your name first.");
      return;
    }
    if (!file) {
      t.networkErr("Select a receipt image first.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("uploaded_by", uploadForm.uploaded_by);
    formData.append("total_cents", String(Math.round(Number(uploadForm.total_cents || "0") * 100)));

    setUploading(true);
    try {
      await api.receipts.upload(id, formData);
      setUploadForm({ uploaded_by: "", total_cents: "" });
      setFileName("");
      if (fileRef.current) fileRef.current.value = "";
      load();
      t.receiptUploaded();
    } catch {
      t.networkErr("Upload failed. Check that the backend is running.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <PageTransition>
    <div className="flex flex-col bg-black min-h-full text-white">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-2">
        <Link href={`/night/${id}`} className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </Link>
        <h1 className="text-[17px] font-semibold">Receipts</h1>
        {receipts.length > 0 ? (
          <span
            className="text-[11px] font-semibold px-2.5 py-1 rounded-full"
            style={{ backgroundColor: "#2A2A2A", color: "#7A7A7A" }}
          >
            {receipts.length}
          </span>
        ) : (
          <div className="w-8" />
        )}
      </header>

      <div className="px-4 pb-8 flex flex-col gap-3">
        {/* Upload form */}
        <div className="bg-[#1C1C1E] rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-4">📷 Snap a receipt</p>
          <form onSubmit={upload} className="flex flex-col gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">Your name</label>
              <input
                className="wire-input"
                placeholder="Who's uploading?"
                value={uploadForm.uploaded_by}
                onChange={(e) => setUploadForm((f) => ({ ...f, uploaded_by: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">Total amount (€)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="wire-input"
                placeholder="0.00"
                value={uploadForm.total_cents}
                onChange={(e) => setUploadForm((f) => ({ ...f, total_cents: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">Receipt image</label>
              <label
                className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-[13px] font-semibold cursor-pointer"
                style={{ backgroundColor: "#2A2A2A", color: fileName ? "#ffffff" : "#7A7A7A", border: "1px dashed #3A3A3A" }}
              >
                📷 {fileName || "Tap to choose file"}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={uploading}
              className="py-3 rounded-xl bg-[#2A2A2A] text-[13px] font-semibold text-white disabled:opacity-40"
            >
              {uploading ? <Loader2 className="animate-spin w-4 h-4 mx-auto" /> : "Upload receipt"}
            </button>
          </form>
        </div>

        {/* Loading */}
        {loading && (
          <div className="text-center py-8">
            <Loader2 className="animate-spin mx-auto w-6 h-6" style={{ color: "#2CC263" }} />
          </div>
        )}

        {/* Empty state */}
        {!loading && receipts.length === 0 && (
          <div className="bg-[#1C1C1E] rounded-2xl p-8 text-center border border-dashed border-[#2C2C2E]">
            <div className="text-[32px] mb-2">🧾</div>
            <p className="text-[13px] text-[#7A7A7A]">No receipts yet. Upload your first one above!</p>
          </div>
        )}

        {/* Receipt list */}
        <FadeList>
        {receipts.map((r) => (
          <FadeItem key={r.id}>
          <ReceiptCard receipt={r} nightId={id} onUpdate={load} />
          </FadeItem>
        ))}
        </FadeList>

        {receipts.length > 0 && (
          <div className="bg-[#1C1C1E] rounded-2xl p-4 border border-dashed border-[#2C2C2E]">
            <p className="text-[13px] text-[#7A7A7A] leading-snug">
              Tap &quot;Parse with AI&quot; on any receipt to extract line items automatically.
              Then tag which friends had what.
            </p>
          </div>
        )}
      </div>
    </div>
    </PageTransition>
  );
}
