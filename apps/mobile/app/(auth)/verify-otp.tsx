import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/ui/Screen';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { requestOtp, verifyOtp } from '@/lib/api/auth';
import { useAuth } from '@/lib/auth/context';
import { ApiError } from '@/lib/api/client';

const LEN = 6;

export default function VerifyOtpScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ phone?: string }>();
  const phone = params.phone ?? '';
  const router = useRouter();
  const toast = useToast();
  const { onAuthenticated } = useAuth();

  const [digits, setDigits] = useState<string[]>(Array(LEN).fill(''));
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const inputs = useRef<Array<TextInput | null>>([]);

  useEffect(() => {
    inputs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setInterval(() => setSecondsLeft((n) => n - 1), 1000);
    return () => clearInterval(id);
  }, [secondsLeft]);

  function setDigit(i: number, v: string) {
    const cleaned = v.replace(/\D/g, '');

    // Paste / iOS SMS autofill path: 6+ digits arrive at once. Distribute
    // across all inputs starting at slot 0, focus the last input, and submit.
    if (cleaned.length >= LEN) {
      const next = cleaned.slice(0, LEN).split('');
      setDigits(next);
      inputs.current[LEN - 1]?.focus();
      submit(next.join(''));
      return;
    }

    // Multi-digit paste at a non-first slot: fill from `i` onward.
    if (cleaned.length > 1) {
      const next = [...digits];
      for (let k = 0; k < cleaned.length && i + k < LEN; k++) {
        next[i + k] = cleaned[k] ?? '';
      }
      setDigits(next);
      const focusIdx = Math.min(LEN - 1, i + cleaned.length);
      inputs.current[focusIdx]?.focus();
      if (next.every((d) => d !== '')) submit(next.join(''));
      return;
    }

    // Single-digit (typing) path — keep existing auto-advance.
    const single = cleaned.slice(-1);
    const next = [...digits];
    next[i] = single;
    setDigits(next);
    if (single && i < LEN - 1) {
      inputs.current[i + 1]?.focus();
    }
    if (next.every((d) => d !== '')) {
      submit(next.join(''));
    }
  }

  function onKey(i: number, key: string) {
    if (key === 'Backspace' && !digits[i] && i > 0) {
      inputs.current[i - 1]?.focus();
    }
  }

  async function submit(code: string) {
    if (code.length !== LEN || !phone) return;
    setSubmitting(true);
    try {
      const res = await verifyOtp({ phone, code });
      await onAuthenticated({ user: res.user, profile: res.profile });
      router.replace(res.profile.onboardingComplete ? '/(tabs)' : '/onboarding');
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Verify failed';
      toast.show('error', message);
    } finally {
      setSubmitting(false);
    }
  }

  async function resend() {
    if (secondsLeft > 0 || !phone) return;
    try {
      await requestOtp({ phone });
      toast.show('success', t('common.success'));
      setSecondsLeft(60);
    } catch (err) {
      toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
    }
  }

  return (
    <Screen scrollable keyboard>
      <View className="pt-6">
        <Text className="text-3xl font-bold text-slate-800 mb-1">{t('auth.verifyTitle')}</Text>
        <Text className="text-slate-500 mb-8">
          {t('auth.verifySubtitle', { phone })}
        </Text>

        <View className="flex-row gap-2 mb-6">
          {Array.from({ length: LEN }).map((_, i) => (
            <TextInput
              key={i}
              ref={(r) => {
                inputs.current[i] = r;
              }}
              value={digits[i]}
              onChangeText={(v) => setDigit(i, v)}
              onKeyPress={(e) => onKey(i, e.nativeEvent.key)}
              keyboardType="number-pad"
              // First input accepts the entire 6-digit paste / SMS autofill;
              // remaining inputs cap to a single digit (typing path).
              maxLength={i === 0 ? LEN : 1}
              textContentType={i === 0 ? 'oneTimeCode' : 'none'}
              autoComplete={i === 0 ? 'sms-otp' : 'off'}
              importantForAutofill={i === 0 ? 'yes' : 'no'}
              textAlign="center"
              // OTP digit fill direction stays LTR by convention, even in
              // Arabic. `style.writingDirection: 'ltr'` is not a typed RN
              // ViewStyle property; force textAlign + LTR strong-mark instead.
              className="flex-1 h-14 bg-white border border-slate-200 rounded-2xl text-2xl font-bold text-slate-800"
            />
          ))}
        </View>

        <Button
          label={t('auth.verify')}
          fullWidth
          size="lg"
          loading={submitting}
          onPress={() => submit(digits.join(''))}
        />

        <View className="items-center mt-6">
          <Pressable onPress={resend} disabled={secondsLeft > 0}>
            <Text
              className={
                secondsLeft > 0 ? 'text-slate-400' : 'text-primary-700 font-semibold'
              }
            >
              {secondsLeft > 0
                ? t('auth.resendIn', { seconds: secondsLeft })
                : t('auth.resend')}
            </Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}
