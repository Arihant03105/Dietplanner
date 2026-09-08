import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppColors } from "@/constants/Colors";
import { GradientView } from "@/components/GradientView";
import { useActivity, calculateCaloriesBurned } from "@/components/ActivityContext";
import StorageService from "@/services/StorageService";

// Safe dynamic accessor for expo-location without throwing if native binary is missing
let LocationAPI: any = null;
try {
  LocationAPI = require("expo-location");
} catch {
  LocationAPI = null;
}

// Haversine formula to compute distance in km
const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371; // Radius of the earth in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const formatTime = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
};

const formatActivityDate = (isoString: string) => {
  try {
    const d = new Date(isoString);
    const now = new Date();
    const timeStr = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    if (d.toDateString() === now.toDateString()) {
      return `Today, ${timeStr}`;
    }
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) {
      return `Yesterday, ${timeStr}`;
    }

    return `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${timeStr}`;
  } catch {
    return "Recently";
  }
};

const getActivityIcon = (type: string) => {
  switch (type) {
    case "walking":
      return "walk";
    case "running":
      return "walk-outline"; // Ionicon walk/fitness alternative
    case "cycling":
      return "bicycle";
    case "workout":
    default:
      return "barbell";
  }
};

const getActivityColor = (type: string) => {
  switch (type) {
    case "walking":
      return AppColors.SUCCESS;
    case "running":
      return AppColors.PRIMARY;
    case "cycling":
      return AppColors.INFO;
    case "workout":
    default:
      return AppColors.WARNING;
  }
};

const getActivityBgColor = (type: string) => {
  switch (type) {
    case "walking":
      return AppColors.SUCCESS_LIGHT;
    case "running":
      return AppColors.PRIMARY_LIGHT;
    case "cycling":
      return AppColors.INFO_LIGHT;
    case "workout":
    default:
      return AppColors.WARNING_LIGHT;
  }
};

