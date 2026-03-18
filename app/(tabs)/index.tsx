import AIFoodRecommendation from "@/components/AIFoodRecommendation";
import { useMealPlan, WEEK_DAYS } from "@/components/MealPlanContext";
import { AppColors } from "@/constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";

// ─── Memoized Sub-Components (defined outside to avoid recreation on render) ───

const MetricCard = React.memo(function MetricCard({
  icon, color, bgColor, title, value, target,
}: {
  icon: string; color: string; bgColor: string;
  title: string; value: number; target: number;
}) {
  const percentage = target > 0 ? Math.min((value / target) * 100, 100) : 0;
  const isOverTarget = value > target;
  return (
    <View style={styles.metricCard}>
      <View style={[styles.metricIcon, { backgroundColor: bgColor }]}>
        <Ionicons name={icon as any} size={20} color={color} />
      </View>
      <Text style={styles.metricTitle}>{title}</Text>
      <Text style={styles.metricValue}>
        {value}
        <Text style={styles.metricUnit}>/{target}{title === "Calorie" ? " kcal" : "g"}</Text>
      </Text>
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, {
          width: `${percentage}%`,
          backgroundColor: isOverTarget ? AppColors.DANGER : AppColors.PRIMARY,
        }]} />
      </View>
      <Text style={[styles.percentageText, { color: isOverTarget ? AppColors.DANGER : AppColors.PRIMARY }]}>
        {percentage.toFixed(0)}%
      </Text>
    </View>
  );
});

const MealCard = React.memo(function MealCard({
  meal, onAdd,
}: {
  meal: any;
  onAdd: (mealType: string) => void;
}) {
  return (
    <View style={styles.mealCard}>
      <View style={styles.mealAccent} />
      <View style={styles.mealCardContent}>
        <View style={styles.mealHeader}>
          <View>
            <Text style={styles.mealTitle}>{meal.title}</Text>
            <Text style={styles.mealTime}>{meal.time}</Text>
          </View>
          <TouchableOpacity
            style={[
              styles.mealStatusBadge,
              { backgroundColor: meal.hasFood ? AppColors.SUCCESS_LIGHT : AppColors.PRIMARY_LIGHT }
            ]}
            onPress={() => { if (!meal.hasFood) onAdd(meal.title?.toLowerCase() ?? "breakfast"); }}
            activeOpacity={meal.hasFood ? 1 : 0.75}
          >
            <Ionicons
              name={meal.hasFood ? "checkmark" : "add"}
              size={16}
              color={meal.hasFood ? AppColors.SUCCESS : AppColors.PRIMARY}
            />
          </TouchableOpacity>
        </View>
        {meal.food && <Text style={styles.mealFood} numberOfLines={1}>{meal.food.name}</Text>}
      </View>
    </View>
  );
});

