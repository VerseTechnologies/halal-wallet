import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { useToast } from '@/components/ui/Toast';
import { getZakatState, listAssets, upsertAsset, markPaid } from '@/lib/api/zakat';
import { formatDT, parseDtToMillimes, toMillimes } from '@/lib/money';
import { formatHijriDate } from '@/lib/dates';
import type { ZakatAsset, ZakatAssetType, ZakatState } from '@zubbi/types';
import { Coins, Sparkles } from 'lucide-react-native';

const ASSET_TYPES: { key: ZakatAssetType; tk: string }[] = [
  { key: 'cash', tk: 'cash' },
  { key: 'gold_grams', tk: 'goldGrams' },
  { key: 'silver_grams', tk: 'silverGrams' },
  { key: 'inventory', tk: 'inventory' },
  { key: 'receivables', tk: 'receivables' },
  { key: 'deductible', tk: 'deductible' },
];

export default function ZakatScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const toast = useToast();

  const [state, setState] = useState<ZakatState | null>(null);
  const [assets, setAssets] = useState<ZakatAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [edited, setEdited] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const [s, a] = await Promise.all([getZakatState(), listAssets()]);
      setState(s);
      setAssets(a);
    } catch (err) {
      toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  function valueOf(typ: ZakatAssetType): string {
    if (edited[typ] !== undefined) return edited[typ];
    const a = assets.find((x) => x.type === typ);
    if (!a) return '';
    if (typ === 'gold_grams' || typ === 'silver_grams') {
      return a.units != null ? String(a.units) : '';
    }
    return String(Math.abs(a.valueMillimes) / 1000);
  }

  async function commitAll() {
    const entries = Object.entries(edited);
    if (entries.length === 0) return;
    setSaving(true);
    try {
      for (const [typ, raw] of entries) {
        const assetType = typ as ZakatAssetType;
        if (assetType === 'gold_grams' || assetType === 'silver_grams') {
          await upsertAsset({ type: assetType, units: raw === '' ? 0 : Number(raw) });
        } else {
          await upsertAsset({ type: assetType, valueMillimes: parseDtToMillimes(raw) });
        }
      }
      setEdited({});
      toast.show('success', t('common.success'));
      await load();
    } catch (err) {
      toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
    } finally {
      setSaving(false);
    }
  }

  async function payNow() {
    if (!state) return;
    try {
      await markPaid({ amountMillimes: Number(BigInt(toMillimes(state.zakatDueMillimes))) });
      toast.show('success', t('common.success'));
      await load();
    } catch (err) {
      toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
    }
  }

  if (loading) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#D4A017" />
        </View>
      </Screen>
    );
  }

  const aboveNisab = state
    ? BigInt(toMillimes(state.netZakatableMillimes)) >= BigInt(toMillimes(state.nisabMillimes))
    : false;
  const haulRing = state ? (state.haulDaysElapsed / state.haulDays) * 100 : 0;
  const daysLeft = state ? Math.max(0, state.haulDays - state.haulDaysElapsed) : 0;

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 80 }}>
        <View className="pt-3 mb-3 flex-row items-center justify-between">
          <View>
            <Text className="text-2xl font-bold text-slate-800">{t('zakat.title')}</Text>
            <Text className="text-slate-500 mt-1">
              {t('zakat.hijri')}: {formatHijriDate(new Date().toISOString(), locale)}
            </Text>
          </View>
          <View className="w-10 h-10 rounded-2xl bg-accent/20 items-center justify-center">
            <Coins size={20} color="#88660E" />
          </View>
        </View>

        {state && state.haulComplete ? (
          <Card className="mb-4" style={{ backgroundColor: '#FDF8E7' }}>
            <View className="flex-row items-center">
              <Sparkles size={20} color="#88660E" />
              <Text className="ms-2 font-bold text-accent-700">{t('zakat.zakatDue')}</Text>
            </View>
          </Card>
        ) : null}

        <Card className="mb-4">
          <Text className="text-xs uppercase text-slate-500">{t('zakat.netZakatable')}</Text>
          <Text className="text-4xl font-bold text-accent-700 mt-1">
            {formatDT(state?.netZakatableMillimes ?? 0, { locale })}
          </Text>
          <Text className="text-slate-500 mt-2 text-sm">
            {t('zakat.nisabToday')}: {formatDT(state?.nisabMillimes ?? 0, { locale })}
          </Text>
          <Text className={`mt-1 text-sm font-medium ${aboveNisab ? 'text-emerald-700' : 'text-slate-500'}`}>
            {aboveNisab ? t('zakat.aboveNisab') : t('zakat.belowNisab')}
          </Text>
        </Card>

        <Card className="mb-4 items-center">
          <Text className="text-xs uppercase text-slate-500 mb-3">{t('zakat.haulCountdown')}</Text>
          <ProgressRing
            value={haulRing}
            size={180}
            startColor="#D4A017"
            endColor="#F5DF8A"
            label={t('zakat.daysToHaul', { n: daysLeft })}
          />
        </Card>

        <Card className="mb-4">
          <Text className="text-xs uppercase text-slate-500 mb-1">{t('zakat.zakatDue')}</Text>
          <Text className="text-3xl font-bold text-accent-700 mb-3">
            {formatDT(state?.zakatDueMillimes ?? 0, { locale })}
          </Text>
          <Button label={t('zakat.markPaid')} variant="gold" onPress={payNow} fullWidth />
        </Card>

        <Card className="mb-4">
          <Text className="text-base font-semibold text-slate-800 mb-3">{t('zakat.assets')}</Text>
          <View className="gap-3">
            {ASSET_TYPES.map(({ key, tk }) => (
              <View key={key} className="flex-row items-center">
                <View className="flex-1">
                  <Input
                    label={t(`zakat.${tk}` as const)}
                    value={valueOf(key)}
                    onChangeText={(v) => setEdited((e) => ({ ...e, [key]: v }))}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
            ))}
            {Object.keys(edited).length > 0 ? (
              <Button
                label={t('common.save')}
                loading={saving}
                onPress={commitAll}
                fullWidth
              />
            ) : null}
          </View>
        </Card>

        {state && state.breakdown.length > 0 ? (
          <Card className="mb-4">
            <Text className="text-base font-semibold text-slate-800 mb-3">
              {t('zakat.breakdown')}
            </Text>
            {state.breakdown.map((row) => (
              <View key={row.type} className="flex-row justify-between mb-2">
                <Text className="text-slate-700">{t(`zakat.${row.type === 'gold_grams' ? 'goldGrams' : row.type === 'silver_grams' ? 'silverGrams' : row.type}` as const)}</Text>
                <Text className="text-slate-800 font-semibold">
                  {formatDT(row.valueMillimes, { locale })}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
