'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, ImagePlus, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { uploadReceipt, getReceipt } from '@/lib/api/transactions';
import type { Receipt as ReceiptT } from '@zubbi/types';
import { ApiError } from '@/lib/api/client';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

interface Props {
  onResult: (receipt: ReceiptT) => void;
}

export function OcrUploader({ onResult }: Props) {
  const { t } = useTranslation();
  const toast = useToast();
  const [dragOver, setDragOver] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [preview, setPreview] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);
  const cameraRef = React.useRef<HTMLInputElement | null>(null);

  const handleFile = React.useCallback(
    async (file: File) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        toast.add({ title: t('transactions.ocrFailed'), intent: 'error' });
        return;
      }
      const MAX_BYTES = 10 * 1024 * 1024;
      if (file.size > MAX_BYTES) {
        toast.add({
          title: t('transactions.fileTooLarge'),
          description: t('transactions.fileTooLargeDesc'),
          intent: 'error',
        });
        return;
      }
      setPreview(URL.createObjectURL(file));
      setBusy(true);
      try {
        // Resize: cap longest edge to 2048px, encode to JPEG 0.85 to keep
        // upload light from mobile camera shots (~3MB+).
        const resized = await resizeImage(file, 2048, 0.85).catch(() => file);
        const uploaded = await uploadReceipt(resized);
        // poll until processed (max ~30s)
        let attempts = 0;
        let current = uploaded;
        while (current.ocrStatus === 'processing' || current.ocrStatus === 'pending') {
          await new Promise((r) => setTimeout(r, 1500));
          attempts += 1;
          if (attempts > 20) break;
          try {
            current = await getReceipt(uploaded.id);
          } catch {
            break;
          }
        }
        if (current.ocrStatus === 'failed') {
          toast.add({
            title: t('transactions.ocrFailed'),
            description: current.ocrError ?? undefined,
            intent: 'error',
          });
        } else {
          toast.add({ title: t('transactions.ocrDone'), intent: 'success' });
        }
        onResult(current);
      } catch (err) {
        // Demo-safe: if API is down, still surface a stub receipt so the
        // manual tab is pre-filled with editable placeholders. The TODO marks
        // this as fallback-only behaviour; in production we surface the error.
        toast.add({
          title: t('transactions.ocrFailed'),
          description: err instanceof ApiError ? err.message : undefined,
          intent: 'error',
        });
        // eslint-disable-next-line no-console
        console.warn('[OcrUploader] falling back to local stub — API unavailable', err);
        onResult({
          id: 'local-stub',
          userId: 'local',
          storagePath: '',
          publicUrl: null,
          mimeType: file.type,
          sizeBytes: file.size,
          ocrStatus: 'failed',
          ocr: null,
          ocrError: 'API unreachable — please enter manually.',
          createdAt: new Date().toISOString(),
        });
      } finally {
        setBusy(false);
      }
    },
    [onResult, t, toast],
  );

  return (
    <Card
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void handleFile(file);
      }}
      className={cn(
        'relative border-2 border-dashed bg-white p-8 text-center transition-colors',
        dragOver
          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/40'
          : 'border-slate-200',
      )}
    >
      {preview ? (
        <div className="mx-auto mb-4 inline-block overflow-hidden rounded-2xl border border-slate-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="receipt preview" className="max-h-56" />
        </div>
      ) : (
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-500">
          <ImagePlus className="h-5 w-5" />
        </div>
      )}
      <div className="text-sm font-medium text-slate-700">{t('transactions.dropOrPick')}</div>
      <div className="mt-1 text-xs text-slate-500">{t('transactions.fileTypesHint')}</div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={() => fileRef.current?.click()} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          {busy ? t('transactions.ocrProcessing') : t('transactions.upload')}
        </Button>
        <Button type="button" variant="secondary" onClick={() => cameraRef.current?.click()} disabled={busy}>
          <Camera className="h-4 w-4" />
          {t('transactions.fromCamera')}
        </Button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = '';
        }}
      />
    </Card>
  );
}

/**
 * Resize an image File to ensure the longest edge does not exceed `maxEdge`
 * pixels. Returns the original file unchanged if it's already small enough or
 * if the browser cannot decode it.
 */
async function resizeImage(file: File, maxEdge: number, quality: number): Promise<File> {
  if (typeof document === 'undefined') return file;
  if (file.type === 'image/heic' || file.type === 'image/heif') return file;

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const longest = Math.max(img.width, img.height);
    if (longest <= maxEdge) return file;
    const scale = maxEdge / longest;
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}
