'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';
import type { ZakatAsset, ZakatAssetType } from '@zubbi/types';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { upsertAsset } from '@/lib/api/zakat';
import { dtToMillimes, millimesToDt } from '@/lib/money';
import { ApiError } from '@/lib/api/client';

const ROWS: { type: ZakatAssetType; key: string; unit?: 'g' | 'DT' }[] = [
  { type: 'cash', key: 'zakat.cash', unit: 'DT' },
  { type: 'gold_grams', key: 'zakat.gold', unit: 'g' },
  { type: 'silver_grams', key: 'zakat.silver', unit: 'g' },
  { type: 'inventory', key: 'zakat.inventory', unit: 'DT' },
  { type: 'receivables', key: 'zakat.receivables', unit: 'DT' },
  { type: 'deductible', key: 'zakat.deductibles', unit: 'DT' },
];

export function AssetEditor({
  assets,
  onChange,
}: {
  assets: ZakatAsset[];
  onChange: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();

  const byType = React.useMemo(() => {
    const m = new Map<ZakatAssetType, ZakatAsset>();
    for (const a of assets) m.set(a.type, a);
    return m;
  }, [assets]);

  async function update(type: ZakatAssetType, raw: string, unit: 'g' | 'DT') {
    try {
      if (unit === 'g') {
        // For grams, parse the number (with Arabic-digit + comma support) by
        // converting to "DT" first then back. Cheap reuse of dtToMillimes.
        const millis = dtToMillimes(raw);
        const grams = millis / 1000;
        await upsertAsset({ type, units: grams });
      } else {
        await upsertAsset({ type, valueMillimes: dtToMillimes(raw) });
      }
      onChange();
    } catch (err) {
      toast.add({
        title: t('common.error'),
        description: err instanceof ApiError ? err.message : undefined,
        intent: 'error',
      });
    }
  }

  return (
    <Card>
      <CardContent className="p-4 md:p-6">
        <div className="text-base font-semibold text-slate-900">{t('zakat.assets')}</div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {ROWS.map((row) => {
            const a = byType.get(row.type);
            const value =
              row.unit === 'g'
                ? typeof a?.units === 'number'
                  ? a.units
                  : 0
                : millimesToDt(a?.valueMillimes ?? 0);
            return (
              <div key={row.type} className="space-y-1.5">
                <Label htmlFor={row.type} className="block">
                  {t(row.key)} <span className="text-slate-400">({row.unit})</span>
                </Label>
                <Input
                  id={row.type}
                  type="text"
                  inputMode="decimal"
                  defaultValue={value}
                  onBlur={(e) => void update(row.type, e.target.value, row.unit ?? 'DT')}
                  dir="ltr"
                  className="h-11 w-full text-base sm:h-10 sm:text-sm"
                />
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