export default function ActivityScreen() {
  const {
    activities,
    activeSession,
    isLoading,
    startActivity,
    updateActiveDistance,
    stopActivity,
    discardActivity,
    addManualActivity,
    deleteActivity,
    getDailyStats,
  } = useActivity();

  // Local state
  const [selectedType, setSelectedType] = useState<"walking" | "running" | "cycling" | "workout">("walking");
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualDuration, setManualDuration] = useState("");
  const [manualDistance, setManualDistance] = useState("");
  const [manualCalories, setManualCalories] = useState("");
  const [manualType, setManualType] = useState<"walking" | "running" | "cycling" | "workout">("walking");

  // GPS Ref
  const locationSubscriptionRef = useRef<any>(null);
  const lastCoordsRef = useRef<{ latitude: number; longitude: number } | null>(null);
  const distanceRef = useRef<number>(0);

  const todayKey = new Date().toISOString().split("T")[0];
  const todayStats = getDailyStats(todayKey);

  // Clean up location subscription on unmount
  useEffect(() => {
    return () => {
      if (locationSubscriptionRef.current) {
        locationSubscriptionRef.current.remove?.();
      }
    };
  }, []);

  const handleStartSession = async () => {
    distanceRef.current = 0;
    lastCoordsRef.current = null;
    startActivity(selectedType);

    if (selectedType === "walking" || selectedType === "running" || selectedType === "cycling") {
      try {
        if (LocationAPI && typeof LocationAPI.requestForegroundPermissionsAsync === "function") {
          const { status } = await LocationAPI.requestForegroundPermissionsAsync();
          if (status === "granted") {
            const sub = await LocationAPI.watchPositionAsync(
              {
                accuracy: LocationAPI.Accuracy?.High ?? 4,
                timeInterval: 4000,
                distanceInterval: 10,
              },
              (location: any) => {
                const { latitude, longitude } = location.coords;
                if (lastCoordsRef.current) {
                  const dist = getDistance(
                    lastCoordsRef.current.latitude,
                    lastCoordsRef.current.longitude,
                    latitude,
                    longitude
                  );
                  // Filter out small coordinate noise
                  if (dist > 0.005) {
                    distanceRef.current += dist;
                    updateActiveDistance(parseFloat(distanceRef.current.toFixed(2)));
                  }
                }
                lastCoordsRef.current = { latitude, longitude };
              }
            );
            locationSubscriptionRef.current = sub;
          } else {
            Alert.alert(
              "Location Permission Denied",
              "We will track your activity without GPS. Distance can be added manually after completion."
            );
          }
        } else {
          // If expo-location native module is not linked or unavailable in this client
          console.log("GPS Location tracking is unavailable in this environment, using timer-based tracking.");
        }
      } catch (error) {
        console.error("GPS tracking start failed:", error);
      }
    }
  };

  const handleStopSession = async () => {
    if (locationSubscriptionRef.current) {
      locationSubscriptionRef.current.remove?.();
      locationSubscriptionRef.current = null;
    }
    const saved = await stopActivity();
    if (saved) {
      Alert.alert(
        "Activity Saved! 🎉",
        `Great job! You burned an estimated ${saved.caloriesBurned} kcal during your ${saved.durationMinutes}m ${saved.type}.`
      );
    }
  };

  const handleDiscardSession = () => {
    Alert.alert("Discard Session", "Are you sure you want to discard this tracking session?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          if (locationSubscriptionRef.current) {
            locationSubscriptionRef.current.remove();
            locationSubscriptionRef.current = null;
          }
          discardActivity();
        },
      },
    ]);
  };

  const handleAddManual = async () => {
    const duration = parseInt(manualDuration);
    if (!duration || duration <= 0) {
      Alert.alert("Invalid Input", "Please enter a valid duration in minutes.");
      return;
    }

    const distance = parseFloat(manualDistance) || 0;
    const calories = manualCalories ? parseInt(manualCalories) : undefined;

    await addManualActivity(manualType, duration, distance, calories);
    setShowManualModal(false);
    setManualDuration("");
    setManualDistance("");
    setManualCalories("");
    Alert.alert("Logged! 👍", "Your activity has been logged successfully.");
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Activity Tracker</Text>
            <Text style={styles.headerSubtitle}>Move more, live healthier</Text>
          </View>
          <TouchableOpacity
            style={styles.manualLogTrigger}
            onPress={() => setShowManualModal(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="add-circle-outline" size={24} color={AppColors.PRIMARY} />
            <Text style={styles.manualLogTriggerText}>Log Manual</Text>
          </TouchableOpacity>
        </View>

        {/* Daily Stats Summary */}
        <View style={styles.statsCardContainer}>
          <Text style={styles.sectionTitle}>Today's Stats</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <View style={[styles.statIconWrap, { backgroundColor: AppColors.PRIMARY_LIGHT }]}>
                <Ionicons name="flame" size={20} color={AppColors.PRIMARY} />
              </View>
              <Text style={styles.statVal}>{todayStats.caloriesBurned}</Text>
              <Text style={styles.statLabel}>Calories (kcal)</Text>
            </View>

            <View style={styles.statBox}>
              <View style={[styles.statIconWrap, { backgroundColor: AppColors.SUCCESS_LIGHT }]}>
                <Ionicons name="time" size={20} color={AppColors.SUCCESS} />
              </View>
              <Text style={styles.statVal}>{todayStats.activeMinutes}</Text>
              <Text style={styles.statLabel}>Active Mins</Text>
            </View>

            <View style={styles.statBox}>
              <View style={[styles.statIconWrap, { backgroundColor: AppColors.INFO_LIGHT }]}>
                <Ionicons name="navigate" size={20} color={AppColors.INFO} />
              </View>
              <Text style={styles.statVal}>{todayStats.distanceKm.toFixed(2)}</Text>
              <Text style={styles.statLabel}>Distance (km)</Text>
            </View>
          </View>
        </View>

        {/* Tracking Control Section */}
        {activeSession ? (
          /* Active Workout stopwatch view */
          <View style={styles.activeCard}>
            <Text style={styles.activeLabel}>SESSION ACTIVE</Text>
            <View style={[styles.activeBadge, { backgroundColor: getActivityBgColor(activeSession.type) }]}>
              <Ionicons
                name={getActivityIcon(activeSession.type) as any}
                size={18}
                color={getActivityColor(activeSession.type)}
              />
              <Text style={[styles.activeBadgeText, { color: getActivityColor(activeSession.type) }]}>
                {activeSession.type.toUpperCase()}
              </Text>
            </View>

            <Text style={styles.activeTimer}>{formatTime(activeSession.durationSeconds)}</Text>

            <View style={styles.activeStatsRow}>
              <View style={styles.activeStat}>
                <Text style={styles.activeStatVal}>{activeSession.distanceKm.toFixed(2)}</Text>
                <Text style={styles.activeStatLabel}>Kilometers</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.activeStat}>
                <Text style={styles.activeStatVal}>
                  {Math.round(activeSession.durationSeconds / 60)}
                </Text>
                <Text style={styles.activeStatLabel}>Minutes</Text>
              </View>
            </View>

            <View style={styles.activeButtons}>
              <TouchableOpacity
                style={styles.discardBtn}
                onPress={handleDiscardSession}
                activeOpacity={0.8}
              >
                <Ionicons name="trash-outline" size={22} color={AppColors.DANGER} />
                <Text style={styles.discardBtnText}>Discard</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleStopSession}
                activeOpacity={0.8}
                style={styles.finishBtnContainer}
              >
                <GradientView
                  colors={[AppColors.SUCCESS, "#059669"]}
                  style={styles.finishBtn}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Ionicons name="checkmark-circle" size={22} color="#fff" />
                  <Text style={styles.finishBtnText}>Finish Workout</Text>
                </GradientView>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          /* Session Start / Selector view */
          <View style={styles.trackerCard}>
            <Text style={styles.sectionTitle}>Start New Session</Text>
            <Text style={styles.trackerCardDesc}>
              Select activity type and start live tracking below.
            </Text>

            {/* Type selector grid */}
            <View style={styles.typesGrid}>
              {[
                { id: "walking", label: "Walk", icon: "walk" },
                { id: "running", label: "Run", icon: "walk-outline" },
                { id: "cycling", label: "Cycle", icon: "bicycle" },
                { id: "workout", label: "Workout", icon: "barbell" },
              ].map((type) => {
                const isSelected = selectedType === type.id;
                return (
                  <TouchableOpacity
                    key={type.id}
                    style={[
                      styles.typeSelectorBtn,
                      isSelected && {
                        borderColor: AppColors.PRIMARY,
                        backgroundColor: AppColors.PRIMARY_LIGHT,
                      },
                    ]}
                    onPress={() => setSelectedType(type.id as any)}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name={type.icon as any}
                      size={24}
                      color={isSelected ? AppColors.PRIMARY : AppColors.TEXT_SECONDARY}
                    />
                    <Text
                      style={[
                        styles.typeSelectorText,
                        isSelected && { color: AppColors.PRIMARY, fontWeight: "700" },
                      ]}
                    >
                      {type.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={handleStartSession}
              activeOpacity={0.8}
              style={styles.startBtnContainer}
            >
              <GradientView
                colors={[AppColors.PRIMARY, AppColors.PRIMARY_DARK]}
                style={styles.startBtn}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Ionicons name="play" size={20} color="#fff" />
                <Text style={styles.startBtnText}>Start Tracking</Text>
              </GradientView>
            </TouchableOpacity>
          </View>
        )}

        {/* Recent Activities Log */}
        <View style={styles.logSection}>
          <Text style={styles.sectionTitle}>Activity History</Text>
          {isLoading ? (
            <ActivityIndicator size="small" color={AppColors.PRIMARY} style={{ marginVertical: 20 }} />
          ) : activities.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="fitness-outline" size={40} color={AppColors.TEXT_MUTED} />
              <Text style={styles.emptyText}>No activities logged yet.</Text>
              <Text style={styles.emptySubtext}>Your recent exercise logs will appear here.</Text>
            </View>
          ) : (
            activities.map((act) => (
              <View key={act.id} style={styles.activityItem}>
                <View style={[styles.activityIcon, { backgroundColor: getActivityBgColor(act.type) }]}>
                  <Ionicons
                    name={getActivityIcon(act.type) as any}
                    size={20}
                    color={getActivityColor(act.type)}
                  />
                </View>
                <View style={styles.activityDetails}>
                  <Text style={styles.activityTitle}>{act.type.toUpperCase()}</Text>
                  <Text style={styles.activityDate}>{formatActivityDate(act.startTime)}</Text>
                </View>
                <View style={styles.activityRight}>
                  <Text style={styles.activityCals}>-{act.caloriesBurned} kcal</Text>
                  <Text style={styles.activityMeta}>
                    {act.durationMinutes}m{act.distanceKm > 0 ? ` • ${act.distanceKm.toFixed(1)}km` : ""}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.deleteActivityBtn}
                  onPress={() => {
                    Alert.alert("Delete Activity", "Are you sure you want to delete this activity?", [
                      { text: "Cancel", style: "cancel" },
                      { text: "Delete", style: "destructive", onPress: () => deleteActivity(act.id) },
                    ]);
                  }}
                >
                  <Ionicons name="trash-outline" size={16} color={AppColors.TEXT_MUTED} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Manual Entry Modal */}
      <Modal visible={showManualModal} transparent animationType="slide" onRequestClose={() => setShowManualModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Log Activity Manually</Text>
              <TouchableOpacity onPress={() => setShowManualModal(false)}>
                <Ionicons name="close" size={24} color={AppColors.TEXT_PRIMARY} />
              </TouchableOpacity>
            </View>

            {/* Type selector */}
            <Text style={styles.inputLabel}>Activity Type</Text>
            <View style={styles.modalTypesRow}>
              {[
                { id: "walking", label: "Walk" },
                { id: "running", label: "Run" },
                { id: "cycling", label: "Cycle" },
                { id: "workout", label: "Workout" },
              ].map((type) => {
                const isSelected = manualType === type.id;
                return (
                  <TouchableOpacity
                    key={type.id}
                    style={[
                      styles.modalTypeBtn,
                      isSelected && {
                        borderColor: AppColors.PRIMARY,
                        backgroundColor: AppColors.PRIMARY_LIGHT,
                      },
                    ]}
                    onPress={() => setManualType(type.id as any)}
                  >
                    <Text style={[styles.modalTypeBtnText, isSelected && { color: AppColors.PRIMARY }]}>
                      {type.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Form inputs */}
            <Text style={styles.inputLabel}>Duration (minutes) *</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. 30"
              keyboardType="number-pad"
              value={manualDuration}
              onChangeText={setManualDuration}
            />

            <Text style={styles.inputLabel}>Distance (km - optional)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. 2.5"
              keyboardType="numeric"
              value={manualDistance}
              onChangeText={setManualDistance}
            />

            <Text style={styles.inputLabel}>Calories Burned (kcal - optional)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Leave blank for auto-calculation"
              keyboardType="number-pad"
              value={manualCalories}
              onChangeText={setManualCalories}
            />

            <TouchableOpacity
              onPress={handleAddManual}
              activeOpacity={0.8}
              style={styles.saveManualBtnContainer}
            >
              <GradientView
                colors={[AppColors.PRIMARY, AppColors.PRIMARY_DARK]}
                style={styles.saveManualBtn}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={styles.saveManualBtnText}>Log Activity</Text>
              </GradientView>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.BACKGROUND,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 26,
    color: AppColors.TEXT_PRIMARY,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    marginTop: 2,
  },
  manualLogTrigger: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AppColors.PRIMARY_LIGHT,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 4,
  },
  manualLogTriggerText: {
    fontSize: 12,
    fontWeight: "700",
    color: AppColors.PRIMARY,
  },
  statsCardContainer: {
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: "row",
    gap: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: AppColors.SURFACE,
    borderRadius: 16,
    padding: 14,
    alignItems: "center",
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  statVal: {
    fontSize: 18,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
  },
  statLabel: {
    fontSize: 11,
    color: AppColors.TEXT_SECONDARY,
    marginTop: 2,
    textAlign: "center",
  },
  trackerCard: {
    marginHorizontal: 24,
    backgroundColor: AppColors.SURFACE,
    borderRadius: 20,
    padding: 20,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 3,
    marginBottom: 24,
  },
  trackerCardDesc: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    marginBottom: 16,
  },
  typesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 20,
  },
  typeSelectorBtn: {
    width: "48%",
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: AppColors.BORDER,
    borderRadius: 12,
    gap: 10,
  },
  typeSelectorText: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    fontWeight: "500",
  },
  startBtnContainer: {
    borderRadius: 14,
    shadowColor: AppColors.PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
    overflow: "hidden",
  },
  startBtn: {
    flexDirection: "row",
    paddingVertical: 14,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  startBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  activeCard: {
    marginHorizontal: 24,
    backgroundColor: AppColors.TEXT_PRIMARY, // High premium dark background for tracking
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
    marginBottom: 24,
  },
  activeLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: AppColors.TEXT_MUTED,
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  activeBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 14,
    gap: 6,
    marginBottom: 20,
  },
  activeBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  activeTimer: {
    fontSize: 54,
    fontWeight: "200",
    color: "#fff",
    fontVariant: ["tabular-nums"],
    marginBottom: 20,
  },
  activeStatsRow: {
    flexDirection: "row",
    width: "100%",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    paddingVertical: 14,
    borderRadius: 16,
    marginBottom: 24,
  },
  activeStat: {
    alignItems: "center",
  },
  activeStatVal: {
    fontSize: 22,
    fontWeight: "700",
    color: "#fff",
  },
  activeStatLabel: {
    fontSize: 12,
    color: AppColors.TEXT_MUTED,
    marginTop: 2,
  },
  divider: {
    width: 1,
    height: 30,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
  },
  activeButtons: {
    flexDirection: "row",
    width: "100%",
    gap: 12,
  },
  discardBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: AppColors.DANGER,
    borderRadius: 14,
    paddingVertical: 14,
    gap: 6,
  },
  discardBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: AppColors.DANGER,
  },
  finishBtnContainer: {
    flex: 2,
    borderRadius: 14,
    shadowColor: AppColors.SUCCESS,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
    overflow: "hidden",
  },
  finishBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    gap: 6,
  },
  finishBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#fff",
  },
  logSection: {
    paddingHorizontal: 24,
  },
  emptyContainer: {
    backgroundColor: AppColors.SURFACE,
    borderRadius: 20,
    padding: 30,
    alignItems: "center",
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 13,
    color: AppColors.TEXT_SECONDARY,
    marginTop: 4,
    textAlign: "center",
  },
  activityItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AppColors.SURFACE,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 10,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 6,
    elevation: 1,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  activityDetails: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
  },
  activityDate: {
    fontSize: 11,
    color: AppColors.TEXT_SECONDARY,
    marginTop: 2,
  },
  activityRight: {
    alignItems: "flex-end",
    marginRight: 10,
  },
  activityCals: {
    fontSize: 14,
    fontWeight: "700",
    color: AppColors.DANGER,
  },
  activityMeta: {
    fontSize: 11,
    color: AppColors.TEXT_MUTED,
    marginTop: 2,
  },
  deleteActivityBtn: {
    padding: 6,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  modalContent: {
    backgroundColor: AppColors.SURFACE,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 36,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: AppColors.TEXT_SECONDARY,
    marginBottom: 8,
    marginTop: 12,
  },
  modalTypesRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  modalTypeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: AppColors.BORDER,
    borderRadius: 10,
    alignItems: "center",
  },
  modalTypeBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: AppColors.TEXT_SECONDARY,
  },
  textInput: {
    borderWidth: 1.5,
    borderColor: AppColors.BORDER,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: AppColors.TEXT_PRIMARY,
    backgroundColor: AppColors.BACKGROUND,
  },
  saveManualBtnContainer: {
    borderRadius: 14,
    shadowColor: AppColors.PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
    overflow: "hidden",
    marginTop: 24,
  },
  saveManualBtn: {
    paddingVertical: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  saveManualBtnText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
});
