import React, { forwardRef, useImperativeHandle, useRef, useMemo } from 'react';
import BottomSheet, { BottomSheetView, BottomSheetBackdrop } from '@gorhom/bottom-sheet';
import { View } from 'react-native';

export interface SheetHandle {
  open: () => void;
  close: () => void;
}

interface Props {
  snapPoints?: (string | number)[];
  children: React.ReactNode;
  onClose?: () => void;
}

export const Sheet = forwardRef<SheetHandle, Props>(function Sheet(
  { snapPoints = ['60%'], children, onClose },
  ref,
) {
  const sheetRef = useRef<BottomSheet>(null);
  const points = useMemo(() => snapPoints, [snapPoints]);

  useImperativeHandle(ref, () => ({
    open: () => sheetRef.current?.expand(),
    close: () => sheetRef.current?.close(),
  }));

  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      snapPoints={points}
      enablePanDownToClose
      onClose={onClose}
      backgroundStyle={{ backgroundColor: '#FFFFFF', borderRadius: 24 }}
      handleIndicatorStyle={{ backgroundColor: '#CBD5E1' }}
      backdropComponent={(props) => (
        <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.4} />
      )}
    >
      <BottomSheetView>
        <View className="px-5 pb-8 pt-2">{children}</View>
      </BottomSheetView>
    </BottomSheet>
  );
});
