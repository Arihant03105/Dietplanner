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
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const SettingsScreen = () => {
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [storageStats, setStorageStats] = useState({
    hasPersonalInfo: false,
    hasMeals: false,
    hasApiKey: false,
    isFirstTime: true,
  });

  const { clearPersonalInfo, clearAllMeals } = useMealPlan();

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const apiKey = await StorageService.getGeminiApiKey();
      if (apiKey) setGeminiApiKey(apiKey);
      const stats = await StorageService.getStorageStats();
      setStorageStats(stats);
    } catch (error) {
      console.error("Error loading settings:", error);
    }
  };

  const handleSaveApiKey = async () => {
    if (!geminiApiKey.trim()) {
      Alert.alert("Error", "Please enter a valid API key.");
      return;
    }
    try {
      await StorageService.saveGeminiApiKey(geminiApiKey.trim());
      setShowApiKeyModal(false);
      await loadSettings();
      Alert.alert("Success", "API key saved successfully!");
    } catch (error) {
      Alert.alert("Error", "Failed to save API key.");
    }
  };

  const handleClearApiKey = async () => {
    Alert.alert("Clear API Key", "Are you sure you want to clear your Gemini API key?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: async () => {
          try {
            await StorageService.clearGeminiApiKey();
            setGeminiApiKey("");
            await loadSettings();
            Alert.alert("Success", "API key cleared.");
          } catch {
            Alert.alert("Error", "Failed to clear API key.");
          }
        },
      },
    ]);
  };

  const handleClearAllData = async () => {
    Alert.alert(
      "Clear All Data",
      "This will permanently delete ALL data:\n\n• Personal information\n• Meal data\n• API keys\n• Settings\n\nThis cannot be undone.",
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
              setGeminiApiKey("");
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
    showSwitch = false,
    switchValue = false,
    onSwitchChange = () => { },
    showArrow = true,
    danger = false,
  }: {
    icon: string;
    iconColor?: string;
    iconBg?: string;
    title: string;
    subtitle?: string;
    onPress?: () => void;
    showSwitch?: boolean;
    switchValue?: boolean;
    onSwitchChange?: (value: boolean) => void;
    showArrow?: boolean;
    danger?: boolean;
  }) => (
    <TouchableOpacity
      style={styles.settingRow}
      onPress={onPress}
      disabled={!onPress && !showSwitch}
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
      {showSwitch ? (
        <Switch
          value={switchValue}
          onValueChange={onSwitchChange}
          trackColor={{ false: AppColors.BORDER, true: AppColors.PRIMARY }}
          thumbColor="#fff"
        />
      ) : showArrow && onPress ? (
        <Ionicons name="chevron-forward" size={18} color={AppColors.TEXT_MUTED} />
      ) : null}
    </TouchableOpacity>
  );

  // API Key Modal
  const ApiKeyModal = () => (
    <Modal
      visible={showApiKeyModal}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowApiKeyModal(false)}
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={() => setShowApiKeyModal(false)}>
            <Ionicons name="close" size={24} color={AppColors.TEXT_PRIMARY} />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Gemini API Key</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView style={styles.modalContent}>
          <View style={styles.modalInfoBox}>
            <Ionicons name="information-circle" size={20} color={AppColors.PRIMARY} />
            <View style={{ flex: 1 }}>
              <Text style={styles.modalInfoTitle}>How to get your API key:</Text>
              <Text style={styles.modalInfoText}>
                1. Go to Google AI Studio (makersuite.google.com){"\n"}
                2. Sign in with Google{"\n"}
                3. Click "Create API Key"{"\n"}
                4. Paste it below
              </Text>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>API Key</Text>
            <TextInput
              style={styles.textInput}
              value={geminiApiKey}
              onChangeText={setGeminiApiKey}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Paste your API key here"
              placeholderTextColor={AppColors.TEXT_MUTED}
            />
          </View>

          <TouchableOpacity style={styles.saveButton} onPress={handleSaveApiKey}>
            <Text style={styles.saveButtonText}>Save API Key</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
        </View>

        {/* AI Configuration */}
        <Text style={styles.sectionTitle}>AI Configuration</Text>
        <View style={styles.settingGroup}>
          <SettingRow
            icon="key"
            title="Gemini API Key"
            subtitle={storageStats.hasApiKey ? "API key configured ✓" : "Required for AI features"}
            onPress={() => setShowApiKeyModal(true)}
          />
          {storageStats.hasApiKey && (
            <SettingRow
              icon="trash-outline"
              iconColor={AppColors.DANGER}
              iconBg={AppColors.DANGER_LIGHT}
              title="Clear API Key"
              subtitle="Remove stored key"
              onPress={handleClearApiKey}
              danger
            />
          )}
        </View>

        {/* App Settings */}
        <Text style={styles.sectionTitle}>App Settings</Text>
        <View style={styles.settingGroup}>
          <SettingRow
            icon="notifications"
            title="Push Notifications"
            subtitle="Get meal reminders"
            showSwitch
            switchValue={notificationsEnabled}
            onSwitchChange={setNotificationsEnabled}
            showArrow={false}
          />
        </View>

        {/* Storage Stats */}
        <Text style={styles.sectionTitle}>Storage Status</Text>
        <View style={styles.statsCard}>
          {[
            { label: "Personal Info", saved: storageStats.hasPersonalInfo, savedLabel: "Saved", notSavedLabel: "Not set" },
            { label: "Meal Data", saved: storageStats.hasMeals, savedLabel: "Saved", notSavedLabel: "None" },
            { label: "API Key", saved: storageStats.hasApiKey, savedLabel: "Configured", notSavedLabel: "Not set" },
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

        {/* Data Management */}
        <Text style={styles.sectionTitle}>Data Management</Text>
        <View style={styles.settingGroup}>
          <SettingRow
            icon="person"
            title="Personal Information"
            subtitle={storageStats.hasPersonalInfo ? "Profile completed" : "No profile data"}
            onPress={() => { }}
          />
          <SettingRow
            icon="restaurant"
            title="Meal Data"
            subtitle={storageStats.hasMeals ? "Meals saved" : "No meal data"}
            onPress={() => { }}
          />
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
          <SettingRow
            icon="document-text"
            title="Privacy Policy"
            onPress={() => { }}
          />
          <SettingRow
            icon="help-circle"
            title="Help & Support"
            onPress={() => { }}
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

      <ApiKeyModal />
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
  // Modal
  modalContainer: {
    flex: 1,
    backgroundColor: AppColors.BACKGROUND,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 18,
    backgroundColor: AppColors.SURFACE,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.BORDER,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  modalInfoBox: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: AppColors.PRIMARY_LIGHT,
    borderRadius: 14,
    padding: 14,
    marginBottom: 24,
  },
  modalInfoTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: AppColors.PRIMARY,
    marginBottom: 6,
  },
  modalInfoText: {
    fontSize: 13,
    color: AppColors.TEXT_SECONDARY,
    lineHeight: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: AppColors.TEXT_SECONDARY,
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  textInput: {
    backgroundColor: AppColors.SURFACE,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 16,
    color: AppColors.TEXT_PRIMARY,
    borderWidth: 1.5,
    borderColor: AppColors.BORDER,
  },
  saveButton: {
    backgroundColor: AppColors.PRIMARY,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginBottom: 24,
  },
  saveButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
});
