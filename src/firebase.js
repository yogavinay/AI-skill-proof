import { initializeApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  where,
  limit,
  serverTimestamp,
  updateDoc
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// ─── Auth Helpers ────────────────────────────────────────────────────

export async function signUp(email, password, displayName) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName });
  await setDoc(doc(db, 'users', cred.user.uid), {
    email,
    displayName,
    role: 'participant',
    createdAt: serverTimestamp()
  });
  return cred.user;
}

export async function signIn(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signOutUser() {
  return firebaseSignOut(auth);
}

export function onAuthChange(callback) {
  return onAuthStateChanged(auth, callback);
}

// ─── Firestore Helpers ───────────────────────────────────────────────

export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? snap.data() : null;
}

// ─── Join Code ───────────────────────────────────────────────────────

export async function generateJoinCode() {
  // Generate a unique 5-digit code, checking for collisions
  try {
    for (let attempt = 0; attempt < 10; attempt++) {
      const code = String(Math.floor(10000 + Math.random() * 90000));
      const q = query(
        collection(db, 'assignments'),
        where('joinCode', '==', code),
        limit(1)
      );
      const snap = await getDocs(q);
      if (snap.empty) return code;
    }
  } catch (e) {
    console.error('generateJoinCode: Firestore query failed, using fallback:', e);
  }
  // Fallback: use random code (collision unlikely with 90k possibilities)
  return String(Math.floor(10000 + Math.random() * 90000));
}

export async function getAssignmentByCode(code) {
  const q = query(
    collection(db, 'assignments'),
    where('joinCode', '==', code),
    where('active', '==', true),
    limit(1)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...d.data() };
}

// ─── Assignments ─────────────────────────────────────────────────────

export async function createAssignment(data) {
  return addDoc(collection(db, 'assignments'), {
    ...data,
    createdAt: serverTimestamp(),
    active: true
  });
}

export async function getAssignments() {
  const q = query(collection(db, 'assignments'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function toggleAssignment(id, active) {
  return updateDoc(doc(db, 'assignments', id), { active });
}

// ─── Scores ──────────────────────────────────────────────────────────

export async function saveScore(data) {
  return addDoc(collection(db, 'scores'), {
    ...data,
    completedAt: serverTimestamp()
  });
}

export async function getScores(assignmentId = null) {
  let q;
  if (assignmentId) {
    q = query(
      collection(db, 'scores'),
      where('assignmentId', '==', assignmentId),
      orderBy('overallScore', 'desc')
    );
  } else {
    q = query(collection(db, 'scores'), orderBy('overallScore', 'desc'));
  }
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}