// ─── Weekly View Component ───────────────────────────────────────────────────
const WeeklyView = React.memo(function WeeklyView({
  weekPlan,
  selectedDay,
  onNavigate,
}: {
  weekPlan: Record<string, any[]>;
  selectedDay: string;
  onNavigate?: (tab: string) => void;
}) {
  return (
    <View style={styles.weeklyContainer}>
      {WEEK_DAYS.map((day) => {
        const dayMeals = weekPlan[day] ?? [];
        const filled = dayMeals.filter((m: any) => m.hasFood).length;
        const totalCals = dayMeals.reduce((sum: number, m: any) => sum + (m.food?.calories ?? 0), 0);
        const isActive = day === selectedDay;
        return (
          <TouchableOpacity
            key={day}
            style={[styles.weekRow, isActive && styles.weekRowActive]}
            onPress={() => onNavigate?.("meals")}
            activeOpacity={0.75}
          >
            <View style={[styles.weekDayBadge, isActive && styles.weekDayBadgeActive]}>
              <Text style={[styles.weekDayText, isActive && styles.weekDayTextActive]}>{day}</Text>
            </View>
            <View style={styles.weekMealDots}>
              {dayMeals.map((m: any) => (
                <View
                  key={m.id}
                  style={[
                    styles.weekDot,
                    { backgroundColor: m.hasFood ? AppColors.PRIMARY : AppColors.BORDER },
                  ]}
                />
              ))}
            </View>
            <View style={styles.weekRight}>
              {totalCals > 0 ? (
                <Text style={[styles.weekCals, isActive && styles.weekCalsActive]}>
                  {totalCals} <Text style={styles.weekCalsUnit}>kcal</Text>
                </Text>
              ) : (
                <Text style={styles.weekEmpty}>No meals</Text>
              )}
              <Text style={styles.weekMealCount}>{filled}/4 meals</Text>
            </View>
            {isActive && (
              <Ionicons name="chevron-forward" size={14} color={AppColors.PRIMARY} style={{ marginLeft: 4 }} />
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
});

// Home Screen Component
const HomeScreen = ({ onNavigate }: { onNavigate?: (tab: string) => void }) => {
  const [selectedView, setSelectedView] = useState("Daily");
  const [showAI, setShowAI] = useState(false);
  const [aiMealType, setAiMealType] = useState("breakfast");
  const { meals, weekPlan, selectedDay, nutritionalData, getTotalNutrition, personalInfo, updateMeal } = useMealPlan();
  const totalNutrition = useMemo(() => getTotalNutrition(), [getTotalNutrition]);

  const handleMealAdd = useCallback((mealType: string) => {
    setAiMealType(mealType);
    setShowAI(true);
  }, []);

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greetingText}>Greetings there 👋</Text>
            <Text style={styles.questionText}>Eating Healthy?</Text>
          </View>
          <View style={styles.headerAvatar}>
            <Text style={styles.headerAvatarText}>
              {personalInfo?.name?.[0]?.toUpperCase() ?? "U"}
            </Text>
          </View>
        </View>

        {/* Metrics */}
        <View style={styles.metricsContainer}>
          {personalInfo ? (
            <>
              <MetricCard
                icon="flame"
                color={AppColors.WARNING}
                bgColor={AppColors.WARNING_LIGHT}
                title="Calorie"
                value={totalNutrition.calories}
                target={nutritionalData.calories}
              />
              <MetricCard
                icon="barbell"
                color={AppColors.INFO}
                bgColor={AppColors.INFO_LIGHT}
                title="Protein"
                value={totalNutrition.protein}
                target={nutritionalData.protein}
              />
              <MetricCard
                icon="leaf"
                color={AppColors.SUCCESS}
                bgColor={AppColors.SUCCESS_LIGHT}
                title="Carbs"
                value={totalNutrition.carbs}
                target={nutritionalData.carbs}
              />
            </>
          ) : (
            <View style={styles.setupPrompt}>
              <View style={styles.setupIconWrap}>
                <Ionicons name="person-add" size={36} color={AppColors.PRIMARY} />
              </View>
              <Text style={styles.setupPromptTitle}>Complete Your Profile</Text>
              <Text style={styles.setupPromptText}>
                Set up your personal info to get personalized nutrition targets and AI recommendations.
              </Text>
              <TouchableOpacity
                style={styles.setupButton}
                onPress={() => onNavigate?.("meals")}
              >
                <Text style={styles.setupButtonText}>Go to Meals & Setup</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* View Toggle */}
        <View style={styles.toggleContainer}>
          {["Daily", "Weekly"].map((view) => (
            <TouchableOpacity
              key={view}
              style={[
                styles.toggleButton,
                selectedView === view && styles.toggleButtonActive,
              ]}
              onPress={() => setSelectedView(view)}
            >
              <Ionicons
                name={view === "Daily" ? "calendar" : "calendar-outline"}
                size={15}
                color={selectedView === view ? AppColors.PRIMARY : AppColors.TEXT_MUTED}
              />
              <Text
                style={[
                  styles.toggleText,
                  selectedView === view && styles.toggleTextActive,
                ]}
              >
                {view}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Section Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {selectedView === "Daily" ? "Today's Meals" : "This Week"}
          </Text>
          <TouchableOpacity onPress={() => onNavigate?.("meals")}>
            <Text style={styles.sectionLink}>See all</Text>
          </TouchableOpacity>
        </View>

        {selectedView === "Daily" ? (
          /* Meals Grid */
          <View style={styles.mealsContainer}>
            <View style={styles.mealRow}>
              {meals.slice(0, 2).map((meal) => (
                <MealCard key={meal.id} meal={meal} onAdd={handleMealAdd} />
              ))}
            </View>
            <View style={styles.mealRow}>
              {meals.slice(2, 4).map((meal) => (
                <MealCard key={meal.id} meal={meal} onAdd={handleMealAdd} />
              ))}
            </View>
          </View>
        ) : (
          /* Weekly View */
          <WeeklyView weekPlan={weekPlan} selectedDay={selectedDay} onNavigate={onNavigate} />
        )}
      </ScrollView>

      {/* AI Recommendations Modal */}
      <AIFoodRecommendation
        visible={showAI}
        onClose={() => setShowAI(false)}
        selectedMealType={aiMealType}
        onSelectFood={(food) => {
          // Add the selected food to the correct meal slot
          updateMeal(aiMealType, food);
          setShowAI(false);
        }}
      />
    </View>
  );
};

export default HomeScreen;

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
    paddingBottom: 8,
  },
  greetingText: {
    fontSize: 15,
    color: AppColors.TEXT_SECONDARY,
    fontWeight: "400",
  },
  questionText: {
    fontSize: 26,
    color: AppColors.TEXT_PRIMARY,
    fontWeight: "800",
    marginTop: 2,
    letterSpacing: -0.5,
  },
  headerAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: AppColors.PRIMARY,
    justifyContent: "center",
    alignItems: "center",
  },
  headerAvatarText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
  metricsContainer: {
    flexDirection: "row",
    paddingHorizontal: 24,
    gap: 12,
    marginTop: 20,
    marginBottom: 24,
  },
  metricCard: {
    flex: 1,
    backgroundColor: AppColors.SURFACE,
    borderRadius: 20,
    padding: 16,
    alignItems: "center",
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 3,
  },
  metricIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  metricTitle: {
    fontSize: 11,
    color: AppColors.TEXT_SECONDARY,
    marginBottom: 4,
    fontWeight: "500",
  },
  metricValue: {
    fontSize: 15,
    color: AppColors.TEXT_PRIMARY,
    fontWeight: "700",
  },
  metricUnit: {
    fontSize: 11,
    color: AppColors.TEXT_MUTED,
    fontWeight: "400",
  },
  progressBar: {
    width: "100%",
    height: 6,
    backgroundColor: AppColors.BORDER,
    borderRadius: 3,
    marginTop: 10,
    marginBottom: 6,
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  percentageText: {
    fontSize: 12,
    fontWeight: "700",
  },
  toggleContainer: {
    flexDirection: "row",
    marginHorizontal: 24,
    marginBottom: 20,
    backgroundColor: AppColors.SURFACE,
    borderRadius: 14,
    padding: 4,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  toggleButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },
  toggleButtonActive: {
    backgroundColor: AppColors.PRIMARY_LIGHT,
  },
  toggleText: {
    fontSize: 14,
    color: AppColors.TEXT_MUTED,
    fontWeight: "500",
  },
  toggleTextActive: {
    color: AppColors.PRIMARY,
    fontWeight: "700",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
  },
  sectionLink: {
    fontSize: 14,
    color: AppColors.PRIMARY,
    fontWeight: "600",
  },
  mealsContainer: {
    paddingHorizontal: 24,
    gap: 12,
  },
  mealRow: {
    flexDirection: "row",
    gap: 12,
  },
  mealCard: {
    flex: 1,
    backgroundColor: AppColors.SURFACE,
    borderRadius: 16,
    flexDirection: "row",
    overflow: "hidden",
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 2,
  },
  mealAccent: {
    width: 4,
    backgroundColor: AppColors.PRIMARY,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
  },
  mealCardContent: {
    flex: 1,
    padding: 14,
  },
  mealHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  mealTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
  },
  mealTime: {
    fontSize: 11,
    color: AppColors.TEXT_MUTED,
    marginTop: 2,
  },
  mealStatusBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  mealFood: {
    fontSize: 12,
    color: AppColors.TEXT_SECONDARY,
    marginTop: 8,
  },
  setupPrompt: {
    flex: 1,
    alignItems: "center",
    padding: 24,
    backgroundColor: AppColors.SURFACE,
    borderRadius: 20,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 3,
  },
  setupIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: AppColors.PRIMARY_LIGHT,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  setupPromptTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 8,
    textAlign: "center",
  },
  setupPromptText: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 20,
  },
  setupButton: {
    backgroundColor: AppColors.PRIMARY,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 14,
  },
  setupButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
  // ─── Weekly View Styles ───────────────────────────────────────────────
  weeklyContainer: {
    paddingHorizontal: 24,
    gap: 10,
  },
  weekRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AppColors.SURFACE,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 6,
    elevation: 2,
  },
  weekRowActive: {
    borderWidth: 1.5,
    borderColor: AppColors.PRIMARY,
    backgroundColor: AppColors.PRIMARY_LIGHT,
  },
  weekDayBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: AppColors.BACKGROUND,
    justifyContent: "center",
    alignItems: "center",
  },
  weekDayBadgeActive: {
    backgroundColor: AppColors.PRIMARY,
  },
  weekDayText: {
    fontSize: 13,
    fontWeight: "700",
    color: AppColors.TEXT_SECONDARY,
  },
  weekDayTextActive: {
    color: "#fff",
  },
  weekMealDots: {
    flex: 1,
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
  },
  weekDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  weekRight: {
    alignItems: "flex-end",
    gap: 2,
  },
  weekCals: {
    fontSize: 14,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
  },
  weekCalsActive: {
    color: AppColors.PRIMARY,
  },
  weekCalsUnit: {
    fontSize: 11,
    fontWeight: "400",
    color: AppColors.TEXT_MUTED,
  },
  weekEmpty: {
    fontSize: 12,
    color: AppColors.TEXT_MUTED,
    fontStyle: "italic",
  },
  weekMealCount: {
    fontSize: 11,
    color: AppColors.TEXT_MUTED,
    fontWeight: "500",
  },
});
