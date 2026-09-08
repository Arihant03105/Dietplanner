import { useMealPlan } from "@/components/MealPlanContext";
import { AppColors } from "@/constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { GradientView } from "@/components/GradientView";
import PersonalInfoModal from "@/components/PersonalInfoModal";
import React, { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const ProfileScreen = () => {
  const [showProfileModal, setShowProfileModal] = useState(false);
  const { getTotalNutrition, nutritionalData, personalInfo, savePersonalInfo } = useMealPlan();
  const totalNutrition = getTotalNutrition();

  const caloriePercent = nutritionalData.calories > 0
    ? Math.min(Math.round((totalNutrition.calories / nutritionalData.calories) * 100), 100)
    : 0;

  // Avatar letter from name
  const avatarLetter = personalInfo?.name
    ? personalInfo.name.trim()[0].toUpperCase()
    : "?";

  const StatCard = ({
    icon,
    iconColor,
    iconBg,
    title,
    value,
    subtitle,
  }: {
    icon: string;
    iconColor: string;
    iconBg: string;
    title: string;
    value: string;
    subtitle?: string;
  }) => (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>
      <Text style={styles.statTitle}>{title}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {subtitle && <Text style={styles.statSubtitle}>{subtitle}</Text>}
    </View>
  );

  const InfoRow = ({ label, value }: { label: string; value: string }) => (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>

        {/* User Card */}
        <GradientView
          colors={[AppColors.PRIMARY, AppColors.PRIMARY_DARK]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.userCard}
        >
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{avatarLetter}</Text>
            </View>
          </View>
          <View style={styles.userInfo}>
            <View style={styles.userNameRow}>
              <Text style={styles.userName}>
                {personalInfo?.name || "Set up your profile"}
              </Text>
              {personalInfo && (
                <TouchableOpacity
                  style={styles.editIconBtn}
                  onPress={() => setShowProfileModal(true)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="pencil" size={14} color="#FFFFFF" />
                </TouchableOpacity>
              )}
            </View>
            <Text style={styles.userGoal}>
              {personalInfo?.goal
                ? goalLabel(personalInfo.goal)
                : "Complete your profile to get started"}
            </Text>
          </View>
        </GradientView>

        {/* Today's Stats */}
        <Text style={styles.sectionTitle}>Today's Progress</Text>
        <View style={styles.statsGrid}>
          <StatCard
            icon="flame"
            iconColor={AppColors.WARNING}
            iconBg={AppColors.WARNING_LIGHT}
            title="Calories"
            value={`${totalNutrition.calories}`}
            subtitle={`of ${nutritionalData.calories} kcal`}
          />
          <StatCard
            icon="trending-up"
            iconColor={AppColors.PRIMARY}
            iconBg={AppColors.PRIMARY_LIGHT}
            title="Goal"
            value={`${caloriePercent}%`}
            subtitle="completed"
          />
          <StatCard
            icon="barbell"
            iconColor={AppColors.INFO}
            iconBg={AppColors.INFO_LIGHT}
            title="Protein"
            value={`${totalNutrition.protein}g`}
            subtitle={`of ${nutritionalData.protein}g`}
          />
          <StatCard
            icon="pizza"
            iconColor={AppColors.SUCCESS}
            iconBg={AppColors.SUCCESS_LIGHT}
            title="Carbs"
            value={`${totalNutrition.carbs}g`}
            subtitle={`of ${nutritionalData.carbs}g`}
          />
        </View>

        {/* Personal Info */}
        {personalInfo ? (
          <>
            <Text style={styles.sectionTitle}>Personal Information</Text>
            <View style={styles.infoCard}>
              <InfoRow label="Age" value={`${personalInfo.age} years`} />
              <View style={styles.divider} />
              <InfoRow label="Gender" value={capitalise(personalInfo.gender)} />
              <View style={styles.divider} />
              <InfoRow label="Weight" value={`${personalInfo.weight} kg`} />
              <View style={styles.divider} />
              <InfoRow label="Height" value={`${personalInfo.height} cm`} />
              <View style={styles.divider} />
              <InfoRow label="Activity" value={activityLabel(personalInfo.activityLevel)} />
              <View style={styles.divider} />
              <InfoRow label="Daily Target" value={`${personalInfo.targetCalories} kcal`} />
              {personalInfo.dietaryRestrictions.length > 0 && (
                <>
                  <View style={styles.divider} />
                  <InfoRow
                    label="Diet"
                    value={personalInfo.dietaryRestrictions.join(", ")}
                  />
                </>
              )}
              {personalInfo.allergies.length > 0 && (
                <>
                  <View style={styles.divider} />
                  <InfoRow
                    label="Allergies"
                    value={personalInfo.allergies.join(", ")}
                  />
                </>
              )}
            </View>
          </>
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="person-circle-outline" size={48} color={AppColors.TEXT_MUTED} />
            <Text style={styles.emptyTitle}>No Profile Data</Text>
            <Text style={styles.emptySubtitle}>
              Go to Home and complete your profile setup to see your information here.
            </Text>
            <TouchableOpacity
              style={styles.setupProfileBtn}
              onPress={() => setShowProfileModal(true)}
            >
              <Text style={styles.setupProfileBtnText}>Set Up Profile</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <PersonalInfoModal
        visible={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        initialData={personalInfo}
        onComplete={async (info) => {
          await savePersonalInfo(info);
          setShowProfileModal(false);
        }}
      />
    </View>
  );
};

// Helper functions
const goalLabel = (goal: string): string => {
  const map: Record<string, string> = {
    lose_weight: "🎯 Goal: Lose Weight",
    gain_weight: "🎯 Goal: Gain Weight",
    build_muscle: "🎯 Goal: Build Muscle",
    maintain_weight: "🎯 Goal: Maintain Weight",
    improve_health: "🎯 Goal: Improve Health",
  };
  return map[goal] || goal;
};

const activityLabel = (level: string): string => {
  const map: Record<string, string> = {
    sedentary: "Sedentary",
    lightly_active: "Lightly Active",
    moderately_active: "Moderately Active",
    very_active: "Very Active",
    extra_active: "Extra Active",
  };
  return map[level] || level;
};

const capitalise = (s: string) =>
  s ? s.charAt(0).toUpperCase() + s.slice(1) : "";

export default ProfileScreen;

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
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 24,
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    shadowColor: AppColors.PRIMARY,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 4,
  },
  avatarRing: {
    padding: 3,
    borderRadius: 35,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.4)",
    marginRight: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    fontSize: 22,
    fontWeight: "800",
    color: AppColors.PRIMARY,
  },
  userInfo: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
    gap: 8,
  },
  userName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  editIconBtn: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  userGoal: {
    fontSize: 13,
    color: "#E8E6FF",
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: AppColors.TEXT_MUTED,
    marginHorizontal: 24,
    marginBottom: 12,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 24,
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    width: "47%",
    backgroundColor: AppColors.SURFACE,
    borderRadius: 18,
    padding: 16,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 2,
  },
  statIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  statTitle: {
    fontSize: 12,
    color: AppColors.TEXT_SECONDARY,
    fontWeight: "500",
    marginBottom: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 2,
  },
  statSubtitle: {
    fontSize: 11,
    color: AppColors.TEXT_MUTED,
  },
  infoCard: {
    backgroundColor: AppColors.SURFACE,
    marginHorizontal: 24,
    borderRadius: 16,
    paddingHorizontal: 16,
    marginBottom: 20,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
  },
  infoLabel: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    fontWeight: "500",
  },
  infoValue: {
    fontSize: 14,
    color: AppColors.TEXT_PRIMARY,
    fontWeight: "600",
    maxWidth: "55%",
    textAlign: "right",
  },
  divider: {
    height: 1,
    backgroundColor: AppColors.BORDER,
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: AppColors.SURFACE,
    marginHorizontal: 24,
    borderRadius: 20,
    padding: 32,
    marginBottom: 20,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
    marginTop: 12,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  setupProfileBtn: {
    backgroundColor: AppColors.PRIMARY,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  setupProfileBtnText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
});
