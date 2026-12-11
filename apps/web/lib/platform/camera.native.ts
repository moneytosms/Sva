import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";

// Native camera and gallery pick (#190). Loaded only from camera.ts inside isNative(), so the web bundle never imports the plugin.
// Cancel returns null; the image is checked later by prepareImage (size and type), not here.
export async function pickNativePhoto(source: "camera" | "library"): Promise<File | null> {
  try {
    const photo = await Camera.getPhoto({
      source: source === "camera" ? CameraSource.Camera : CameraSource.Photos,
      resultType: CameraResultType.DataUrl,
    });
    if (!photo.dataUrl) return null;
    const blob = await (await fetch(photo.dataUrl)).blob();
    return new File([blob], photo.format === "png" ? "photo.png" : "photo.jpg", { type: blob.type || "image/jpeg" });
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (/cancel/i.test(message)) return null;
    throw e;
  }
}
