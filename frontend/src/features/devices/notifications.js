import { initializeApp, getApps } from "firebase/app";
import {
  getMessaging,
  getToken,
  deleteToken,
  isSupported,
} from "firebase/messaging";
import workerUrl from "./firebase.worker.js?worker&url";
import { firebaseConfig, firebaseConfigured } from "./firebaseConfig.js";
import { apiRequest } from "../../core/api/apiClient.js";

export async function enableNotifications() {
  if (!firebaseConfigured || !(await isSupported()))
    throw new Error(
      "Firebase notifications are not configured or supported on this browser.",
    );
  if ((await Notification.requestPermission()) !== "granted")
    throw new Error("Notification permission was not granted.");
  const app =
    getApps().find((item) => item.name === "device-notifications") ||
    initializeApp(firebaseConfig, "device-notifications");
  const registration = await navigator.serviceWorker.register(workerUrl, {
    type: "module",
  });
  if (!registration.active) {
    const worker = registration.installing || registration.waiting;
    if (!worker) throw new Error("Notification worker is unavailable.");
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Notification worker activation timed out.")),
        15000,
      );
      worker.addEventListener("statechange", () => {
        if (worker.state === "activated") {
          clearTimeout(timer);
          resolve();
        }
        if (worker.state === "redundant") {
          clearTimeout(timer);
          reject(new Error("Notification worker failed."));
        }
      });
    });
  }
  const token = await getToken(getMessaging(app), {
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: registration,
  });
  const response = await apiRequest("/api/v1/devices/push-tokens", {
    method: "POST",
    body: { token },
  });
  localStorage.setItem("kinora-device-push-id", response.data.id);
}

export async function disableNotifications() {
  const id = localStorage.getItem("kinora-device-push-id");
  if (id)
    await apiRequest(`/api/v1/devices/push-tokens/${id}`, { method: "DELETE" });
  const app =
    getApps().find((item) => item.name === "device-notifications") ||
    (firebaseConfigured
      ? initializeApp(firebaseConfig, "device-notifications")
      : null);
  if (app && (await isSupported())) await deleteToken(getMessaging(app));
  localStorage.removeItem("kinora-device-push-id");
}
