import AIFoodRecommendation from "@/components/AIFoodRecommendation";
import { useMealPlan, WEEK_DAYS } from "@/components/MealPlanContext";
import PersonalInfoModal from "@/components/PersonalInfoModal";
import { AppColors } from "@/constants/Colors";
import StorageService from "@/services/StorageService";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const MealsScreen = () => {
  const [showAIRecommendations, setShowAIRecommendations] = useState(false);
  const [showCustomMealModal, setShowCustomMealModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [selectedMealId, setSelectedMealId] = useState<string | null>(null);
  const [customMealData, setCustomMealData] = useState({
    name: "",
    calories: "",
    protein: "",
    carbs: "",
    fat: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [hasCompletedSetup, setHasCompletedSetup] = useState(false);

  const {
    meals,
    updateMeal,
    removeMeal,
    getTotalNutrition,
    addCustomMeal,
    clearAllMeals,
    personalInfo,
    savePersonalInfo,
    isLoading: contextLoading,
    selectedDay,
    setSelectedDay,
  } = useMealPlan();

  const totalNutrition = useMemo(() => getTotalNutrition(), [getTotalNutrition]);

  useEffect(() => {
    checkSetupStatus();
  }, []);

  const checkSetupStatus = async () => {
    try {
      const hasSetup = await StorageService.hasCompletedSetup();
      setHasCompletedSetup(hasSetup);
    } catch (error) {
      console.error("Error checking setup status:", error);
    }
  };

  const handleSelectFood = (food: any) => {
    if (selectedMealId) {
      updateMeal(selectedMealId, food);
    }
    setShowAIRecommendations(false);
    setSelectedMealId(null);
  };

  const handleRemoveMeal = (mealId: string) => {
    Alert.alert("Remove Meal", "Are you sure you want to remove this meal?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => removeMeal(mealId),
      },
    ]);
  };

  const handleClearAllMeals = () => {
    Alert.alert(
      "Clear All Meals",
      "Are you sure you want to clear all meals? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Clear All", style: "destructive", onPress: clearAllMeals },
      ],
    );
  };

  const handleAddCustomMeal = () => {
    if (!customMealData.name || !customMealData.calories) {
      Alert.alert("Error", "Please enter at least a meal name and calories.");
      return;
    }

    const calories = parseInt(customMealData.calories) || 0;
    const protein = parseInt(customMealData.protein) || 0;
    const carbs = parseInt(customMealData.carbs) || 0;
    const fat = parseInt(customMealData.fat) || 0;

    if (selectedMealId) {
      addCustomMeal(selectedMealId, customMealData.name, calories, protein, carbs, fat);
      setShowCustomMealModal(false);
      setSelectedMealId(null);
      setCustomMealData({ name: "", calories: "", protein: "", carbs: "", fat: "" });
    }
  };

