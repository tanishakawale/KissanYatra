import { supabase, supabaseConfigured } from './supabase';
import { AppConstants } from '../constants';

// ==========================================
// 1. AUTH SERVICE
// ==========================================
export const authService = {
  getCurrentUser() {
    return supabase.auth.getUser();
  },

  onAuthStateChange(callback) {
    return supabase.auth.onAuthStateChange(callback);
  },

  async getProfile(userId) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.warn('Error fetching profile:', error.message);
        return null;
      }
      return data;
    } catch (err) {
      console.warn('Profile fetch exception:', err);
      return null;
    }
  },

  async signIn({ email, password }) {
    if (!supabaseConfigured) throw new Error('Account access is unavailable. You can continue as a guest.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    if (!data.user) return null;
    const profile = await this.getProfile(data.user.id);
    if (profile) return profile;
    const { name, phone } = data.user.user_metadata || {};
    return this.saveNewProfile(data.user, name, phone);
  },

  async signUp({ name, email, password, phone }) {
    if (!supabaseConfigured) throw new Error('Account registration is unavailable.');
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name, phone },
      },
    });

    if (error) throw error;
    if (!data.user) {
      throw new Error('Signup failed. Please check email confirmation settings.');
    }
    if (!data.session) {
      throw new Error('Check your email to confirm your account, then sign in.');
    }

    return this.saveNewProfile(data.user, name, phone);
  },

  async saveNewProfile(user, name, phone) {
    if (!name || !phone) throw new Error('Your account is missing profile details.');
    const { data: profile, error: profileErr } = await supabase
      .from('users')
      .insert({
        id: user.id,
        name,
        email: user.email,
        phone,
      })
      .select()
      .single();

    if (profileErr?.code === '23505') return this.getProfile(user.id);
    if (profileErr) throw new Error('Your account is signed in, but the user profile could not be saved.');
    return profile;
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },
};

