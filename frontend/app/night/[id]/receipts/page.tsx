"use client";

import { use, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { api, type Receipt } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import {
  WireBox, Pill, WireBtn, WireTopBar, WireInput, WireHr,
} from "@/components/ui/wire";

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
    } finally {
      setParsing(false);
    }
  }

  return (
    <WireBox>
      {/* Receipt header */}
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <div>
          <div
            style={{
              fontFamily: "var(--font-caveat)",
              fontSize: 16,
              fontWeight: 700,
              color: "var(--ink)",
            }}
          >
            {receipt.filename}
          </div>
          <div className="muted">uploaded by {receipt.uploaded_by}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="eur" style={{ fontSize: 16 }}>
            {formatCents(receipt.total_cents)}
          </div>
          <div className="muted">total</div>
        </div>
      </div>

      <WireHr />

      {/* Line items — tap-to-tag style */}
      {receipt.line_items && receipt.line_items.length > 0 ? (
        <div
          style={{
            background: "var(--paper-2)",
            borderRadius: 8,
            padding: "8px 10px",
            fontFamily: "var(--font-inter)",
            fontSize: 13,
          }}
        >
          <div className="tiny" style={{ marginBottom: 6 }}>LINE ITEMS</div>
          {receipt.line_items.map((item, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "4px 0",
                borderBottom:
                  i < receipt.line_items!.length - 1 ? "1px solid var(--paper-3)" : "none",
              }}
            >
              <span style={{ color: "var(--ink-2)" }}>{item.description}</span>
              <span className="eur">{formatCents(item.amount_cents)}</span>
            </div>
          ))}
        </div>
      ) : (
        <WireBtn small onClick={parseAI} disabled={parsing} teal>
          {parsing ? (
            <Loader2 className="animate-spin" style={{ width: 12, height: 12 }} />
          ) : (
            "✨"
          )}{" "}
          Parse with AI
        </WireBtn>
      )}
    </WireBox>
  );
}

export default function ReceiptsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadForm, setUploadForm] = useState({ uploaded_by: "", total_cents: "" });
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => {
    api.receipts.list(id).then(setReceipts).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file || !uploadForm.uploaded_by) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("uploaded_by", uploadForm.uploaded_by);
    formData.append(
      "total_cents",
      String(Math.round(Number(uploadForm.total_cents) * 100))
    );

    setUploading(true);
    try {
      await api.receipts.upload(id, formData);
      setUploadForm({ uploaded_by: "", total_cents: "" });
      if (fileRef.current) fileRef.current.value = "";
      load();
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="flex flex-col flex-1">
      <WireTopBar
        title="Receipts"
        back={
          <Link href={`/night/${id}`} className="tiny" style={{ color: "var(--ink-2)" }}>
            ← back
          </Link>
        }
        right={
          receipts.length > 0 ? (
            <Pill>{receipts.length} receipts</Pill>
          ) : null
        }
      />

      <div className="page-scroll">
        {/* Upload form */}
        <WireBox>
          <div className="tiny" style={{ marginBottom: 10 }}>
            📷 SNAP A RECEIPT
          </div>
          <form onSubmit={upload} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <WireInput
              label="YOUR NAME"
              placeholder="Who's uploading?"
              value={uploadForm.uploaded_by}
              onChange={(e) => setUploadForm((f) => ({ ...f, uploaded_by: e.target.value }))}
              required
            />
            <WireInput
              label="TOTAL AMOUNT (€)"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={uploadForm.total_cents}
              onChange={(e) => setUploadForm((f) => ({ ...f, total_cents: e.target.value }))}
            />
            <div>
              <div className="tiny" style={{ marginBottom: 4 }}>RECEIPT IMAGE</div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*,.pdf"
                required
                style={{
                  fontSize: 12,
                  fontFamily: "var(--font-inter)",
                  color: "var(--ink-2)",
                }}
              />
            </div>
            <WireBtn type="submit" small disabled={uploading}>
              {uploading ? (
                <Loader2 className="animate-spin" style={{ width: 12, height: 12 }} />
              ) : (
                "Upload"
              )}
            </WireBtn>
          </form>
        </WireBox>

        {/* Receipt list */}
        {loading && (
          <div style={{ textAlign: "center", padding: 24 }}>
            <Loader2
              className="animate-spin mx-auto"
              style={{ width: 24, height: 24, color: "var(--accent)" }}
            />
          </div>
        )}

        {!loading && receipts.length === 0 && (
          <WireBox dashed style={{ textAlign: "center", padding: 24 }}>
            <div style={{ fontSize: 32, marginBottom: 6 }}>🧾</div>
            <p className="muted">No receipts yet. Upload your first one above!</p>
          </WireBox>
        )}

        {receipts.map((r) => (
          <ReceiptCard key={r.id} receipt={r} nightId={id} onUpdate={load} />
        ))}

        {receipts.length > 0 && (
          <WireBox dashed>
            <p className="muted">
              Tap &quot;Parse with AI&quot; on any receipt to extract line items automatically.
              Then tag which friends had what.
            </p>
          </WireBox>
        )}
      </div>
    </main>
  );
}
