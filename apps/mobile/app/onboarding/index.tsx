import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/ui/Screen';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Card } from '@/components/ui/Card';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { useToast } from '@/components/ui/Toast';
import { updateProfile } from '@/lib/api/profile';
import { ChevronLeft } from 'lucide-react-native';
import { cn } from '@/lib/utils';

type IncomeRange = 'lt_1000' | '1000_2000' | '2000_4000' | 'gt_4000';
type Employment = 'salaried' | 'freelance' | 'both';
type AgeBand = '18_24' | '25_32' | '33_40' | '40_plus';
type Strictness = 'strict' | 'balanced' | 'track_only';

const GOAL_KEYS = ['apartment', 'wedding', 'hajj_umrah', 'emergency', 'zakat', 'overspend'] as const;
type GoalKey = (typeof GOAL_KEYS)[number];

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { locale, setLocale } = useLocale();
  const toast = useToast();

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [restartHint, setRestartHint] = useState(false);

  const [income, setIncome] = useState<IncomeRange | null>(null);
  const [employment, setEmployment] = useState<Employment | null>(null);
  const [age, setAge] = useState<AgeBand | null>(null);
  const [goals, setGoals] = useState<GoalKey[]>([]);
  const [strictness, setStrictness] = useState<Strictness>('balanced');

  async function pickLanguage(lc: 'en' | 'fr' | 'ar') {
    const res = await setLocale(lc);
    if (res.needsReload) {
      setRestartHint(true);
      // In Expo Go (no Updates support) the screen will stay until the user
      // manually force-quits & reopens. We can't auto-advance step in that
      // case because RTL hasn't flipped yet.
      return;
    }
    setStep(1);
  }

  function toggleGoal(g: GoalKey) {
    setGoals((arr) => (arr.includes(g) ? arr.filter((x) => x !== g) : [...arr, g]));
  }

  async function finish() {
    setSubmitting(true);
    try {
      await updateProfile({
        locale,
        classificationStrictness: strictness,
        monthlyIncomeRange: (income ?? 'unspecified') as 'lt_1000' | '1000_2000' | '2000_4000' | 'gt_4000' | 'unspecified',
        employmentType: (employment ?? 'unspecified') as 'salaried' | 'freelance' | 'both' | 'unspecified',
        ageRange: (age ?? 'unspecified') as '18_24' | '25_32' | '33_40' | '40_plus' | 'unspecified',
        goals,
        onboardingComplete: true,
      });
      router.replace('/(tabs)');
    } catch (err) {
      toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
    } finally {
      setSubmitting(false);
    }
  }

  if (restartHint) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center px-6">
          <ActivityIndicator color="#0F766E" size="large" />
          <Text className="text-slate-800 text-lg font-bold mt-4 mb-2 text-center">
            {t('settings.manualRestartTitle')}
          </Text>
          <Text className="text-slate-600 mt-1 text-center">
            {t('settings.manualRestartBody')}
          </Text>
          <View className="mt-4">
            <Button
              label={t('settings.continueWithoutRestart')}
              variant="ghost"
              onPress={() => {
                setRestartHint(false);
                setStep(1);
              }}
            />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen scrollable>
      <View className="pt-2 mb-4">
        <View className="flex-row items-center mb-4">
          {step > 0 ? (
            <Pressable
              onPress={() => setStep(step - 1)}
              className="w-10 h-10 rounded-full bg-white items-center justify-center"
            >
              <ChevronLeft size={20} color="#334155" />
            </Pressable>
          ) : (
            <View className="w-10 h-10" />
          )}
        </View>
        <ProgressBar step={step} total={4} />
      </View>

      {step === 0 ? (
        <View>
          <Text className="text-3xl font-bold text-slate-800 mb-1">
            {t('onboarding.languageTitle')}
          </Text>
          <Text className="text-slate-500 mb-6">{t('onboarding.languageSubtitle')}</Text>
          <View className="gap-3">
            {(['en', 'fr', 'ar'] as const).map((lc) => (
              <Pressable key={lc} onPress={() => pickLanguage(lc)}>
                <Card className={cn('flex-row items-center justify-between', locale === lc ? 'border-2 border-primary-700' : '')}>
                  <Text className="text-lg font-semibold text-slate-800">
                    {lc === 'en' ? 'English' : lc === 'fr' ? 'Français' : 'العربية'}
                  </Text>
                  <Text className="text-slate-400 text-sm uppercase">{lc}</Text>
                </Card>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {step === 1 ? (
        <View>
          <Text className="text-3xl font-bold text-slate-800 mb-1">{t('onboarding.aboutTitle')}</Text>
          <Text className="text-slate-500 mb-6">{t('onboarding.aboutSubtitle')}</Text>

          <Text className="text-slate-700 font-semibold mb-2">{t('onboarding.monthlyIncome')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-5">
            <View className="flex-row gap-2">
              {(['lt_1000', '1000_2000', '2000_4000', 'gt_4000'] as IncomeRange[]).map((k) => (
                <Chip key={k} label={t(`onboarding.income_${k}` as const)} selected={income === k} onPress={() => setIncome(k)} />
              ))}
            </View>
          </ScrollView>

          <Text className="text-slate-700 font-semibold mb-2">{t('onboarding.employment')}</Text>
          <View className="flex-row gap-2 mb-5 flex-wrap">
            {(['salaried', 'freelance', 'both'] as Employment[]).map((k) => (
              <Chip key={k} label={t(`onboarding.employment_${k}` as const)} selected={employment === k} onPress={() => setEmployment(k)} />
            ))}
          </View>

          <Text className="text-slate-700 font-semibold mb-2">{t('onboarding.age')}</Text>
          <View className="flex-row gap-2 mb-8 flex-wrap">
            {(['18_24', '25_32', '33_40', '40_plus'] as AgeBand[]).map((k) => (
              <Chip key={k} label={t(`onboarding.age_${k}` as const)} selected={age === k} onPress={() => setAge(k)} />
            ))}
          </View>

          <View className="flex-row gap-3">
            <Button label={t('common.skip')} variant="ghost" onPress={() => setStep(2)} />
            <View className="flex-1">
              <Button label={t('common.next')} fullWidth onPress={() => setStep(2)} />
            </View>
          </View>
        </View>
      ) : null}

      {step === 2 ? (
        <View>
          <Text className="text-3xl font-bold text-slate-800 mb-1">{t('onboarding.goalsTitle')}</Text>
          <Text className="text-slate-500 mb-6">{t('onboarding.goalsSubtitle')}</Text>
          <View className="flex-row flex-wrap gap-2 mb-8">
            {GOAL_KEYS.map((g) => (
              <Chip key={g} label={t(`onboarding.goal_${g}` as const)} selected={goals.includes(g)} onPress={() => toggleGoal(g)} />
            ))}
          </View>
          <View className="flex-row gap-3">
            <Button label={t('common.skip')} variant="ghost" onPress={() => setStep(3)} />
            <View className="flex-1">
              <Button label={t('common.next')} fullWidth onPress={() => setStep(3)} />
            </View>
          </View>
        </View>
      ) : null}

      {step === 3 ? (
        <View>
          <Text className="text-3xl font-bold text-slate-800 mb-1">{t('onboarding.strictnessTitle')}</Text>
          <View className="gap-3 mt-4">
            {(['strict', 'balanced', 'track_only'] as Strictness[]).map((k) => (
              <Pressable key={k} onPress={() => setStrictness(k)}>
                <Card className={cn(strictness === k ? 'border-2 border-primary-700' : '')}>
                  <Text className="text-lg font-semibold text-slate-800 mb-1">
                    {t(`onboarding.${k === 'track_only' ? 'trackOnly' : k}` as const)}
                  </Text>
                </Card>
              </Pressable>
            ))}
          </View>
          <View className="mt-8">
            <Button label={t('onboarding.finish')} fullWidth size="lg" loading={submitting} onPress={finish} />
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

function ProgressBar({ step, total }: { step: number; total: number }) {
  const pct = ((step + 1) / total) * 100;
  return (
    <View className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
      <View className="h-1.5 bg-primary-700 rounded-full" style={{ width: `${pct}%` }} />
    </View>
  );
}