const handleAIRecommendations = () => {
  if (!hasCompletedSetup) {
    Alert.alert(
      "Profile Setup Required",
      "Please complete your profile setup to get personalized AI recommendations.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Complete Setup", onPress: () => {
            setShowProfileModal(true);
          }
        },
      ],
    );
    return;
  } 

  // Set default meal slot so food can be added when selected
  setSelectedMealId((prev) => prev ?? "breakfast");
  setShowAIRecommendations(true);
};

  // Meal Item Component
  const MealItem = ({ meal }: { meal: any }) => (
    <View style={styles.mealItem}>
      <View style={styles.mealAccentBar} />
      <View style={styles.mealItemContent}>
        <View style={styles.mealHeader}>
          <View style={styles.mealInfo}>
            <Text style={styles.mealTitle}>{meal.title}</Text>
            <Text style={styles.mealTime}>{meal.time}</Text>
          </View>
          <View style={styles.mealActions}>
            {meal.hasFood && (
              <TouchableOpacity
                style={[styles.mealActionBtn, { backgroundColor: AppColors.DANGER_LIGHT }]}
                onPress={() => handleRemoveMeal(meal.id)}
              >
                <Ionicons name="trash-outline" size={16} color={AppColors.DANGER} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.mealActionBtn, { backgroundColor: AppColors.PRIMARY_LIGHT }]}
              onPress={() => {
                if (!hasCompletedSetup) {
                  Alert.alert(
                    "Profile Setup Required",
                    "Please complete your profile setup first.",
                    [
                      { text: "Cancel", style: "cancel" },
                      { text: "Complete Setup", onPress: () => setShowProfileModal(true) },
                    ]
                  );
                  return;
                }
                setSelectedMealId(meal.id);
                setShowAIRecommendations(true);
              }}
            >
              <Ionicons name="add" size={18} color={AppColors.PRIMARY} />
            </TouchableOpacity>
          </View>
        </View>

        {meal.food ? (
          <View style={styles.foodInfo}>
            <Text style={styles.foodName}>{meal.food.name}</Text>
            <View style={styles.nutritionRow}>
              <NutritionChip label="cal" value={`${meal.food.calories}`} color={AppColors.WARNING} />
              <NutritionChip label="pro" value={`${meal.food.protein}g`} color={AppColors.INFO} />
              <NutritionChip label="carb" value={`${meal.food.carbs}g`} color={AppColors.SUCCESS} />
              <NutritionChip label="fat" value={`${meal.food.fat}g`} color={AppColors.TEXT_SECONDARY} />
            </View>
          </View>
        ) : (
          <View style={styles.emptyMeal}>
            <Ionicons name="restaurant-outline" size={20} color={AppColors.TEXT_MUTED} />
            <Text style={styles.emptyText}>No meal planned yet</Text>
          </View>
        )}
      </View>
    </View>
  );

  const NutritionChip = ({
    label,
    value,
    color,
  }: {
    label: string;
    value: string;
    color: string;
  }) => (
    <View style={[styles.nutritionChip, { borderColor: color + "30", backgroundColor: color + "12" }]}>
      <Text style={[styles.nutritionChipLabel, { color }]}>{label}</Text>
      <Text style={[styles.nutritionChipValue, { color }]}>{value}</Text>
    </View>
  );

  // Nutrition Summary Component
  const NutritionSummary = () => {
    const calorieTarget = personalInfo?.targetCalories
      ? parseInt(personalInfo.targetCalories)
      : 0;
    const calorieProgress = calorieTarget > 0
      ? Math.min((totalNutrition.calories / calorieTarget) * 100, 100)
      : 0;

    return (
      <View style={styles.nutritionSummary}>
        <View style={styles.summaryHeader}>
          <Text style={styles.summaryTitle}>{selectedDay}'s Nutrition</Text>
          {personalInfo && (
            <Text style={styles.summaryTarget}>Target: {personalInfo.targetCalories} kcal</Text>
          )}
        </View>

        <View style={styles.summaryGrid}>
          {[
            { label: "Calories", value: `${totalNutrition.calories}`, unit: "kcal", color: AppColors.WARNING },
            { label: "Protein", value: `${totalNutrition.protein}`, unit: "g", color: AppColors.INFO },
            { label: "Carbs", value: `${totalNutrition.carbs}`, unit: "g", color: AppColors.SUCCESS },
            { label: "Fat", value: `${totalNutrition.fat}`, unit: "g", color: AppColors.TEXT_SECONDARY },
          ].map((item) => (
            <View key={item.label} style={styles.summaryItem}>
              <View style={[styles.summaryDot, { backgroundColor: item.color }]} />
              <Text style={styles.summaryLabel}>{item.label}</Text>
              <Text style={styles.summaryValue}>{item.value}<Text style={styles.summaryUnit}> {item.unit}</Text></Text>
            </View>
          ))}
        </View>

        {personalInfo && (
          <View style={styles.calProgressWrap}>
            <View style={styles.calProgressBar}>
              <View style={[styles.calProgressFill, { width: `${calorieProgress}%` }]} />
            </View>
            <Text style={styles.calProgressText}>{calorieProgress.toFixed(0)}% of daily goal</Text>
          </View>
        )}
      </View>
    );
  };

  // Custom Meal Modal
  const CustomMealModal = () => (
    <Modal
      visible={showCustomMealModal}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowCustomMealModal(false)}
    >
      <SafeAreaView style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={() => setShowCustomMealModal(false)}>
            <Ionicons name="close" size={24} color={AppColors.TEXT_PRIMARY} />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Add Custom Meal</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">
          {[
            { key: "name", label: "Meal Name", placeholder: "e.g. Oatmeal Bowl", numeric: false },
            { key: "calories", label: "Calories (kcal)", placeholder: "e.g. 350", numeric: true },
          ].map(({ key, label, placeholder, numeric }) => (
            <View style={styles.inputGroup} key={key}>
              <Text style={styles.inputLabel}>{label}</Text>
              <TextInput
                style={styles.textInput}
                value={(customMealData as any)[key]}
                onChangeText={(text) => setCustomMealData((prev) => ({ ...prev, [key]: text }))}
                placeholder={placeholder}
                placeholderTextColor={AppColors.TEXT_MUTED}
                keyboardType={numeric ? "numeric" : "default"}
              />
            </View>
          ))}

          <View style={styles.nutritionInputsRow}>
            {[
              { key: "protein", label: "Protein (g)" },
              { key: "carbs", label: "Carbs (g)" },
              { key: "fat", label: "Fat (g)" },
            ].map(({ key, label }) => (
              <View style={[styles.inputGroup, { flex: 1 }]} key={key}>
                <Text style={styles.inputLabel}>{label}</Text>
                <TextInput
                  style={styles.textInput}
                  value={(customMealData as any)[key]}
                  onChangeText={(text) => setCustomMealData((prev) => ({ ...prev, [key]: text }))}
                  placeholder="0"
                  placeholderTextColor={AppColors.TEXT_MUTED}
                  keyboardType="numeric"
                />
              </View>
            ))}
          </View>

          <TouchableOpacity style={styles.addCustomButton} onPress={handleAddCustomMeal}>
            <Ionicons name="checkmark" size={20} color="#fff" />
            <Text style={styles.addCustomButtonText}>Add Meal</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );

  if (contextLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={AppColors.PRIMARY} />
          <Text style={styles.loadingText}>Loading your meals...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerSubtitle}>Track your food</Text>
            <Text style={styles.headerTitle}>My Meals</Text>
          </View>
          <TouchableOpacity
            style={styles.clearBtn}
            onPress={handleClearAllMeals}
          >
            <Ionicons name="trash-outline" size={18} color={AppColors.DANGER} />
          </TouchableOpacity>
        </View>

        {/* Day Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayStrip}
        >
          {WEEK_DAYS.map((day) => {
            const todayKey = (() => { const d = new Date().getDay(); return WEEK_DAYS[d === 0 ? 6 : d - 1]; })();
            const isToday = day === todayKey;
            const isSelected = day === selectedDay;
            return (
              <TouchableOpacity
                key={day}
                style={[styles.dayChip, isSelected && styles.dayChipActive]}
                onPress={() => setSelectedDay(day)}
              >
                <Text style={[styles.dayChipText, isSelected && styles.dayChipTextActive]}>{day}</Text>
                {isToday && <View style={[styles.todayDot, isSelected && styles.todayDotActive]} />}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Nutrition Summary */}
        <NutritionSummary />

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.primaryActionBtn}
            onPress={handleAIRecommendations}
          >
            <Ionicons name="sparkles" size={18} color="#fff" />
            <Text style={styles.primaryActionText}>
              {!hasCompletedSetup ? "Complete Setup" : "AI Recommendations"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryActionBtn}
            onPress={() => {
              if (!hasCompletedSetup) {
                Alert.alert(
                  "Profile Setup Required",
                  "Please complete your profile setup first.",
                  [
                    { text: "Cancel", style: "cancel" },
                    { text: "Complete Setup", onPress: () => setShowProfileModal(true) },
                  ]
                );
                return;
              }
              setSelectedMealId("breakfast");
              setShowCustomMealModal(true);
            }}
          >
            <Ionicons name="add" size={18} color={AppColors.PRIMARY} />
            <Text style={styles.secondaryActionText}>Add Custom</Text>
          </TouchableOpacity>
        </View>

        {/* Meals List */}
        <View style={styles.mealsContainer}>
          <Text style={styles.sectionTitle}>
            {(() => {
              const todayKey = (() => { const d = new Date().getDay(); return WEEK_DAYS[d === 0 ? 6 : d - 1]; })();
              return selectedDay === todayKey ? "Today's Meals" : `${selectedDay}'s Meals`;
            })()}
          </Text>
          {meals.map((meal) => (
            <MealItem key={meal.id} meal={meal} />
          ))}
        </View>
      </ScrollView>

      {/* AI Food Recommendation Modal */}
      <AIFoodRecommendation
        visible={showAIRecommendations}
        onClose={() => {
          setShowAIRecommendations(false);
          setSelectedMealId(null);
        }}
        onSelectFood={handleSelectFood}
        selectedMealType={selectedMealId ?? "breakfast"}
      />

      {/* Custom Meal Modal */}
      <CustomMealModal />

      {/* Profile Setup Modal */}
      <PersonalInfoModal
        visible={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        initialData={personalInfo}
        onComplete={async (info) => {
          await savePersonalInfo(info);
          setShowProfileModal(false);
          await checkSetupStatus(); // Re-check setup status so it immediately unlocks features
        }}
      />
    </SafeAreaView>
  );
};

