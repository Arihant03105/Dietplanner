import { useMealPlan } from "@/components/MealPlanContext";
import { AppColors } from "@/constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const ProfileScreen = () => {
  const { getTotalNutrition, nutritionalData } = useMealPlan();
  const totalNutrition = getTotalNutrition();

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

  const AchievementCard = ({
    icon,
    title,
    description,
    achieved,
  }: {
    icon: string;
    title: string;
    description: string;
    achieved: boolean;
  }) => (
    <View style={[styles.achievementCard, !achieved && styles.achievementCardDimmed]}>
      <View
        style={[
          styles.achievementIcon,
          { backgroundColor: achieved ? AppColors.PRIMARY_LIGHT : AppColors.BORDER },
        ]}
      >
        <Ionicons
          name={icon as any}
          size={20}
          color={achieved ? AppColors.PRIMARY : AppColors.TEXT_MUTED}
        />
      </View>
      <View style={styles.achievementContent}>
        <Text style={[styles.achievementTitle, !achieved && { color: AppColors.TEXT_MUTED }]}>
          {title}
        </Text>
        <Text style={styles.achievementDescription}>{description}</Text>
      </View>
      {achieved && (
        <View style={styles.achievedBadge}>
          <Ionicons name="checkmark-circle" size={20} color={AppColors.SUCCESS} />
        </View>
      )}
    </View>
  );

  const ActionButton = ({
    icon,
    label,
  }: {
    icon: string;
    label: string;
  }) => (
    <TouchableOpacity style={styles.actionButton}>
      <View style={styles.actionIcon}>
        <Ionicons name={icon as any} size={20} color={AppColors.PRIMARY} />
      </View>
      <Text style={styles.actionText}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={AppColors.TEXT_MUTED} />
    </TouchableOpacity>
  );

  const caloriePercent = nutritionalData.calories > 0
    ? Math.round((totalNutrition.calories / nutritionalData.calories) * 100)
    : 0;

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profile</Text>
          <TouchableOpacity style={styles.headerBtn}>
            <Ionicons name="settings-outline" size={22} color={AppColors.TEXT_PRIMARY} />
          </TouchableOpacity>
        </View>

        {/* User Card */}
        <View style={styles.userCard}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>T</Text>
            </View>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>Tanim</Text>
            <Text style={styles.userEmail}>tanim@example.com</Text>
          </View>
          <TouchableOpacity style={styles.editBtn}>
            <Text style={styles.editBtnText}>Edit</Text>
          </TouchableOpacity>
        </View>

        {/* Stats Grid */}
        <Text style={styles.sectionTitle}>Your Stats</Text>
        <View style={styles.statsGrid}>
          <StatCard
            icon="flame"
            iconColor={AppColors.WARNING}
            iconBg={AppColors.WARNING_LIGHT}
            title="Calories"
            value={`${totalNutrition.calories} kcal`}
            subtitle={`${caloriePercent}% of goal`}
          />
          <StatCard
            icon="trophy"
            iconColor={AppColors.WARNING}
            iconBg="#FEF9C3"
            title="Streak"
            value="7 days"
            subtitle="Current"
          />
          <StatCard
            icon="checkmark-circle"
            iconColor={AppColors.SUCCESS}
            iconBg={AppColors.SUCCESS_LIGHT}
            title="Meals"
            value="3/4"
            subtitle="Today"
          />
          <StatCard
            icon="trending-up"
            iconColor={AppColors.INFO}
            iconBg={AppColors.INFO_LIGHT}
            title="Weekly"
            value="85%"
            subtitle="Avg goal"
          />
        </View>

        {/* Achievements */}
        <Text style={[styles.sectionTitle, { marginTop: 8 }]}>Achievements</Text>
        <View style={styles.achievementsContainer}>
          <AchievementCard
            icon="star"
            title="First Week"
            description="Complete 7 days of meal planning"
            achieved={true}
          />
          <AchievementCard
            icon="nutrition"
            title="Protein Master"
            description="Meet protein goals for 5 consecutive days"
            achieved={true}
          />
          <AchievementCard
            icon="leaf"
            title="Healthy Eater"
            description="Stay within calorie goals for 10 days"
            achieved={true}
          />
          <AchievementCard
            icon="fitness"
            title="Consistency King"
            description="Plan meals for 30 consecutive days"
            achieved={false}
          />
        </View>

        {/* Quick Actions */}
        <Text style={[styles.sectionTitle, { marginTop: 8 }]}>Quick Actions</Text>
        <View style={styles.actionsContainer}>
          <ActionButton icon="person-outline" label="Edit Profile" />
          <ActionButton icon="notifications-outline" label="Notifications" />
          <ActionButton icon="help-circle-outline" label="Help & Support" />
          <ActionButton icon="share-outline" label="Share Progress" />
        </View>
      </ScrollView>
    </View>
  );
};

export default ProfileScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.BACKGROUND,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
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
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AppColors.SURFACE,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 6,
    elevation: 2,
  },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AppColors.SURFACE,
    marginHorizontal: 24,
    borderRadius: 20,
    padding: 16,
    marginBottom: 24,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 3,
  },
  avatarRing: {
    padding: 3,
    borderRadius: 35,
    borderWidth: 2.5,
    borderColor: AppColors.PRIMARY,
    marginRight: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: AppColors.PRIMARY_LIGHT,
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
  userName: {
    fontSize: 18,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 2,
  },
  userEmail: {
    fontSize: 13,
    color: AppColors.TEXT_SECONDARY,
  },
  editBtn: {
    backgroundColor: AppColors.PRIMARY_LIGHT,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  editBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: AppColors.PRIMARY,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
    marginHorizontal: 24,
    marginBottom: 12,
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
    fontSize: 17,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 2,
  },
  statSubtitle: {
    fontSize: 11,
    color: AppColors.TEXT_MUTED,
  },
  achievementsContainer: {
    paddingHorizontal: 24,
    gap: 10,
    marginBottom: 24,
  },
  achievementCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AppColors.SURFACE,
    borderRadius: 16,
    padding: 14,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  achievementCardDimmed: {
    opacity: 0.6,
  },
  achievementIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  achievementContent: {
    flex: 1,
  },
  achievementTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 2,
  },
  achievementDescription: {
    fontSize: 12,
    color: AppColors.TEXT_SECONDARY,
  },
  achievedBadge: {
    marginLeft: 8,
  },
  actionsContainer: {
    paddingHorizontal: 24,
    gap: 10,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AppColors.SURFACE,
    borderRadius: 16,
    padding: 14,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  actionIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: AppColors.PRIMARY_LIGHT,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  actionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: AppColors.TEXT_PRIMARY,
  },
});
