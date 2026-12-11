import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons } from '@expo/vector-icons';
import { AppTheme } from '../theme';
import { diseaseDetectionService } from '../services/api';

export const DiseaseDetectionScreen = () => {
  const [heatmap, setHeatmap] = useState(null);
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(false);
  const [crop, setCrop] = useState(null);
  const [disease, setDisease] = useState(null);
  const [confidence, setConfidence] = useState(null);
  const [error, setError] = useState(null);

  const pickImage = async () => {
    try {
      const permissionResult =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert(
          'Permission Required',
          'Gallery access is required to choose plant leaf photos.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageUri(result.assets[0].uri);
        setCrop(null);
        setDisease(null);
        setConfidence(null);
        setHeatmap(null);
        setError(null);
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to pick image: ' + err.message);
    }
  };

  const takePhoto = async () => {
    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert(
          'Permission Required',
          'Camera access is required to take plant leaf photos.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageUri(result.assets[0].uri);
        setCrop(null);
        setDisease(null);
        setConfidence(null);
        setHeatmap(null);
        setError(null);
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to capture photo: ' + err.message);
    }
  };

  const predictDisease = async () => {
    if (!imageUri) {
      setError('Please select an image first.');
      return;
    }

    setLoading(true);
    setError(null);
    setCrop(null);
    setDisease(null);
    setConfidence(null);
    setHeatmap(null);

    try {
      const result = await diseaseDetectionService.predictDisease(imageUri);
      setHeatmap(result.heatmap);
      setCrop(result.crop);
      setDisease(result.disease);
      setConfidence(result.confidence);
    } catch (err) {
      setError(
        'Could not connect to the disease detection server.\n\n' + err.message
      );
    } finally {
      setLoading(false);
    }
  };

  const formatDisease = (diseaseStr) => {
    if (!diseaseStr) return '';
    return diseaseStr.replace(/___/g, ' - ').replace(/_/g, ' ');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerIconContainer}>
        <MaterialIcons name="local-florist" size={70} color={AppTheme.colors.primary} />
      </View>

      <Text style={styles.title}>Detect Crop Disease</Text>
      <Text style={styles.subtitle}>
        Upload a clear leaf photo. Includes cotton, rice and sugarcane. Unsupported crops can be misclassified; confirm results before treatment.
      </Text>

      {/* AI Model Spec Badge */}
      <View style={styles.aiModelBadge}>
        <MaterialIcons name="psychology" size={16} color="#2E7D32" />
        <Text style={styles.aiModelBadgeText}>
          MobileNetV2 CNN • 52 Classes • 17 Crops
        </Text>
      </View>

      <View style={styles.imageBox}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.imagePreview} />
        ) : (
          <View style={styles.emptyImageBox}>
            <MaterialIcons name="image" size={70} color="#BDBDBD" />
            <Text style={styles.emptyImageText}>No image selected</Text>
          </View>
        )}
      </View>

      <View style={styles.pickerRow}>
        <TouchableOpacity
          style={styles.pickerBtn}
          onPress={pickImage}
          disabled={loading}
        >
          <MaterialIcons name="photo-library" size={20} color={AppTheme.colors.primary} />
          <Text style={styles.pickerBtnText}>Gallery</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.pickerBtn}
          onPress={takePhoto}
          disabled={loading}
        >
          <MaterialIcons name="camera-alt" size={20} color={AppTheme.colors.primary} />
          <Text style={styles.pickerBtnText}>Camera</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[
          styles.analyzeBtn,
          (!imageUri || loading) && styles.disabledBtn,
        ]}
        onPress={predictDisease}
        disabled={!imageUri || loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" size="small" />
        ) : (
          <>
            <MaterialIcons name="search" size={20} color="#FFFFFF" />
            <Text style={styles.analyzeBtnText}>
              {loading ? 'Analyzing...' : 'Detect Disease'}
            </Text>
          </>
        )}
      </TouchableOpacity>

      {error && (
        <View style={styles.errorBox}>
          <MaterialIcons name="error-outline" size={24} color="#D32F2F" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {disease && (
        <View style={styles.resultBox}>
          <Text style={styles.resultHeading}>DISEASE PREDICTION</Text>
          

          {crop ? (
            <View style={styles.resultRow}>
              <Text style={styles.resultLabel}>Crop:</Text>
              <Text style={styles.resultValue}>{crop}</Text>
            </View>
          ) : null}

          <View style={styles.resultRow}>
            <Text style={styles.resultLabel}>Disease:</Text>
            <Text style={styles.resultValue}>{formatDisease(disease)}</Text>
          </View>

          {confidence !== null && (
            <View style={styles.confidenceSection}>
              <View style={styles.resultRow}>
                <Text style={styles.resultLabel}>Model score</Text>
                <Text style={[styles.resultValue, styles.confidenceValue]}>
                  {Number(confidence).toFixed(1)}%
                </Text>
              </View>
              <View style={styles.progressBarBg}>
                <View
                  style={[
                    styles.progressBarFill,
                    { width: `${Math.min(100, Math.max(0, Number(confidence)))}%` },
                  ]}
                />
              </View>
              <View style={styles.modelTagRow}>
                <MaterialIcons name="verified" size={13} color="#2E7D32" />
                <Text style={styles.modelTagText}>
                  The score shows how strongly the model favored this label. Field accuracy can differ.
                </Text>
              </View>
            </View>
          )}
          <View style={styles.explainCard}>
            <Text style={styles.explainHeading}>Why did the AI make this prediction?</Text>
            <Text style={styles.explainText}>Grad-CAM • Explainable AI</Text>
            {heatmap ? (
              <>
                <View style={styles.compareRow}>
                  <View style={styles.compareItem}>
                    <Image source={{ uri: imageUri }} style={styles.compareImage} resizeMode="stretch" />
                    <Text style={styles.compareLabel}>Original leaf</Text>
                  </View>
                  <View style={styles.compareItem}>
                    <Image source={{ uri: heatmap }} style={styles.compareImage} resizeMode="stretch" />
                    <Text style={styles.compareLabel}>Grad-CAM overlay</Text>
                  </View>
                </View>
                <View style={styles.legendRow}><View style={styles.legendDot} /><Text style={styles.explainText}>Warmer regions contributed more to this prediction.</Text></View>
                <Text style={styles.explainText}>The model can use the background as well as the leaf. Use the overlay to review its prediction.</Text>
              </>
            ) : <Text style={styles.explainText}>A reliable attention map could not be generated for this image. The prediction is still shown above.</Text>}
          </View>
          <View style={styles.explainCard}>
            <Text style={styles.explainHeading}>Field follow-up</Text>
            <Text style={styles.explainText}>
              {/___healthy(?:_leaf)?$/i.test(disease)
                ? 'Keep checking the crop. If symptoms persist, take clear photos of several plants and ask a local extension officer to assess them.'
                : 'Check nearby plants and photograph both sides of affected leaves. Ask a local agricultural extension officer to confirm the cause and discuss integrated pest management before applying a treatment.'}
            </Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  explainCard: { marginTop: 18, padding: 14, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#C8E6C9', gap: 8 },
  explainHeading: { fontSize: 16, fontWeight: '700', color: '#1B5E20' },
  explainText: { fontSize: 12, color: '#546E5A', flexShrink: 1 },
  compareRow: { flexDirection: 'row', gap: 10, marginVertical: 6 },
  compareItem: { flex: 1, minWidth: 0 },
  compareImage: { width: '100%', aspectRatio: 1, borderRadius: 8, backgroundColor: '#E8F5E9' },
  compareLabel: { textAlign: 'center', fontSize: 12, fontWeight: '600', marginTop: 6, color: '#1B5E20' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 12, height: 12, backgroundColor: '#F44336', borderRadius: 6 },
  container: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  content: {
    padding: 20,
    paddingBottom: 90,
  },
  headerIconContainer: {
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: AppTheme.colors.textDark,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#757575',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
    paddingHorizontal: 10,
  },
  imageBox: {
    height: 280,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#A5D6A7',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  imagePreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  emptyImageBox: {
    alignItems: 'center',
  },
  emptyImageText: {
    color: '#9E9E9E',
    fontSize: 16,
    marginTop: 8,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  pickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: AppTheme.colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  pickerBtnText: {
    color: AppTheme.colors.primary,
    fontWeight: '700',
    fontSize: 15,
  },
  analyzeBtn: {
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    gap: 8,
    ...AppTheme.shadows.button,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  analyzeBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  errorBox: {
    flexDirection: 'row',
    backgroundColor: '#FFEBEE',
    borderWidth: 1,
    borderColor: '#FFCDD2',
    borderRadius: 12,
    padding: 14,
    marginTop: 18,
    gap: 10,
    alignItems: 'center',
  },
  errorText: {
    color: '#C62828',
    fontSize: 13,
    flex: 1,
  },
  resultBox: {
    backgroundColor: '#E8F5E9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#C8E6C9',
    padding: 20,
    marginTop: 18,
  },
  resultHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: AppTheme.colors.primaryDark,
    marginBottom: 14,
  },
  resultRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  resultLabel: {
    width: 100,
    fontSize: 15,
    fontWeight: '700',
    color: AppTheme.colors.textDark,
  },
  resultValue: {
    flex: 1,
    fontSize: 15,
    color: AppTheme.colors.textDark,
  },
  confidenceValue: {
    fontWeight: '700',
    color: AppTheme.colors.primary,
  },
  aiModelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  aiModelBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2E7D32',
  },
  confidenceSection: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 4,
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#2E7D32',
    borderRadius: 4,
  },
  modelTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  modelTagText: {
    fontSize: 11,
    color: '#558B2F',
    fontWeight: '600',
  },
});
