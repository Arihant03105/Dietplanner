import StorageService from "@/services/StorageService";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export interface FoodItem {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: string;
}

export interface Meal {
  id: string;
  title: string;
  time: string;
  food?: FoodItem;
  hasFood: boolean;
}

interface NutritionalData {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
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

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEK_PLAN_KEY = "@week_plan";
const SAVE_DEBOUNCE_MS = 800;

const defaultMeals = (): Meal[] => [
  { id: "breakfast", title: "Breakfast", time: "7 AM", hasFood: false },
  { id: "lunch", title: "Lunch", time: "12 PM", hasFood: false },
  { id: "snacks", title: "Snacks", time: "3 PM", hasFood: false },
  { id: "dinner", title: "Dinner", time: "7 PM", hasFood: false },
];

const defaultWeekPlan = (): Record<string, Meal[]> => {
  const plan: Record<string, Meal[]> = {};
  WEEK_DAYS.forEach((d) => { plan[d] = defaultMeals(); });
  return plan;
};

const getTodayKey = (): string => {
  const day = new Date().getDay(); // 0=Sun … 6=Sat
  return WEEK_DAYS[day === 0 ? 6 : day - 1];
};

interface MealPlanContextType {
  meals: Meal[];
  weekPlan: Record<string, Meal[]>;
  selectedDay: string;
  setSelectedDay: (day: string) => void;
  nutritionalData: NutritionalData;
  personalInfo: PersonalInfo | null;
  isLoading: boolean;
  updateMeal: (mealId: string, food: FoodItem) => void;
  removeMeal: (mealId: string) => void;
  getTotalNutrition: () => NutritionalData;
  addCustomMeal: (
    mealId: string,
    foodName: string,
    calories: number,
    protein: number,
    carbs: number,
    fat: number,
  ) => void;
  clearAllMeals: () => void;
  savePersonalInfo: (info: PersonalInfo) => Promise<void>;
  loadPersonalInfo: () => Promise<PersonalInfo | null>;
  clearPersonalInfo: () => Promise<void>;
  hasCompletedSetup: () => Promise<boolean>;
  saveMealsToStorage: () => Promise<void>;
  loadMealsFromStorage: () => Promise<void>;
}

const MealPlanContext = createContext<MealPlanContextType | undefined>(undefined);

const calculateTargetNutrition = (info: PersonalInfo): NutritionalData => {
  const targetCalories = parseInt(info.targetCalories) || 2000;
  let proteinRatio = 0.25, carbsRatio = 0.55, fatRatio = 0.2;
  switch (info.goal) {
    case "lose_weight": proteinRatio = 0.3; carbsRatio = 0.45; fatRatio = 0.25; break;
    case "gain_weight":
    case "build_muscle": proteinRatio = 0.3; carbsRatio = 0.5; fatRatio = 0.2; break;
    case "improve_health": proteinRatio = 0.25; carbsRatio = 0.5; fatRatio = 0.25; break;
  }
  return {
    calories: targetCalories,
    protein: Math.round((targetCalories * proteinRatio) / 4),
    carbs: Math.round((targetCalories * carbsRatio) / 4),
    fat: Math.round((targetCalories * fatRatio) / 9),
  };
};

export const MealPlanProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [weekPlan, setWeekPlan] = useState<Record<string, Meal[]>>(defaultWeekPlan());
  const [selectedDay, setSelectedDay] = useState<string>(getTodayKey());
  const [nutritionalData, setNutritionalData] = useState<NutritionalData>({
    calories: 2000, protein: 125, carbs: 275, fat: 44,
  });
  const [personalInfo, setPersonalInfo] = useState<PersonalInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Derive current day's meals — memo so it only recomputes when weekPlan/selectedDay changes
  const meals = useMemo(() => weekPlan[selectedDay] ?? defaultMeals(), [weekPlan, selectedDay]);

