import { useMealPlan } from "@/components/MealPlanContext";
import { AppColors } from "@/constants/Colors";
import StorageService from "@/services/StorageService";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const SettingsScreen = () => {
  const [storageStats, setStorageStats] = useState({
    hasPersonalInfo: false,
    hasMeals: false,
    isFirstTime: true,
  });

  const { clearPersonalInfo, clearAllMeals } = useMealPlan();

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const stats = await StorageService.getStorageStats();
      setStorageStats(stats);
    } catch (error) {
      console.error("Error loading settings:", error);
    }
  };

  const handleClearAllData = async () => {
    Alert.alert(
      "Clear All Data",
      "This will permanently delete ALL data:\n\n• Personal information\n• Meal data\n\nThis cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear Everything",
          style: "destructive",
          onPress: async () => {
            try {
              await StorageService.clearAllData();
              clearPersonalInfo();
              clearAllMeals();
              await loadSettings();
              Alert.alert("Done", "All data has been cleared.");
            } catch {
              Alert.alert("Error", "Failed to clear data.");
            }
          },
        },
      ],
    );
  };

  // Reusable Setting Row
  const SettingRow = ({
    icon,
    iconColor = AppColors.PRIMARY,
    iconBg = AppColors.PRIMARY_LIGHT,
    title,
    subtitle,
    onPress,
    showArrow = true,
    danger = false,
  }: {
    icon: string;
    iconColor?: string;
    iconBg?: string;
    title: string;
    subtitle?: string;
    onPress?: () => void;
    showArrow?: boolean;
    danger?: boolean;
  }) => (
    <TouchableOpacity
      style={styles.settingRow}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.settingRowIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon as any} size={20} color={iconColor} />
      </View>
      <View style={styles.settingRowContent}>
        <Text style={[styles.settingRowTitle, danger && { color: AppColors.DANGER }]}>
          {title}
        </Text>
        {subtitle && <Text style={styles.settingRowSubtitle}>{subtitle}</Text>}
      </View>
      {showArrow && onPress ? (
        <Ionicons name="chevron-forward" size={18} color={AppColors.TEXT_MUTED} />
      ) : null}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
        </View>

        {/* Storage Status */}
        <Text style={styles.sectionTitle}>Storage Status</Text>
        <View style={styles.statsCard}>
          {[
            { label: "Personal Info", saved: storageStats.hasPersonalInfo, savedLabel: "Saved ✓", notSavedLabel: "Not set" },
            { label: "Meal Data", saved: storageStats.hasMeals, savedLabel: "Saved ✓", notSavedLabel: "None" },
          ].map((item, idx, arr) => (
            <View
              key={item.label}
              style={[styles.statsRow, idx < arr.length - 1 && styles.statsRowBorder]}
            >
              <Text style={styles.statsLabel}>{item.label}</Text>
              <View style={[
                styles.statsBadge,
                { backgroundColor: item.saved ? AppColors.SUCCESS_LIGHT : AppColors.DANGER_LIGHT }
              ]}>
                <Text style={[
                  styles.statsBadgeText,
                  { color: item.saved ? AppColors.SUCCESS : AppColors.DANGER }
                ]}>
                  {item.saved ? item.savedLabel : item.notSavedLabel}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* App Information */}
        <Text style={styles.sectionTitle}>App Information</Text>
        <View style={styles.settingGroup}>
          <SettingRow
            icon="information-circle"
            title="Version"
            subtitle="1.0.0"
            showArrow={false}
          />
        </View>

        {/* Danger Zone */}
        <Text style={styles.sectionTitle}>Danger Zone</Text>
        <View style={styles.settingGroup}>
          <SettingRow
            icon="trash"
            iconColor={AppColors.DANGER}
            iconBg={AppColors.DANGER_LIGHT}
            title="Clear All Data"
            subtitle="Permanently delete all app data"
            onPress={handleClearAllData}
            danger
          />
        </View>
      </ScrollView>
    </View>
  );
};

export default SettingsScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.BACKGROUND,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
    letterSpacing: -0.5,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: AppColors.TEXT_MUTED,
    marginHorizontal: 24,
    marginBottom: 10,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 8,
  },
  settingGroup: {
    backgroundColor: AppColors.SURFACE,
    marginHorizontal: 24,
    borderRadius: 16,
    marginBottom: 20,
    overflow: "hidden",
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.BORDER,
  },
  settingRowIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  settingRowContent: {
    flex: 1,
  },
  settingRowTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: AppColors.TEXT_PRIMARY,
  },
  settingRowSubtitle: {
    fontSize: 12,
    color: AppColors.TEXT_SECONDARY,
    marginTop: 2,
  },
  statsCard: {
    backgroundColor: AppColors.SURFACE,
    marginHorizontal: 24,
    borderRadius: 16,
    marginBottom: 20,
    paddingHorizontal: 16,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
  },
  statsRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: AppColors.BORDER,
  },
  statsLabel: {
    fontSize: 15,
    fontWeight: "500",
    color: AppColors.TEXT_PRIMARY,
  },
  statsBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statsBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
});
