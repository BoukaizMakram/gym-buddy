import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  deleteDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import { AITip, COLLECTIONS } from './firestore-schema';

// ============================================
// GET TIPS
// ============================================

export async function getTips(userId: string, limitCount = 20): Promise<AITip[]> {
  const now = Date.now();

  try {
    // Try the optimized query with composite index
    const q = query(
      collection(db, COLLECTIONS.AI_TIPS(userId)),
      where('isDismissed', '==', false),
      where('expiresAt', '>', now),
      orderBy('expiresAt', 'asc'),
      orderBy('priority', 'desc'),
      limit(limitCount * 2)
    );

    const querySnapshot = await getDocs(q);
    const tips = querySnapshot.docs.map((doc) => doc.data() as AITip);

    return tips
      .sort((a, b) => {
        if (b.priority !== a.priority) {
          return b.priority - a.priority;
        }
        return b.createdAt - a.createdAt;
      })
      .slice(0, limitCount);
  } catch (error: any) {
    // Fallback: If index is still building, use simple query and filter in memory
    if (error?.code === 'failed-precondition' || error?.message?.includes('index')) {
      console.log('Composite index building, using fallback query...');

      const simpleQuery = query(
        collection(db, COLLECTIONS.AI_TIPS(userId)),
        orderBy('createdAt', 'desc'),
        limit(50)
      );

      const querySnapshot = await getDocs(simpleQuery);
      const allTips = querySnapshot.docs.map((doc) => doc.data() as AITip);

      // Filter and sort in memory
      return allTips
        .filter((tip) => !tip.isDismissed && tip.expiresAt > now)
        .sort((a, b) => {
          if (b.priority !== a.priority) {
            return b.priority - a.priority;
          }
          return b.createdAt - a.createdAt;
        })
        .slice(0, limitCount);
    }
    throw error;
  }
}

export async function getActiveTip(userId: string): Promise<AITip | null> {
  const tips = await getTips(userId, 1);
  return tips.length > 0 ? tips[0] : null;
}

// ============================================
// UPDATE TIPS
// ============================================

export async function markTipAsRead(userId: string, tipId: string): Promise<void> {
  const tipRef = doc(db, COLLECTIONS.AI_TIPS(userId), tipId);
  await setDoc(
    tipRef,
    {
      isRead: true,
    },
    { merge: true }
  );
}

export async function dismissTip(userId: string, tipId: string): Promise<void> {
  const tipRef = doc(db, COLLECTIONS.AI_TIPS(userId), tipId);
  await setDoc(
    tipRef,
    {
      isDismissed: true,
    },
    { merge: true }
  );
}

// ============================================
// CLEANUP
// ============================================

export async function cleanupExpiredTips(userId: string): Promise<number> {
  const now = Date.now();

  // Query for expired tips
  const q = query(
    collection(db, COLLECTIONS.AI_TIPS(userId)),
    where('expiresAt', '<', now)
  );

  const querySnapshot = await getDocs(q);
  let deletedCount = 0;

  // Delete expired tips
  for (const docSnap of querySnapshot.docs) {
    await deleteDoc(docSnap.ref);
    deletedCount++;
  }

  return deletedCount;
}

// ============================================
// GET SINGLE TIP
// ============================================

export async function getTip(userId: string, tipId: string): Promise<AITip | null> {
  const tipRef = doc(db, COLLECTIONS.AI_TIPS(userId), tipId);
  const tipSnap = await getDoc(tipRef);

  if (tipSnap.exists()) {
    return tipSnap.data() as AITip;
  }

  return null;
}

// ============================================
// GET TIPS BY TYPE
// ============================================

export async function getTipsByType(
  userId: string,
  tipType: AITip['type'],
  limitCount = 10
): Promise<AITip[]> {
  const now = Date.now();

  try {
    const q = query(
      collection(db, COLLECTIONS.AI_TIPS(userId)),
      where('isDismissed', '==', false),
      where('expiresAt', '>', now),
      where('type', '==', tipType),
      orderBy('expiresAt', 'asc'),
      orderBy('priority', 'desc'),
      limit(limitCount)
    );

    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map((doc) => doc.data() as AITip);
  } catch (error: any) {
    // Fallback: If index is still building
    if (error?.code === 'failed-precondition' || error?.message?.includes('index')) {
      console.log('Composite index building, using fallback query for type filter...');

      const simpleQuery = query(
        collection(db, COLLECTIONS.AI_TIPS(userId)),
        where('type', '==', tipType),
        orderBy('createdAt', 'desc'),
        limit(50)
      );

      const querySnapshot = await getDocs(simpleQuery);
      const allTips = querySnapshot.docs.map((doc) => doc.data() as AITip);

      // Filter and sort in memory
      return allTips
        .filter((tip) => !tip.isDismissed && tip.expiresAt > now)
        .sort((a, b) => {
          if (b.priority !== a.priority) {
            return b.priority - a.priority;
          }
          return b.createdAt - a.createdAt;
        })
        .slice(0, limitCount);
    }
    throw error;
  }
}

// ============================================
// GET ALL TIPS (INCLUDING DISMISSED)
// ============================================

export async function getAllTips(userId: string, limitCount = 50): Promise<AITip[]> {
  const q = query(
    collection(db, COLLECTIONS.AI_TIPS(userId)),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );

  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map((doc) => doc.data() as AITip);
}
