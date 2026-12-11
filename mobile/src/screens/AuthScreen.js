import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useAppState } from '../context/AppContext';
import { AppTheme } from '../theme';
import { MaterialIcons } from '@expo/vector-icons';

export const AuthScreen = () => {
  const { login, register, continueAsGuest, isLoading, error, clearError } = useAppState();

  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async () => {
    if (!email || !email.includes('@')) {
      Alert.alert('Validation Error', 'Please enter a valid email address');
      return;
    }
    if (!password || password.length < 6) {
      Alert.alert('Validation Error', 'Password must be at least 6 characters');
      return;
    }
    if (isRegister) {
      if (!name.trim()) {
        Alert.alert('Validation Error', 'Please enter your full name');
        return;
      }
      if (!phone.trim()) {
        Alert.alert('Validation Error', 'Please enter your phone number');
        return;
      }
      const success = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
      });
      if (success) {
        Alert.alert('Success', 'Account created successfully!');
      }
    } else {
      await login(email.trim(), password);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.title}>KisanYantra</Text>
          <Text style={styles.subtitle}>
            {isRegister ? 'Create account' : 'Welcome back'}
          </Text>

          {isRegister && (
            <>
              <Text style={styles.label}>Full Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Full Name"
                placeholderTextColor="#9E9E9E"
                value={name}
                onChangeText={setName}
              />

              <Text style={styles.label}>Phone</Text>
              <TextInput
                style={styles.input}
                placeholder="Phone (+91...)"
                placeholderTextColor="#9E9E9E"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </>
          )}

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="Email address"
            placeholderTextColor="#9E9E9E"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Password (min 6 characters)"
            placeholderTextColor="#9E9E9E"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity
            style={[styles.primaryButton, isLoading && styles.disabledButton]}
            onPress={handleSubmit}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {isRegister ? 'Register' : 'Login'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.toggleButton}
            onPress={() => {
              setIsRegister(!isRegister);
              clearError();
            }}
          >
            <Text style={styles.toggleButtonText}>
              {isRegister
                ? 'Already have an account? Login'
                : 'No account? Register'}
            </Text>
          </TouchableOpacity>

          <View style={styles.dividerContainer}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={styles.guestButton}
            onPress={continueAsGuest}
          >
            <MaterialIcons name="rocket-launch" size={20} color={AppTheme.colors.primary} />
            <Text style={styles.guestButtonText}>Enter Directly (Demo Mode)</Text>
          </TouchableOpacity>

          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppTheme.colors.primary,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    ...AppTheme.shadows.card,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: AppTheme.colors.textDark,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: AppTheme.colors.textDark,
    marginBottom: 6,
    marginTop: 6,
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
    marginBottom: 8,
  },
  primaryButton: {
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 14,
    ...AppTheme.shadows.button,
  },
  disabledButton: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  toggleButton: {
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  toggleButtonText: {
    color: AppTheme.colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E0E0E0',
  },
  dividerText: {
    paddingHorizontal: 10,
    color: '#9E9E9E',
    fontSize: 12,
    fontWeight: '600',
  },
  guestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: AppTheme.colors.primary,
    borderRadius: 12,
    paddingVertical: 13,
    backgroundColor: '#FFFFFF',
  },
  guestButtonText: {
    color: AppTheme.colors.primary,
    fontSize: 15,
    fontWeight: '700',
    marginLeft: 8,
  },
  errorContainer: {
    backgroundColor: AppTheme.colors.errorBg,
    borderRadius: 8,
    padding: 10,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#FFCDD2',
  },
  errorText: {
    color: AppTheme.colors.error,
    fontSize: 13,
    textAlign: 'center',
  },
});
