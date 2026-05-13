import React, { useCallback, useMemo } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Transaction, Locale } from '@zubbi/types';
import { Card } from '@/components/ui/Card';
import { HalalBadge } from '@/components/ui/Badge';
import { formatDT } from '@/lib/money';
import { relativeDayLabel } from '@/lib/dates';
import { ShoppingBag } from 'lucide-react-native';

interface Props {
  items: Transaction[];
  locale?: Locale;
  /** Hide the halal badge when classification strictness is `track_only`. */
  showStatus?: boolean;
  onPressItem?: (tx: Transaction) => void;
  /** Long-press the row (or the badge) to surface the reclassify sheet. */
  onLongPressItem?: (tx: Transaction) => void;
  /** Optional content rendered above the first row (search, filters, etc.). */
  listHeader?: React.ReactNode;
  /** RefreshControl forwarded onto the inner FlatList. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- RN typings
  // narrow this to RefreshControlProps; we accept any element here so callers
  // can pass `<RefreshControl ... />` without TS complaining about the union.
  refreshControl?: React.ReactElement<any>;
}

type Row =
  | { type: 'header'; key: string; label: string }
  | { type: 'tx'; key: string; tx: Transaction };

const ROW_HEIGHT = 76; // Approximate; FlatList tolerates minor variance.
const HEADER_ROW_HEIGHT = 32;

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

export function TransactionList({
  items,
  locale = 'en',
  showStatus = true,
  onPressItem,
  onLongPressItem,
  listHeader,
  refreshControl,
}: Props) {
  const { t } = useTranslation();
  const rows = useMemo(() => groupByDate(items, locale), [items, locale]);

  const renderItem = useCallback(
    ({ item }: { item: Row }) => {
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
        <Pressable
          onPress={() => onPressItem?.(tx)}
          onLongPress={() => onLongPressItem?.(tx)}
        >
          <Card padded={false} className="mb-2">
            <View className="flex-row items-center px-4 py-3">
              <View className="w-10 h-10 rounded-full bg-primary-50 items-center justify-center">
                <ShoppingBag size={18} color="#0F766E" />
              </View>
              <View className="flex-1 ms-3">
                <Text className="text-slate-800 font-semibold" numberOfLines={1}>
                  {tx.merchant}
                </Text>
                <Text className="text-slate-500 text-xs" numberOfLines={1}>
                  {t(`categories.${tx.category}` as const)}
                </Text>
              </View>
              <View className="items-end">
                <Text
                  className={`font-bold ${isIncome ? 'text-emerald-600' : 'text-slate-800'}`}
                >
                  {isIncome ? '+' : '−'}
                  {'‎'}
                  {formatDT(Math.abs(Number(tx.amountMillimes)), { locale, showCurrency: false })}
                </Text>
                {showStatus ? (
                  <Pressable
                    onLongPress={() => onLongPressItem?.(tx)}
                    className="mt-1"
                  >
                    <HalalBadge status={tx.halalStatus} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          </Card>
        </Pressable>
      );
    },
    [locale, onLongPressItem, onPressItem, showStatus, t],
  );

  const getItemLayout = useCallback(
    (_: ArrayLike<Row> | null | undefined, index: number) => {
      // We approximate with a constant — FlatList handles minor drift.
      const row = rows[index];
      const length = row?.type === 'header' ? HEADER_ROW_HEIGHT : ROW_HEIGHT;
      return { length, offset: ROW_HEIGHT * index, index };
    },
    [rows],
  );

  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r.key}
      renderItem={renderItem}
      ListHeaderComponent={listHeader as React.ReactElement | null}
      refreshControl={refreshControl}
      initialNumToRender={12}
      maxToRenderPerBatch={10}
      windowSize={10}
      removeClippedSubviews
      getItemLayout={getItemLayout}
      keyboardShouldPersistTaps="handled"
    />
  );
}
