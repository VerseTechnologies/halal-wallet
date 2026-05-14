import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Switch,
  Alert,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { RefreshCw, Trash2, Wallet } from 'lucide-react-native';
import { BackChevron } from '@/components/ui/BackChevron';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { useAuth } from '@/lib/auth/context';
import { updateProfile } from '@/lib/api/profile';
import { reclassifyAll } from '@/lib/api/transactions';
import { listAccounts, deleteAccount } from '@/lib/api/accounts';
import { listGoals } from '@/lib/api/goals';
import { ApiError } from '@/lib/api/client';
import { formatDT } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { AppLocale } from '@/lib/i18n/config';
import type { Account, SavingsGoal } from '@zubbi/types';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { locale, setLocale, arabicNumerals, setArabicNumerals } = useLocale();
  const { signOut, profile, refresh } = useAuth();
  const toast = useToast();
  const params = useLocalSearchParams<{ focus?: string }>();

  const [restarting, setRestarting] = useState(false);
  const [manualRestart, setManualRestart] = useState(false);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [reclassifyBusy, setReclassifyBusy] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const languageOffsetRef = useRef<number>(0);
  const [highlightLanguage, setHighlightLanguage] = useState(false);

  const reloadAccounts = useCallback(() => {
    listAccounts()
      .then(setAccounts)
      .catch(() => setAccounts([]));
  }, []);

  useEffect(() => {
    listGoals()
      .then(setGoals)
      .catch(() => setGoals([]));
    reloadAccounts();
  }, [reloadAccounts]);

  // When opened via `?focus=language`, scroll to the language card and pulse it.
  useEffect(() => {
    if (params.focus !== 'language') return;
    // Allow layout pass then scroll. The y-offset is captured via onLayout.
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: languageOffsetRef.current, animated: true });
      setHighlightLanguage(true);
      setTimeout(() => setHighlightLanguage(false), 1600);
    }, 60);
    return () => clearTimeout(timer);
  }, [params.focus]);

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

  async function onToggleRoundUp(enabled: boolean) {
    try {
      await updateProfile({ roundUpEnabled: enabled });
      await refresh();
    } catch (err) {
      toast.show('error', err instanceof ApiError ? err.message : t('common.errorTitle'));
    }
  }

  async function onPickRoundUpGoal(goalId: string) {
    try {
      await updateProfile({ defaultRoundUpGoalId: goalId, roundUpEnabled: true });
      await refresh();
      toast.show('success', t('common.success'));
    } catch (err) {
      toast.show('error', err instanceof ApiError ? err.message : t('common.errorTitle'));
    }
  }

  function onReclassifyAll() {
    Alert.alert(
      t('settings.reclassifyAll.confirmTitle'),
      t('settings.reclassifyAll.confirmBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.confirm'),
          style: 'default',
          onPress: async () => {
            setReclassifyBusy(true);
            try {
              const res = await reclassifyAll();
              toast.show(
                'success',
                t('settings.reclassifyAll.doneBody', { count: res.updated }),
              );
            } catch (err) {
              toast.show(
                'error',
                err instanceof ApiError ? err.message : t('common.errorTitle'),
              );
            } finally {
              setReclassifyBusy(false);
            }
          },
        },
      ],
    );
  }

  function onDisconnectAccount(account: Account) {
    Alert.alert(
      t('settings.linkedAccounts.disconnectConfirm'),
      t('settings.linkedAccounts.disconnectBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('settings.linkedAccounts.disconnect'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccount(account.id);
              reloadAccounts();
              toast.show('success', t('common.success'));
            } catch (err) {
              toast.show(
                'error',
                err instanceof ApiError ? err.message : t('common.errorTitle'),
              );
            }
          },
        },
      ],
    );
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

  const roundUpEnabled = profile?.roundUpEnabled ?? false;
  const linkedGoalId = profile?.defaultRoundUpGoalId ?? null;

  return (
    <Screen padded={false}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 80 }}
        scrollEventThrottle={64}
        onScroll={(_e: NativeSyntheticEvent<NativeScrollEvent>) => {
          /* no-op — scroll listener kept for future analytics. */
        }}
      >
        <View className="pt-3 flex-row items-center mb-4">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white items-center justify-center"
          >
            <BackChevron size={20} color="#334155" />
          </Pressable>
          <Text className="text-xl font-bold text-slate-800 ms-3">{t('settings.title')}</Text>
        </View>

        {/* Language */}
        <View
          onLayout={(e) => {
            languageOffsetRef.current = e.nativeEvent.layout.y;
          }}
        >
          <Card
            className={cn(
              'mb-4',
              highlightLanguage ? 'border-2 border-primary-500' : '',
            )}
          >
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
        </View>

        {/* Arabic numerals */}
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

        {/* Round-up savings */}
        <Card className="mb-4">
          <Text className="text-slate-800 font-semibold mb-1">{t('settings.roundUp.title')}</Text>
          <Text className="text-slate-500 text-xs mb-3">{t('settings.roundUp.description')}</Text>
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-slate-800 font-medium flex-1 me-3">
              {t('settings.roundUp.enabled')}
            </Text>
            <Switch
              value={roundUpEnabled}
              onValueChange={onToggleRoundUp}
              trackColor={{ true: '#0F766E', false: '#CBD5E1' }}
              thumbColor="#FFFFFF"
            />
          </View>
          {goals.length > 0 ? (
            <Select
              label={t('settings.roundUp.linkedGoal')}
              value={linkedGoalId}
              options={goals.map((g) => ({ value: g.id, label: g.name }))}
              onChange={onPickRoundUpGoal}
              placeholder={t('settings.roundUp.linkedGoalPlaceholder')}
            />
          ) : (
            <Text className="text-slate-500 text-xs">{t('settings.roundUp.noGoals')}</Text>
          )}
        </Card>

        {/* Re-classify all */}
        <Card className="mb-4">
          <Text className="text-slate-800 font-semibold mb-1">
            {t('settings.reclassifyAll.title')}
          </Text>
          <Text className="text-slate-500 text-xs mb-3">
            {t('settings.reclassifyAll.description')}
          </Text>
          <Pressable
            onPress={onReclassifyAll}
            disabled={reclassifyBusy}
            className={cn(
              'rounded-2xl flex-row items-center justify-center py-3 px-5 border border-primary-200 bg-primary-50',
              reclassifyBusy ? 'opacity-60' : 'active:bg-primary-100',
            )}
          >
            {reclassifyBusy ? (
              <ActivityIndicator color="#0F766E" />
            ) : (
              <View className="flex-row items-center gap-2">
                <RefreshCw size={18} color="#0F766E" />
                <Text className="text-primary-700 font-semibold">
                  {t('settings.reclassifyAll.cta')}
                </Text>
              </View>
            )}
          </Pressable>
        </Card>

        {/* Linked accounts */}
        <Card className="mb-4">
          <View className="flex-row items-center mb-2">
            <Wallet size={18} color="#64748B" />
            <Text className="text-slate-800 font-semibold ms-2">
              {t('settings.linkedAccounts.title')}
            </Text>
          </View>
          {accounts.length === 0 ? (
            <>
              <Text className="text-slate-500 text-sm mb-3">
                {t('settings.linkedAccounts.empty')}
              </Text>
              <Button
                label={t('settings.linkedAccounts.connect')}
                variant="secondary"
                disabled
                onPress={() => {
                  /* placeholder — bank linking arrives in v2 */
                }}
                fullWidth
              />
            </>
          ) : (
            <View className="gap-3">
              {accounts.map((a) => (
                <View
                  key={a.id}
                  className="flex-row items-center justify-between border border-slate-100 rounded-2xl px-3 py-3"
                >
                  <View className="flex-1 me-3">
                    <Text className="text-slate-800 font-medium" numberOfLines={1}>
                      {a.name}
                      {a.last4 ? (
                        <Text className="text-slate-500 text-xs">
                          {'  '}
                          {t('settings.linkedAccounts.last4', { last4: a.last4 })}
                        </Text>
                      ) : null}
                    </Text>
                    <Text className="text-slate-500 text-xs mt-0.5">
                      {formatDT(a.currentBalanceMillimes, { locale, arabicNumerals })}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => onDisconnectAccount(a)}
                    accessibilityRole="button"
                    accessibilityLabel={t('settings.linkedAccounts.disconnect')}
                    className="px-3 py-2 rounded-xl bg-red-50 active:bg-red-100 flex-row items-center"
                  >
                    <Trash2 size={16} color="#DC2626" />
                    <Text className="text-red-600 font-semibold ms-1 text-xs">
                      {t('settings.linkedAccounts.disconnect')}
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </Card>

        <Button label={t('settings.logout')} variant="danger" onPress={doLogout} fullWidth />
      </ScrollView>
    </Screen>
  );
}
