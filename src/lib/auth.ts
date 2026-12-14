import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  OAuthProvider,
  User,
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { auth, db } from './firebase';
import { COLLECTIONS, UserProfile } from './firestore-schema';

const googleProvider = new GoogleAuthProvider();
const appleProvider = new OAuthProvider('apple.com');
appleProvider.addScope('email');
appleProvider.addScope('name');

const isNative = Capacitor.isNativePlatform();

// Sign up with email and password
export async function signUp(
  email: string,
  password: string,
  username: string
): Promise<User> {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);

  // Create user profile in Firestore
  const userProfile: Omit<UserProfile, 'createdAt' | 'updatedAt'> & {
    createdAt: ReturnType<typeof serverTimestamp>;
    updatedAt: ReturnType<typeof serverTimestamp>;
  } = {
    uid: user.uid,
    email: email,
    username: username,
    createdAt: serverTimestamp() as any,
    updatedAt: serverTimestamp() as any,
  };

  await setDoc(doc(db, COLLECTIONS.USERS, user.uid), userProfile);

  return user;
}

// Sign in with email and password
export async function signIn(email: string, password: string): Promise<User> {
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  return user;
}

// Sign out
export async function signOut(): Promise<void> {
  await firebaseSignOut(auth);
}

// Get current user profile from Firestore
export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const docRef = doc(db, COLLECTIONS.USERS, userId);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    return docSnap.data() as UserProfile;
  }
  return null;
}

// Subscribe to auth state changes
export function onAuthChange(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

// Get current user
export function getCurrentUser(): User | null {
  return auth.currentUser;
}

// Helper to create or update user profile for social auth
async function createOrUpdateSocialUserProfile(user: User): Promise<void> {
  const userRef = doc(db, COLLECTIONS.USERS, user.uid);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) {
    // Create new profile for first-time social auth users
    const userProfile = {
      uid: user.uid,
      email: user.email || '',
      username: user.displayName || user.email?.split('@')[0] || 'user',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, userProfile);
  } else {
    // Update last login time
    await setDoc(userRef, { updatedAt: serverTimestamp() }, { merge: true });
  }
}

// Sign in with Google
export async function signInWithGoogle(): Promise<User> {
  let user: User;

  if (isNative) {
    // Native: Use Capacitor Firebase Authentication plugin
    const result = await FirebaseAuthentication.signInWithGoogle();

    // Get the credential and sign in to Firebase JS SDK
    const credential = GoogleAuthProvider.credential(result.credential?.idToken);
    const userCredential = await signInWithCredential(auth, credential);
    user = userCredential.user;
  } else {
    // Web: Use popup-based sign-in
    const result = await signInWithPopup(auth, googleProvider);
    user = result.user;
  }

  await createOrUpdateSocialUserProfile(user);
  return user;
}

// Sign in with Apple
export async function signInWithApple(): Promise<User> {
  let user: User;

  if (isNative) {
    // Native: Use Capacitor Firebase Authentication plugin
    const result = await FirebaseAuthentication.signInWithApple({
      scopes: ['email', 'name'],
    });

    // Get the credential and sign in to Firebase JS SDK
    const credential = appleProvider.credential({
      idToken: result.credential?.idToken,
      rawNonce: result.credential?.nonce,
    });
    const userCredential = await signInWithCredential(auth, credential);
    user = userCredential.user;
  } else {
    // Web: Use popup-based sign-in
    const result = await signInWithPopup(auth, appleProvider);
    user = result.user;
  }

  await createOrUpdateSocialUserProfile(user);
  return user;
}
