import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BackChevron } from '@/components/ui/BackChevron';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { useAuth } from '@/lib/auth/context';
import { cn } from '@/lib/utils';
import type { AppLocale } from '@/lib/i18n/config';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { locale, setLocale, arabicNumerals, setArabicNumerals } = useLocale();
  const { signOut } = useAuth();
  const [restarting, setRestarting] = useState(false);
  const [manualRestart, setManualRestart] = useState(false);

  async function changeLanguage(next: AppLocale) {
    const res = await setLocale(next);
    if (!res.needsReload) return;
    if (res.canAutoReload) {
      setRestarting(true);
    } else {
      setManualRestart(true);
    }
  }

  async function doLogout() {
    await signOut();
    router.replace('/(auth)/login');
  }

  if (restarting) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#0F766E" size="large" />
          <Text className="text-slate-700 mt-4">{t('settings.restartingArabic')}</Text>
        </View>
      </Screen>
    );
  }

  if (manualRestart) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-slate-800 text-lg font-bold mb-2 text-center">
            {t('settings.manualRestartTitle')}
          </Text>
          <Text className="text-slate-600 text-center mb-6">
            {t('settings.manualRestartBody')}
          </Text>
          <Button
            label={t('settings.continueWithoutRestart')}
            variant="ghost"
            onPress={() => setManualRestart(false)}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 80 }}>
        <View className="pt-3 flex-row items-center mb-4">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white items-center justify-center"
          >
            <BackChevron size={20} color="#334155" />
          </Pressable>
          <Text className="text-xl font-bold text-slate-800 ms-3">{t('settings.title')}</Text>
        </View>

        <Card className="mb-4">
          <Text className="text-slate-800 font-semibold mb-3">{t('settings.language')}</Text>
          <View className="flex-row gap-2">
            {(['en', 'fr', 'ar'] as const).map((lc) => (
              <Pressable
                key={lc}
                onPress={() => changeLanguage(lc)}
                className={cn(
                  'flex-1 py-3 rounded-2xl border items-center',
                  locale === lc ? 'bg-primary-700 border-primary-700' : 'bg-white border-slate-200',
                )}
              >
                <Text
                  className={cn(
                    'font-semibold',
                    locale === lc ? 'text-white' : 'text-slate-700',
                  )}
                >
                  {lc === 'en' ? 'English' : lc === 'fr' ? 'Français' : 'العربية'}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card className="mb-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-slate-800 font-medium flex-1 me-3">
              {t('settings.arabicNumerals')}
            </Text>
            <Switch
              value={arabicNumerals}
              onValueChange={setArabicNumerals}
              trackColor={{ true: '#0F766E', false: '#CBD5E1' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </Card>

        <Button label={t('settings.logout')} variant="danger" onPress={doLogout} fullWidth />
      </ScrollView>
    </Screen>
  );
}
