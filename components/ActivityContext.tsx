import React, { createContext, useContext, useState, useEffect, useRef, useMemo } from "react";
import StorageService, { Activity } from "../services/StorageService";

export interface ActiveSession {
  type: "walking" | "running" | "cycling" | "workout";
  startTime: string;
  durationSeconds: number;
  distanceKm: number;
}

interface DailyStats {
  caloriesBurned: number;
  activeMinutes: number;
  distanceKm: number;
}

interface ActivityContextType {
  activities: Activity[];
  activeSession: ActiveSession | null;
  isLoading: boolean;
  startActivity: (type: "walking" | "running" | "cycling" | "workout") => void;
  updateActiveDistance: (distanceKm: number) => void;
  stopActivity: () => Promise<Activity | null>;
  discardActivity: () => void;
  addManualActivity: (
    type: "walking" | "running" | "cycling" | "workout",
    durationMinutes: number,
    distanceKm: number,
    caloriesBurned?: number,
    date?: string
  ) => Promise<Activity>;
  deleteActivity: (id: string) => Promise<void>;
  getDailyStats: (dateString: string) => DailyStats;
  refreshActivities: () => Promise<void>;
}

const ActivityContext = createContext<ActivityContextType | undefined>(undefined);

export const calculateCaloriesBurned = (
  type: "walking" | "running" | "cycling" | "workout",
  durationMinutes: number,
  distanceKm: number,
  weightKg: number
): number => {
  if ((type === "walking" || type === "running") && distanceKm > 0) {
    return Math.round(distanceKm * weightKg * 1.036);
  }

  let met = 5.0; // default workout
  if (type === "walking") met = 3.5;
  else if (type === "running") met = 8.0;
  else if (type === "cycling") met = 7.5;

  return Math.round(met * weightKg * (durationMinutes / 60));
};

export const ActivityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load activities on mount
  useEffect(() => {
    refreshActivities();
  }, []);

  const refreshActivities = async () => {
    setIsLoading(true);
    try {
      const data = await StorageService.getActivities();
      setActivities(data);
    } catch (error) {
      console.error("Error loading activities in context:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Timer effect for active session
  const isSessionActive = activeSession !== null;
  useEffect(() => {
    if (isSessionActive) {
      timerRef.current = setInterval(() => {
        setActiveSession((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            durationSeconds: prev.durationSeconds + 1,
          };
        });
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isSessionActive]);

  const startActivity = (type: "walking" | "running" | "cycling" | "workout") => {
    setActiveSession({
      type,
      startTime: new Date().toISOString(),
      durationSeconds: 0,
      distanceKm: 0,
    });
  };

  const updateActiveDistance = (distanceKm: number) => {
    setActiveSession((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        distanceKm,
      };
    });
  };

  const stopActivity = async (): Promise<Activity | null> => {
    if (!activeSession) return null;

    try {
      // Fetch user's weight for calorie calculation
      const personalInfo = await StorageService.getPersonalInfo();
      const weight = personalInfo ? parseFloat(personalInfo.weight) || 70 : 70;

      const durationMinutes = Math.max(1, Math.round(activeSession.durationSeconds / 60));
      const caloriesBurned = calculateCaloriesBurned(
        activeSession.type,
        durationMinutes,
        activeSession.distanceKm,
        weight
      );

      const newActivity: Activity = {
        id: Math.random().toString(36).substring(2, 9),
        type: activeSession.type,
        startTime: activeSession.startTime,
        endTime: new Date().toISOString(),
        durationMinutes,
        distanceKm: activeSession.distanceKm,
        caloriesBurned,
      };

      const updated = [newActivity, ...activities];
      setActivities(updated);
      await StorageService.saveActivities(updated);
      setActiveSession(null);
      return newActivity;
    } catch (error) {
      console.error("Error stopping activity:", error);
      setActiveSession(null);
      return null;
    }
  };

  const discardActivity = () => {
    setActiveSession(null);
  };

  const addManualActivity = async (
    type: "walking" | "running" | "cycling" | "workout",
    durationMinutes: number,
    distanceKm: number,
    caloriesBurned?: number,
    date?: string
  ): Promise<Activity> => {
    const personalInfo = await StorageService.getPersonalInfo();
    const weight = personalInfo ? parseFloat(personalInfo.weight) || 70 : 70;

    const calculatedCalories = caloriesBurned ?? calculateCaloriesBurned(type, durationMinutes, distanceKm, weight);
    
    // Create start and end times
    const baseDate = date ? new Date(date) : new Date();
    const startTimeStr = baseDate.toISOString();
    const endTimeStr = new Date(baseDate.getTime() + durationMinutes * 60 * 1000).toISOString();

    const newActivity: Activity = {
      id: Math.random().toString(36).substring(2, 9),
      type,
      startTime: startTimeStr,
      endTime: endTimeStr,
      durationMinutes,
      distanceKm,
      caloriesBurned: calculatedCalories,
    };

    const updated = [newActivity, ...activities];
    setActivities(updated);
    await StorageService.saveActivities(updated);
    return newActivity;
  };

  const deleteActivity = async (id: string) => {
    const updated = activities.filter((a) => a.id !== id);
    setActivities(updated);
    await StorageService.saveActivities(updated);
  };

  const getDailyStats = (dateString: string): DailyStats => {
    // dateString format: YYYY-MM-DD
    const daily = activities.filter((act) => act.startTime.startsWith(dateString));
    
    return daily.reduce(
      (acc, act) => {
        acc.caloriesBurned += act.caloriesBurned;
        acc.activeMinutes += act.durationMinutes;
        acc.distanceKm += act.distanceKm;
        return acc;
      },
      { caloriesBurned: 0, activeMinutes: 0, distanceKm: 0 }
    );
  };

  const contextValue = useMemo(
    () => ({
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
      refreshActivities,
    }),
    [activities, activeSession, isLoading]
  );

  return <ActivityContext.Provider value={contextValue}>{children}</ActivityContext.Provider>;
};

export const useActivity = () => {
  const context = useContext(ActivityContext);
  if (context === undefined) {
    throw new Error("useActivity must be used within an ActivityProvider");
  }
  return context;
};
