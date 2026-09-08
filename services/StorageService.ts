import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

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
  targetCalories: string; // Calculated automatically based on user data
}

interface Meal {
  id: string;
  title: string;
  time: string;
  food?: any;
  hasFood: boolean;
}

export interface Activity {
  id: string;
  type: "walking" | "running" | "cycling" | "workout";
  startTime: string;
  endTime: string;
  durationMinutes: number;
  distanceKm: number;
  caloriesBurned: number;
  steps?: number;
}

class StorageService {
  private static instance: StorageService;

  // Storage keys
  private readonly PERSONAL_INFO_KEY = "personal_info";
  private readonly MEALS_KEY = "meals_data";
  private readonly GEMINI_API_KEY = "gemini_api_key";
  private readonly FIRST_TIME_USER = "first_time_user";
  private readonly ACTIVITIES_KEY = "activities_data";

  private constructor() { }

  static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  // Personal Information Storage
  async savePersonalInfo(personalInfo: PersonalInfo): Promise<void> {
    try {
      // AsyncStorage: included in Android Auto Backup
      await AsyncStorage.setItem(
        this.PERSONAL_INFO_KEY,
        JSON.stringify(personalInfo),
      );
    } catch (error) {
      console.error("Error saving personal info:", error);
    }
  }

  async getPersonalInfo(): Promise<PersonalInfo | null> {
    try {
      const data = await AsyncStorage.getItem(this.PERSONAL_INFO_KEY);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error("Error getting personal info:", error);
      return null;
    }
  }

