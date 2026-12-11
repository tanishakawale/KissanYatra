import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { AppTheme } from '../theme';
import { jobService } from '../services/api';

export const PostJobModal = ({ visible, onClose, user, onPosted }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [payPerDay, setPayPerDay] = useState('');
  const [location, setLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('Validation Error', 'Please enter job title');
      return;
    }
    if (!location.trim()) {
      Alert.alert('Validation Error', 'Please enter work location');
      return;
    }
    const pay = parseFloat(payPerDay) || 0;

    setSubmitting(true);
    try {
      await jobService.postJob({
        farmer: user,
        title: title.trim(),
        description: description.trim(),
        payPerDay: pay,
        location: location.trim(),
      });

      Alert.alert('Success', 'Job posted successfully');
      setTitle('');
      setDescription('');
      setPayPerDay('');
      setLocation('');
      onPosted?.();
      onClose();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to post job');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>Post a Farm Job</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <MaterialIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.label}>Job Title</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Cotton Harvesting Laborer Needed"
              placeholderTextColor="#9E9E9E"
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Describe tasks, required working hours, duration..."
              placeholderTextColor="#9E9E9E"
              multiline
              numberOfLines={3}
              value={description}
              onChangeText={setDescription}
            />

            <Text style={styles.label}>Pay Per Day (₹)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 600"
              placeholderTextColor="#9E9E9E"
              keyboardType="numeric"
              value={payPerDay}
              onChangeText={setPayPerDay}
            />

            <Text style={styles.label}>Location</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Baramati, Pune District"
              placeholderTextColor="#9E9E9E"
              value={location}
              onChangeText={setLocation}
            />

            <TouchableOpacity
              style={[styles.postBtn, submitting && styles.disabledBtn]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <MaterialIcons name="work" size={20} color="#FFFFFF" />
                  <Text style={styles.postBtnText}>Post Job</Text>
                </>
              )}
            </TouchableOpacity>
            <View style={{ height: 24 }} />
          </ScrollView>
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
    maxHeight: '90%',
    padding: 20,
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
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: AppTheme.colors.textDark,
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F8FAF7',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: AppTheme.colors.textDark,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  postBtn: {
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 20,
    gap: 8,
    ...AppTheme.shadows.button,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  postBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
