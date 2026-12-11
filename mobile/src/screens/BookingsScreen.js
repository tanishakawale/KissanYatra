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
import { bookingService } from '../services/api';

export const BookingsScreen = ({ userId }) => {
  const [showReceived, setShowReceived] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const guest = userId === 'demo-farmer-id';

  const loadBookings = async () => {
    if (!userId || guest) { setRefreshing(false); return; }
    try {
      const data = showReceived
        ? await bookingService.fetchReceivedBookings(userId)
        : await bookingService.fetchSentBookings(userId);
      setBookings(data);
      setLoadError(false);
    } catch (err) {
      setLoadError(true);
      console.warn('Load bookings error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const unsubscribe = bookingService.subscribeBookings(
      userId,
      showReceived,
      (data) => {
        setBookings(data);
        setLoadError(false);
        setLoading(false);
      },
      () => {
        setBookings([]);
        setLoadError(true);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [userId, showReceived]);

  const onRefresh = () => {
    setRefreshing(true);
    loadBookings();
  };

  const updateStatus = async (bookingId, status) => {
    try {
      await bookingService.updateBookingStatus({ bookingId, status });
      Alert.alert('Status Updated', `Booking has been marked as ${status}.`);
      loadBookings();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to update booking status.');
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'approved':
        return { bg: '#E8F5E9', text: '#2E7D32', border: '#C8E6C9' };
      case 'declined':
        return { bg: '#FFEBEE', text: '#C62828', border: '#FFCDD2' };
      default:
        return { bg: '#FFF8E1', text: '#F57F17', border: '#FFE082' };
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.segmentContainer}>
        <TouchableOpacity
          style={[
            styles.segmentBtn,
            showReceived && styles.activeSegmentBtn,
          ]}
          onPress={() => setShowReceived(true)}
        >
          <Text
            style={[
              styles.segmentText,
              showReceived && styles.activeSegmentText,
            ]}
          >
            Received Requests
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.segmentBtn,
            !showReceived && styles.activeSegmentBtn,
          ]}
          onPress={() => setShowReceived(false)}
        >
          <Text
            style={[
              styles.segmentText,
              !showReceived && styles.activeSegmentText,
            ]}
          >
            Sent Bookings
          </Text>
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={AppTheme.colors.primary} />
          <Text style={styles.loadingText}>Fetching bookings...</Text>
        </View>
      ) : (
        <FlatList
          data={bookings}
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
              <MaterialIcons name="event-note" size={60} color="#BDBDBD" />
              <Text style={styles.emptyTitle}>
                {guest ? 'Sign in to view your equipment bookings.' : loadError ? 'Bookings unavailable. Pull down to retry.' : showReceived
                  ? 'No booking requests received yet.'
                  : 'No bookings sent yet.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const statusStyle = getStatusColor(item.status);
            return (
              <View style={styles.card}>
                <Text style={styles.listingName}>{item.listing_name}</Text>

                <View style={styles.infoRow}>
                  <MaterialIcons name="person-outline" size={16} color="#666" />
                  <Text style={styles.infoText}>
                    {showReceived
                      ? `Farmer: ${item.farmer_name}`
                      : `Owner: ${item.owner_name}`}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <MaterialIcons name="calendar-today" size={16} color="#666" />
                  <Text style={styles.infoText}>
                    From: {formatDate(item.start_date)}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <MaterialIcons name="event" size={16} color="#666" />
                  <Text style={styles.infoText}>
                    To: {formatDate(item.end_date)}
                  </Text>
                </View>

                <View style={styles.summaryRow}>
                  <Text style={styles.priceText}>
                    Rs {Number(item.total_price || 0).toFixed(0)}
                  </Text>
                  <View
                    style={[
                      styles.statusChip,
                      {
                        backgroundColor: statusStyle.bg,
                        borderColor: statusStyle.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        { color: statusStyle.text },
                      ]}
                    >
                      {item.status || 'Pending'}
                    </Text>
                  </View>
                </View>

                {showReceived && item.status === 'Pending' && (
                  <View style={styles.actionButtonsRow}>
                    <TouchableOpacity
                      style={styles.declineBtn}
                      onPress={() => updateStatus(item.id, 'Declined')}
                    >
                      <Text style={styles.declineBtnText}>Decline</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.approveBtn}
                      onPress={() => updateStatus(item.id, 'Approved')}
                    >
                      <Text style={styles.approveBtnText}>Approve</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: '#EAEFE9',
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  activeSegmentBtn: {
    backgroundColor: '#FFFFFF',
    ...AppTheme.shadows.card,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  activeSegmentText: {
    color: AppTheme.colors.primary,
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    paddingBottom: 80,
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
    fontSize: 15,
    color: '#757575',
    marginTop: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    ...AppTheme.shadows.card,
  },
  listingName: {
    fontSize: 18,
    fontWeight: '700',
    color: AppTheme.colors.textDark,
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  infoText: {
    fontSize: 14,
    color: '#424242',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  priceText: {
    fontSize: 18,
    fontWeight: '800',
    color: AppTheme.colors.textDark,
  },
  statusChip: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  declineBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#D32F2F',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  declineBtnText: {
    color: '#D32F2F',
    fontWeight: '700',
    fontSize: 14,
  },
  approveBtn: {
    flex: 1,
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  approveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
