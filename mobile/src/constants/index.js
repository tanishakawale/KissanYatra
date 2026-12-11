export const AppConstants = {
  appName: 'RentEquipments',
  brandName: 'Kissan Yatra',
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  get aiApiBaseUrl() {
    if (process.env.EXPO_PUBLIC_AI_API_URL) return process.env.EXPO_PUBLIC_AI_API_URL;
    if (typeof window !== 'undefined' && window.location && window.location.hostname) {
      const host = window.location.hostname;
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return `http://${host}:8000`;
      }
    }
    return 'http://127.0.0.1:8000';
  },
  equipmentTypes: [
    'Tractor',
    'Harvester',
    'Sprayer',
    'Seeder',
    'Tiller',
    'Other',
  ],
  defaultLocation: {
    latitude: 18.5204,
    longitude: 73.8567,
    city: 'Pune',
    region: 'Maharashtra',
  },
};
