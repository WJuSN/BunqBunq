"use client";

import { use, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { ChevronLeft, Upload, Loader2, Sparkles, FileText } from "lucide-react";
import { api, type Receipt } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

function ReceiptCard({ receipt, nightId, onUpdate }: { receipt: Receipt; nightId: string; onUpdate: () => void }) {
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
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-violet-500" />
            <CardTitle className="text-sm">{receipt.filename}</CardTitle>
          </div>
          <span className="text-sm font-bold text-zinc-900">{formatCents(receipt.total_cents)}</span>
        </div>
        <p className="text-xs text-zinc-400">uploaded by {receipt.uploaded_by}</p>
      </CardHeader>
      <CardContent>
        {receipt.line_items && receipt.line_items.length > 0 ? (
          <div className="flex flex-col gap-1">
            {receipt.line_items.map((item, i) => (
              <div key={i} className="flex justify-between text-xs">
                <span className="text-zinc-600">{item.description}</span>
                <span className="font-semibold text-zinc-900">{formatCents(item.amount_cents)}</span>
              </div>
            ))}
          </div>
        ) : (
          <Button size="sm" variant="outline" onClick={parseAI} disabled={parsing}>
            {parsing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
            Parse with AI
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export default function ReceiptsPage({ params }: { params: Promise<{ id: string }> }) {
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
    formData.append("total_cents", String(Math.round(Number(uploadForm.total_cents) * 100)));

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
    <main className="flex flex-col flex-1 pb-8">
      <div className="bg-violet-600 text-white px-5 pt-10 pb-6">
        <Link href={`/night/${id}`} className="flex items-center gap-1 text-violet-200 text-sm mb-4">
          <ChevronLeft className="w-4 h-4" /> Dashboard
        </Link>
        <h1 className="text-2xl font-black">Receipts</h1>
        <p className="text-violet-200 text-sm mt-1">Upload receipts and tag who had what.</p>
      </div>

      <div className="px-4 mt-5 flex flex-col gap-4">
        {/* Upload form */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Upload receipt</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={upload} className="flex flex-col gap-3">
              <div>
                <label className="text-xs font-semibold text-zinc-600 mb-1 block">Your name</label>
                <Input
                  placeholder="Who's uploading?"
                  value={uploadForm.uploaded_by}
                  onChange={(e) => setUploadForm((f) => ({ ...f, uploaded_by: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-zinc-600 mb-1 block">Total amount (€)</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={uploadForm.total_cents}
                  onChange={(e) => setUploadForm((f) => ({ ...f, total_cents: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-zinc-600 mb-1 block">Receipt image</label>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="text-sm text-zinc-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-violet-50 file:text-violet-700 file:text-xs file:font-semibold hover:file:bg-violet-100"
                  required
                />
              </div>
              <Button type="submit" size="sm" disabled={uploading}>
                {uploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                Upload
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Receipt list */}
        {loading && <div className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin text-violet-600 mx-auto" /></div>}

        {!loading && receipts.length === 0 && (
          <div className="text-center py-8 text-zinc-400 text-sm">No receipts yet.</div>
        )}

        {receipts.map((r) => (
          <ReceiptCard key={r.id} receipt={r} nightId={id} onUpdate={load} />
        ))}
      </div>
    </main>
  );
}
