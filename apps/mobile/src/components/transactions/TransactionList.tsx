import React, { useMemo } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import type { Transaction, Locale } from '@zubbi/types';
import { Card } from '@/components/ui/Card';
import { HalalBadge } from '@/components/ui/Badge';
import { formatDT } from '@/lib/money';
import { relativeDayLabel } from '@/lib/dates';
import { ShoppingBag } from 'lucide-react-native';

interface Props {
  items: Transaction[];
  locale?: Locale;
  showStatus?: boolean;
  onPressItem?: (tx: Transaction) => void;
}

type Row =
  | { type: 'header'; key: string; label: string }
  | { type: 'tx'; key: string; tx: Transaction };

function groupByDate(items: Transaction[], locale: Locale): Row[] {
  const groups = new Map<string, Transaction[]>();
  for (const tx of items) {
    const key = tx.date.slice(0, 10);
    const arr = groups.get(key) ?? [];
    arr.push(tx);
    groups.set(key, arr);
  }
  const ordered = Array.from(groups.entries()).sort(([a], [b]) => (a < b ? 1 : -1));
  const rows: Row[] = [];
  for (const [key, txs] of ordered) {
    const iso = txs[0]?.date ?? key;
    rows.push({ type: 'header', key: `h-${key}`, label: relativeDayLabel(iso, locale) });
    for (const tx of txs) {
      rows.push({ type: 'tx', key: tx.id, tx });
    }
  }
  return rows;
}

export function TransactionList({ items, locale = 'en', showStatus = true, onPressItem }: Props) {
  const rows = useMemo(() => groupByDate(items, locale), [items, locale]);

  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r.key}
      renderItem={({ item }) => {
        if (item.type === 'header') {
          return (
            <Text className="text-xs uppercase tracking-wide text-slate-500 mt-4 mb-2 px-1">
              {item.label}
            </Text>
          );
        }
        const tx = item.tx;
        const isIncome = tx.type === 'income';
        return (
          <Pressable onPress={() => onPressItem?.(tx)}>
            <Card padded={false} className="mb-2">
              <View className="flex-row items-center px-4 py-3">
                <View className="w-10 h-10 rounded-full bg-primary-50 items-center justify-center">
                  <ShoppingBag size={18} color="#0F766E" />
                </View>
                <View className="flex-1 ml-3">
                  <Text className="text-slate-800 font-semibold" numberOfLines={1}>
                    {tx.merchant}
                  </Text>
                  <Text className="text-slate-500 text-xs" numberOfLines={1}>
                    {tx.category}
                  </Text>
                </View>
                <View className="items-end">
                  <Text
                    className={`font-bold ${isIncome ? 'text-emerald-600' : 'text-slate-800'}`}
                  >
                    {isIncome ? '+' : '−'}
                    {formatDT(Math.abs(tx.amountMillimes), { locale, showCurrency: false })}
                  </Text>
                  {showStatus ? (
                    <View className="mt-1">
                      <HalalBadge status={tx.halalStatus} />
                    </View>
                  ) : null}
                </View>
              </View>
            </Card>
          </Pressable>
        );
      }}
    />
  );
}
