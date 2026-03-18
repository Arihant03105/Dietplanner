import { AppColors } from "@/constants/Colors";
import GeminiService from "@/services/GeminiService";
import StorageService from "@/services/StorageService";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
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
import { useMealPlan } from "./MealPlanContext";
import PersonalInfoModal from "./PersonalInfoModal";

interface FoodItem {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: string;
  estimatedCost?: number;
  prepTime?: number;
  ingredients?: string[];
  steps?: string[];
}

interface PersonalInfo {
  name: string;
  age: string;
  gender: string;
  weight: string;
  height: string;
  activityLevel: string;
  goal: string;
  dietaryRestrictions: string[];
  allergies: string[];
  targetCalories: string;
}

interface AIFoodRecommendationProps {
  visible: boolean;
  onClose: () => void;
  onSelectFood: (food: FoodItem) => void;
  selectedMealType?: string;
}

const MACRO_COLORS = {
  protein: "#6C63FF",
  carbs: "#F59E0B",
  fat: "#10B981",
};

const AIFoodRecommendation: React.FC<AIFoodRecommendationProps> = ({
  visible,
  onClose,
  onSelectFood,
  selectedMealType = "breakfast",
}) => {
  const [showPersonalInfoModal, setShowPersonalInfoModal] = useState(false);
  const [recommendations, setRecommendations] = useState<FoodItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [personalInfo, setPersonalInfo] = useState<PersonalInfo | null>(null);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [hasCompletedSetup, setHasCompletedSetup] = useState(false);
  // Budget
  const [budget, setBudget] = useState("");
  const [showBudgetInput, setShowBudgetInput] = useState(false);
  // Recipe detail
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [isLoadingRecipe, setIsLoadingRecipe] = useState(false);

  const { meals } = useMealPlan();

  useEffect(() => {
    if (visible) {
      // Load setup info then auto-generate if ready
      initAndAutoGenerate();
    }
  }, [visible]);

  const initAndAutoGenerate = async () => {
    // Load all required data in parallel
    const [hasSetup, apiKey, info] = await Promise.all([
      StorageService.hasCompletedSetup(),
      StorageService.getGeminiApiKey(),
      StorageService.getPersonalInfo(),
    ]);

    setHasCompletedSetup(hasSetup);
    setPersonalInfo(info);

    if (apiKey) {
      try { GeminiService.setApiKey(apiKey); setHasApiKey(true); } catch { setHasApiKey(false); return; }
    } else {
      setHasApiKey(false);
      return;
    }

    if (!hasSetup || !info) return;

    // Already have recommendations — no need to regenerate
    if (recommendations.length > 0) return;

    // First open — auto-generate!
    await generateRecommendations(info);
  };

  const checkSetupStatus = async () => {
    const hasSetup = await StorageService.hasCompletedSetup();
    setHasCompletedSetup(hasSetup);
  };

  const checkApiKey = async () => {
    const apiKey = await StorageService.getGeminiApiKey();
    setHasApiKey(!!apiKey);
    if (apiKey) {
      try {
        GeminiService.setApiKey(apiKey);
      } catch (error) {
        console.error("Error setting API key:", error);
        setHasApiKey(false);
      }
    }
  };

  const loadPersonalInfo = async () => {
    const info = await StorageService.getPersonalInfo();
    setPersonalInfo(info);
  };

  const handleGenerateRecommendations = async () => {
    if (!hasCompletedSetup || !personalInfo) {
      Alert.alert(
        "Profile Setup Required",
        "Please complete your profile setup to get personalized AI recommendations.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Complete Setup", onPress: () => setShowPersonalInfoModal(true) },
        ]
      );
      return;
    }
    if (!hasApiKey) {
      Alert.alert(
        "API Key Required",
        "Please set your Gemini API key in Settings to use AI recommendations.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Go to Settings", onPress: () => onClose() },
        ]
      );
      return;
    }
    await generateRecommendations();
  };

  const handlePersonalInfoComplete = async (info: PersonalInfo) => {
    try {
      await StorageService.savePersonalInfo(info);
      setPersonalInfo(info);
      setHasCompletedSetup(true);
      setShowPersonalInfoModal(false);
      await checkApiKey();
      if (!hasApiKey) {
        Alert.alert(
          "API Key Required",
          "Great! Your profile is set up. Now please set your Gemini API key in Settings.",
          [
            { text: "Later", style: "cancel" },
            { text: "Go to Settings", onPress: () => onClose() },
          ]
        );
        return;
      }
      await generateRecommendations();
    } catch (error) {
      console.error("Error saving personal info:", error);
      Alert.alert("Error", "Failed to save personal information.");
    }
  };

  const generateRecommendations = async (infoOverride?: PersonalInfo | null) => {
    const info = infoOverride ?? personalInfo;
    if (!info) {
      Alert.alert("Error", "Personal information is required for AI recommendations.");
      return;
    }
    setShowBudgetInput(false);
    setIsLoading(true);
    // Collect names of already-added meals across ALL slots today to avoid repeats
    const alreadyAddedNames = meals
      .filter((m: any) => m.food)
      .map((m: any) => m.food.name as string);
    try {
      const budgetNum = parseInt(budget) || 0;
      const result = await GeminiService.generateMealRecommendations(
        info,
        selectedMealType,
        meals,
        budgetNum,
        alreadyAddedNames,
      );
      setRecommendations(result);
    } catch (error) {
      console.error("Error generating recommendations:", error);
      if (error instanceof Error) {
        if (error.message.includes("API key")) {
          Alert.alert(
            "API Key Error",
            "Please check your Gemini API key in Settings and try again.",
            [{ text: "OK" }]
          );
          return;
        }
        if (error.message.includes("busy") || error.message.includes("overloaded")) {
          Alert.alert(
            "Service Busy",
            "The AI service is currently busy. Would you like to use fallback recommendations?",
            [
              { text: "Use Fallback", onPress: () => setRecommendations(getFallbackRecommendations(selectedMealType)) },
              { text: "Try Later", style: "cancel" },
            ]
          );
          return;
        }
      }
      setRecommendations(getFallbackRecommendations(selectedMealType));
    } finally {
      setIsLoading(false);
    }
  };

  const getFallbackRecommendations = (mealType: string): FoodItem[] => {
    const fallbackMeals: Record<string, FoodItem[]> = {
      breakfast: [
        { id: "f_b1", name: "Oatmeal with Berries and Almonds", calories: 280, protein: 8, carbs: 45, fat: 6, category: "breakfast" },
        { id: "f_b2", name: "Greek Yogurt with Honey and Granola", calories: 200, protein: 15, carbs: 20, fat: 8, category: "breakfast" },
        { id: "f_b3", name: "Whole Grain Toast with Avocado and Eggs", calories: 320, protein: 10, carbs: 35, fat: 18, category: "breakfast" },
        { id: "f_b4", name: "Smoothie Bowl with Banana and Berries", calories: 250, protein: 12, carbs: 30, fat: 8, category: "breakfast" },
        { id: "f_b5", name: "Scrambled Eggs with Spinach and Toast", calories: 220, protein: 18, carbs: 5, fat: 12, category: "breakfast" },
      ],
      lunch: [
        { id: "f_l1", name: "Grilled Chicken Salad with Mixed Greens", calories: 350, protein: 25, carbs: 15, fat: 18, category: "lunch" },
        { id: "f_l2", name: "Quinoa Bowl with Roasted Vegetables", calories: 380, protein: 12, carbs: 45, fat: 14, category: "lunch" },
        { id: "f_l3", name: "Turkey Sandwich on Whole Grain Bread", calories: 320, protein: 20, carbs: 35, fat: 12, category: "lunch" },
        { id: "f_l4", name: "Vegetable Soup with Grilled Cheese", calories: 200, protein: 8, carbs: 25, fat: 8, category: "lunch" },
        { id: "f_l5", name: "Tuna Salad with Crackers", calories: 280, protein: 22, carbs: 10, fat: 16, category: "lunch" },
      ],
      dinner: [
        { id: "f_d1", name: "Salmon with Roasted Vegetables", calories: 420, protein: 28, carbs: 20, fat: 22, category: "dinner" },
        { id: "f_d2", name: "Lean Beef Stir Fry with Brown Rice", calories: 380, protein: 25, carbs: 25, fat: 18, category: "dinner" },
        { id: "f_d3", name: "Vegetarian Pasta with Marinara Sauce", calories: 350, protein: 12, carbs: 45, fat: 12, category: "dinner" },
        { id: "f_d4", name: "Chicken Breast with Quinoa and Broccoli", calories: 400, protein: 30, carbs: 35, fat: 14, category: "dinner" },
        { id: "f_d5", name: "Tofu Curry with Basmati Rice", calories: 320, protein: 15, carbs: 30, fat: 16, category: "dinner" },
      ],
      snacks: [
        { id: "f_s1", name: "Apple Slices with Almond Butter", calories: 180, protein: 4, carbs: 20, fat: 10, category: "snacks" },
        { id: "f_s2", name: "Hummus with Carrot and Celery Sticks", calories: 150, protein: 6, carbs: 18, fat: 8, category: "snacks" },
        { id: "f_s3", name: "Greek Yogurt with Mixed Berries", calories: 120, protein: 12, carbs: 8, fat: 4, category: "snacks" },
        { id: "f_s4", name: "Mixed Nuts and Dried Cranberries", calories: 200, protein: 6, carbs: 8, fat: 18, category: "snacks" },
        { id: "f_s5", name: "Banana with Peanut Butter", calories: 220, protein: 6, carbs: 25, fat: 12, category: "snacks" },
      ],
    };
    return fallbackMeals[mealType] ?? fallbackMeals.breakfast;
  };

  const handleSelectFood = (food: FoodItem) => {
    onSelectFood(food);
    onClose();
  };

  // Open recipe detail — fetch recipe on-demand if not already available
  const openRecipe = async (food: FoodItem) => {
    setSelectedFood(food);
    // If recipe data already present, no need to fetch
    if (food.ingredients && food.ingredients.length > 0) return;
    setIsLoadingRecipe(true);
    try {
      const recipe = await GeminiService.getRecipe(food.name, food.category || selectedMealType);
      if (recipe) {
        const updated: FoodItem = {
          ...food,
          ingredients: recipe.ingredients,
          steps: recipe.steps,
          prepTime: recipe.prepTime ?? food.prepTime,
          estimatedCost: recipe.estimatedCost ?? food.estimatedCost,
        };
        setSelectedFood(updated);
        // Also update the recommendation in the list so it's cached
        setRecommendations((prev) =>
          prev.map((r) => (r.id === food.id ? updated : r))
        );
      }
    } catch (e) {
      console.error("Recipe fetch error", e);
    } finally {
      setIsLoadingRecipe(false);
    }
  };

  // ─── Sub-components (defined here because styles is post-export in this file) ───

  const MacroPill = ({ label, value, color }: { label: string; value: number; color: string }) => (
    <View style={[styles.macroPill, { backgroundColor: color + "15", borderColor: color + "30" }]}>
      <Text style={[styles.macroPillValue, { color }]}>{value}g</Text>
      <Text style={[styles.macroPillLabel, { color: color + "CC" }]}>{label}</Text>
    </View>
  );

  const FoodCard = ({ food }: { food: FoodItem }) => {
    const [recipeExpanded, setRecipeExpanded] = React.useState(false);
    const [loadingInline, setLoadingInline] = React.useState(false);
    const [inlineFood, setInlineFood] = React.useState<FoodItem>(food);

    // Sync if parent food updates (e.g., recipe cached)
    React.useEffect(() => { setInlineFood(food); }, [food]);

    const toggleRecipe = async () => {
      const nextExpanded = !recipeExpanded;
      setRecipeExpanded(nextExpanded);
      if (nextExpanded && !(inlineFood.ingredients && inlineFood.ingredients.length > 0)) {
        // Fetch recipe on-demand
        setLoadingInline(true);
        try {
          const recipe = await GeminiService.getRecipe(food.name, food.category || selectedMealType);
          if (recipe) {
            const updated: FoodItem = {
              ...inlineFood,
              ingredients: recipe.ingredients,
              steps: recipe.steps,
              prepTime: recipe.prepTime ?? inlineFood.prepTime,
              estimatedCost: recipe.estimatedCost ?? inlineFood.estimatedCost,
            };
            setInlineFood(updated);
            // Cache into parent recommendations list
            setRecommendations((prev) => prev.map((r) => r.id === food.id ? updated : r));
          }
        } catch (e) {
          console.error("Inline recipe fetch error", e);
        } finally {
          setLoadingInline(false);
        }
      }
    };

    const hasRecipe = !!(inlineFood.ingredients && inlineFood.ingredients.length > 0);

    return (
      <View style={styles.foodCard}>
        {/* Card header row */}
        <View style={styles.foodCardBody}>
          <View style={styles.foodCardLeft}>
            <View style={styles.foodIconWrap}>
              <Ionicons name="restaurant" size={20} color={AppColors.PRIMARY} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.foodName} numberOfLines={2}>{food.name}</Text>
              <View style={styles.macroRow}>
                <MacroPill label="P" value={food.protein} color={MACRO_COLORS.protein} />
                <MacroPill label="C" value={food.carbs} color={MACRO_COLORS.carbs} />
                <MacroPill label="F" value={food.fat} color={MACRO_COLORS.fat} />
              </View>
            </View>
          </View>
          <View style={styles.foodCardRight}>
            <Text style={styles.calorieValue}>{food.calories}</Text>
            <Text style={styles.calorieUnit}>kcal</Text>
            {inlineFood.estimatedCost ? <Text style={styles.costBadge}>₹{inlineFood.estimatedCost}</Text> : null}
          </View>
        </View>

        {/* Meta chips row */}
        <View style={styles.foodMetaRow}>
          {inlineFood.prepTime ? (
            <View style={styles.foodMetaChip}>
              <Ionicons name="time-outline" size={11} color={AppColors.TEXT_MUTED} />
              <Text style={styles.foodMetaText}>{inlineFood.prepTime} min</Text>
            </View>
          ) : null}
          {/* Recipe toggle */}
          <TouchableOpacity style={styles.recipeToggleBtn} onPress={toggleRecipe} activeOpacity={0.75}>
            <Ionicons
              name={recipeExpanded ? "chevron-up" : "book-outline"}
              size={13}
              color={AppColors.PRIMARY}
            />
            <Text style={styles.recipeToggleText}>
              {recipeExpanded ? "Hide Recipe" : "View Recipe"}
            </Text>
          </TouchableOpacity>
          {/* Spacer */}
          <View style={{ flex: 1 }} />
          {/* Quick add */}
          <TouchableOpacity style={styles.foodCardAddBtn} onPress={() => handleSelectFood(food)} activeOpacity={0.75}>
            <Ionicons name="add" size={15} color="#fff" />
            <Text style={styles.foodCardAddBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {/* Inline recipe section */}
        {recipeExpanded && (
          <View style={styles.inlineRecipe}>
            {loadingInline ? (
              <View style={styles.inlineRecipeLoading}>
                <ActivityIndicator size="small" color={AppColors.PRIMARY} />
                <Text style={styles.inlineRecipeLoadingText}>Fetching recipe…</Text>
              </View>
            ) : hasRecipe ? (
              <>
                {/* Ingredients */}
                <View style={styles.inlineSection}>
                  <View style={styles.inlineSectionHeader}>
                    <Ionicons name="list" size={13} color={AppColors.PRIMARY} />
                    <Text style={styles.inlineSectionTitle}>Ingredients</Text>
                  </View>
                  {inlineFood.ingredients!.map((ing, i) => (
                    <View key={i} style={styles.inlineIngredientRow}>
                      <View style={styles.inlineDot} />
                      <Text style={styles.inlineIngredientText}>{ing}</Text>
                    </View>
                  ))}
                </View>

                {/* Steps */}
                {inlineFood.steps && inlineFood.steps.length > 0 && (
                  <View style={styles.inlineSection}>
                    <View style={styles.inlineSectionHeader}>
                      <Ionicons name="clipboard" size={13} color={AppColors.PRIMARY} />
                      <Text style={styles.inlineSectionTitle}>How to Make</Text>
                    </View>
                    {inlineFood.steps.map((step, i) => (
                      <View key={i} style={styles.inlineStepRow}>
                        <View style={styles.inlineStepNum}>
                          <Text style={styles.inlineStepNumText}>{i + 1}</Text>
                        </View>
                        <Text style={styles.inlineStepText}>{step.replace(/^Step \d+:\s*/i, "")}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </>
            ) : (
              <View style={styles.inlineRecipeLoading}>
                <Ionicons name="information-circle-outline" size={18} color={AppColors.TEXT_MUTED} />
                <Text style={styles.inlineRecipeLoadingText}>Recipe not available.</Text>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  const StatusCard = ({
    icon, iconColor, iconBg, title, description,
    buttonLabel, buttonIcon, onButtonPress, buttonDanger = false,
  }: {
    icon: string; iconColor: string; iconBg: string;
    title: string; description: string;
    buttonLabel: string; buttonIcon: string;
    onButtonPress: () => void; buttonDanger?: boolean;
  }) => (
    <View style={styles.statusCard}>
      <View style={[styles.statusIconWrap, { backgroundColor: iconBg }]}>
        <Ionicons name={icon as any} size={28} color={iconColor} />
      </View>
      <Text style={styles.statusTitle}>{title}</Text>
      <Text style={styles.statusDescription}>{description}</Text>
      <TouchableOpacity style={[styles.statusBtn, buttonDanger && styles.statusBtnDanger]} onPress={onButtonPress}>
        <Ionicons name={buttonIcon as any} size={18} color="#fff" />
        <Text style={styles.statusBtnText}>{buttonLabel}</Text>
      </TouchableOpacity>
    </View>
  );

  // ─── Content Renderer ─────────────────────────────────────────────

  const renderContent = () => {
    if (isLoading) {
      return (
        <View style={styles.loadingContainer}>
          <View style={styles.loadingIconWrap}>
            <ActivityIndicator size="large" color={AppColors.PRIMARY} />
          </View>
          <Text style={styles.loadingTitle}>Generating Recommendations</Text>
          <Text style={styles.loadingSubtitle}>
            Analysing your profile and crafting personalised meal suggestions…
          </Text>
        </View>
      );
    }

    if (recommendations.length === 0) {
      return (
        <ScrollView
          contentContainerStyle={styles.emptyContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero */}
          <View style={styles.heroWrap}>
            <View style={styles.heroIcon}>
              <Ionicons name="nutrition" size={40} color={AppColors.PRIMARY} />
            </View>
            <Text style={styles.heroTitle}>AI Food Recommendations</Text>
            <Text style={styles.heroSubtitle}>
              Get personalised meal suggestions based on your profile and daily goals.
            </Text>
          </View>

          {/* Status Cards */}
          {!hasCompletedSetup && (
            <StatusCard
              icon="person-circle-outline"
              iconColor={AppColors.PRIMARY}
              iconBg={AppColors.PRIMARY_LIGHT}
              title="Complete Your Profile"
              description="We need your age, gender, height, weight, activity level, and goals to provide you with accurate, personalised recommendations."
              buttonLabel="Complete Profile Setup"
              buttonIcon="person-add-outline"
              onButtonPress={() => setShowPersonalInfoModal(true)}
            />
          )}

          {hasCompletedSetup && !hasApiKey && (
            <StatusCard
              icon="key-outline"
              iconColor={AppColors.WARNING}
              iconBg="#FEF3C7"
              title="Add Your Gemini API Key"
              description="Your profile is ready! Add a free Gemini API key in Settings to unlock AI-powered meal suggestions."
              buttonLabel="Go to Settings"
              buttonIcon="settings-outline"
              onButtonPress={onClose}
            />
          )}

          {hasCompletedSetup && hasApiKey && (
            <StatusCard
              icon="checkmark-circle-outline"
              iconColor={AppColors.SUCCESS}
              iconBg={AppColors.SUCCESS_LIGHT}
              title="Ready to Generate!"
              description={`Profile complete and API key configured. Let's create personalised ${selectedMealType} recommendations for you.`}
              buttonLabel="Set Budget & Generate"
              buttonIcon="wallet-outline"
              onButtonPress={() => setShowBudgetInput(true)}
            />
          )}
        </ScrollView>
      );
    }

    return (
      <ScrollView style={styles.recContainer} showsVerticalScrollIndicator={false}>
        {/* Profile summary bar */}
        {personalInfo && (
          <View style={styles.profileBar}>
            <View style={styles.profileBarLeft}>
              <View style={styles.profileAvatar}>
                <Text style={styles.profileAvatarText}>
                  {personalInfo.name?.charAt(0)?.toUpperCase() || "U"}
                </Text>
              </View>
              <View>
                <Text style={styles.profileName}>{personalInfo.name}</Text>
                <Text style={styles.profileMeta}>
                  Target: {personalInfo.targetCalories} kcal • {personalInfo.goal.replace(/_/g, " ")}
                </Text>
              </View>
            </View>
            <View style={styles.mealTypeBadge}>
              <Text style={styles.mealTypeBadgeText}>
                {selectedMealType.charAt(0).toUpperCase() + selectedMealType.slice(1)}
              </Text>
            </View>
          </View>
        )}

        {/* Section header */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeaderLeft}>
            <Ionicons name="bulb" size={18} color={AppColors.PRIMARY} />
            <Text style={styles.sectionTitle}>
              {recommendations.length} Suggestions for You
            </Text>
          </View>
          <TouchableOpacity style={styles.refreshBtn} onPress={() => generateRecommendations()}>
            <Ionicons name="refresh-outline" size={16} color={AppColors.PRIMARY} />
            <Text style={styles.refreshBtnText}>Refresh</Text>
          </TouchableOpacity>
        </View>

        {/* Food cards */}
        <View style={styles.cardList}>
          {recommendations.map((food) => (
            <FoodCard key={food.id} food={food} />
          ))}
        </View>

        {/* Bottom padding */}
        <View style={{ height: 32 }} />
      </ScrollView>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Modal Header */}
        <View style={styles.modalHeader}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={20} color={AppColors.TEXT_PRIMARY} />
          </TouchableOpacity>
          <View style={styles.modalTitleWrap}>
            <Ionicons name="nutrition" size={18} color={AppColors.PRIMARY} />
            <Text style={styles.modalTitle}>AI Recommendations</Text>
          </View>
          <View style={{ width: 36 }} />
        </View>

        {renderContent()}
      </View>

      {/* ─── Budget Input Modal ─────────────────────────────── */}
      <Modal
        visible={showBudgetInput}
        animationType="slide"
        transparent
        onRequestClose={() => setShowBudgetInput(false)}
      >
        <View style={styles.budgetOverlay}>
          <View style={styles.budgetSheet}>
            <View style={styles.budgetHandle} />
            <View style={styles.budgetIconWrap}>
              <Ionicons name="wallet" size={32} color={AppColors.PRIMARY} />
            </View>
            <Text style={styles.budgetTitle}>What's your budget?</Text>
            <Text style={styles.budgetSubtitle}>
              Enter your per-meal budget in ₹ so we suggest affordable options. Leave blank for no limit.
            </Text>
            <View style={styles.budgetInputRow}>
              <Text style={styles.budgetRupee}>₹</Text>
              <TextInput
                style={styles.budgetInput}
                value={budget}
                onChangeText={setBudget}
                keyboardType="number-pad"
                placeholder="e.g. 150"
                placeholderTextColor={AppColors.TEXT_MUTED}
                maxLength={5}
              />
            </View>
            {/* Preset chips */}
            <View style={styles.budgetChips}>
              {["50", "100", "150", "200", "300", "500"].map((v) => (
                <TouchableOpacity
                  key={v}
                  style={[styles.budgetChip, budget === v && styles.budgetChipActive]}
                  onPress={() => setBudget(v)}
                >
                  <Text style={[styles.budgetChipText, budget === v && styles.budgetChipTextActive]}>
                    ₹{v}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.budgetGenerateBtn} onPress={() => generateRecommendations()}>
              <Ionicons name="bulb-outline" size={20} color="#fff" />
              <Text style={styles.budgetGenerateBtnText}>Generate Recommendations</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.budgetSkipBtn} onPress={() => { setBudget(""); generateRecommendations(); }}>
              <Text style={styles.budgetSkipBtnText}>Skip — No budget limit</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ─── Recipe Detail Modal ────────────────────────────── */}
      {selectedFood && (
        <Modal
          visible={!!selectedFood}
          animationType="slide"
          transparent
          onRequestClose={() => setSelectedFood(null)}
        >
          <View style={styles.recipeOverlay}>
            <View style={styles.recipeSheet}>
              <View style={styles.budgetHandle} />
              {/* Header */}
              <View style={styles.recipeHeader}>
                <View style={styles.recipeIconWrap}>
                  <Ionicons name="restaurant" size={24} color={AppColors.PRIMARY} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.recipeName}>{selectedFood.name}</Text>
                  <View style={styles.recipeMeta}>
                    {selectedFood.prepTime && (
                      <View style={styles.recipeMetaChip}>
                        <Ionicons name="time-outline" size={12} color={AppColors.TEXT_SECONDARY} />
                        <Text style={styles.recipeMetaText}>{selectedFood.prepTime} min</Text>
                      </View>
                    )}
                    {selectedFood.estimatedCost && (
                      <View style={styles.recipeMetaChip}>
                        <Ionicons name="wallet-outline" size={12} color={AppColors.TEXT_SECONDARY} />
                        <Text style={styles.recipeMetaText}>₹{selectedFood.estimatedCost}</Text>
                      </View>
                    )}
                    <View style={styles.recipeMetaChip}>
                      <Ionicons name="flame-outline" size={12} color={AppColors.TEXT_SECONDARY} />
                      <Text style={styles.recipeMetaText}>{selectedFood.calories} kcal</Text>
                    </View>
                  </View>
                </View>
                <TouchableOpacity onPress={() => setSelectedFood(null)} style={styles.recipeCloseBtn}>
                  <Ionicons name="close" size={20} color={AppColors.TEXT_PRIMARY} />
                </TouchableOpacity>
              </View>

              {/* Macros row */}
              <View style={styles.recipeMacroRow}>
                <View style={[styles.recipeMacroCard, { backgroundColor: MACRO_COLORS.protein + "15" }]}>
                  <Text style={[styles.recipeMacroVal, { color: MACRO_COLORS.protein }]}>{selectedFood.protein}g</Text>
                  <Text style={styles.recipeMacroLabel}>Protein</Text>
                </View>
                <View style={[styles.recipeMacroCard, { backgroundColor: MACRO_COLORS.carbs + "15" }]}>
                  <Text style={[styles.recipeMacroVal, { color: MACRO_COLORS.carbs }]}>{selectedFood.carbs}g</Text>
                  <Text style={styles.recipeMacroLabel}>Carbs</Text>
                </View>
                <View style={[styles.recipeMacroCard, { backgroundColor: MACRO_COLORS.fat + "15" }]}>
                  <Text style={[styles.recipeMacroVal, { color: MACRO_COLORS.fat }]}>{selectedFood.fat}g</Text>
                  <Text style={styles.recipeMacroLabel}>Fat</Text>
                </View>
              </View>

              <ScrollView style={styles.recipeScroll} showsVerticalScrollIndicator={false}>
                {isLoadingRecipe ? (
                  <View style={styles.noRecipeWrap}>
                    <ActivityIndicator size="large" color={AppColors.PRIMARY} />
                    <Text style={styles.noRecipeText}>Fetching recipe…</Text>
                  </View>
                ) : (
                  <>
                    {/* Ingredients */}
                    {selectedFood.ingredients && selectedFood.ingredients.length > 0 && (
                      <View style={styles.recipeSection}>
                        <View style={styles.recipeSectionHeader}>
                          <Ionicons name="list" size={16} color={AppColors.PRIMARY} />
                          <Text style={styles.recipeSectionTitle}>Ingredients</Text>
                        </View>
                        {selectedFood.ingredients.map((ing, i) => (
                          <View key={i} style={styles.ingredientRow}>
                            <View style={styles.ingredientDot} />
                            <Text style={styles.ingredientText}>{ing}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Steps */}
                    {selectedFood.steps && selectedFood.steps.length > 0 && (
                      <View style={styles.recipeSection}>
                        <View style={styles.recipeSectionHeader}>
                          <Ionicons name="clipboard" size={16} color={AppColors.PRIMARY} />
                          <Text style={styles.recipeSectionTitle}>How to Make</Text>
                        </View>
                        {selectedFood.steps.map((step, i) => (
                          <View key={i} style={styles.stepRow}>
                            <View style={styles.stepNumberWrap}>
                              <Text style={styles.stepNumber}>{i + 1}</Text>
                            </View>
                            <Text style={styles.stepText}>{step.replace(/^Step \d+:\s*/i, "")}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* No recipe fallback */}
                    {(!selectedFood.ingredients || selectedFood.ingredients.length === 0) &&
                      (!selectedFood.steps || selectedFood.steps.length === 0) && (
                        <View style={styles.noRecipeWrap}>
                          <Ionicons name="information-circle-outline" size={32} color={AppColors.TEXT_MUTED} />
                          <Text style={styles.noRecipeText}>Recipe not available for this item.</Text>
                        </View>
                      )}
                  </>
                )}
                <View style={{ height: 120 }} />
              </ScrollView>

              {/* Add to Meal button */}
              <View style={styles.recipeFooter}>
                <TouchableOpacity
                  style={styles.addToMealBtn}
                  onPress={() => { handleSelectFood(selectedFood); setSelectedFood(null); }}
                >
                  <Ionicons name="add-circle" size={22} color="#fff" />
                  <Text style={styles.addToMealBtnText}>Add to {selectedMealType.charAt(0).toUpperCase() + selectedMealType.slice(1)}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Nested PersonalInfoModal */}
      <PersonalInfoModal
        visible={showPersonalInfoModal}
        onClose={() => setShowPersonalInfoModal(false)}
        onComplete={handlePersonalInfoComplete}
      />
    </Modal>
  );
};

export default AIFoodRecommendation;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.BACKGROUND,
  },

  // ─── Modal Header ──────────────────────────────────────────────────
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    backgroundColor: AppColors.SURFACE,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.BORDER,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: AppColors.BACKGROUND,
    justifyContent: "center",
    alignItems: "center",
  },
  modalTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
  },

  // ─── Loading ───────────────────────────────────────────────────────
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
    gap: 16,
  },
  loadingIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: AppColors.PRIMARY_LIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
    textAlign: "center",
  },
  loadingSubtitle: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    textAlign: "center",
    lineHeight: 22,
  },

  // ─── Empty / Status ────────────────────────────────────────────────
  emptyContainer: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 40,
    alignItems: "center",
    gap: 24,
  },
  heroWrap: {
    alignItems: "center",
    marginBottom: 8,
  },
  heroIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: AppColors.PRIMARY_LIGHT,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
    textAlign: "center",
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    textAlign: "center",
    lineHeight: 22,
  },

  // Status Card
  statusCard: {
    width: "100%",
    backgroundColor: AppColors.SURFACE,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    shadowColor: AppColors.PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 4,
    gap: 10,
  },
  statusIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
    textAlign: "center",
  },
  statusDescription: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    textAlign: "center",
    lineHeight: 21,
  },
  statusBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: AppColors.PRIMARY,
    paddingVertical: 13,
    paddingHorizontal: 24,
    borderRadius: 14,
    marginTop: 4,
  },
  statusBtnDanger: {
    backgroundColor: AppColors.DANGER,
  },
  statusBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#fff",
  },

  // ─── Results View ──────────────────────────────────────────────────
  recContainer: {
    flex: 1,
  },

  // Profile bar
  profileBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    margin: 16,
    padding: 14,
    backgroundColor: AppColors.SURFACE,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AppColors.BORDER,
  },
  profileBarLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  profileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AppColors.PRIMARY,
    justifyContent: "center",
    alignItems: "center",
  },
  profileAvatarText: {
    fontSize: 18,
    fontWeight: "800",
    color: "#fff",
  },
  profileName: {
    fontSize: 15,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
  },
  profileMeta: {
    fontSize: 12,
    color: AppColors.TEXT_SECONDARY,
    marginTop: 2,
    textTransform: "capitalize",
  },
  mealTypeBadge: {
    backgroundColor: AppColors.PRIMARY_LIGHT,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  mealTypeBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: AppColors.PRIMARY,
  },

  // Section header row
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  sectionHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
  },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: AppColors.PRIMARY_LIGHT,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: AppColors.PRIMARY,
  },

  // Card list
  cardList: {
    paddingHorizontal: 16,
    gap: 12,
  },

  // Food card
  foodCard: {
    flexDirection: "column",
    backgroundColor: AppColors.SURFACE,
    borderRadius: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: AppColors.BORDER,
    overflow: "hidden",
  },
  foodCardBody: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 8,
  },
  foodCardLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  foodIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: AppColors.PRIMARY_LIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  foodName: {
    fontSize: 15,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 8,
    lineHeight: 20,
    flex: 1,
  },
  macroRow: {
    flexDirection: "row",
    gap: 6,
  },
  macroPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  macroPillValue: {
    fontSize: 11,
    fontWeight: "800",
  },
  macroPillLabel: {
    fontSize: 10,
    fontWeight: "600",
  },
  foodCardRight: {
    alignItems: "center",
    paddingLeft: 12,
    gap: 2,
  },
  calorieValue: {
    fontSize: 20,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
  },
  calorieUnit: {
    fontSize: 10,
    color: AppColors.TEXT_MUTED,
    fontWeight: "600",
    marginBottom: 4,
  },
  costBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: AppColors.SUCCESS,
    marginBottom: 2,
  },

  // Meta row below card header
  foodMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 12,
    flexWrap: "wrap",
  },
  foodMetaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: AppColors.BACKGROUND,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 20,
  },
  foodMetaText: {
    fontSize: 11,
    color: AppColors.TEXT_MUTED,
    fontWeight: "500",
  },
  recipeToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: AppColors.PRIMARY_LIGHT,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 20,
  },
  recipeToggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: AppColors.PRIMARY,
  },
  foodCardAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: AppColors.SUCCESS,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  foodCardAddBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#fff",
  },

  // Inline recipe expansion
  inlineRecipe: {
    borderTopWidth: 1,
    borderTopColor: AppColors.BORDER,
    marginHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 12,
  },
  inlineRecipeLoading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    justifyContent: "center",
    paddingVertical: 8,
  },
  inlineRecipeLoadingText: {
    fontSize: 13,
    color: AppColors.TEXT_MUTED,
  },
  inlineSection: {
    gap: 6,
  },
  inlineSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 2,
  },
  inlineSectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: AppColors.PRIMARY,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  inlineIngredientRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  inlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: AppColors.PRIMARY,
    marginTop: 5,
    flexShrink: 0,
  },
  inlineIngredientText: {
    fontSize: 13,
    color: AppColors.TEXT_SECONDARY,
    flex: 1,
    lineHeight: 18,
  },
  inlineStepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  inlineStepNum: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: AppColors.PRIMARY,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    marginTop: 1,
  },
  inlineStepNumText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#fff",
  },
  inlineStepText: {
    fontSize: 13,
    color: AppColors.TEXT_SECONDARY,
    flex: 1,
    lineHeight: 18,
  },

  // ─── Budget Modal ───────────────────────────────────────────
  budgetOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  budgetSheet: {
    backgroundColor: AppColors.SURFACE,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 40,
  },
  budgetHandle: {
    width: 40,
    height: 4,
    backgroundColor: AppColors.BORDER,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  budgetIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: AppColors.PRIMARY_LIGHT,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginBottom: 16,
  },
  budgetTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
    textAlign: "center",
    marginBottom: 8,
  },
  budgetSubtitle: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 20,
  },
  budgetInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AppColors.BACKGROUND,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: AppColors.PRIMARY,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  budgetRupee: {
    fontSize: 22,
    fontWeight: "700",
    color: AppColors.PRIMARY,
    marginRight: 8,
  },
  budgetInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
    paddingVertical: 14,
  },
  budgetChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 24,
  },
  budgetChip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: AppColors.BACKGROUND,
    borderWidth: 1,
    borderColor: AppColors.BORDER,
  },
  budgetChipActive: {
    backgroundColor: AppColors.PRIMARY_LIGHT,
    borderColor: AppColors.PRIMARY,
  },
  budgetChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: AppColors.TEXT_SECONDARY,
  },
  budgetChipTextActive: {
    color: AppColors.PRIMARY,
    fontWeight: "700",
  },
  budgetGenerateBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: AppColors.PRIMARY,
    paddingVertical: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  budgetGenerateBtnText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
  budgetSkipBtn: {
    alignItems: "center",
    paddingVertical: 8,
  },
  budgetSkipBtnText: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    fontWeight: "500",
  },

  // ─── Recipe Modal ───────────────────────────────────────────
  recipeOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  recipeSheet: {
    backgroundColor: AppColors.SURFACE,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "90%",
    paddingTop: 16,
  },
  recipeHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.BORDER,
  },
  recipeIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: AppColors.PRIMARY_LIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  recipeName: {
    fontSize: 17,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 6,
    lineHeight: 22,
  },
  recipeMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  recipeMetaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: AppColors.BACKGROUND,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 20,
  },
  recipeMetaText: {
    fontSize: 11,
    color: AppColors.TEXT_SECONDARY,
    fontWeight: "600",
  },
  recipeCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: AppColors.BACKGROUND,
    justifyContent: "center",
    alignItems: "center",
  },
  recipeMacroRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  recipeMacroCard: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 14,
  },
  recipeMacroVal: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 2,
  },
  recipeMacroLabel: {
    fontSize: 11,
    color: AppColors.TEXT_SECONDARY,
    fontWeight: "500",
  },
  recipeScroll: {
    flex: 1,
  },
  recipeSection: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  recipeSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 12,
    marginTop: 4,
  },
  recipeSectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 8,
  },
  ingredientDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: AppColors.PRIMARY,
    marginTop: 6,
  },
  ingredientText: {
    flex: 1,
    fontSize: 14,
    color: AppColors.TEXT_PRIMARY,
    lineHeight: 20,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 12,
  },
  stepNumberWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: AppColors.PRIMARY,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 1,
  },
  stepNumber: {
    fontSize: 12,
    fontWeight: "800",
    color: "#fff",
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    color: AppColors.TEXT_PRIMARY,
    lineHeight: 22,
  },
  noRecipeWrap: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 8,
  },
  noRecipeText: {
    fontSize: 14,
    color: AppColors.TEXT_MUTED,
    textAlign: "center",
  },
  recipeFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: AppColors.BORDER,
    backgroundColor: AppColors.SURFACE,
  },
  addToMealBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: AppColors.PRIMARY,
    paddingVertical: 16,
    borderRadius: 16,
  },
  addToMealBtnText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
});
