import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyCfApkNwWuovVZ1ubXj5jKrqxtFOTk4CEU",
  authDomain: "snaphost-pro.firebaseapp.com",
  databaseURL: "https://snaphost-pro-default-rtdb.firebaseio.com",
  projectId: "snaphost-pro",
  storageBucket: "snaphost-pro.firebasestorage.app",
  messagingSenderId: "107759177840",
  appId: "1:107759177840:web:af65fa700b9ee0a031a4b5",
  measurementId: "G-DWLXDG91F0"
};

export const app = initializeApp(firebaseConfig);

export let analytics = null;
isSupported().then((supported) => {
  if (supported) {
    analytics = getAnalytics(app);
  }
});
