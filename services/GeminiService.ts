import { GoogleGenerativeAI } from "@google/generative-ai";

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

interface FoodItem {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: string;
  estimatedCost?: number;   // in ₹
  prepTime?: number;        // in minutes
  ingredients?: string[];   // list of ingredients
  steps?: string[];         // cooking steps
}

class GeminiService {
  private genAI: GoogleGenerativeAI | null = null;
  private model: any = null;
  private apiKey: string | null = null;

  constructor() {
    // Don't initialize with a placeholder key
    // The API key will be set when needed
  }

  setApiKey(apiKey: string) {
    if (!apiKey || apiKey.trim() === "") {
      throw new Error("API key is required");
    }

    this.apiKey = apiKey.trim();
    this.genAI = new GoogleGenerativeAI(this.apiKey);
    // Use gemini-pro model which is more stable and available
    this.model = this.genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
  }

  async generateMealRecommendations(
    personalInfo: PersonalInfo,
    mealType: string,
    currentMeals: any[] = [],
    budgetInr: number = 0,
    alreadyAddedNames: string[] = [],
  ): Promise<FoodItem[]> {
    try {
      // Check if API key is set
      if (!this.apiKey || !this.model) {
        throw new Error(
          "API key not configured. Please set your Gemini API key in Settings.",
        );
      }

      const prompt = this.buildPrompt(personalInfo, mealType, currentMeals, budgetInr, alreadyAddedNames);

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      return this.parseAIResponse(text);
    } catch (error) {
      console.error("Error generating meal recommendations:", error);

      // Handle specific error types
      if (error instanceof Error) {
        if (error.message.includes("API key")) {
          throw error;
        }

        // Handle model overload or service unavailable errors
        if (
          error.message.includes("overloaded") ||
          error.message.includes("503") ||
          error.message.includes("service unavailable") ||
          error.message.includes("quota exceeded")
        ) {
          throw new Error(
            "AI service is currently busy. Please try again in a few minutes, or use fallback recommendations.",
          );
        }
      }

      // For other errors, return fallback recommendations
      return this.getFallbackRecommendations(mealType);
    }
  }

  private buildPrompt(
    personalInfo: PersonalInfo,
    mealType: string,
    currentMeals: any[],
    budgetInr: number = 0,
    alreadyAddedNames: string[] = [],
  ): string {
    const currentNutrition = this.calculateCurrentNutrition(currentMeals);
    const remainingCalories =
      parseInt(personalInfo.targetCalories) - currentNutrition.calories;

    // Map meal types to more descriptive names
    const mealTypeDescriptions = {
      breakfast: "breakfast (morning meal)",
      lunch: "lunch (midday meal)",
      dinner: "dinner (evening meal)",
      snacks: "snack (light meal between main meals)",
    };

    const mealDescription =
      mealTypeDescriptions[mealType as keyof typeof mealTypeDescriptions] ||
      mealType;

    const budgetLine = budgetInr > 0
      ? `- Budget per meal: approximately ₹${budgetInr} (Indian Rupees)`
      : `- Budget: No specific budget constraint`;

    const avoidLine = alreadyAddedNames.length > 0
      ? `\nDO NOT SUGGEST (already added today): ${alreadyAddedNames.map((n) => `"${n}"`).join(", ")}
Suggest completely different meals with different ingredients and flavors.`
      : "";

    return `You are a professional nutritionist and chef. Generate exactly 10 personalized meal recommendations for ${mealDescription} based on the following user profile.

IMPORTANT: Only generate recommendations for ${mealDescription}. Do NOT include recommendations for other meal types.${avoidLine}

USER PROFILE:
- Name: ${personalInfo.name}
- Age: ${personalInfo.age} years old
- Gender: ${personalInfo.gender}
- Weight: ${personalInfo.weight} kg
- Height: ${personalInfo.height} cm
- Activity Level: ${personalInfo.activityLevel}
- Goal: ${personalInfo.goal}
- Target Calories: ${personalInfo.targetCalories} calories/day
- Dietary Restrictions: ${personalInfo.dietaryRestrictions.join(", ") || "None"}
- Allergies: ${personalInfo.allergies.join(", ") || "None"}
${budgetLine}

CURRENT NUTRITION TODAY:
- Calories consumed: ${currentNutrition.calories}
- Protein consumed: ${currentNutrition.protein}g
- Carbs consumed: ${currentNutrition.carbs}g
- Fat consumed: ${currentNutrition.fat}g
- Remaining calories for today: ${remainingCalories}

MEAL TYPE: ${mealDescription}

REQUIREMENTS:
1. Generate exactly 10 meal options for ${mealDescription} ONLY
2. Each meal must be appropriate for ${mealDescription} timing and context
3. Consider the user's dietary restrictions and allergies
4. Ensure meals align with their fitness goal
5. Consider remaining daily calories and nutrition needs
6. Make meals realistic and easy to prepare
7. Keep variety — different ingredients, cuisines, and preparation styles
8. If a budget is given, keep estimatedCost within that budget per meal
9. Include a short recipe for each meal (ingredients list and step-by-step cooking instructions)

RESPONSE FORMAT:
Return a JSON array with exactly 10 objects, each containing:
{
  "id": "unique_id",
  "name": "Meal Name",
  "calories": number,
  "protein": number,
  "carbs": number,
  "fat": number,
  "category": "${mealType}",
  "estimatedCost": number (in Indian Rupees ₹, approximate cost to prepare),
  "prepTime": number (preparation time in minutes),
  "ingredients": ["ingredient 1", "ingredient 2", ...],
  "steps": ["Step 1: ...", "Step 2: ...", ...]
}

Only return the JSON array, no additional text.`;
  }

