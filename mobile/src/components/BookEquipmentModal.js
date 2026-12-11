import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { AppTheme } from '../theme';
import { bookingService } from '../services/api';

function calendarDate(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export const BookEquipmentModal = ({ visible, onClose, listing, user, onBooked }) => {
  const [days, setDays] = useState(3);
  const [submitting, setSubmitting] = useState(false);

  if (!listing) return null;

  const startDate = new Date();
  startDate.setDate(startDate.getDate() + 1); // Starts tomorrow
  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + (days - 1));

  const formatDate = (date) => {
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const totalPrice = (listing.price_per_day || 0) * days;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await bookingService.createBooking({
        farmer: user,
        listing,
        startDate: calendarDate(startDate),
        endDate: calendarDate(endDate),
      });

      Alert.alert(
        'Booking Confirmed',
        `Booked from ${formatDate(startDate)} to ${formatDate(endDate)}.\nTotal: ₹${totalPrice}`
      );
      onBooked?.();
      onClose();
    } catch (err) {
      Alert.alert('Booking Error', err.message || 'Failed to submit booking');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>Book Equipment</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <MaterialIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <View style={styles.listingSummary}>
            <Text style={styles.listingName}>{listing.name}</Text>
            <Text style={styles.ownerText}>Owner: {listing.owner_name}</Text>
            <Text style={styles.addressText}>Address: {listing.address}</Text>
            <View style={styles.rateBadge}>
              <Text style={styles.rateText}>₹{listing.price_per_day} / day</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Rental Duration</Text>
            <View style={styles.counterRow}>
              <TouchableOpacity
                style={styles.counterBtn}
                onPress={() => setDays(Math.max(1, days - 1))}
              >
                <MaterialIcons name="remove" size={24} color={AppTheme.colors.primary} />
              </TouchableOpacity>
              <Text style={styles.counterValue}>
                {days} {days === 1 ? 'Day' : 'Days'}
              </Text>
              <TouchableOpacity
                style={styles.counterBtn}
                onPress={() => setDays(days + 1)}
              >
                <MaterialIcons name="add" size={24} color={AppTheme.colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.datesCard}>
            <View style={styles.dateCol}>
              <Text style={styles.dateLabel}>Start Date</Text>
              <Text style={styles.dateValue}>{formatDate(startDate)}</Text>
            </View>
            <MaterialIcons name="arrow-forward" size={20} color="#9E9E9E" />
            <View style={styles.dateCol}>
              <Text style={styles.dateLabel}>End Date</Text>
              <Text style={styles.dateValue}>{formatDate(endDate)}</Text>
            </View>
          </View>

          <View style={styles.costRow}>
            <Text style={styles.costLabel}>Total Estimated Price:</Text>
            <Text style={styles.totalPrice}>₹{totalPrice}</Text>
          </View>

          <TouchableOpacity
            style={[styles.confirmBtn, submitting && styles.disabledBtn]}
            onPress={handleConfirm}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <MaterialIcons name="shopping-cart-checkout" size={20} color="#FFFFFF" />
                <Text style={styles.confirmBtnText}>Confirm Booking (₹{totalPrice})</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: AppTheme.colors.textDark,
  },
  closeBtn: {
    padding: 4,
  },
  listingSummary: {
    backgroundColor: '#F7FAF6',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2EBDD',
    marginBottom: 16,
  },
  listingName: {
    fontSize: 18,
    fontWeight: '700',
    color: AppTheme.colors.textDark,
    marginBottom: 4,
  },
  ownerText: {
    fontSize: 14,
    color: '#666',
  },
  addressText: {
    fontSize: 13,
    color: '#888',
    marginTop: 2,
  },
  rateBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E8F5E9',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
  },
  rateText: {
    fontSize: 13,
    fontWeight: '700',
    color: AppTheme.colors.primary,
  },
  section: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: AppTheme.colors.textDark,
    marginBottom: 10,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F3FAF1',
    borderRadius: 12,
    padding: 8,
  },
  counterBtn: {
    backgroundColor: '#FFFFFF',
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    ...AppTheme.shadows.card,
  },
  counterValue: {
    fontSize: 18,
    fontWeight: '800',
    color: AppTheme.colors.primary,
  },
  datesCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  dateCol: {
    alignItems: 'center',
  },
  dateLabel: {
    fontSize: 12,
    color: '#888',
    marginBottom: 4,
  },
  dateValue: {
    fontSize: 14,
    fontWeight: '700',
    color: AppTheme.colors.textDark,
  },
  costRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 14,
  },
  costLabel: {
    fontSize: 16,
    color: '#444',
  },
  totalPrice: {
    fontSize: 24,
    fontWeight: '800',
    color: AppTheme.colors.primary,
  },
  confirmBtn: {
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 8,
    ...AppTheme.shadows.button,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
