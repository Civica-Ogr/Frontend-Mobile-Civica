import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../constants/theme';

interface StepIndicatorProps {
  steps: string[];
  currentStep: number; // 1-indexed
}

export const StepIndicator: React.FC<StepIndicatorProps> = ({
  steps,
  currentStep,
}) => {
  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        {steps.map((label, idx) => {
          const stepNumber = idx + 1;
          const isCompleted = stepNumber < currentStep;
          const isActive = stepNumber === currentStep;
          return (
            <React.Fragment key={label}>
              <View style={styles.stepCol}>
                <View
                  style={[
                    styles.circle,
                    isCompleted && styles.circleCompleted,
                    isActive && styles.circleActive,
                  ]}
                >
                  {isCompleted ? (
                    <Ionicons name="checkmark" size={14} color={COLORS.white} />
                  ) : (
                    <Text
                      style={[
                        styles.numText,
                        (isActive || isCompleted) && styles.numTextLight,
                      ]}
                    >
                      {stepNumber}
                    </Text>
                  )}
                </View>
                <Text
                  style={[
                    styles.label,
                    isActive && styles.labelActive,
                    isCompleted && styles.labelCompleted,
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}
                >
                  {label}
                </Text>
              </View>
              {idx < steps.length - 1 && (
                <View
                  style={[
                    styles.connector,
                    isCompleted && styles.connectorCompleted,
                  ]}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  stepCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 2,
  },
  circle: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.slate200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleActive: {
    backgroundColor: COLORS.navy900,
    borderWidth: 2,
    borderColor: COLORS.blue100,
  },
  circleCompleted: {
    backgroundColor: COLORS.emerald600,
  },
  numText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.slate600,
  },
  numTextLight: {
    color: COLORS.white,
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.slate400,
    textAlign: 'center',
  },
  labelActive: {
    color: COLORS.navy900,
    fontWeight: '700',
  },
  labelCompleted: {
    color: COLORS.emerald700,
  },
  connector: {
    width: 12,
    height: 2,
    backgroundColor: COLORS.slate200,
    marginTop: 13,
    marginHorizontal: -4,
  },
  connectorCompleted: {
    backgroundColor: COLORS.emerald600,
  },
});

