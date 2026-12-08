import type { ShootingMode } from '../types';

export interface SamplePhotoAsset {
  id: string;
  title: string;
  subtitle: string;
  mode: ShootingMode;
  url: string;
  alt: string;
}

export const HERO_SAMPLE_URL = '/src/assets/images/hero_portrait_frame_1796744232888.jpg';
export const FIXED_PORTRAIT_URL = '/src/assets/images/fixed_sidelit_portrait_1796746955879.jpg';

export const MODE_GALLERY_IMAGES: Record<ShootingMode, string> = {
  Portrait: '/src/assets/images/fixed_sidelit_portrait_1796746955879.jpg',
  Group: '/src/assets/images/mode_group_friends_1796746955635.jpg',
  Selfie: '/src/assets/images/mode_selfie_window_1796746956626.jpg',
  Food: '/src/assets/images/sample_flat_food_1796744229846.jpg',
  Product: '/src/assets/images/mode_product_camera_1796746956297.jpg',
  'Travel/Landscape': '/src/assets/images/sample_tilted_landscape_1796744235863.jpg',
  Street: '/src/assets/images/mode_street_golden_1796746958097.jpg',
};

export const SAMPLE_PHOTOS: SamplePhotoAsset[] = [
  {
    id: 'sample-backlit-portrait',
    title: 'Backlit doorway portrait',
    subtitle: 'Bright café window behind subject, face in shadow',
    mode: 'Portrait',
    url: '/src/assets/images/sample_backlit_portrait_1796744233636.jpg',
    alt: 'Candid portrait standing in front of a bright sunlit café doorway with face underexposed',
  },
  {
    id: 'sample-tilted-landscape',
    title: 'Tilted coastal overlook',
    subtitle: 'Slanted sea horizon with railing cutting the foreground',
    mode: 'Travel/Landscape',
    url: '/src/assets/images/sample_tilted_landscape_1796744235863.jpg',
    alt: 'Coastal headland overlooking the ocean with a noticeably tilted horizon and metal railing in front',
  },
  {
    id: 'sample-flat-food',
    title: 'Flat-lit ramen & coffee',
    subtitle: 'Even overhead light with cluttered napkin along top edge',
    mode: 'Food',
    url: '/src/assets/images/sample_flat_food_1796744229846.jpg',
    alt: 'Bowl of ramen and iced latte on a wooden table shot from mid-high angle under flat indoor lighting',
  },
];

export async function imageUrlToDataUrl(url: string, maxDimension = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas 2D context unavailable.'));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => reject(new Error('Could not load sample image into memory.'));
    img.src = url;
  });
}

export async function fileToDataUrl(file: File, maxDimension = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => reject(new Error('The chosen file could not be decoded as an image.'));
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
