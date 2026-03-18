import { AppColors } from "@/constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export interface NavItem {
  id: string;
  icon: string;
  activeIcon: string;
  label: string;
}

interface CustomBottomNavProps {
  items: NavItem[];
  activeTab: string;
  onTabPress: (id: string) => void;
}

export const CustomBottomNav: React.FC<CustomBottomNavProps> = ({
  items,
  activeTab,
  onTabPress,
}) => {
  return (
    <View style={styles.bottomNav}>
      {items.map((item) => {
        const isActive = activeTab === item.id;

        return (
          <TouchableOpacity
            key={item.id}
            style={styles.navItem}
            onPress={() => onTabPress(item.id)}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.iconContainer,
                isActive && styles.iconContainerActive,
              ]}
            >
              <Ionicons
                name={isActive ? (item.activeIcon as any) : (item.icon as any)}
                size={20}
                color={isActive ? AppColors.NAV_ICON_ACTIVE : AppColors.NAV_ICON_DEFAULT}
              />
              {isActive && (
                <Text style={styles.activeLabel}>{item.label}</Text>
              )}
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bottomNav: {
    flexDirection: "row",
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: AppColors.NAV_BG,
    borderTopWidth: 1,
    borderTopColor: AppColors.BORDER,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 12,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  iconContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 30,
    gap: 6,
  },
  iconContainerActive: {
    backgroundColor: AppColors.NAV_ACTIVE_BG,
  },
  activeLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: AppColors.NAV_ICON_ACTIVE,
    letterSpacing: 0.2,
  },
});

export const NAV_ITEMS: NavItem[] = [
  {
    id: "home",
    icon: "home-outline",
    activeIcon: "home",
    label: "Home",
  },
  {
    id: "meals",
    icon: "restaurant-outline",
    activeIcon: "restaurant",
    label: "Meals",
  },
  {
    id: "profile",
    icon: "person-outline",
    activeIcon: "person",
    label: "Profile",
  },
  {
    id: "settings",
    icon: "settings-outline",
    activeIcon: "settings",
    label: "Settings",
  },
];
