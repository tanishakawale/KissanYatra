import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Modal,
  FlatList,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { AppTheme } from '../theme';
import { jobService } from '../services/api';

export const InterestedWorkersModal = ({ visible, onClose, job }) => {
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (visible && job) {
      setLoading(true);
      jobService
        .getInterestedWorkers(job.id)
        .then((data) => setWorkers(data))
        .catch((err) => console.warn('Workers load error:', err))
        .finally(() => setLoading(false));
    }
  }, [visible, job]);

  if (!job) return null;

  const handleCall = (phone) => {
    if (phone) {
      Linking.openURL(`tel:${phone}`);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Interested Workers</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {job.title}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <MaterialIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator color={AppTheme.colors.primary} size="large" />
              <Text style={styles.loadingText}>Fetching applicants...</Text>
            </View>
          ) : workers.length === 0 ? (
            <View style={styles.centerContainer}>
              <MaterialIcons name="people-outline" size={48} color="#BDBDBD" />
              <Text style={styles.emptyText}>No one has expressed interest yet.</Text>
            </View>
          ) : (
            <FlatList
              data={workers}
              keyExtractor={(item, index) => item.id || `worker_${index}`}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              renderItem={({ item }) => (
                <View style={styles.workerRow}>
                  <View style={styles.avatar}>
                    <MaterialIcons name="person" size={24} color={AppTheme.colors.primary} />
                  </View>
                  <View style={styles.workerInfo}>
                    <Text style={styles.workerName}>
                      {item.worker_name || 'Anonymous Worker'}
                    </Text>
                    <Text style={styles.workerPhone}>
                      {item.worker_phone || 'No phone provided'}
                    </Text>
                  </View>
                  {item.worker_phone ? (
                    <TouchableOpacity
                      style={styles.callBtn}
                      onPress={() => handleCall(item.worker_phone)}
                    >
                      <MaterialIcons name="phone" size={18} color="#FFFFFF" />
                      <Text style={styles.callBtnText}>Call</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              )}
            />
          )}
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
    height: 400,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
    paddingBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: AppTheme.colors.textDark,
  },
  subtitle: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
    maxWidth: 260,
  },
  closeBtn: {
    padding: 4,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    color: '#888',
    fontSize: 14,
  },
  emptyText: {
    marginTop: 12,
    color: '#888',
    fontSize: 15,
  },
  separator: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginVertical: 8,
  },
  workerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  workerInfo: {
    flex: 1,
    marginLeft: 12,
  },
  workerName: {
    fontSize: 16,
    fontWeight: '700',
    color: AppTheme.colors.textDark,
  },
  workerPhone: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 4,
  },
  callBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
