import React from "react";
import { StyleSheet, View, ViewProps } from "react-native";

interface GradientViewProps extends ViewProps {
  colors: string[];
  start?: { x: number; y: number };
  end?: { x: number; y: number };
  children?: React.ReactNode;
}

/**
 * Pure RN gradient simulation using stacked semi-transparent layers.
 * No native modules required — works on Expo Go + Fabric.
 */
export const GradientView: React.FC<GradientViewProps> = ({
  colors,
  style,
  children,
  ...props
}) => {
  const baseColor = colors[0] ?? "#6C63FF";
  const endColor = colors[colors.length - 1] ?? "#5548E0";

  return (
    <View style={[{ backgroundColor: baseColor }, style]} {...props}>
      {/* Overlay layer to simulate gradient blend */}
      <View
        style={[
          StyleSheet.absoluteFillObject,
          {
            backgroundColor: endColor,
            opacity: 0.45,
            borderRadius: (style as any)?.borderRadius ?? 0,
          },
        ]}
        pointerEvents="none"
      />
      {children}
    </View>
  );
};
