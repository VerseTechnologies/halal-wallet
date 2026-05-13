import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/ui/Screen';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/context';
import { login } from '@/lib/api/auth';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/client';
import { Wallet } from 'lucide-react-native';

export default function LoginScreen() {
  const { t } = useTranslation();
  const { onAuthenticated } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({});

  async function onSubmit() {
    const next: typeof errors = {};
    if (!identifier) next.identifier = t('common.error');
    if (!password || password.length < 8) next.password = t('auth.minPassword');
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      const res = await login({ identifier, password });
      await onAuthenticated({ user: res.user, profile: res.profile });
      router.replace(res.profile.onboardingComplete ? '/(tabs)' : '/onboarding');
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : t('common.loginFailed');
      toast.show('error', message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen scrollable keyboard>
      <View className="pt-8">
        <View className="items-center mb-8">
          <View className="w-16 h-16 rounded-3xl bg-primary-700 items-center justify-center mb-3">
            <Wallet size={28} color="#FFFFFF" />
          </View>
          <Text className="text-2xl font-bold text-slate-800">{t('common.appName')}</Text>
        </View>
        <Text className="text-3xl font-bold text-slate-800 mb-1">{t('auth.loginTitle')}</Text>
        <Text className="text-slate-500 mb-6">{t('auth.loginSubtitle')}</Text>

        <View className="gap-4">
          <Input
            label={t('auth.emailOrPhone')}
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            // The field accepts both email and Tunisian phone, so use the
            // default keyboard (has `@` and digits) rather than email-only.
            keyboardType="default"
            error={errors.identifier}
            placeholder="you@halalwallet.tn"
          />
          <Input
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            error={errors.password}
          />
          <Button
            label={t('auth.login')}
            onPress={onSubmit}
            loading={submitting}
            fullWidth
            size="lg"
          />
        </View>

        <View className="items-center mt-8">
          <Link href="/(auth)/signup" asChild>
            <Pressable>
              <Text className="text-primary-700 font-semibold">{t('auth.signupCta')}</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </Screen>
  );
}
