import { AppColors } from "@/constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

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

interface PersonalInfoModalProps {
  visible: boolean;
  onClose: () => void;
  onComplete: (info: PersonalInfo) => void;
  initialData?: PersonalInfo | null;
}

// Reusable input field component defined OUTSIDE to prevent keyboard dismissal
const InputField = ({
  label,
  value,
  onChangeText,
  placeholder,
  numeric = false,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  numeric?: boolean;
}) => (
  <View style={styles.inputGroup}>
    <Text style={styles.inputLabel}>{label}</Text>
    <TextInput
      style={styles.textInput}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={AppColors.TEXT_MUTED}
      keyboardType={numeric ? "numeric" : "default"}
    />
  </View>
);

const PersonalInfoModal: React.FC<PersonalInfoModalProps> = ({
  visible,
  onClose,
  onComplete,
  initialData,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [personalInfo, setPersonalInfo] = useState<PersonalInfo>(
    initialData || {
      name: "",
      age: "",
      gender: "",
      weight: "",
      height: "",
      activityLevel: "",
      goal: "",
      dietaryRestrictions: [],
      allergies: [],
      targetCalories: "",
    }
  );

  // Update state when initialData changes or modal becomes visible
  React.useEffect(() => {
    if (visible) {
      if (initialData) {
        setPersonalInfo(initialData);
        setCurrentStep(0); // Optional: start at the beginning or skip steps?
        if (initialData.height) {
          const ftVal = (parseFloat(initialData.height) / 30.48).toFixed(2);
          setHeightFtDisplay(ftVal);
        }
      } else {
        setPersonalInfo({
          name: "",
          age: "",
          gender: "",
          weight: "",
          height: "",
          activityLevel: "",
          goal: "",
          dietaryRestrictions: [],
          allergies: [],
          targetCalories: "",
        });
        setCurrentStep(0);
        setHeightFtDisplay("");
        setHeightUnit("cm");
      }
    }
  }, [visible, initialData]);

  const [dietaryRestrictionInput, setDietaryRestrictionInput] = useState("");
  const [allergyInput, setAllergyInput] = useState("");
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">("cm");
  // ft input is stored as display string (e.g. "5.9") while personalInfo.height is always cm
  const [heightFtDisplay, setHeightFtDisplay] = useState("");

  const steps = ["Basic Info", "Physical Stats", "Activity & Goals", "Dietary Preferences"];

  const stepIcons = ["person-outline", "barbell-outline", "flame-outline", "leaf-outline"];

  const activityLevels = [
    { label: "Sedentary", subtitle: "Little or no exercise", value: "sedentary" },
    { label: "Lightly Active", subtitle: "Light exercise 1-3 days/week", value: "lightly_active" },
    { label: "Moderately Active", subtitle: "Moderate exercise 3-5 days/week", value: "moderately_active" },
    { label: "Very Active", subtitle: "Hard exercise 6-7 days/week", value: "very_active" },
    { label: "Extremely Active", subtitle: "Very hard exercise, physical job", value: "extremely_active" },
  ];

  const goals = [
    { label: "Lose Weight", icon: "trending-down-outline", value: "lose_weight" },
    { label: "Maintain Weight", icon: "remove-outline", value: "maintain_weight" },
    { label: "Gain Weight", icon: "trending-up-outline", value: "gain_weight" },
    { label: "Build Muscle", icon: "barbell-outline", value: "build_muscle" },
    { label: "Improve Health", icon: "heart-outline", value: "improve_health" },
  ];

  const dietaryRestrictions = [
    "Vegetarian", "Vegan", "Gluten-Free", "Dairy-Free",
    "Keto", "Paleo", "Mediterranean", "Low-Carb", "Low-Fat",
  ];

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  const handleComplete = () => {
    if (
      !personalInfo.name ||
      !personalInfo.age ||
      !personalInfo.gender ||
      !personalInfo.weight ||
      !personalInfo.height ||
      !personalInfo.activityLevel ||
      !personalInfo.goal
    ) {
      Alert.alert("Missing Information", "Please fill in all required fields.");
      return;
    }
    const calculatedCalories = calculateTargetCalories();
    onComplete({ ...personalInfo, targetCalories: calculatedCalories.toString() });
  };

  const calculateTargetCalories = (): number => {
    const age = parseInt(personalInfo.age);
    const weight = parseFloat(personalInfo.weight);
    const height = parseFloat(personalInfo.height);
    let bmr = 10 * weight + 6.25 * height - 5 * age;
    bmr = personalInfo.gender === "male" ? bmr + 5 : bmr - 161;
    const activityMultipliers: Record<string, number> = {
      sedentary: 1.2, lightly_active: 1.375,
      moderately_active: 1.55, very_active: 1.725, extremely_active: 1.9,
    };
    let tdee = bmr * (activityMultipliers[personalInfo.activityLevel] ?? 1.2);
    if (personalInfo.goal === "lose_weight") tdee -= 500;
    else if (personalInfo.goal === "gain_weight") tdee += 300;
    else if (personalInfo.goal === "build_muscle") tdee += 200;
    return Math.round(tdee);
  };

  const toggleDietaryRestriction = (restriction: string) => {
    setPersonalInfo((prev) => ({
      ...prev,
      dietaryRestrictions: prev.dietaryRestrictions.includes(restriction)
        ? prev.dietaryRestrictions.filter((r) => r !== restriction)
        : [...prev.dietaryRestrictions, restriction],
    }));
  };

  const toggleAllergy = (allergy: string) => {
    setPersonalInfo((prev) => ({
      ...prev,
      allergies: prev.allergies.includes(allergy)
        ? prev.allergies.filter((a) => a !== allergy)
        : [...prev.allergies, allergy],
    }));
  };

  const addCustomDietaryRestriction = () => {
    if (dietaryRestrictionInput.trim()) {
      setPersonalInfo((prev) => ({
        ...prev,
        dietaryRestrictions: [...prev.dietaryRestrictions, dietaryRestrictionInput.trim()],
      }));
      setDietaryRestrictionInput("");
    }
  };

  const addCustomAllergy = () => {
    if (allergyInput.trim()) {
      setPersonalInfo((prev) => ({
        ...prev,
        allergies: [...prev.allergies, allergyInput.trim()],
      }));
      setAllergyInput("");
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepIconWrap}>
              <Ionicons name="person" size={28} color={AppColors.PRIMARY} />
            </View>
            <Text style={styles.stepTitle}>Basic Information</Text>
            <Text style={styles.stepDescription}>
              Let's start with some basic details about you.
            </Text>

            <InputField
              label="Full Name *"
              value={personalInfo.name}
              onChangeText={(text) => setPersonalInfo((p) => ({ ...p, name: text }))}
              placeholder="Enter your name"
            />
            <InputField
              label="Age *"
              value={personalInfo.age}
              onChangeText={(text) => setPersonalInfo((p) => ({ ...p, age: text }))}
              placeholder="Enter your age"
              numeric
            />

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Gender *</Text>
              <View style={styles.genderRow}>
                {[
                  { label: "Male", value: "male", icon: "male" },
                  { label: "Female", value: "female", icon: "female" },
                ].map((g) => {
                  const isActive = personalInfo.gender === g.value;
                  return (
                    <TouchableOpacity
                      key={g.value}
                      style={[styles.genderBtn, isActive && styles.genderBtnActive]}
                      onPress={() => setPersonalInfo((p) => ({ ...p, gender: g.value }))}
                    >
                      <Ionicons
                        name={g.icon as any}
                        size={22}
                        color={isActive ? AppColors.PRIMARY : AppColors.TEXT_MUTED}
                      />
                      <Text style={[styles.genderLabel, isActive && styles.genderLabelActive]}>
                        {g.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        );

      case 1:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepIconWrap}>
              <Ionicons name="barbell" size={28} color={AppColors.PRIMARY} />
            </View>
            <Text style={styles.stepTitle}>Physical Statistics</Text>
            <Text style={styles.stepDescription}>
              Help us understand your current physical stats.
            </Text>

            <InputField
              label="Weight (kg) *"
              value={personalInfo.weight}
              onChangeText={(text) => setPersonalInfo((p) => ({ ...p, weight: text }))}
              placeholder="e.g. 70"
              numeric
            />

            {/* Height with cm / ft toggle */}
            <View style={styles.inputGroup}>
              <View style={styles.heightLabelRow}>
                <Text style={styles.inputLabel}>Height *</Text>
                {/* Unit toggle pill */}
                <View style={styles.unitToggle}>
                  {(["cm", "ft"] as const).map((unit) => (
                    <TouchableOpacity
                      key={unit}
                      style={[
                        styles.unitToggleBtn,
                        heightUnit === unit && styles.unitToggleBtnActive,
                      ]}
                      onPress={() => {
                        if (unit === heightUnit) return;
                        setHeightUnit(unit);
                        if (unit === "ft" && personalInfo.height) {
                          // Convert existing cm → ft for display
                          const ftVal = (parseFloat(personalInfo.height) / 30.48).toFixed(2);
                          setHeightFtDisplay(ftVal);
                        } else if (unit === "cm" && heightFtDisplay) {
                          // Convert ft → cm and store
                          const cmVal = Math.round(parseFloat(heightFtDisplay) * 30.48).toString();
                          setPersonalInfo((p) => ({ ...p, height: cmVal }));
                        }
                      }}
                    >
                      <Text
                        style={[
                          styles.unitToggleLabel,
                          heightUnit === unit && styles.unitToggleLabelActive,
                        ]}
                      >
                        {unit}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {heightUnit === "cm" ? (
                <TextInput
                  style={styles.textInput}
                  value={personalInfo.height}
                  onChangeText={(text) => setPersonalInfo((p) => ({ ...p, height: text }))}
                  placeholder="e.g. 175"
                  placeholderTextColor={AppColors.TEXT_MUTED}
                  keyboardType="numeric"
                />
              ) : (
                <View style={styles.ftInputWrap}>
                  <TextInput
                    style={[styles.textInput, { flex: 1 }]}
                    value={heightFtDisplay}
                    onChangeText={(text) => {
                      setHeightFtDisplay(text);
                      // Auto-convert and store in cm
                      const ft = parseFloat(text);
                      if (!isNaN(ft)) {
                        setPersonalInfo((p) => ({
                          ...p,
                          height: Math.round(ft * 30.48).toString(),
                        }));
                      }
                    }}
                    placeholder="e.g. 5.9"
                    placeholderTextColor={AppColors.TEXT_MUTED}
                    keyboardType="decimal-pad"
                  />
                  {personalInfo.height ? (
                    <View style={styles.ftConvertedBadge}>
                      <Text style={styles.ftConvertedText}>
                        ≈ {personalInfo.height} cm
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </View>
          </View>
        );

      case 2:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepIconWrap}>
              <Ionicons name="flame" size={28} color={AppColors.PRIMARY} />
            </View>
            <Text style={styles.stepTitle}>Activity & Goals</Text>
            <Text style={styles.stepDescription}>
              Tell us about your lifestyle and what you want to achieve.
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Activity Level *</Text>
              <View style={styles.optionList}>
                {activityLevels.map((level) => {
                  const isActive = personalInfo.activityLevel === level.value;
                  return (
                    <TouchableOpacity
                      key={level.value}
                      style={[styles.optionRow, isActive && styles.optionRowActive]}
                      onPress={() =>
                        setPersonalInfo((p) => ({ ...p, activityLevel: level.value }))
                      }
                    >
                      <View style={styles.optionRadio}>
                        {isActive && <View style={styles.optionRadioDot} />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.optionLabel, isActive && styles.optionLabelActive]}>
                          {level.label}
                        </Text>
                        <Text style={styles.optionSub}>{level.subtitle}</Text>
                      </View>
                      {isActive && (
                        <Ionicons name="checkmark-circle" size={20} color={AppColors.PRIMARY} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Goal *</Text>
              <View style={styles.goalGrid}>
                {goals.map((goal) => {
                  const isActive = personalInfo.goal === goal.value;
                  return (
                    <TouchableOpacity
                      key={goal.value}
                      style={[styles.goalChip, isActive && styles.goalChipActive]}
                      onPress={() => setPersonalInfo((p) => ({ ...p, goal: goal.value }))}
                    >
                      <Ionicons
                        name={goal.icon as any}
                        size={16}
                        color={isActive ? "#fff" : AppColors.TEXT_SECONDARY}
                      />
                      <Text style={[styles.goalChipLabel, isActive && styles.goalChipLabelActive]}>
                        {goal.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {personalInfo.age &&
              personalInfo.gender &&
              personalInfo.weight &&
              personalInfo.height &&
              personalInfo.activityLevel &&
              personalInfo.goal && (
                <View style={styles.caloriePreview}>
                  <View style={styles.caloriePreviewLeft}>
                    <Ionicons name="flame" size={20} color={AppColors.WARNING} />
                    <Text style={styles.caloriePreviewLabel}>Estimated Daily Target</Text>
                  </View>
                  <Text style={styles.caloriePreviewValue}>
                    {calculateTargetCalories()} <Text style={styles.caloriePreviewUnit}>kcal</Text>
                  </Text>
                </View>
              )}
          </View>
        );

      case 3:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.stepIconWrap}>
              <Ionicons name="leaf" size={28} color={AppColors.PRIMARY} />
            </View>
            <Text style={styles.stepTitle}>Dietary Preferences</Text>
            <Text style={styles.stepDescription}>
              Any dietary restrictions or allergies we should know about?
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Dietary Restrictions</Text>
              <View style={styles.tagGrid}>
                {dietaryRestrictions.map((restriction) => {
                  const isActive = personalInfo.dietaryRestrictions.includes(restriction);
                  return (
                    <TouchableOpacity
                      key={restriction}
                      style={[styles.selectTag, isActive && styles.selectTagActive]}
                      onPress={() => toggleDietaryRestriction(restriction)}
                    >
                      {isActive && (
                        <Ionicons name="checkmark" size={13} color="#fff" style={{ marginRight: 4 }} />
                      )}
                      <Text style={[styles.selectTagLabel, isActive && styles.selectTagLabelActive]}>
                        {restriction}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.customInputRow}>
                <TextInput
                  style={styles.customInput}
                  value={dietaryRestrictionInput}
                  onChangeText={setDietaryRestrictionInput}
                  placeholder="Add custom restriction..."
                  placeholderTextColor={AppColors.TEXT_MUTED}
                />
                <TouchableOpacity
                  style={styles.addIconBtn}
                  onPress={addCustomDietaryRestriction}
                >
                  <Ionicons name="add" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Allergies</Text>
              <View style={styles.customInputRow}>
                <TextInput
                  style={styles.customInput}
                  value={allergyInput}
                  onChangeText={setAllergyInput}
                  placeholder="e.g. Peanuts, Shellfish..."
                  placeholderTextColor={AppColors.TEXT_MUTED}
                />
                <TouchableOpacity style={styles.addIconBtn} onPress={addCustomAllergy}>
                  <Ionicons name="add" size={20} color="#fff" />
                </TouchableOpacity>
              </View>

              {personalInfo.allergies.length > 0 && (
                <View style={styles.tagRow}>
                  {personalInfo.allergies.map((allergy, index) => (
                    <View key={index} style={styles.allergyTag}>
                      <Text style={styles.allergyTagText}>{allergy}</Text>
                      <TouchableOpacity onPress={() => toggleAllergy(allergy)}>
                        <Ionicons name="close-circle" size={16} color={AppColors.DANGER} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        );

      default:
        return null;
    }
  };

  const progressPercent = ((currentStep + 1) / steps.length) * 100;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={20} color={AppColors.TEXT_PRIMARY} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile Setup</Text>
          <View style={{ width: 36 }} />
        </View>

        {/* Step Indicator */}
        <View style={styles.stepIndicator}>
          {steps.map((step, index) => {
            const done = index < currentStep;
            const active = index === currentStep;
            return (
              <View key={step} style={styles.stepDotWrap}>
                <View
                  style={[
                    styles.stepDot,
                    done && styles.stepDotDone,
                    active && styles.stepDotActive,
                  ]}
                >
                  {done ? (
                    <Ionicons name="checkmark" size={12} color="#fff" />
                  ) : (
                    <Text style={[styles.stepDotNum, active && { color: "#fff" }]}>
                      {index + 1}
                    </Text>
                  )}
                </View>
                {index < steps.length - 1 && (
                  <View style={[styles.stepLine, done && styles.stepLineDone]} />
                )}
              </View>
            );
          })}
        </View>

        {/* Progress Bar */}
        <View style={styles.progressWrap}>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
          </View>
          <Text style={styles.progressText}>
            Step {currentStep + 1} of {steps.length} — {steps[currentStep]}
          </Text>
        </View>

        {/* Content */}
        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {renderStep()}
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          {currentStep > 0 ? (
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
              <Ionicons name="arrow-back" size={18} color={AppColors.PRIMARY} />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
          ) : (
            <View />
          )}
          <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
            <Text style={styles.nextButtonText}>
              {currentStep === steps.length - 1 ? "Complete Setup" : "Continue"}
            </Text>
            <Ionicons
              name={currentStep === steps.length - 1 ? "checkmark" : "arrow-forward"}
              size={18}
              color="#fff"
            />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default PersonalInfoModal;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.BACKGROUND,
  },
  header: {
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
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
  },
  // Step Dots
  stepIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 8,
    backgroundColor: AppColors.SURFACE,
  },
  stepDotWrap: {
    flexDirection: "row",
    alignItems: "center",
  },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: AppColors.BORDER,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: AppColors.BORDER,
  },
  stepDotActive: {
    backgroundColor: AppColors.PRIMARY,
    borderColor: AppColors.PRIMARY,
  },
  stepDotDone: {
    backgroundColor: AppColors.SUCCESS,
    borderColor: AppColors.SUCCESS,
  },
  stepDotNum: {
    fontSize: 12,
    fontWeight: "700",
    color: AppColors.TEXT_MUTED,
  },
  stepLine: {
    width: 32,
    height: 2,
    backgroundColor: AppColors.BORDER,
    marginHorizontal: 4,
  },
  stepLineDone: {
    backgroundColor: AppColors.SUCCESS,
  },
  // Progress bar
  progressWrap: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    backgroundColor: AppColors.SURFACE,
    gap: 8,
  },
  progressBar: {
    height: 6,
    backgroundColor: AppColors.BORDER,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: AppColors.PRIMARY,
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    color: AppColors.TEXT_SECONDARY,
    fontWeight: "500",
    textAlign: "center",
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  stepContainer: {
    paddingTop: 24,
    paddingBottom: 16,
  },
  stepIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: AppColors.PRIMARY_LIGHT,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  stepTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  stepDescription: {
    fontSize: 14,
    color: AppColors.TEXT_SECONDARY,
    marginBottom: 24,
    lineHeight: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 10,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  textInput: {
    backgroundColor: AppColors.SURFACE,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: AppColors.TEXT_PRIMARY,
    borderWidth: 1.5,
    borderColor: AppColors.BORDER,
  },
  // Gender
  genderRow: {
    flexDirection: "row",
    gap: 12,
  },
  genderBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: AppColors.BORDER,
    backgroundColor: AppColors.SURFACE,
  },
  genderBtnActive: {
    borderColor: AppColors.PRIMARY,
    backgroundColor: AppColors.PRIMARY_LIGHT,
  },
  genderLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: AppColors.TEXT_MUTED,
  },
  genderLabelActive: {
    color: AppColors.PRIMARY,
  },
  // Activity / option rows
  optionList: {
    gap: 10,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: AppColors.BORDER,
    backgroundColor: AppColors.SURFACE,
    gap: 12,
  },
  optionRowActive: {
    borderColor: AppColors.PRIMARY,
    backgroundColor: AppColors.PRIMARY_LIGHT,
  },
  optionRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: AppColors.PRIMARY,
    justifyContent: "center",
    alignItems: "center",
  },
  optionRadioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: AppColors.PRIMARY,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: AppColors.TEXT_PRIMARY,
    marginBottom: 2,
  },
  optionLabelActive: {
    color: AppColors.PRIMARY,
  },
  optionSub: {
    fontSize: 12,
    color: AppColors.TEXT_SECONDARY,
  },
  // Goal grid chips
  goalGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  goalChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: AppColors.BORDER,
    backgroundColor: AppColors.SURFACE,
  },
  goalChipActive: {
    backgroundColor: AppColors.PRIMARY,
    borderColor: AppColors.PRIMARY,
  },
  goalChipLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: AppColors.TEXT_SECONDARY,
  },
  goalChipLabelActive: {
    color: "#fff",
  },
  // Calorie preview card
  caloriePreview: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: AppColors.SUCCESS_LIGHT,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: AppColors.SUCCESS + "40",
    marginTop: 4,
  },
  caloriePreviewLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  caloriePreviewLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: AppColors.SUCCESS,
  },
  caloriePreviewValue: {
    fontSize: 22,
    fontWeight: "800",
    color: AppColors.SUCCESS,
  },
  caloriePreviewUnit: {
    fontSize: 13,
    fontWeight: "500",
    color: AppColors.SUCCESS,
  },
  // Dietary tag grid
  tagGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  selectTag: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: AppColors.BORDER,
    backgroundColor: AppColors.SURFACE,
  },
  selectTagActive: {
    backgroundColor: AppColors.PRIMARY,
    borderColor: AppColors.PRIMARY,
  },
  selectTagLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: AppColors.TEXT_SECONDARY,
  },
  selectTagLabelActive: {
    color: "#fff",
  },
  // Custom input row
  customInputRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  customInput: {
    flex: 1,
    backgroundColor: AppColors.SURFACE,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: AppColors.TEXT_PRIMARY,
    borderWidth: 1.5,
    borderColor: AppColors.BORDER,
  },
  addIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: AppColors.PRIMARY,
    justifyContent: "center",
    alignItems: "center",
  },
  // Allergy tags
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },
  allergyTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: AppColors.DANGER_LIGHT,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: AppColors.DANGER + "30",
  },
  allergyTagText: {
    fontSize: 13,
    fontWeight: "600",
    color: AppColors.DANGER,
  },
  // Footer
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 18,
    backgroundColor: AppColors.SURFACE,
    borderTopWidth: 1,
    borderTopColor: AppColors.BORDER,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: AppColors.PRIMARY_LIGHT,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: AppColors.PRIMARY,
  },
  nextButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 28,
    backgroundColor: AppColors.PRIMARY,
    borderRadius: 14,
  },
  nextButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#fff",
  },
  // Height unit toggle
  heightLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  unitToggle: {
    flexDirection: "row",
    backgroundColor: AppColors.BORDER,
    borderRadius: 20,
    padding: 3,
    gap: 2,
  },
  unitToggleBtn: {
    paddingVertical: 4,
    paddingHorizontal: 14,
    borderRadius: 18,
  },
  unitToggleBtnActive: {
    backgroundColor: AppColors.PRIMARY,
  },
  unitToggleLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: AppColors.TEXT_MUTED,
  },
  unitToggleLabelActive: {
    color: "#fff",
  },
  ftInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  ftConvertedBadge: {
    backgroundColor: AppColors.PRIMARY_LIGHT,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  ftConvertedText: {
    fontSize: 13,
    fontWeight: "700",
    color: AppColors.PRIMARY,
  },
});