export default MealsScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.BACKGROUND,
  },
  // Day Strip
  dayStrip: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  dayChip: {
    width: 50,
    height: 56,
    borderRadius: 16,
    backgroundColor: AppColors.SURFACE,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: AppColors.BORDER,
    gap: 4,
  },
  dayChipActive: {
    backgroundColor: AppColors.PRIMARY,
    borderColor: AppColors.PRIMARY,
  },
  dayChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: AppColors.TEXT_SECONDARY,
  },
  dayChipTextActive: {
    color: "#fff",
    fontWeight: "700",
  },
  todayDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: AppColors.PRIMARY,
  },
  todayDotActive: {
    backgroundColor: "rgba(255,255,255,0.8)",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  loadingText: {
    fontSize: 15,
    color: AppColors.TEXT_SECONDARY,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  headerSubtitle: {
    fontSize: 13,
    color: AppColors.TEXT_SECONDARY,
    fontWeight: "500",
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
    letterSpacing: -0.5,
  },
  clearBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AppColors.DANGER_LIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  nutritionSummary: {
    backgroundColor: AppColors.PRIMARY,
    marginHorizontal: 24,
    marginBottom: 16,
    borderRadius: 20,
    padding: 20,
  },
  summaryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
  summaryTarget: {
    fontSize: 12,
    color: "rgba(255,255,255,0.75)",
    fontWeight: "500",
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 14,
  },
  summaryItem: {
    flex: 1,
    minWidth: "45%",
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 12,
    padding: 10,
  },
  summaryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.75)",
    fontWeight: "500",
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
  summaryUnit: {
    fontSize: 11,
    fontWeight: "400",
    color: "rgba(255,255,255,0.8)",
  },
  calProgressWrap: {
    gap: 6,
  },
  calProgressBar: {
    height: 6,
    backgroundColor: "rgba(255,255,255,0.25)",
    borderRadius: 3,
    overflow: "hidden",
  },
  calProgressFill: {
    height: "100%",
    backgroundColor: "#fff",
    borderRadius: 3,
  },
  calProgressText: {
    fontSize: 11,
    color: "rgba(255,255,255,0.75)",
    fontWeight: "500",
  },
  quickActions: {
    flexDirection: "row",
    paddingHorizontal: 24,
    gap: 12,
    marginBottom: 24,
  },
  primaryActionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: AppColors.PRIMARY,
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
  },
  primaryActionText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },
  secondaryActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: AppColors.SURFACE,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 20,
    gap: 6,
    borderWidth: 1.5,
    borderColor: AppColors.PRIMARY_LIGHT,
  },
  secondaryActionText: {
    fontSize: 14,
    fontWeight: "700",
    color: AppColors.PRIMARY,
  },
  mealsContainer: {
    paddingHorizontal: 24,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 4,
  },
  mealItem: {
    flexDirection: "row",
    backgroundColor: AppColors.SURFACE,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: AppColors.CARD_SHADOW,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 2,
  },
  mealAccentBar: {
    width: 4,
    backgroundColor: AppColors.PRIMARY,
  },
  mealItemContent: {
    flex: 1,
    padding: 14,
  },
  mealHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  mealInfo: {
    flex: 1,
  },
  mealTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
  },
  mealTime: {
    fontSize: 12,
    color: AppColors.TEXT_MUTED,
    marginTop: 2,
  },
  mealActions: {
    flexDirection: "row",
    gap: 8,
  },
  mealActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  foodInfo: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: AppColors.BORDER,
  },
  foodName: {
    fontSize: 14,
    fontWeight: "600",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 8,
  },
  nutritionRow: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap",
  },
  nutritionChip: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 8,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderWidth: 1,
    gap: 3,
  },
  nutritionChipLabel: {
    fontSize: 10,
    fontWeight: "500",
  },
  nutritionChipValue: {
    fontSize: 11,
    fontWeight: "700",
  },
  emptyMeal: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: AppColors.BORDER,
  },
  emptyText: {
    fontSize: 13,
    color: AppColors.TEXT_MUTED,
    fontStyle: "italic",
  },
  // Modal Styles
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
  inputGroup: {
    marginBottom: 16,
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
  nutritionInputsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 8,
  },
  addCustomButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: AppColors.PRIMARY,
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 8,
    marginBottom: 24,
    gap: 8,
  },
  addCustomButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
});
