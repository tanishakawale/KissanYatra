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
  Image,
  Platform,
} from 'react-native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons } from '@expo/vector-icons';
import { AppTheme } from '../theme';
import { AppConstants } from '../constants';
import EquipmentMap from './EquipmentMap';
import { listingService } from '../services/api';

export const AddListingModal = ({ visible, onClose, user, onCreated }) => {
  const [name, setName] = useState('');
  const [type, setType] = useState(AppConstants.equipmentTypes[0]);
  const [price, setPrice] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [coords, setCoords] = useState(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [draftAddress, setDraftAddress] = useState('');
  const [draftCoords, setDraftCoords] = useState(null);
  const [gpsDraft,setGpsDraft] = useState(false);
  const [placeResults,setPlaceResults] = useState([]);
  const [searching,setSearching] = useState(false);
  const [searchMessage,setSearchMessage] = useState('');
  const key = process.env.EXPO_PUBLIC_GEOAPIFY_KEY;
  const openPicker = () => {
    setDraftAddress(address); setDraftCoords(coords); setGpsDraft(false);
    setPlaceResults([]); setSearchMessage(''); setMapOpen(true);
  };
  const confirmPicker = () => {
    if (!draftAddress.trim() || !draftCoords) {
      setSearchMessage('Search your address and choose the matching result first.'); return;
    }
    setAddress(draftAddress.trim()); setCoords(draftCoords); setMessage(''); setMapOpen(false);
  };
  const searchPlace = async () => {
    const q = draftAddress.trim();
    if (!key) { setSearchMessage('Address search key is not configured.'); return; }
    if (q.length < 3) { setSearchMessage('Enter an address, village or PIN code.'); return; }
    setSearching(true); setPlaceResults([]); setDraftCoords(null); setGpsDraft(false); setSearchMessage('');
    const controller = new AbortController(); const timer = setTimeout(()=>controller.abort(),15000);
    try {
      const res = await fetch('https://api.geoapify.com/v1/geocode/search?text='+encodeURIComponent(q+', Maharashtra, India')+'&filter=countrycode:in&format=json&limit=8&apiKey='+encodeURIComponent(key),{signal:controller.signal});
      if (!res.ok) throw new Error('Address search failed ('+res.status+').');
      const data = await res.json();
      const results = (data.results || []).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&/maharashtra/i.test(x.state||''));
      setPlaceResults(results);
      if (!results.length) setSearchMessage('No matching address. Try adding the district or PIN code, or use GPS if you are at the equipment.');
      else setSearchMessage('Choose the matching address below. The map will move automatically.');
    } catch(e) { setSearchMessage(e.message || 'Address search unavailable.'); }
    finally { clearTimeout(timer); setSearching(false); }
  };
  const focusPlace = item => {
    setDraftCoords({latitude:item.lat,longitude:item.lon});
    setDraftAddress(item.formatted || draftAddress);
    setPlaceResults([]);
    setSearchMessage(['building','amenity'].includes(item.result_type) ? 'Address located. Confirm if correct.' : 'Approximate match: '+(item.result_type || 'locality')+'. Confirm only if suitable, or refine the address.');
  };
  const [photo, setPhoto] = useState(null);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState('');
  const captureLocation = async () => {
    setLocating(true); setMessage('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') throw new Error('Location permission denied.');
      const result = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const point = {latitude:result.coords.latitude, longitude:result.coords.longitude};
      let label = '';
      if (key) {
        try {
          const res = await fetch('https://api.geoapify.com/v1/geocode/reverse?lat='+point.latitude+'&lon='+point.longitude+'&format=json&apiKey='+encodeURIComponent(key));
          if (res.ok) label = (await res.json()).results?.[0]?.formatted || '';
        } catch (_) {}
      }
      setDraftCoords(point); setGpsDraft(true); setDraftAddress(label); setPlaceResults([]);
      setSearchMessage(label ? 'GPS location found. Confirm your equipment address.' : 'GPS location found. Type the address to display to renters.'); setMapOpen(true);
    } catch (e) { setMessage(e.message || 'Unable to get location.'); }
    finally { setLocating(false); }
  };
  const choosePhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.65, base64: true });
      if (!result.canceled && result.assets?.[0]) setPhoto(result.assets[0]);
    } catch (e) { setMessage(e.message || 'Unable to select photo.'); }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Please enter equipment name');
      return;
    }
    const numPrice = parseFloat(price);
    if (isNaN(numPrice) || numPrice <= 0) {
      Alert.alert('Validation Error', 'Please enter a valid price per day');
      return;
    }
    if (!address.trim()) {
      Alert.alert('Validation Error', 'Please enter village or address');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Validation Error', 'Please enter a description');
      return;
    }

    if (!coords || !photo?.base64) { setMessage('Capture location and select an equipment photograph first.'); return; }
    setMessage('');
    setSaving(true);
    try {
      await listingService.createListing({
        user,
        name: name.trim(),
        type,
        description: description.trim(),
        address: address.trim(),
        pricePerDay: numPrice, coords, photo,
      });

      Alert.alert('Success', 'Listing created successfully');
      setName('');
      setPrice('');
      setAddress('');
      setDescription(''); setCoords(null); setPhoto(null); setMapOpen(false); setDraftAddress(''); setDraftCoords(null); setPlaceResults([]); setSearchMessage('');
      onCreated?.();
      onClose();
    } catch (err) {
      setMessage(err.message || 'Failed to create listing');
    } finally {
      setSaving(false);
    }
  };

  if (mapOpen) return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={() => setMapOpen(false)}>
      <View style={styles.overlay}>
        <View style={[styles.container, {height:'90%'}]}>
          <View style={styles.header}>
            <Text style={styles.title}>Equipment location</Text>
            <TouchableOpacity onPress={() => setMapOpen(false)}><MaterialIcons name="close" size={24} color="#666" /></TouchableOpacity>
          </View>
          <ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            <Text style={styles.label}>Equipment address</Text>
            <TextInput style={styles.input} placeholder="Street, village, district, PIN code" value={draftAddress} editable={!searching} onChangeText={v=>{setDraftAddress(v);setPlaceResults([]); if(draftCoords && !gpsDraft) setDraftCoords(null);}} onSubmitEditing={searchPlace}/>
            <TouchableOpacity style={[styles.saveBtn,{marginTop:8}]} disabled={searching} onPress={searchPlace}><Text style={styles.saveBtnText}>{searching?'Searching…':'Find address on map'}</Text></TouchableOpacity>
            {!!searchMessage && <Text style={{marginVertical:8,color:'#555'}}>{searchMessage}</Text>}
            {placeResults.map((item,i)=><TouchableOpacity key={String(item.place_id || i)} style={[styles.input,{marginTop:4}]} onPress={()=>focusPlace(item)}><Text>{item.formatted}</Text><Text style={{fontSize:12,color:'#666'}}>{item.result_type || 'Address match'}</Text></TouchableOpacity>)}
            <Text style={{fontSize:12,color:'#666',marginVertical:8}}>Address search: Geoapify / OpenStreetMap. Select the correct result; rural addresses may be approximate.</Text>
            <EquipmentMap points={draftCoords?[{...draftCoords,label:draftAddress}]:[]}/>
            <Text style={{marginVertical:8,color:'#166534'}}>{draftCoords ? 'Location selected' : 'Search for your address to place the marker automatically'}</Text>
          </ScrollView>
          <TouchableOpacity style={[styles.saveBtn,{marginTop:10}]} onPress={confirmPicker}><Text style={styles.saveBtnText}>Confirm location</Text></TouchableOpacity>
          <TouchableOpacity style={{padding:10,alignItems:'center'}} onPress={()=>setMapOpen(false)}><Text>Cancel</Text></TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>Add Equipment Listing</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <MaterialIcons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.formContent} showsVerticalScrollIndicator={true} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>Equipment Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Mahindra 575 DI Tractor"
              placeholderTextColor="#9E9E9E"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>Equipment Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {AppConstants.equipmentTypes.map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.typeChip, type === t && styles.activeTypeChip]}
                  onPress={() => setType(t)}
                >
                  <Text style={[styles.typeChipText, type === t && styles.activeTypeChipText]}>
                    {t}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Price Per Day (₹)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 1500"
              placeholderTextColor="#9E9E9E"
              keyboardType="numeric"
              value={price}
              onChangeText={setPrice}
            />

            <Text style={styles.label}>Equipment location (shared with renters)</Text>
            <TouchableOpacity style={styles.input} disabled={locating || saving} onPress={captureLocation}><Text>{locating ? 'Getting location...' : 'Use my current location'}</Text></TouchableOpacity>
            <TouchableOpacity style={[styles.input,{marginTop:6}]} onPress={openPicker} disabled={saving || locating}><Text>{coords ? 'Change equipment address' : 'Search equipment address'}</Text></TouchableOpacity>
            <Text style={{marginTop:6,color:'#166534'}}>{coords ? address : 'No equipment location selected'}</Text>
            <Text style={styles.label}>Equipment photograph</Text>
            <TouchableOpacity style={styles.input} disabled={saving} onPress={choosePhoto}><Text>{photo ? 'Change photo' : 'Choose equipment photo'}</Text></TouchableOpacity>
            {photo && <Image source={{ uri: photo.uri }} style={{ width: '100%', height: 150, borderRadius: 10, marginTop: 8 }} resizeMode="contain" />}
            {!!message && <Text style={{ color: '#B91C1C', marginTop: 8 }}>{message}</Text>}
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Describe capacity, fuel type, attachments included..."
              placeholderTextColor="#9E9E9E"
              multiline
              numberOfLines={4}
              value={description}
              onChangeText={setDescription}
            />

            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.disabledBtn]}
              onPress={handleSave}
              disabled={saving || locating}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <MaterialIcons name="check-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>Create Listing</Text>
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
    justifyContent: Platform.OS === 'web' ? 'center' : 'flex-end',
    alignItems: 'center',
  },
  container: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    width: '100%', maxWidth: 460, maxHeight: '90%',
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
  formContent: {
    flexShrink: 1, paddingBottom: 20,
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
    height: 90,
    textAlignVertical: 'top',
  },
  chipRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  typeChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F0F4EF',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E0E7DE',
  },
  activeTypeChip: {
    backgroundColor: AppTheme.colors.primary,
    borderColor: AppTheme.colors.primary,
  },
  typeChipText: {
    fontSize: 13,
    color: AppTheme.colors.textDark,
    fontWeight: '600',
  },
  activeTypeChipText: {
    color: '#FFFFFF',
  },
  saveBtn: {
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 20,
    gap: 8,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
