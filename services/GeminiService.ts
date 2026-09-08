import { GoogleGenerativeAI } from "@google/generative-ai";
import StorageService from "./StorageService";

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

class GeminiService {
  constructor() {}

  private async getModel() {
    const apiKey = await StorageService.getGeminiApiKey();
    if (!apiKey) {
      throw new Error("Gemini API key not set. Please add your API key in Settings.");
    }
    const genAI = new GoogleGenerativeAI(apiKey);
    return genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
  }

  async generateMealRecommendations(
    personalInfo: PersonalInfo,
    mealType: string,
    currentMeals: any[] = [],
    budgetInr: number = 0,
    alreadyAddedNames: string[] = [],
    caloriesBurnedToday: number = 0,
  ): Promise<FoodItem[]> {
    try {
      const prompt = this.buildPrompt(
        personalInfo,
        mealType,
        currentMeals,
        budgetInr,
        alreadyAddedNames,
        caloriesBurnedToday
      );

      const model = await this.getModel();
      const result = await model.generateContent(prompt);
      const text = result.response.text();

      return this.parseAIResponse(text);
    } catch (error) {
      console.error("Error generating meal recommendations:", error);

      if (error instanceof Error) {
        if (
          error.message.includes("API key not set") ||
          error.message.includes("API_KEY_INVALID")
        ) {
          throw error;
        }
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

      return this.getFallbackRecommendations(mealType);
    }
  }

  private buildPrompt(
    personalInfo: PersonalInfo,
    mealType: string,
    currentMeals: any[],
    budgetInr: number = 0,
    alreadyAddedNames: string[] = [],
    caloriesBurnedToday: number = 0,
  ): string {
    const currentNutrition = this.calculateCurrentNutrition(currentMeals);
    const netCalories = currentNutrition.calories - caloriesBurnedToday;
    const remainingCalories =
      parseInt(personalInfo.targetCalories) - netCalories;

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

CURRENT NUTRITION & ACTIVITY TODAY:
- Calories consumed: ${currentNutrition.calories} kcal
- Calories burned from physical activity: ${caloriesBurnedToday} kcal
- Net Calories (Consumed - Burned): ${netCalories} kcal
- Protein consumed: ${currentNutrition.protein}g
- Carbs consumed: ${currentNutrition.carbs}g
- Fat consumed: ${currentNutrition.fat}g
- Remaining net calories relative to target (${personalInfo.targetCalories} kcal): ${remainingCalories} kcal
- Adjust the portion size and calorie dense/light recommendations appropriately if the user has a large calorie deficit or surplus today. For high active burn, suggest higher protein meals.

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
  "estimatedCost": number (in Indian Rupees, approximate cost to prepare),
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

  // Fetch recipe on-demand for a single meal
  async getRecipe(
    recipeName: string,
    category: string,
  ): Promise<{ ingredients: string[]; steps: string[]; prepTime: number; estimatedCost: number } | null> {
    try {
      // FIX: Use a regular string concatenation instead of template literal
      // to avoid backtick conflicts in the prompt text
      const prompt =
        'You are a professional chef. Provide a recipe for "' +
        recipeName +
        '" (Category: ' +
        category +
        ').\n\n' +
        'IMPORTANT INSTRUCTIONS:\n' +
        '1. Return ONLY valid JSON, nothing else. No markdown formatting.\n' +
        '2. Use this exact structure:\n' +
        '{\n' +
        '  "ingredients": ["ingredient 1", "ingredient 2", "ingredient 3"],\n' +
        '  "steps": ["Step 1: do this", "Step 2: do that"],\n' +
        '  "prepTime": 20,\n' +
        '  "estimatedCost": 150\n' +
        '}\n' +
        '3. prepTime is in minutes (integer)\n' +
        '4. estimatedCost is in Indian Rupees (integer)\n' +
        '5. Ensure the steps are clear and easy to follow.';

      const model = await this.getModel();
      const result = await model.generateContent(prompt);
      let text = result.response.text().trim();
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;

      const parsed = JSON.parse(jsonMatch[0]);
      return {
        ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients : [],
        steps: Array.isArray(parsed.steps) ? parsed.steps : [],
        prepTime: parsed.prepTime ? parseInt(parsed.prepTime) : 20,
        estimatedCost: parsed.estimatedCost ? parseInt(parsed.estimatedCost) : 0,
      };
    } catch (error) {
      console.error("Error fetching recipe:", error);
      return null;
    }
  }
}

export default new GeminiService();