import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useTranslation } from 'react-i18next';
import { Camera, Image as ImageIcon, RotateCcw, ScanText } from 'lucide-react-native';
import {
  captureWithCamera,
  pickFromLibrary,
  PermissionDeniedError,
  type CapturedImage,
} from '@/lib/camera';
import { uploadReceipt, getReceipt } from '@/lib/api/transactions';
import type { Receipt } from '@zubbi/types';
import { sleep } from '@/lib/utils';

interface Props {
  onReady: (receipt: Receipt) => void;
  onError?: (err: Error) => void;
}

type Phase = 'idle' | 'preview' | 'uploading' | 'processing' | 'done' | 'error';

export function OcrCaptureSheet({ onReady, onError }: Props) {
  const { t } = useTranslation();
  const toast = useToast();
  const [phase, setPhase] = useState<Phase>('idle');
  const [preview, setPreview] = useState<CapturedImage | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  async function pick(getImage: () => Promise<CapturedImage | null>) {
    try {
      setErrorMsg(null);
      const img = await getImage();
      if (!img) return;
      setPreview(img);
      setPhase('preview');
    } catch (err) {
      if (err instanceof PermissionDeniedError) {
        const msg = t('common.cameraPermission');
        toast.show('error', msg);
        if (!err.canAskAgain) {
          // Wait a tick so the toast renders, then offer to open Settings.
          setTimeout(() => {
            Linking.openSettings().catch(() => {});
          }, 100);
        }
        setErrorMsg(msg);
        setPhase('error');
        onError?.(err);
        return;
      }
      const message = err instanceof Error ? err.message : t('common.captureFailed');
      setErrorMsg(message);
      setPhase('error');
      onError?.(err instanceof Error ? err : new Error(message));
    }
  }

  async function confirmAndUpload() {
    if (!preview) return;
    abortRef.current = new AbortController();
    const { signal } = abortRef.current;
    try {
      setErrorMsg(null);
      setPhase('uploading');
      const receipt = await uploadReceipt({
        uri: preview.uri,
        mimeType: preview.mimeType,
        fileName: preview.fileName,
        signal,
      });
      if (!mountedRef.current || signal.aborted) return;
      setPhase('processing');
      let current = receipt;
      const start = Date.now();
      while (current.ocrStatus !== 'done' && current.ocrStatus !== 'failed') {
        if (signal.aborted || !mountedRef.current) return;
        if (Date.now() - start > 30_000) break;
        await sleep(1200);
        if (signal.aborted || !mountedRef.current) return;
        current = await getReceipt(current.id, { signal });
      }
      if (!mountedRef.current) return;
      if (current.ocrStatus === 'done') {
        setPhase('done');
        onReady(current);
      } else {
        throw new Error(current.ocrError ?? t('transactions.ocrFailed'));
      }
    } catch (err) {
      if (signal.aborted) return; // intentional cleanup, not an error
      const message = err instanceof Error ? err.message : t('common.captureFailed');
      if (!mountedRef.current) return;
      setErrorMsg(message);
      setPhase('error');
      onError?.(err instanceof Error ? err : new Error(message));
    }
  }

  function retake() {
    abortRef.current?.abort();
    setPreview(null);
    setErrorMsg(null);
    setPhase('idle');
  }

  if (phase === 'uploading' || phase === 'processing') {
    return (
      <View className="items-center py-12">
        {preview ? (
          <Image
            source={{ uri: preview.uri }}
            style={{ width: 160, height: 200, borderRadius: 12, marginBottom: 16 }}
            resizeMode="cover"
          />
        ) : null}
        <ActivityIndicator color="#0F766E" size="large" />
        <Text className="text-slate-700 mt-4 font-medium">{t('transactions.readingReceipt')}</Text>
        <View className="mt-4">
          <Button label={t('common.cancel')} variant="ghost" onPress={retake} />
        </View>
      </View>
    );
  }

  if (phase === 'preview' && preview) {
    return (
      <View className="items-center">
        <Image
          source={{ uri: preview.uri }}
          style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 16, marginBottom: 16 }}
          resizeMode="cover"
        />
        <View className="flex-row gap-3 w-full">
          <View className="flex-1">
            <Button
              label={t('transactions.retake')}
              variant="ghost"
              icon={<RotateCcw size={16} color="#0F766E" />}
              onPress={retake}
              fullWidth
            />
          </View>
          <View className="flex-1">
            <Button
              label={t('transactions.useThis')}
              variant="primary"
              onPress={confirmAndUpload}
              fullWidth
            />
          </View>
        </View>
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
          onPress={() => pick(captureWithCamera)}
        />
        <Button
          variant="secondary"
          fullWidth
          icon={<ImageIcon size={18} color="#0F766E" />}
          label={t('transactions.pickReceipt')}
          onPress={() => pick(pickFromLibrary)}
        />
      </View>
      {errorMsg ? (
        <Text className="text-haram text-sm mt-3 text-center">{errorMsg}</Text>
      ) : null}
    </View>
  );
}
