/**
 * Camera + image-picker wrapper.
 * Uses `expo-image-picker` for both camera capture and library import
 * (the simulator can pick from the library when there's no real camera).
 *
 * Images are compressed via `expo-image-manipulator` before being returned to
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

/** Distinct error code so callers can show a "Open Settings" CTA. */
export class PermissionDeniedError extends Error {
  /** `true` when iOS/Android will no longer prompt the user. */
  canAskAgain: boolean;
  constructor(canAskAgain: boolean) {
    super(canAskAgain ? 'PERMISSION_DENIED' : 'PERMISSION_DENIED_NO_RETRY');
    this.name = 'PermissionDeniedError';
    this.canAskAgain = canAskAgain;
  }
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
  if (!perm.granted) {
    throw new PermissionDeniedError(perm.canAskAgain ?? true);
  }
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
  if (!perm.granted) {
    throw new PermissionDeniedError(perm.canAskAgain ?? true);
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 1,
    allowsEditing: false,
    exif: false,
  });
  if (result.canceled || !result.assets[0]) return null;
  return compress(result.assets[0].uri);
}
