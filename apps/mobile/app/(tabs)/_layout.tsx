import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Wallet, ListChecks, Wallet2, Coins, EllipsisVertical } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth/context';

export default function TabsLayout() {
  const { t } = useTranslation();
  const { status } = useAuth();
  const insets = useSafeAreaInsets();
  if (status === 'unauthenticated') return <Redirect href="/(auth)/login" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#0F766E',
        tabBarInactiveTintColor: '#94A3B8',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#E2E8F0',
          height: 56 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ color, size }) => <Wallet color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: t('tabs.transactions'),
          tabBarIcon: ({ color, size }) => <ListChecks color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="budgets"
        options={{
          title: t('tabs.budgets'),
          tabBarIcon: ({ color, size }) => <Wallet2 color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="zakat"
        options={{
          title: t('tabs.zakat'),
          // Gold accent for Zakat
          tabBarActiveTintColor: '#D4A017',
          tabBarIcon: ({ focused, size }) => (
            <Coins color={focused ? '#D4A017' : '#94A3B8'} size={size - 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('tabs.more'),
          tabBarIcon: ({ color, size }) => <EllipsisVertical color={color} size={size - 2} />,
        }}
      />
    </Tabs>
  );
}
