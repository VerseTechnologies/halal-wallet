/**
 * Camera + image-picker wrapper.
 * Prefers expo-camera (in-app capture). Falls back to expo-image-picker
 * for the iOS simulator, where no real camera is available.
 *
 * Images are compressed via expo-image-manipulator before being returned to
 * the caller so upload payloads stay small.
 */

import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';

export interface CapturedImage {
  uri: string;
  width: number;
  height: number;
  mimeType: string;
  fileName: string;
}

const MAX_WIDTH = 1600;
const JPEG_QUALITY = 0.7;

async function compress(uri: string): Promise<CapturedImage> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: MAX_WIDTH } }],
    { compress: JPEG_QUALITY, format: ImageManipulator.SaveFormat.JPEG },
  );
  return {
    uri: result.uri,
    width: result.width,
    height: result.height,
    mimeType: 'image/jpeg',
    fileName: `receipt-${Date.now()}.jpg`,
  };
}

export async function captureWithCamera(): Promise<CapturedImage | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 1,
    allowsEditing: false,
    exif: false,
  });
  if (result.canceled || !result.assets[0]) return null;
  return compress(result.assets[0].uri);
}

export async function pickFromLibrary(): Promise<CapturedImage | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 1,
    allowsEditing: false,
    exif: false,
  });
  if (result.canceled || !result.assets[0]) return null;
  return compress(result.assets[0].uri);
}
