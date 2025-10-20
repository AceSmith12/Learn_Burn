import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBEFGLSth0EV2U_GlnYI5AlBcDMMzOdK7c",
  authDomain: "learnburn-c1ec9.firebaseapp.com",
  projectId: "learnburn-c1ec9",
  storageBucket: "learnburn-c1ec9.firebasestorage.app",
  messagingSenderId: "902229100551",
  appId: "1:902229100551:web:9608e5fbd45efbf51b42a2"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);