// ==========================================
// 2. LISTING SERVICE (EQUIPMENT MARKETPLACE)
// ==========================================
export const listingService = {
  async fetchListings() {
    if (!supabaseConfigured) throw new Error('Marketplace is unavailable.');
    const { data, error } = await supabase
      .from('listings')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return Promise.all((data || []).map(async row => {
      const path = Array.isArray(row.image_urls) ? row.image_urls[0] : null;
      if (!path || !path.startsWith(`${row.owner_id}/`)) return row;
      const { data: signed } = await supabase.storage.from('equipment-images').createSignedUrl(path, 3600);
      return { ...row, photoUrl: signed?.signedUrl || null };
    }));
  },

  subscribeListings(callback, onError) {
    let active = true;
    const load = () => this.fetchListings().then(
      rows => { if (active) callback(rows); },
      error => { if (active) onError(error); },
    );
    load();
    if (!supabaseConfigured) return () => { active = false; };
    const subscription = supabase
      .channel('public:listings')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'listings' },
        load
      )
      .subscribe();

    return () => { active = false; supabase.removeChannel(subscription); };
  },

  async createListing({ user, name, type, description, address, pricePerDay, coords, photo }) {
    if (user.id === 'demo-farmer-id') throw new Error('Sign in to list equipment.');
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth?.user || auth.user.id !== user.id) throw new Error('Please sign in again.');
    if (!Number.isFinite(coords?.latitude) || !Number.isFinite(coords?.longitude)) throw new Error('Capture equipment location first.');
    if (!photo?.base64) throw new Error('Select an equipment photo.');
    // Decode JPEG base64 without another dependency (works on web and native).
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const input = photo.base64.replace(/=+$/, '');
    const bytes = new Uint8Array(Math.floor(input.length * 6 / 8));
    let bits = 0, buffer = 0, offset = 0;
    for (const ch of input) {
      const value = alphabet.indexOf(ch);
      if (value < 0) throw new Error('Invalid image encoding.');
      buffer = (buffer << 6) | value; bits += 6;
      if (bits >= 8) { bits -= 8; bytes[offset++] = (buffer >> bits) & 255; }
    }
    if (bytes.length > 5 * 1024 * 1024) throw new Error('Photo must be under 5 MB.');
    const path = `${auth.user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
    const { error: uploadError } = await supabase.storage.from('equipment-images').upload(path, bytes.buffer, { contentType: 'image/jpeg', upsert: false });
    if (uploadError) throw uploadError;
    const { data, error } = await supabase.from('listings').insert([
      {
        owner_id: user.id,
        owner_name: user.name,
        owner_phone: user.phone,
        owner_rating: 0,
        name,
        type,
        description,
        price_per_day: pricePerDay,
        address,
        latitude: coords.latitude,
        longitude: coords.longitude,
        location_confirmed: true,
        owner_email: auth.user.email || null,
        image_urls: [path],
        is_active: true,
      },
    ]);

    if (error) throw error;
    return data;
  },
};

// ==========================================
// 3. BOOKING SERVICE
// ==========================================
export const bookingService = {
  async fetchSentBookings(userId) {
    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('farmer_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async fetchReceivedBookings(userId) {
    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  subscribeBookings(userId, isReceived, callback, onError) {
    if (!supabaseConfigured || userId === 'demo-farmer-id') {
      onError(new Error('Sign in to view your equipment bookings.'));
      return () => {};
    }
    let active = true;
    const field = isReceived ? 'owner_id' : 'farmer_id';
    const load = () => (isReceived ? this.fetchReceivedBookings(userId) : this.fetchSentBookings(userId)).then(
      rows => { if (active) callback(rows); },
      error => { if (active) onError(error); },
    );
    const channel = supabase.channel('bookings_' + field + '_' + userId)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: field + '=eq.' + userId }, load)
      .subscribe();
    load();
    return () => { active = false; supabase.removeChannel(channel); };
  },

  async createBooking({ farmer, listing, startDate, endDate }) {
    if (farmer.id === 'demo-farmer-id') throw new Error('Sign in to book equipment.');
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = end - start;
    if (!Number.isFinite(diffTime) || diffTime < 0) throw new Error('Choose an end date on or after the start date.');
    const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    const total = listing.price_per_day * days;

    const { data, error } = await supabase.from('bookings').insert([
      {
        listing_id: listing.id,
        listing_name: listing.name,
        listing_type: listing.type,
        listing_image_url: '',
        farmer_id: farmer.id,
        farmer_name: farmer.name,
        farmer_phone: farmer.phone,
        owner_id: listing.owner_id,
        owner_name: listing.owner_name,
        start_date: start.toISOString().split('T')[0],
        end_date: end.toISOString().split('T')[0],
        price_per_day: listing.price_per_day,
        total_price: total,
        status: 'Pending',
      },
    ]);

    if (error) throw error;
    return { data, total, days };
  },

  async updateBookingStatus({ bookingId, status }) {
    const { data, error } = await supabase
      .from('bookings')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', bookingId);

    if (error) throw error;
    return data;
  },
};

// ==========================================
// 4. JOB SERVICE (FARM LABOR MARKETPLACE)
// ==========================================
export const jobService = {
  async fetchJobs() {
    if (!supabaseConfigured) throw new Error('Farm jobs are unavailable.');
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  subscribeJobs(callback, onError) {
    let active = true;
    const load = () => this.fetchJobs().then(
      rows => { if (active) callback(rows); },
      error => { if (active) onError(error); },
    );
    load();
    if (!supabaseConfigured) return () => { active = false; };
    const channel = supabase
      .channel('public:jobs')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'jobs' },
        load
      )
      .subscribe();

    return () => { active = false; supabase.removeChannel(channel); };
  },

  async postJob({ farmer, title, description, payPerDay, location }) {
    if (farmer.id === 'demo-farmer-id') throw new Error('Sign in to post a job.');
    const { data, error } = await supabase.from('jobs').insert([
      {
        farmer_id: farmer.id,
        farmer_name: farmer.name,
        farmer_phone: farmer.phone,
        title,
        description,
        pay_per_day: payPerDay,
        location,
        is_active: true,
      },
    ]);

    if (error) throw error;
    return data;
  },

  async expressInterest({ jobId, worker }) {
    if (worker.id === 'demo-farmer-id') throw new Error('Sign in to apply for a job.');
    const { data, error } = await supabase.from('job_interests').insert([
      {
        job_id: jobId,
        worker_id: worker.id,
        worker_name: worker.name,
        worker_phone: worker.phone,
      },
    ]);

    if (error) throw error;
    return data;
  },

  async getInterestedWorkers(jobId) {
    const { data, error } = await supabase
      .from('job_interests')
      .select('*')
      .eq('job_id', jobId)
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Error fetching interested workers:', error.message);
      return [];
    }
    return data || [];
  },
};

// ==========================================
// 5. CROP RECOMMENDATION & WEATHER SERVICE
// ==========================================
export const cropRecommendationService = {
  async getCurrentWeather(lat = 18.5204, lng = 73.8567) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,precipitation&daily=precipitation_sum&timezone=auto`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error('Weather provider unavailable.');
      const data = await response.json();
      const temperatureC = data?.current?.temperature_2m;
      const rainfallMm = data?.daily?.precipitation_sum?.[0];
      if (!Number.isFinite(temperatureC) || !Number.isFinite(rainfallMm) || rainfallMm < 0) {
        throw new Error('Weather data is incomplete for this location.');
      }
      return { temperatureC, rainfallMm };
    } finally {
      clearTimeout(timeout);
    }
  },

  async getHybridRecommendations({lat, lng, district, state = 'Maharashtra', locality, weather, farmSizeAcres, season, ...extras}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    try {
      const body = {latitude: lat, longitude: lng, district, state, locality,
        temperature_c: weather.temperatureC, precipitation_mm: weather.rainfallMm,
        farm_size_acres: Number(farmSizeAcres), season};
      for (const key of ['nitrogen','phosphorus','potassium','soil_ph','humidity','seasonal_rainfall_mm','annual_rainfall_mm']) {
        if (Number.isFinite(extras[key])) body[key] = extras[key];
      }
      const res = await fetch(`${AppConstants.aiApiBaseUrl}/recommend-crops-with-yield`, {
        method: 'POST', headers: {'Content-Type':'application/json','Accept':'application/json'},
        body: JSON.stringify(body), signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Recommendation API returned ${res.status}. Check the backend and inputs.`);
      const data = await res.json();
      if (!Array.isArray(data.crops)) throw new Error('Invalid recommendation response.');
      if (data.crops.some(c => !Number.isFinite(c.suitability_score))) throw new Error('Regional AI backend update is required.');
      return data.crops;
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('Recommendation request timed out. Try again.');
      throw err;
    } finally { clearTimeout(timeout); }
  },

  // Backward compatibility alias
  async getRecommendations(weather) {
    return this.getHybridRecommendations({ weather, farmSizeAcres: 2.0 });
  },
};

// ==========================================
// 6. AI CROP DISEASE DETECTION SERVICE
// ==========================================
export const diseaseDetectionService = {
  async predictDisease(imageUri) {
    const formData = new FormData();

    // Check if web environment (blob/base64/file) or React Native file object
    if (typeof window !== 'undefined' && imageUri.startsWith('data:')) {
      const res = await fetch(imageUri);
      const blob = await res.blob();
      formData.append('file', blob, 'upload.jpg');
    } else if (typeof window !== 'undefined' && imageUri.startsWith('blob:')) {
      const res = await fetch(imageUri);
      const blob = await res.blob();
      formData.append('file', blob, 'upload.jpg');
    } else {
      // Native mobile file object
      const filename = imageUri.split('/').pop() || 'upload.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';
      formData.append('file', {
        uri: imageUri,
        name: filename,
        type,
      });
    }

    const apiUrl = `${AppConstants.aiApiBaseUrl}/predict-disease`;
    const response = await fetch(apiUrl, {
      method: 'POST',
      body: formData,
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Prediction failed. Server returned status ${response.status}.`);
    }

    const result = await response.json();
    return {
      heatmap: result.heatmap,
      crop: result.crop,
      disease: result.disease,
      confidence: typeof result.confidence === 'number'
        ? result.confidence
        : parseFloat(result.confidence || 0),
    };
  },
};