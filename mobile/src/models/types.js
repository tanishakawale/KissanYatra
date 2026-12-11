/**
 * Model definitions for KisanYantra Mobile Application
 */

export const UserModel = {
  id: '',
  name: '',
  email: '',
  phone: '',
  role: 'farmer', // 'farmer' | 'owner' | 'admin'
  profile_image_url: null,
  address: null,
  latitude: null,
  longitude: null,
  average_rating: 0.0,
  total_reviews: 0,
  created_at: new Date().toISOString(),
  is_verified: false,
};

export const ListingModel = {
  id: '',
  owner_id: '',
  owner_name: '',
  owner_phone: '',
  owner_rating: 0,
  name: '',
  type: 'Tractor',
  description: '',
  address: '',
  price_per_day: 0,
  latitude: 18.5204,
  longitude: 73.8567,
  image_urls: [],
  is_active: true,
  created_at: new Date().toISOString(),
};

export const BookingModel = {
  id: '',
  listing_id: '',
  listing_name: '',
  listing_type: '',
  farmer_id: '',
  farmer_name: '',
  farmer_phone: '',
  owner_id: '',
  owner_name: '',
  start_date: '',
  end_date: '',
  price_per_day: 0,
  total_price: 0,
  status: 'Pending', // 'Pending' | 'Approved' | 'Declined' | 'Completed'
  created_at: new Date().toISOString(),
};

export const JobModel = {
  id: '',
  farmer_id: '',
  farmer_name: '',
  farmer_phone: '',
  title: '',
  description: '',
  pay_per_day: 0,
  location: '',
  is_active: true,
  created_at: new Date().toISOString(),
};

export const JobInterestModel = {
  id: '',
  job_id: '',
  worker_id: '',
  worker_name: '',
  worker_phone: '',
  created_at: new Date().toISOString(),
};

export const CropRecommendationModel = {
  crop_name: '',
  notes: '',
  season: '',
  min_temp_c: 0,
  max_temp_c: 40,
};
