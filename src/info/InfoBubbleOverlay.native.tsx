import { useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { infoBubbleOffset, type Offset } from '@mapconductor/js-sdk-core';

interface InfoBubbleOverlayProps {
  positionOffset: Offset;
  iconSize: { width: number; height: number };
  iconOffset: Offset;
  infoAnchorOffset: Offset;
  tailOffset: Offset;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function InfoBubbleOverlay({
  positionOffset,
  iconSize,
  iconOffset,
  infoAnchorOffset,
  tailOffset,
  children,
  style,
}: InfoBubbleOverlayProps) {
  const [infoWndSize, setInfoWndSize] = useState({ width: 0, height: 0 });

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setInfoWndSize((current) =>
      current.width === width && current.height === height ? current : { width, height }
    );
  };

  const { x, y } = infoBubbleOffset({
    position: positionOffset,
    iconSize,
    iconAnchor: iconOffset,
    infoAnchor: infoAnchorOffset,
    tailOffset,
    bubbleSize: infoWndSize,
  });

  // 大きさを測るまでは出さない。測る前は幅・高さ 0 で位置を計算するので、
  // 一度ずれた位置に描かれてから本来の位置へ動いて見える。opacity 0 でも
  // onLayout は届くので、測ること自体はできる。
  const measured = infoWndSize.width > 0 || infoWndSize.height > 0;

  return (
    <View
      pointerEvents="box-none"
      onLayout={onLayout}
      style={[{ position: 'absolute', left: x, top: y }, style, measured ? null : { opacity: 0 }]}
    >
      {children}
    </View>
  );
}
