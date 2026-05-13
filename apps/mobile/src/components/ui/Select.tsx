import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { ChevronDown, Check } from 'lucide-react-native';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
}

interface Props {
  label?: string;
  value: string | null;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
}

export function Select({ label, value, options, onChange, placeholder = 'Select…' }: Props) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <View className="w-full">
      {label ? (
        <Text className="text-slate-700 mb-1.5 text-sm font-medium">{label}</Text>
      ) : null}
      <Pressable
        onPress={() => setOpen(true)}
        className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex-row items-center justify-between"
      >
        <Text
          className={cn(
            'text-base',
            selected ? 'text-slate-800' : 'text-slate-400',
          )}
        >
          {selected ? selected.label : placeholder}
        </Text>
        <ChevronDown size={18} color="#64748B" />
      </Pressable>
      <Modal
        animationType="fade"
        transparent
        visible={open}
        onRequestClose={() => setOpen(false)}
      >
        <Pressable onPress={() => setOpen(false)} className="flex-1 bg-black/30 justify-end">
          <Pressable onPress={() => {}} className="bg-white rounded-t-3xl max-h-[60%]">
            <View className="items-center pt-3 pb-1">
              <View className="w-10 h-1 bg-slate-200 rounded-full" />
            </View>
            <ScrollView className="px-2">
              {options.map((o) => {
                const active = o.value === value;
                return (
                  <Pressable
                    key={o.value}
                    onPress={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    className={cn(
                      'flex-row items-center justify-between px-4 py-4 rounded-2xl',
                      active ? 'bg-primary-50' : '',
                    )}
                  >
                    <Text
                      className={cn(
                        'text-base',
                        active ? 'text-primary-700 font-semibold' : 'text-slate-700',
                      )}
                    >
                      {o.label}
                    </Text>
                    {active ? <Check size={18} color="#0F766E" /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
            <View className="h-8" />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
