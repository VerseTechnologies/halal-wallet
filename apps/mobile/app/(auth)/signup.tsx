import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/ui/Screen';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { signup, requestOtp } from '@/lib/api/auth';
import { isEmail, isTunisianPhone } from '@/lib/utils';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { ApiError } from '@/lib/api/client';

export default function SignupScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const router = useRouter();
  const toast = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+216');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    const e: Record<string, string> = {};
    if (!fullName || fullName.length < 2) e.fullName = t('common.error');
    if (!isEmail(email)) e.email = t('auth.invalidEmail');
    if (!isTunisianPhone(phone)) e.phone = t('auth.invalidPhone');
    if (!password || password.length < 8) e.password = t('auth.minPassword');
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    setSubmitting(true);
    try {
      await signup({ fullName, email, phone, password, locale });
      // Signup returns tokens already (stored in lib/api/auth), so the user is
      // authenticated. We still trigger the phone OTP to verify the number.
      try {
        await requestOtp({ phone });
      } catch {
        // non-fatal
      }
      router.replace({ pathname: '/(auth)/verify-otp', params: { phone } });
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : t('common.signupFailed');
      toast.show('error', message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen scrollable keyboard>
      <View className="pt-6">
        <Text className="text-3xl font-bold text-slate-800 mb-1">{t('auth.signupTitle')}</Text>
        <Text className="text-slate-500 mb-6">{t('auth.loginSubtitle')}</Text>

        <View className="gap-4">
          <Input
            label={t('auth.fullName')}
            value={fullName}
            onChangeText={setFullName}
            error={errors.fullName}
          />
          <Input
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            error={errors.email}
          />
          <Input
            label={t('auth.phone')}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            error={errors.phone}
            hint="+216XXXXXXXX"
          />
          <Input
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            error={errors.password}
          />
          <Button
            label={t('auth.signup')}
            onPress={onSubmit}
            loading={submitting}
            fullWidth
            size="lg"
          />
        </View>

        <View className="items-center mt-8">
          <Link href="/(auth)/login" asChild>
            <Pressable>
              <Text className="text-primary-700 font-semibold">{t('auth.haveAccount')}</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </Screen>
  );
}
