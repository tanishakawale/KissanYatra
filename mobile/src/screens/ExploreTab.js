import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  Platform,
  Linking,
  Modal,
  TextInput,
  ScrollView,
} from 'react-native';
import * as Location from 'expo-location';
import { MaterialIcons } from '@expo/vector-icons';
import { AppTheme } from '../theme';
import { listingService } from '../services/api';
import { supabase } from '../services/supabase';
import EquipmentMap from '../components/EquipmentMap';
import { BookEquipmentModal } from '../components/BookEquipmentModal';

const validLocation = item => item?.location_confirmed === true && item.latitude != null && item.longitude != null && Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude)) && Math.abs(Number(item.latitude)) <= 90 && Math.abs(Number(item.longitude)) <= 180;
const distanceKm = (a, b) => {
  const rad = x => x * Math.PI / 180;
  const dLat = rad(Number(b.latitude) - a.latitude), dLon = rad(Number(b.longitude) - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(Number(b.latitude))) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
};

export const ExploreTab = ({ user }) => {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selectedListing, setSelectedListing] = useState(null);
  const [bookingModalVisible, setBookingModalVisible] = useState(false);

  const [position, setPosition] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [mapItem, setMapItem] = useState(null);
  const [mapVisible,setMapVisible] = useState(false);
  const [radius, setRadius] = useState(0);
  const [category, setCategory] = useState('All');
  const [myListings, setMyListings] = useState(false);
  const [edit, setEdit] = useState(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');
  const categories = ['All', ...new Set(listings.filter(x=>x.is_active!==false).map(x=>x.type).filter(Boolean))];
  const openEdit = item => { setEdit({...item, name:item.name || '',description:item.description || '', price: String(item.price_per_day ?? '')}); setEditError(''); };
  const saveEdit = async (activeOnly = null) => {
    if (!edit || editBusy || user?.id !== edit.owner_id) return;
    setEditError('');
    const price = Number(edit.price);
    if (activeOnly === null && (!edit.name.trim() || !edit.description.trim() || !Number.isFinite(price) || price <= 0)) {
      setEditError('Enter a name, description and valid daily price.'); return;
    }
    setEditBusy(true);
    try {
      const changes = activeOnly === null ? {name:edit.name.trim(),description:edit.description.trim(),price_per_day:price} : {is_active:activeOnly};
      const {data,error} = await supabase.from('listings').update(changes).eq('id',edit.id).eq('owner_id',user.id).select('id').maybeSingle();
      if(error) throw error;
      if(!data) throw new Error('No listing updated. Check owner permissions.');
      setEdit(null); await loadListings();
    } catch(e) {setEditError(e.message || 'Unable to update listing.');}
    finally {setEditBusy(false);}
  };
  const listRef = useRef(null);
  const targetRef = useRef(null);
  const retries = useRef(0);
  const highlightTimer = useRef(null);
  const retryTimer = useRef(null);
  const [highlighted, setHighlighted] = useState(null);
  const [navigationId, setNavigationId] = useState(null);
  useEffect(() => () => {clearTimeout(highlightTimer.current);clearTimeout(retryTimer.current);}, []);
  const locate = async () => {
    if(locating) return;
    setLocating(true); setLocationError('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') throw new Error('Location permission denied.');
      const result = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setPosition(result.coords);
    } catch (e) { setLocationError(e.message || 'Location unavailable.'); }
    finally { setLocating(false); }
  };
  const visibleListings = listings.filter(x => myListings ? x.owner_id === user?.id : x.is_active !== false).filter(x => myListings || category === 'All' || x.type === category).map(x => ({ ...x, distance: position && validLocation(x) ? distanceKm(position, x) : null })).filter(x => myListings || !radius || !position || (x.distance !== null && x.distance <= radius)).sort((a,b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
  const showMap = item => {
    setMapItem(item); setMapVisible(true);
    if (!position && !locating) locate();
  };
  const selectMarker = id => {
    id = String(id);
    if (!listings.some(x => String(x.id) === id)) return;
    if (!visibleListings.some(x => String(x.id) === id)) {
      setRadius(0); setCategory('All'); setMyListings(false);
    }
    clearTimeout(highlightTimer.current);
    clearTimeout(retryTimer.current);
    setHighlighted(id); setNavigationId(id); setMapVisible(false);
  };
  const navigationIndex = visibleListings.findIndex(x => String(x.id) === navigationId);
  useEffect(() => {
    if (!navigationId || mapVisible || navigationIndex < 0) return;
    let cancelled = false;
    let attempts = 0;
    retries.current = 0; targetRef.current = navigationIndex;
    const go = () => {
      if (cancelled) return;
      if (Platform.OS === 'web') {
        const card = document.getElementById('equipment-listing-' + navigationId);
        if (card) { card.scrollIntoView({behavior:'smooth',block:'start'}); return; }
      }
      listRef.current?.scrollToIndex({index:navigationIndex,animated:true,viewPosition:0.1});
      if (Platform.OS === 'web' && ++attempts < 5) retryTimer.current = setTimeout(go, 350);
    };
    retryTimer.current = setTimeout(go, 400);
    highlightTimer.current = setTimeout(() => {setHighlighted(null);setNavigationId(null);}, 5000);
    return () => {cancelled=true;clearTimeout(retryTimer.current);clearTimeout(highlightTimer.current);};
  }, [navigationId, navigationIndex, mapVisible]);
  const openMap = item => {
    if (!validLocation(item)) return;
    showMap(item);
  };
  const loadListings = async () => {
    try {
      const data = await listingService.fetchListings();
      setListings(data);
      setLoadError(false);
    } catch (err) {
      setLoadError(true);
      console.warn('Load listings error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const unsubscribe = listingService.subscribeListings((data) => {
      setListings(data);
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
    loadListings();
  };

  const handleBookNow = (listing) => {
    setSelectedListing(listing);
    setBookingModalVisible(true);
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={AppTheme.colors.primary} />
        <Text style={styles.loadingText}>Loading equipment listings...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        ref={listRef}
        onScrollToIndexFailed={({index,averageItemLength})=>{
          if(retries.current++ >= 4) return;
          listRef.current?.scrollToOffset({offset:Math.max(0,index*averageItemLength),animated:false});
          clearTimeout(retryTimer.current);
          retryTimer.current=setTimeout(()=>{if(targetRef.current===index)listRef.current?.scrollToIndex({index,animated:true,viewPosition:0.1});},350);
        }}
        data={visibleListings}
        initialNumToRender={Platform.OS === 'web' ? Math.max(10, visibleListings.length) : 10}
        extraData={highlighted}
        ListHeaderComponent={<View style={{ marginBottom: 12 }}>
          <TouchableOpacity style={styles.bookButton} onPress={locate} disabled={locating}><Text style={styles.bookButtonText}>{locating ? 'Finding location...' : position ? 'Refresh my location' : 'Find equipment near me'}</Text></TouchableOpacity>
          {!!locationError && <Text style={{ color: '#B91C1C' }}>{locationError}</Text>}
          {position && <View style={styles.chipRow}>{[0, 10, 25, 50, 100].map(k => <TouchableOpacity key={k} style={[styles.chip, radius === k && styles.priceChip]} onPress={() => setRadius(k)}><Text>{k ? `${k} km` : 'All'}</Text></TouchableOpacity>)}</View>}
          <TouchableOpacity style={[styles.bookButton,{marginTop:8}]} onPress={()=>showMap(null)}><Text style={styles.bookButtonText}>View all matching equipment on map</Text></TouchableOpacity>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginTop:8}}>{categories.map(c=><TouchableOpacity key={c} style={[styles.chip,{marginRight:6},category===c&&!myListings&&styles.priceChip]} onPress={()=>{setCategory(c);setMyListings(false);}}><Text>{c}</Text></TouchableOpacity>)}</ScrollView>
          {user?.id && user.id !== 'demo-farmer-id' && <TouchableOpacity style={[styles.chip,{alignSelf:'flex-start',marginTop:8},myListings&&styles.priceChip]} onPress={()=>setMyListings(v=>!v)}><Text>{myListings?'Showing my listings (tap to show marketplace)':'Manage my listings'}</Text></TouchableOpacity>}
          <Text style={{marginTop:8,color:'#616161'}}>{visibleListings.length} matching listings{position && radius ? ` within ${radius} km` : ''}</Text>
        </View>}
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
            <MaterialIcons name="agriculture" size={64} color="#BDBDBD" />
            <Text style={styles.emptyTitle}>{loadError ? 'Equipment listings unavailable' : 'No matching listings.'}</Text>
            <Text style={styles.emptySubtitle}>
              {loadError ? 'Check your connection and pull down to retry.' :
                'Use Add Listing to post equipment.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isOwner = user?.id === item.owner_id;
          return (
            <View nativeID={'equipment-listing-'+String(item.id)} style={[styles.card, highlighted===String(item.id) && {borderWidth:3,borderColor:AppTheme.colors.primary}]}>
              {item.photoUrl && <Image source={{ uri: item.photoUrl }} style={{ width: '100%', height: 170, borderRadius: 12, marginBottom: 10 }} resizeMode="cover" />}
              <Text style={styles.equipmentName}>{item.name}</Text>{item.is_active===false && <Text style={{color:"#795B20"}}>Delisted — not shown in marketplace</Text>}
              <Text style={{ color: item.verification_status === 'Verified' ? '#267A35' : '#795B20', marginTop: 5 }}>Photo review: {['Verified','Rejected'].includes(item.verification_status) ? item.verification_status : 'Pending'}</Text>
              <Text style={styles.metaText}>{item.distance != null ? `${item.distance.toFixed(1)} km away (straight-line)` : validLocation(item) ? 'Enable location to calculate distance' : 'Equipment location not confirmed'}</Text>
              {validLocation(item) && <TouchableOpacity onPress={() => openMap(item)}><Text style={{ color: AppTheme.colors.primary, marginTop: 7 }}>View equipment on map</Text></TouchableOpacity>}
              {user?.id && user.id !== 'demo-farmer-id' && <View><Text style={styles.metaText}>Phone: {item.owner_phone || 'Not provided'}</Text><Text style={styles.metaText}>Email: {item.owner_email || 'Not provided'}</Text></View>}

              <View style={styles.chipRow}>
                <View style={styles.chip}>
                  <Text style={styles.chipText}>{item.type || 'Equipment'}</Text>
                </View>
                <View style={[styles.chip, styles.priceChip]}>
                  <Text style={[styles.chipText, styles.priceChipText]}>
                    Rs {Number(item.price_per_day || 0).toFixed(0)}/day
                  </Text>
                </View>
              </View>

              <Text style={styles.description}>{item.description}</Text>

              <View style={styles.metaRow}>
                <MaterialIcons name="person" size={16} color="#757575" />
                <Text style={styles.metaText}>Owner: {item.owner_name}</Text>
              </View>

              <View style={styles.metaRow}>
                <MaterialIcons name="location-on" size={16} color="#757575" />
                <Text style={styles.metaText}>Address: {item.address}</Text>
              </View>

              <View style={styles.actionRow}>
                {isOwner ? <TouchableOpacity style={styles.bookButton} onPress={()=>openEdit(item)}><Text style={styles.bookButtonText}>Manage listing</Text></TouchableOpacity> : <TouchableOpacity
                  style={[
                    styles.bookButton,
                    isOwner && styles.disabledButton,
                  ]}
                  onPress={() => !isOwner && handleBookNow(item)}
                  disabled={isOwner}
                >
                  <MaterialIcons
                    name={isOwner ? 'check' : 'shopping-cart-checkout'}
                    size={18}
                    color="#FFFFFF"
                  />
                  <Text style={styles.bookButtonText}>
                    {isOwner ? 'Your Listing' : 'Book Now'}
                  </Text>
                </TouchableOpacity>}
              </View>
            </View>
          );
        }}
      />

      <Modal visible={mapVisible} transparent animationType="fade" onRequestClose={()=>setMapVisible(false)}>
        <View style={{flex:1,backgroundColor:'rgba(0,0,0,0.5)',justifyContent:'center',alignItems:'center',padding:16}}>
          <View style={{width:'100%',maxWidth:460,backgroundColor:'#fff',borderRadius:16,padding:16}}>
            <Text style={styles.equipmentName}>{mapItem ? mapItem.name : 'Nearby equipment map'}</Text>
            <Text style={{marginVertical:8}}>Green: tap to open listing · Blue: your location</Text>
            {!position && <Text style={{marginBottom:8,color:'#795B20'}}>{locating?'Finding your location…':locationError || 'Your location is unavailable. Allow location access to show the blue marker.'}</Text>}
            {!position && !locating && <TouchableOpacity onPress={locate}><Text style={{color:AppTheme.colors.primary,marginBottom:8}}>Enable my location / retry</Text></TouchableOpacity>}
            {mapVisible && <EquipmentMap onSelect={selectMarker} points={[...(position?[{...position,label:'Your location',renter:true}]:[]),...(mapItem?[mapItem]:visibleListings).filter(x=>x.is_active!==false&&validLocation(x)).map(x=>({...x,label:`${x.name}${x.distance!=null?' — '+x.distance.toFixed(1)+' km':''}`}))]}/>}
            <TouchableOpacity style={[styles.bookButton,{marginTop:12}]} onPress={()=>setMapVisible(false)}><Text style={styles.bookButtonText}>Close map</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal visible={!!edit} transparent animationType="fade" onRequestClose={()=>{if(!editBusy)setEdit(null);}}>
        <View style={{flex:1,backgroundColor:'rgba(0,0,0,0.5)',justifyContent:'center',alignItems:'center',padding:16}}>
          {edit && <View style={{width:'100%',maxWidth:480,maxHeight:'90%',backgroundColor:'#fff',borderRadius:16,padding:18}}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.equipmentName}>Manage equipment</Text>
              <Text style={styles.metaText}>Equipment name</Text>
              <TextInput style={styles.editInput} value={edit.name} onChangeText={name=>setEdit(v=>({...v,name}))} editable={!editBusy}/>
              <Text style={styles.metaText}>Daily rental price (Rs)</Text>
              <TextInput style={styles.editInput} value={edit.price} keyboardType="decimal-pad" onChangeText={price=>setEdit(v=>({...v,price}))} editable={!editBusy}/>
              <Text style={styles.metaText}>Description</Text>
              <TextInput style={[styles.editInput,{minHeight:90}]} multiline value={edit.description} onChangeText={description=>setEdit(v=>({...v,description}))} editable={!editBusy}/>
              <Text style={styles.metaText}>Address and photograph are unchanged. Renaming may require a new photo review.</Text>
              {!!editError && <Text style={{color:'#B91C1C',marginVertical:8}}>{editError}</Text>}
              <TouchableOpacity disabled={editBusy} style={[styles.bookButton,{marginTop:12}]} onPress={()=>saveEdit()}><Text style={styles.bookButtonText}>{editBusy?'Saving…':'Save changes'}</Text></TouchableOpacity>
              <Text style={[styles.metaText,{marginTop:12}]}>Delisting hides equipment from new renters without deleting booking history. Restore it from Manage my listings.</Text>
              <TouchableOpacity disabled={editBusy} style={[styles.bookButton,{marginTop:8,backgroundColor:edit.is_active===false?'#267A35':'#B91C1C'}]} onPress={()=>saveEdit(edit.is_active===false)}><Text style={styles.bookButtonText}>{edit.is_active===false?'Restore listing':'Delist equipment'}</Text></TouchableOpacity>
              <TouchableOpacity disabled={editBusy} onPress={()=>setEdit(null)}><Text style={{textAlign:'center',marginTop:16,color:'#555'}}>Cancel</Text></TouchableOpacity>
            </ScrollView>
          </View>}
        </View>
      </Modal>
      <BookEquipmentModal
        visible={bookingModalVisible}
        onClose={() => setBookingModalVisible(false)}
        listing={selectedListing}
        user={user}
        onBooked={loadListings}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  editInput:{borderWidth:1,borderColor:"#D7E9D4",padding:12,borderRadius:10,marginVertical:8,color:"#222"},
  container: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  listContent: {
    padding: 16,
    paddingBottom: 160,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: AppTheme.colors.background,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    paddingTop: 80,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: AppTheme.colors.textDark,
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#757575',
    textAlign: 'center',
    marginTop: 6,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    ...AppTheme.shadows.card,
  },
  equipmentName: {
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
    backgroundColor: '#EEF6EC',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#D7E9D4',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: AppTheme.colors.primary,
  },
  priceChip: {
    backgroundColor: '#FFF8E1',
    borderColor: '#FFE082',
  },
  priceChipText: {
    color: '#B78103',
  },
  description: {
    fontSize: 14,
    color: '#424242',
    lineHeight: 20,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  metaText: {
    fontSize: 13,
    color: '#616161',
  },
  actionRow: {
    alignItems: 'flex-end',
    marginTop: 12,
  },
  bookButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 6,
    ...AppTheme.shadows.button,
  },
  disabledButton: {
    backgroundColor: '#9E9E9E',
  },
  bookButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});