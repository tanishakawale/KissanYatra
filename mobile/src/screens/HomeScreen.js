import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  Platform,
  StatusBar,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { AppTheme } from '../theme';
import { useAppState } from '../context/AppContext';

// Tab Screens
import { MarketScreen } from './MarketScreen';
import { AssistantScreen } from './AssistantScreen';
import { ExploreTab } from './ExploreTab';
import { BookingsScreen } from './BookingsScreen';
import { ProfileScreen } from './ProfileScreen';
import { DiseaseDetectionScreen } from './DiseaseDetectionScreen';
import { JobsScreen } from './JobsScreen';
import { CropRecommendationScreen } from './CropRecommendationScreen';
import { AddListingModal } from '../components/AddListingModal';

const TABS = [
  { key: 'explore', label: 'Explore', icon: 'agriculture', title: 'Discover Equipment' },
  { key: 'bookings', label: 'Bookings', icon: 'calendar-month', title: 'My Bookings' },
  { key: 'profile', label: 'Profile', icon: 'person', title: 'Profile' },
  { key: 'disease', label: 'Disease', icon: 'local-florist', title: 'Disease Detection' },
  { key: 'jobs', label: 'Jobs', icon: 'work', title: 'Jobs' },
  { key: 'crops', label: 'Crops', icon: 'eco', title: 'Crop Recommendation' },
  { key: 'assistant', label: 'AI', icon: 'chat', title: 'Farm Assistant' },
  { key: 'market', label: 'Market', icon: 'show-chart', title: 'Market Prices' },
];

export const HomeScreen = () => {
  const { user } = useAppState();
  const [activeTab, setActiveTab] = useState(0);
  const [addListingVisible, setAddListingVisible] = useState(false);

  const currentTab = TABS[activeTab];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={AppTheme.colors.primaryDark}
      />

      {/* App Bar matching Flutter Material 3 AppBar */}
      <View style={styles.appBar}>
        <Text style={styles.appBarTitle}>{currentTab.title}</Text>
      </View>

      {/* Screen Body */}
      <View style={styles.content}>
        {activeTab === 0 && <ExploreTab user={user} />}
        {activeTab === 1 && <BookingsScreen userId={user?.id} />}
        {activeTab === 2 && <ProfileScreen />}
        {activeTab === 3 && <DiseaseDetectionScreen />}
        {activeTab === 4 && <JobsScreen user={user} />}
        {activeTab === 5 && <CropRecommendationScreen />}
        {activeTab === 6 && <AssistantScreen />}
        {activeTab === 7 && <MarketScreen />}
      </View>

      {/* Floating Action Button for Explore Tab */}
      {activeTab === 0 && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => setAddListingVisible(true)}
        >
          <MaterialIcons name="add" size={24} color="#FFFFFF" />
          <Text style={styles.fabText}>Add Listing</Text>
        </TouchableOpacity>
      )}

      {/* Bottom Navigation Bar */}
      <View style={styles.bottomNav}>
        {TABS.map((tab, index) => {
          const isActive = activeTab === index;
          return (
            <TouchableOpacity
              key={tab.key}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive }}
              style={styles.navItem}
              onPress={() => setActiveTab(index)}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.iconPill,
                  isActive && styles.activeIconPill,
                ]}
              >
                <MaterialIcons
                  name={tab.icon}
                  size={21}
                  color={isActive ? AppTheme.colors.primaryDark : '#757575'}
                />
              </View>
              <Text
                style={[
                  styles.navLabel,
                  isActive && styles.activeNavLabel,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <AddListingModal
        visible={addListingVisible}
        onClose={() => setAddListingVisible(false)}
        user={user}
        onCreated={() => {
          // Trigger refresh if needed
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AppTheme.colors.primary,
  },
  appBar: {
    height: 56,
    backgroundColor: AppTheme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  appBarTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 86,
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...AppTheme.shadows.button,
    elevation: 6,
  },
  fabText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    paddingVertical: 6,
    paddingBottom: Platform.OS === 'ios' ? 16 : 8,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  iconPill: {
    paddingHorizontal: 3,
    paddingVertical: 4,
    borderRadius: 16,
  },
  activeIconPill: {
    backgroundColor: '#C8E6C9',
  },
  navLabel: {
    fontSize: 10,
    color: '#757575',
    marginTop: 2,
    fontWeight: '500',
  },
  activeNavLabel: {
    color: AppTheme.colors.primaryDark,
    fontWeight: '700',
  },
});