  // ─── Debounced Save ─────────────────────────────────────────────────
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const debouncedSaveWeekPlan = useCallback((plan: Record<string, Meal[]>) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await AsyncStorage.setItem(WEEK_PLAN_KEY, JSON.stringify(plan));
      } catch (error) {
        console.error("Error saving week plan:", error);
      }
    }, SAVE_DEBOUNCE_MS);
  }, []);

  useEffect(() => {
    if (!isLoading) debouncedSaveWeekPlan(weekPlan);
  }, [weekPlan, isLoading, debouncedSaveWeekPlan]);

  // ─── Load ────────────────────────────────────────────────────────────
  useEffect(() => { loadInitialData(); }, []);

  const loadInitialData = async () => {
    try {
      setIsLoading(true);

      // Run both loads in parallel
      const [savedPersonalInfo, rawWeek, oldMeals] = await Promise.all([
        StorageService.getPersonalInfo(),
        AsyncStorage.getItem(WEEK_PLAN_KEY),
        StorageService.getMeals(), // backward compat
      ]);

      if (savedPersonalInfo) {
        setPersonalInfo(savedPersonalInfo);
        setNutritionalData(calculateTargetNutrition(savedPersonalInfo));
      }

      if (rawWeek) {
        try {
          const parsed = JSON.parse(rawWeek);
          const merged = defaultWeekPlan();
          WEEK_DAYS.forEach((d) => { if (parsed[d]) merged[d] = parsed[d]; });
          setWeekPlan(merged);
        } catch { }
      } else if (oldMeals) {
        // Migrate old single-day data into today's slot
        const today = getTodayKey();
        setWeekPlan((prev) => ({ ...prev, [today]: oldMeals }));
      }
    } catch (error) {
      console.error("Error loading initial data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Meal operations ─────────────────────────────────────────────────
  const updateMeal = useCallback((mealId: string, food: FoodItem) => {
    setWeekPlan((prev) => ({
      ...prev,
      [selectedDay]: (prev[selectedDay] ?? defaultMeals()).map((m) =>
        m.id === mealId ? { ...m, food, hasFood: true } : m,
      ),
    }));
  }, [selectedDay]);

  const removeMeal = useCallback((mealId: string) => {
    setWeekPlan((prev) => ({
      ...prev,
      [selectedDay]: (prev[selectedDay] ?? defaultMeals()).map((m) =>
        m.id === mealId ? { ...m, food: undefined, hasFood: false } : m,
      ),
    }));
  }, [selectedDay]);

  const addCustomMeal = useCallback((
    mealId: string, foodName: string, calories: number,
    protein: number, carbs: number, fat: number,
  ) => {
    const customFood: FoodItem = {
      id: `custom-${Date.now()}`, name: foodName,
      calories, protein, carbs, fat, category: "custom",
    };
    setWeekPlan((prev) => ({
      ...prev,
      [selectedDay]: (prev[selectedDay] ?? defaultMeals()).map((m) =>
        m.id === mealId ? { ...m, food: customFood, hasFood: true } : m,
      ),
    }));
  }, [selectedDay]);

  const clearAllMeals = useCallback(() => {
    setWeekPlan((prev) => ({
      ...prev,
      [selectedDay]: (prev[selectedDay] ?? defaultMeals()).map((m) => ({
        ...m, food: undefined, hasFood: false,
      })),
    }));
  }, [selectedDay]);

  const getTotalNutrition = useCallback((): NutritionalData =>
    meals.reduce(
      (total, meal) => {
        if (meal.food) {
          total.calories += meal.food.calories;
          total.protein += meal.food.protein;
          total.carbs += meal.food.carbs;
          total.fat += meal.food.fat;
        }
        return total;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    ),
    [meals]);

  // ─── Personal info ────────────────────────────────────────────────────
  const savePersonalInfo = useCallback(async (info: PersonalInfo) => {
    await StorageService.savePersonalInfo(info);
    setPersonalInfo(info);
    setNutritionalData(calculateTargetNutrition(info));
  }, []);

  const loadPersonalInfo = useCallback(async (): Promise<PersonalInfo | null> => {
    const info = await StorageService.getPersonalInfo();
    if (info) { setPersonalInfo(info); setNutritionalData(calculateTargetNutrition(info)); }
    return info;
  }, []);

  const clearPersonalInfo = useCallback(async () => {
    await StorageService.clearPersonalInfo();
    setPersonalInfo(null);
  }, []);

  const hasCompletedSetup = useCallback(() => StorageService.hasCompletedSetup(), []);
  const saveMealsToStorage = useCallback(async () => {
    await AsyncStorage.setItem(WEEK_PLAN_KEY, JSON.stringify(weekPlan));
  }, [weekPlan]);
  const loadMealsFromStorage = useCallback(async () => { /* handled by loadInitialData */ }, []);

  const value = useMemo<MealPlanContextType>(() => ({
    meals, weekPlan, selectedDay, setSelectedDay,
    nutritionalData, personalInfo, isLoading,
    updateMeal, removeMeal, getTotalNutrition, addCustomMeal, clearAllMeals,
    savePersonalInfo, loadPersonalInfo, clearPersonalInfo,
    hasCompletedSetup, saveMealsToStorage, loadMealsFromStorage,
  }), [
    meals, weekPlan, selectedDay, nutritionalData, personalInfo, isLoading,
    updateMeal, removeMeal, getTotalNutrition, addCustomMeal, clearAllMeals,
    savePersonalInfo, loadPersonalInfo, clearPersonalInfo,
    hasCompletedSetup, saveMealsToStorage, loadMealsFromStorage,
  ]);

  return <MealPlanContext.Provider value={value}>{children}</MealPlanContext.Provider>;
};

export const useMealPlan = (): MealPlanContextType => {
  const context = useContext(MealPlanContext);
  if (!context) throw new Error("useMealPlan must be used within a MealPlanProvider");
  return context;
};