  async clearPersonalInfo(): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.PERSONAL_INFO_KEY);
    } catch (error) {
      console.error("Error clearing personal info:", error);
    }
  }

  // Meals Data Storage
  async saveMeals(meals: Meal[]): Promise<void> {
    try {
      // AsyncStorage: included in Android Auto Backup
      await AsyncStorage.setItem(this.MEALS_KEY, JSON.stringify(meals));
    } catch (error) {
      console.error("Error saving meals:", error);
    }
  }

  async getMeals(): Promise<Meal[] | null> {
    try {
      const data = await AsyncStorage.getItem(this.MEALS_KEY);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error("Error getting meals:", error);
      return null;
    }
  }

  async clearMeals(): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.MEALS_KEY);
    } catch (error) {
      console.error("Error clearing meals:", error);
    }
  }

  // Activities Data Storage
  async saveActivities(activities: Activity[]): Promise<void> {
    try {
      await AsyncStorage.setItem(this.ACTIVITIES_KEY, JSON.stringify(activities));
    } catch (error) {
      console.error("Error saving activities:", error);
    }
  }

  async getActivities(): Promise<Activity[]> {
    try {
      const data = await AsyncStorage.getItem(this.ACTIVITIES_KEY);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error("Error getting activities:", error);
      return [];
    }
  }

  async getActivitiesByDate(dateString: string): Promise<Activity[]> {
    try {
      const activities = await this.getActivities();
      // Filter activities by date. Since startTime is an ISO string or date string,
      // we check if it starts with the dateString (YYYY-MM-DD)
      return activities.filter((act) => act.startTime.startsWith(dateString));
    } catch (error) {
      console.error("Error getting activities by date:", error);
      return [];
    }
  }

  async clearActivities(): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.ACTIVITIES_KEY);
    } catch (error) {
      console.error("Error clearing activities:", error);
    }
  }

  // First Time User Flag
  async setFirstTimeUser(isFirstTime: boolean): Promise<void> {
    try {
      // AsyncStorage: included in Android Auto Backup
      await AsyncStorage.setItem(
        this.FIRST_TIME_USER,
        JSON.stringify(isFirstTime),
      );
    } catch (error) {
      console.error("Error setting first time user flag:", error);
    }
  }

  async isFirstTimeUser(): Promise<boolean> {
    try {
      const data = await AsyncStorage.getItem(this.FIRST_TIME_USER);
      return data ? JSON.parse(data) : true;
    } catch (error) {
      console.error("Error getting first time user flag:", error);
      return true;
    }
  }

  // Clear All Data
  async clearAllData(): Promise<void> {
    try {
      await Promise.all([
        this.clearPersonalInfo(),
        this.clearMeals(),
        this.clearActivities(),
        AsyncStorage.removeItem(this.FIRST_TIME_USER),
      ]);
    } catch (error) {
      console.error("Error clearing all data:", error);
    }
  }

  // Export Data (for backup purposes)
  async exportData(): Promise<{
    personalInfo: PersonalInfo | null;
    meals: Meal[] | null;
  }> {
    try {
      const [personalInfo, meals] = await Promise.all([
        this.getPersonalInfo(),
        this.getMeals(),
      ]);

      return {
        personalInfo,
        meals,
      };
    } catch (error) {
      console.error("Error exporting data:", error);
      return {
        personalInfo: null,
        meals: null,
      };
    }
  }

  // Import Data (for restore purposes)
  async importData(data: {
    personalInfo?: PersonalInfo;
    meals?: Meal[];
    apiKey?: string;
  }): Promise<void> {
    try {
      const promises: Promise<void>[] = [];

      if (data.personalInfo) {
        promises.push(this.savePersonalInfo(data.personalInfo));
      }

      if (data.meals) {
        promises.push(this.saveMeals(data.meals));
      }

      if (data.apiKey) {
        promises.push(this.saveGeminiApiKey(data.apiKey));
      }

      await Promise.all(promises);
    } catch (error) {
      console.error("Error importing data:", error);
    }
  }

  // Gemini API Key Storage
  async saveGeminiApiKey(key: string): Promise<void> {
    try {
      if (Platform.OS === "web") {
        await AsyncStorage.setItem(this.GEMINI_API_KEY, key);
      } else {
        const isAvailable = await SecureStore.isAvailableAsync();
        if (isAvailable) {
          await SecureStore.setItemAsync(this.GEMINI_API_KEY, key);
        } else {
          await AsyncStorage.setItem(this.GEMINI_API_KEY, key);
        }
      }
    } catch (error) {
      console.error("Error saving Gemini API key:", error);
    }
  }

  async getGeminiApiKey(): Promise<string | null> {
    try {
      if (Platform.OS === "web") {
        return await AsyncStorage.getItem(this.GEMINI_API_KEY);
      } else {
        const isAvailable = await SecureStore.isAvailableAsync();
        if (isAvailable) {
          return await SecureStore.getItemAsync(this.GEMINI_API_KEY);
        } else {
          return await AsyncStorage.getItem(this.GEMINI_API_KEY);
        }
      }
    } catch (error) {
      console.error("Error getting Gemini API key:", error);
      return null;
    }
  }

  async deleteGeminiApiKey(): Promise<void> {
    try {
      if (Platform.OS === "web") {
        await AsyncStorage.removeItem(this.GEMINI_API_KEY);
      } else {
        const isAvailable = await SecureStore.isAvailableAsync();
        if (isAvailable) {
          await SecureStore.deleteItemAsync(this.GEMINI_API_KEY);
        } else {
          await AsyncStorage.removeItem(this.GEMINI_API_KEY);
        }
      }
    } catch (error) {
      console.error("Error deleting Gemini API key:", error);
    }
  }

  // Generic key-value storage (for week plan etc.)
  async getItem(key: string): Promise<string | null> {
    try {
      // AsyncStorage: included in Android Auto Backup
      return await AsyncStorage.getItem(key);
    } catch {
      return null;
    }
  }

  async setItem(key: string, value: string): Promise<void> {
    try {
      await AsyncStorage.setItem(key, value);
    } catch (error) {
      console.error(`Error setting item ${key}:`, error);
    }
  }

  // Check if user has completed setup
  async hasCompletedSetup(): Promise<boolean> {
    try {
      const personalInfo = await this.getPersonalInfo();
      return !!personalInfo;
    } catch (error) {
      console.error("Error checking setup completion:", error);
      return false;
    }
  }

  //  // Storage Stats
  async getStorageStats(): Promise<{
    hasPersonalInfo: boolean;
    hasMeals: boolean;
    isFirstTime: boolean;
  }> {
    try {
      const [personalInfo, meals, firstTime] = await Promise.all([
        this.getPersonalInfo(),
        this.getMeals(),
        this.isFirstTimeUser(),
      ]);

      return {
        hasPersonalInfo: !!personalInfo,
        hasMeals: !!(meals && meals.length > 0),
        isFirstTime: firstTime,
      };
    } catch (error) {
      console.error("Error getting storage stats:", error);
      return {
        hasPersonalInfo: false,
        hasMeals: false,
        isFirstTime: true,
      };
    }
  }
}

export default StorageService.getInstance();
