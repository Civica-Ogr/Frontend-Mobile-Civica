import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../constants/theme';

interface TricolorBarProps {
  height?: number;
}

export const TricolorBar: React.FC<TricolorBarProps> = ({ height = 3 }) => {
  return (
    <View style={[styles.row, { height }]}>
      <View style={[styles.segment, { backgroundColor: COLORS.cmGreen }]} />
      <View style={[styles.segment, { backgroundColor: COLORS.cmRed }]} />
      <View style={[styles.segment, { backgroundColor: COLORS.cmGold }]} />
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    width: '100%',
  },
  segment: {
    flex: 1,
  },
});

