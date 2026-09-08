import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { CustomBottomNav, NAV_ITEMS } from "../../components/CustomBottomNav";
import ActivityScreen from "./activity";
import HomeScreen from "./index";
import MealsScreen from "./meals";
import ProfileScreen from "./profile";
import SettingsScreen from "./settings";

export default function TabLayout() {
  const [activeTab, setActiveTab] = useState("home");

  const handleTabPress = (tabId: string) => {
    setActiveTab(tabId);
  };

  const renderScreen = () => {
    switch (activeTab) {
      case "home":
        return <HomeScreen onNavigate={handleTabPress} />;
      case "meals":
        return <MealsScreen />;
      case "activity":
        return <ActivityScreen />;
      case "profile":
        return <ProfileScreen />;
      case "settings":
        return <SettingsScreen />;
      default:
        return <HomeScreen onNavigate={handleTabPress} />;
    }
  };

  return (
    <View style={styles.container}>
      {/* Screen Content */}
      <View style={styles.content}>{renderScreen()}</View>

      {/* Custom Bottom Navigation */}
      <CustomBottomNav
        items={NAV_ITEMS}
        activeTab={activeTab}
        onTabPress={handleTabPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5FA",
  },
  content: {
    flex: 1,
  },
});