  private calculateCurrentNutrition(meals: any[]): {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  } {
    return meals.reduce(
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
    );
  }

  private parseAIResponse(response: string): FoodItem[] {
    try {
      const jsonMatch = response.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return parsed.map((item: any, index: number) => ({
          id: item.id || `ai_meal_${Date.now()}_${index}`,
          name: item.name,
          calories: parseInt(item.calories) || 0,
          protein: parseInt(item.protein) || 0,
          carbs: parseInt(item.carbs) || 0,
          fat: parseInt(item.fat) || 0,
          category: item.category || "general",
          estimatedCost: item.estimatedCost ? parseInt(item.estimatedCost) : undefined,
          prepTime: item.prepTime ? parseInt(item.prepTime) : undefined,
          ingredients: Array.isArray(item.ingredients) ? item.ingredients : undefined,
          steps: Array.isArray(item.steps) ? item.steps : undefined,
        }));
      }
      throw new Error("No valid JSON found in response");
    } catch (error) {
      console.error("Error parsing AI response:", error);
      return this.getFallbackRecommendations("general");
    }
  }

  private getFallbackRecommendations(mealType: string): FoodItem[] {
    const fallbackMeals = {
      breakfast: [
        { name: "Oatmeal with Berries and Almonds", calories: 280, protein: 8, carbs: 45, fat: 6 },
        { name: "Greek Yogurt with Honey and Granola", calories: 200, protein: 15, carbs: 20, fat: 8 },
        { name: "Whole Grain Toast with Avocado and Eggs", calories: 320, protein: 10, carbs: 35, fat: 18 },
        { name: "Smoothie Bowl with Banana and Berries", calories: 250, protein: 12, carbs: 30, fat: 8 },
        { name: "Scrambled Eggs with Spinach and Toast", calories: 220, protein: 18, carbs: 5, fat: 12 },
        { name: "Chia Pudding with Mango and Coconut", calories: 240, protein: 9, carbs: 32, fat: 9 },
        { name: "Veggie Omelette with Whole Wheat Bread", calories: 300, protein: 20, carbs: 28, fat: 14 },
        { name: "Peanut Butter Banana Overnight Oats", calories: 360, protein: 14, carbs: 50, fat: 12 },
        { name: "Cottage Cheese with Pineapple and Walnuts", calories: 210, protein: 18, carbs: 18, fat: 8 },
        { name: "Multigrain Pancakes with Maple Syrup", calories: 340, protein: 10, carbs: 55, fat: 10 },
      ],
      lunch: [
        { name: "Grilled Chicken Salad with Mixed Greens", calories: 350, protein: 25, carbs: 15, fat: 18 },
        { name: "Quinoa Bowl with Roasted Vegetables", calories: 380, protein: 12, carbs: 45, fat: 14 },
        { name: "Turkey Sandwich on Whole Grain Bread", calories: 320, protein: 20, carbs: 35, fat: 12 },
        { name: "Vegetable Soup with Grilled Cheese", calories: 200, protein: 8, carbs: 25, fat: 8 },
        { name: "Tuna Salad with Crackers", calories: 280, protein: 22, carbs: 10, fat: 16 },
        { name: "Lentil Soup with Whole Wheat Pita", calories: 340, protein: 16, carbs: 48, fat: 6 },
        { name: "Brown Rice Bowl with Chickpeas and Veggies", calories: 390, protein: 14, carbs: 58, fat: 10 },
        { name: "Paneer Wrap with Mint Chutney", calories: 360, protein: 18, carbs: 40, fat: 14 },
        { name: "Egg Salad Sandwich on Multigrain", calories: 310, protein: 18, carbs: 30, fat: 14 },
        { name: "Greek Salad with Falafel", calories: 320, protein: 12, carbs: 35, fat: 15 },
      ],
      dinner: [
        { name: "Salmon with Roasted Vegetables", calories: 420, protein: 28, carbs: 20, fat: 22 },
        { name: "Lean Beef Stir Fry with Brown Rice", calories: 380, protein: 25, carbs: 25, fat: 18 },
        { name: "Vegetarian Pasta with Marinara Sauce", calories: 350, protein: 12, carbs: 45, fat: 12 },
        { name: "Chicken Breast with Quinoa and Broccoli", calories: 400, protein: 30, carbs: 35, fat: 14 },
        { name: "Tofu Curry with Basmati Rice", calories: 320, protein: 15, carbs: 30, fat: 16 },
        { name: "Baked Cod with Sweet Potato and Greens", calories: 380, protein: 30, carbs: 32, fat: 12 },
        { name: "Dal Tadka with Brown Rice", calories: 350, protein: 16, carbs: 52, fat: 8 },
        { name: "Grilled Paneer Tikka with Salad", calories: 340, protein: 22, carbs: 15, fat: 20 },
        { name: "Chicken Vegetable Soup with Bread", calories: 300, protein: 24, carbs: 28, fat: 10 },
        { name: "Mushroom Risotto with Parmesan", calories: 410, protein: 14, carbs: 55, fat: 16 },
      ],
      snacks: [
        { name: "Apple Slices with Almond Butter", calories: 180, protein: 4, carbs: 20, fat: 10 },
        { name: "Hummus with Carrot and Celery Sticks", calories: 150, protein: 6, carbs: 18, fat: 8 },
        { name: "Greek Yogurt with Mixed Berries", calories: 120, protein: 12, carbs: 8, fat: 4 },
        { name: "Mixed Nuts and Dried Cranberries", calories: 200, protein: 6, carbs: 8, fat: 18 },
        { name: "Banana with Peanut Butter", calories: 220, protein: 6, carbs: 25, fat: 12 },
        { name: "Roasted Chickpeas with Spices", calories: 160, protein: 8, carbs: 22, fat: 5 },
        { name: "Mango Lassi (low sugar)", calories: 140, protein: 5, carbs: 24, fat: 3 },
        { name: "Rice Cakes with Avocado", calories: 170, protein: 3, carbs: 22, fat: 8 },
        { name: "Boiled Eggs with Salt and Pepper", calories: 140, protein: 12, carbs: 1, fat: 9 },
        { name: "Trail Mix with Dark Chocolate", calories: 230, protein: 6, carbs: 20, fat: 14 },
      ],
    };

    const meals =
      fallbackMeals[mealType as keyof typeof fallbackMeals] ||
      fallbackMeals.breakfast;

    return meals.map((meal, index) => ({
      id: `fallback_${mealType}_${index}`,
      name: meal.name,
      calories: meal.calories,
      protein: meal.protein,
      carbs: meal.carbs,
      fat: meal.fat,
      category: mealType,
    }));
  }

  // Check if API key is configured
  isApiKeyConfigured(): boolean {
    return !!this.apiKey && !!this.model;
  }

  // Get the current API key (for debugging)
  getApiKey(): string | null {
    return this.apiKey;
  }

  // Fetch recipe on-demand for a single meal
  async getRecipe(mealName: string, mealType: string): Promise<{
    ingredients: string[];
    steps: string[];
    prepTime?: number;
    estimatedCost?: number;
  } | null> {
    if (!this.model) {
      return null;
    }
    const prompt = `Give a simple home-cooked Indian recipe for "${mealName}" (${mealType}).

Return ONLY a JSON object (no markdown, no extra text) with:
{
  "ingredients": ["ingredient 1 with quantity", ...],
  "steps": ["Step 1 description", ...],
  "prepTime": <number in minutes>,
  "estimatedCost": <approximate cost in Indian Rupees as a number>
}

Keep it concise. Max 8 ingredients and 6 steps.`;

    try {
      const result = await this.model.generateContent(prompt);
      const text = result.response.text().trim();
      // Extract JSON
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients : [],
        steps: Array.isArray(parsed.steps) ? parsed.steps : [],
        prepTime: parsed.prepTime ? parseInt(parsed.prepTime) : undefined,
        estimatedCost: parsed.estimatedCost ? parseInt(parsed.estimatedCost) : undefined,
      };
    } catch (error) {
      console.error("Error fetching recipe:", error);
      return null;
    }
  }
}

export default new GeminiService();
