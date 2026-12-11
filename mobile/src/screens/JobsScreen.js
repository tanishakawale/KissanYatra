import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { AppTheme } from '../theme';
import { jobService } from '../services/api';
import { PostJobModal } from '../components/PostJobModal';
import { InterestedWorkersModal } from '../components/InterestedWorkersModal';

export const JobsScreen = ({ user }) => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [postJobVisible, setPostJobVisible] = useState(false);
  const [interestedModalVisible, setInterestedModalVisible] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);

  const loadJobs = async () => {
    try {
      const data = await jobService.fetchJobs();
      setJobs(data);
      setLoadError(false);
    } catch (err) {
      setLoadError(true);
      console.warn('Load jobs error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const unsubscribe = jobService.subscribeJobs((data) => {
      setJobs(data);
      setLoadError(false);
      setLoading(false);
    }, () => {
      setLoadError(true);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadJobs();
  };

  const handleExpressInterest = async (job) => {
    if (!user) return;
    try {
      await jobService.expressInterest({
        jobId: job.id,
        worker: user,
      });

      Alert.alert(
        'Interest Expressed!',
        `Your contact details were shared with ${job.farmer_name}.\nFarmer Phone: ${job.farmer_phone || 'Available in profile'}`
      );
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not send interest.');
    }
  };

  const handleViewInterested = (job) => {
    setSelectedJob(job);
    setInterestedModalVisible(true);
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={AppTheme.colors.primary} />
        <Text style={styles.loadingText}>Loading farm jobs...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={jobs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[AppTheme.colors.primary]}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialIcons name="work-outline" size={60} color="#BDBDBD" />
            <Text style={styles.emptyTitle}>{loadError ? 'Farm jobs unavailable' : 'No jobs posted yet.'}</Text>
            <Text style={styles.emptySubtitle}>{loadError ? 'Check your connection and pull down to retry.' : 'Post the first one below.'}</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isOwner = user?.id === item.farmer_id;
          return (
            <View style={styles.card}>
              <Text style={styles.jobTitle}>{item.title}</Text>

              <View style={styles.chipRow}>
                <View style={styles.chip}>
                  <Text style={styles.chipText}>
                    Rs {Number(item.pay_per_day || 0).toFixed(0)}/day
                  </Text>
                </View>
                <View style={[styles.chip, styles.locationChip]}>
                  <MaterialIcons name="place" size={14} color="#555" />
                  <Text style={[styles.chipText, styles.locationChipText]}>
                    {item.location}
                  </Text>
                </View>
              </View>

              <Text style={styles.description}>{item.description}</Text>

              <View style={styles.posterRow}>
                <MaterialIcons name="person" size={16} color="#757575" />
                <Text style={styles.posterText}>
                  Posted by: {item.farmer_name}
                </Text>
              </View>

              <View style={styles.actionRow}>
                {isOwner ? (
                  <View style={styles.ownerActions}>
                    <TouchableOpacity
                      style={styles.viewInterestedBtn}
                      onPress={() => handleViewInterested(item)}
                    >
                      <MaterialIcons name="people" size={16} color={AppTheme.colors.primary} />
                      <Text style={styles.viewInterestedText}>View Interested</Text>
                    </TouchableOpacity>

                    <View style={styles.yourPostBadge}>
                      <Text style={styles.yourPostText}>Your Job Post</Text>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.interestBtn}
                    onPress={() => handleExpressInterest(item)}
                  >
                    <MaterialIcons name="handshake" size={18} color="#FFFFFF" />
                    <Text style={styles.interestBtnText}>I'm Interested</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        }}
      />

      <TouchableOpacity
        style={styles.fab}
        onPress={() => setPostJobVisible(true)}
      >
        <MaterialIcons name="add" size={24} color="#FFFFFF" />
        <Text style={styles.fabText}>Post Job</Text>
      </TouchableOpacity>

      <PostJobModal
        visible={postJobVisible}
        onClose={() => setPostJobVisible(false)}
        user={user}
        onPosted={loadJobs}
      />

      <InterestedWorkersModal
        visible={interestedModalVisible}
        onClose={() => setInterestedModalVisible(false)}
        job={selectedJob}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  listContent: {
    padding: 16,
    paddingBottom: 90,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    paddingTop: 80,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: AppTheme.colors.textDark,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#757575',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    ...AppTheme.shadows.card,
  },
  jobTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: AppTheme.colors.textDark,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 8,
  },
  chip: {
    backgroundColor: '#E8F5E9',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: AppTheme.colors.primary,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F5F5F5',
    borderColor: '#E0E0E0',
  },
  locationChipText: {
    color: '#616161',
    fontWeight: '600',
  },
  description: {
    fontSize: 14,
    color: '#424242',
    lineHeight: 20,
    marginBottom: 8,
  },
  posterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  posterText: {
    fontSize: 13,
    color: '#757575',
  },
  actionRow: {
    alignItems: 'flex-end',
    marginTop: 12,
  },
  ownerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  viewInterestedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: AppTheme.colors.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
    backgroundColor: '#FFFFFF',
  },
  viewInterestedText: {
    color: AppTheme.colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  yourPostBadge: {
    backgroundColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  yourPostText: {
    color: '#616161',
    fontSize: 13,
    fontWeight: '600',
  },
  interestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 6,
    ...AppTheme.shadows.button,
  },
  interestBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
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
});
