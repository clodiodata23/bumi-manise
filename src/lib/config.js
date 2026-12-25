// Kunci "publishable" memang boleh terlihat publik: yang menjaga data adalah aturan RLS di database.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://hxaasahwfcwmjhdcgrbh.supabase.co'
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_NSGaJ2ltLiB74SOJCn36Og_YUW0HzzE'
export const DEMO = import.meta.env.VITE_DEMO === '1'
