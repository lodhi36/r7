import { PermissionsAndroid, Platform } from 'react-native';
import { launchImageLibrary, launchCamera, ImagePickerResponse } from 'react-native-image-picker';

export interface CompressedImageResult {
  uri: string;
  base64: string;
  fileSizeBytes: number;
  width?: number;
  height?: number;
  type: string;
}

export function estimateBase64Bytes(b64: string): number {
  if (!b64) return 0;
  const clean = b64.replace(/^data:[^;]+;base64,/, '');
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

/**
 * Pick & compress a Selfie (JPEG, 480-640px, quality ~0.70, max 50 KB).
 */
export async function pickCompressedSelfie(useCamera = true): Promise<CompressedImageResult | null> {
  const MAX_SELFIE_BYTES = 50 * 1024;
  const attempts = [
    { maxWidth: 600, maxHeight: 600, quality: 0.7 as const },
    { maxWidth: 520, maxHeight: 520, quality: 0.6 as const },
    { maxWidth: 480, maxHeight: 480, quality: 0.5 as const },
  ];

  if (useCamera && Platform.OS === 'android') {
    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
      title: 'Camera Permission',
      message: 'Live selfie capture karne ke liye Camera permission zaroori hai.',
      buttonPositive: 'Allow',
      buttonNegative: 'Cancel',
    });
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
      throw new Error('Camera permission denied. Please allow Camera access in Settings.');
    }
  }

  const pickerFn = useCamera ? launchCamera : launchImageLibrary;
  const first: ImagePickerResponse = await pickerFn({
    mediaType: 'photo',
    cameraType: 'front',
    includeBase64: true,
    maxWidth: attempts[0].maxWidth,
    maxHeight: attempts[0].maxHeight,
    quality: attempts[0].quality,
  });

  if (first.errorCode) {
    throw new Error(first.errorMessage || `Camera error: ${first.errorCode}`);
  }
  if (first.didCancel || !first.assets?.[0]) return null;
  const asset = first.assets[0];
  const b64 = asset.base64 || '';
  const bytes = asset.fileSize || estimateBase64Bytes(b64);

  if (bytes > MAX_SELFIE_BYTES) {
    throw new Error(`Selfie size (${Math.round(bytes / 1024)} KB) exceeds 50 KB limit. Please capture a clearer close-up selfie.`);
  }

  return {
    uri: asset.uri || '',
    base64: b64 ? `data:image/jpeg;base64,${b64}` : '',
    fileSizeBytes: bytes,
    width: asset.width,
    height: asset.height,
    type: 'image/jpeg',
  };
}

/**
 * Pick & compress KYC Document (Aadhaar / PAN / DL): JPEG, target 150-200 KB while preserving readability.
 */
export async function pickCompressedDocument(useCamera = false): Promise<CompressedImageResult | null> {
  const MAX_DOC_BYTES = 200 * 1024;
  const pickerFn = useCamera ? launchCamera : launchImageLibrary;
  const res: ImagePickerResponse = await pickerFn({
    mediaType: 'photo',
    includeBase64: true,
    maxWidth: 1100,
    maxHeight: 1100,
    quality: 0.7,
  });

  if (res.didCancel || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  const b64 = asset.base64 || '';
  const bytes = asset.fileSize || estimateBase64Bytes(b64);

  if (bytes > MAX_DOC_BYTES) {
    throw new Error(`Document size (${Math.round(bytes / 1024)} KB) exceeds 200 KB limit. Please crop closer to the document.`);
  }

  return {
    uri: asset.uri || '',
    base64: b64 ? `data:image/jpeg;base64,${b64}` : '',
    fileSizeBytes: bytes,
    width: asset.width,
    height: asset.height,
    type: 'image/jpeg',
  };
}
