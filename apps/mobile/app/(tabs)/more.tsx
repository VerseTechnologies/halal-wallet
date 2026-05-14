import React from 'react';
import { View, Text, Pressable, ScrollView, Linking } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Target,
  Settings,
  LogOut,
  Languages,
  HelpCircle,
} from 'lucide-react-native';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { ForwardChevron } from '@/components/ui/BackChevron';
import { useAuth } from '@/lib/auth/context';

const HELP_URL = 'https://halalwallet.tn/help';

export default function MoreScreen() {
  const { t } = useTranslation();
  const { signOut, user } = useAuth();
  const router = useRouter();

  async function doLogout() {
    await signOut();
    router.replace('/(auth)/login');
  }

  function openHelp() {
    Linking.openURL(HELP_URL).catch(() => {
      /* no-op — the dialer/browser may be unavailable on some emulators */
    });
  }

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}>
        <View className="pt-3 mb-5">
          <Text className="text-2xl font-bold text-slate-800">{t('tabs.more')}</Text>
          {user ? <Text className="text-slate-500 mt-1">{user.email}</Text> : null}
        </View>

        <Card padded={false} className="mb-3">
          <Link href="/goals" asChild>
            <Pressable className="px-4 py-4 flex-row items-center">
              <Target size={20} color="#0F766E" />
              <Text className="flex-1 ms-3 text-slate-800 font-medium">{t('goals.title')}</Text>
              <ForwardChevron size={18} color="#94A3B8" />
            </Pressable>
          </Link>
          <View className="h-px bg-slate-100 mx-4" />
          <Link href="/settings" asChild>
            <Pressable className="px-4 py-4 flex-row items-center">
              <Settings size={20} color="#0F766E" />
              <Text className="flex-1 ms-3 text-slate-800 font-medium">{t('settings.title')}</Text>
              <ForwardChevron size={18} color="#94A3B8" />
            </Pressable>
          </Link>
          <View className="h-px bg-slate-100 mx-4" />
          <Link href={{ pathname: '/settings', params: { focus: 'language' } }} asChild>
            <Pressable className="px-4 py-4 flex-row items-center">
              <Languages size={20} color="#0F766E" />
              <Text className="flex-1 ms-3 text-slate-800 font-medium">
                {t('settings.language')}
              </Text>
              <ForwardChevron size={18} color="#94A3B8" />
            </Pressable>
          </Link>
        </Card>

        <Card padded={false} className="mb-3">
          <Pressable onPress={openHelp} className="px-4 py-4 flex-row items-center">
            <HelpCircle size={20} color="#64748B" />
            <Text className="flex-1 ms-3 text-slate-800 font-medium">
              {t('more.help')}
            </Text>
            <ForwardChevron size={18} color="#94A3B8" />
          </Pressable>
        </Card>

        <Pressable onPress={doLogout}>
          <Card padded={false}>
            <View className="px-4 py-4 flex-row items-center">
              <LogOut size={20} color="#DC2626" />
              <Text className="flex-1 ms-3 text-haram font-semibold">{t('settings.logout')}</Text>
            </View>
          </Card>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}
