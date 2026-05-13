import React, { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { useTranslation } from 'react-i18next';
import { Camera, Image as ImageIcon, ScanText } from 'lucide-react-native';
import { captureWithCamera, pickFromLibrary, type CapturedImage } from '@/lib/camera';
import { uploadReceipt, getReceipt } from '@/lib/api/transactions';
import type { Receipt } from '@zubbi/types';
import { sleep } from '@/lib/utils';

interface Props {
  onReady: (receipt: Receipt) => void;
  onError?: (err: Error) => void;
}

type Phase = 'idle' | 'uploading' | 'processing' | 'done' | 'error';

export function OcrCaptureSheet({ onReady, onError }: Props) {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>('idle');
  const [preview, setPreview] = useState<CapturedImage | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function run(getImage: () => Promise<CapturedImage | null>) {
    try {
      setErrorMsg(null);
      const img = await getImage();
      if (!img) return;
      setPreview(img);
      setPhase('uploading');
      const receipt = await uploadReceipt({
        uri: img.uri,
        mimeType: img.mimeType,
        fileName: img.fileName,
      });
      setPhase('processing');
      // Poll until done
      let current = receipt;
      const start = Date.now();
      while (current.ocrStatus !== 'done' && current.ocrStatus !== 'failed') {
        if (Date.now() - start > 30_000) break;
        await sleep(1200);
        current = await getReceipt(current.id);
      }
      if (current.ocrStatus === 'done') {
        setPhase('done');
        onReady(current);
      } else {
        throw new Error(current.ocrError ?? t('transactions.ocrFailed'));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : t('common.captureFailed');
      setErrorMsg(message);
      setPhase('error');
      onError?.(err instanceof Error ? err : new Error(message));
    }
  }

  if (phase === 'uploading' || phase === 'processing') {
    return (
      <View className="items-center py-12">
        <ActivityIndicator color="#0F766E" size="large" />
        <Text className="text-slate-700 mt-4 font-medium">{t('transactions.readingReceipt')}</Text>
      </View>
    );
  }

  return (
    <View>
      <View className="items-center my-4">
        <View className="w-16 h-16 rounded-full bg-primary-50 items-center justify-center">
          <ScanText size={28} color="#0F766E" />
        </View>
      </View>
      <View className="gap-3">
        <Button
          variant="primary"
          fullWidth
          icon={<Camera size={18} color="#FFFFFF" />}
          label={t('transactions.captureReceipt')}
          onPress={() => run(captureWithCamera)}
        />
        <Button
          variant="secondary"
          fullWidth
          icon={<ImageIcon size={18} color="#0F766E" />}
          label={t('transactions.pickReceipt')}
          onPress={() => run(pickFromLibrary)}
        />
      </View>
      {errorMsg ? (
        <Text className="text-haram text-sm mt-3 text-center">{errorMsg}</Text>
      ) : null}
      {preview ? (
        <Text className="text-slate-400 text-xs mt-4 text-center">
          {preview.width}×{preview.height}
        </Text>
      ) : null}
    </View>
  );
}
