import { DataService } from './dataService';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc, onSnapshot } from 'firebase/firestore';
import { firebaseConfig, isFirebaseConfigured } from './firebaseConfig';

export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error';

// Initialize Firebase only if configured
let db: any = null;
if (isFirebaseConfigured()) {
  try {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
  } catch (error) {
    console.error("Firebase initialization failed:", error);
  }
}

// Collection Name (Tenant ID)
const CLINIC_DOC_REF = 'clinics/cheer-clinic-main';

export const CloudService = {
  /**
   * 上傳資料至 Firebase Firestore
   * 這將會覆蓋雲端上的資料 (以最後上傳者為準)
   */
  uploadData: async (data?: any): Promise<boolean> => {
    // 檢查是否設定了 Firebase
    if (!isFirebaseConfigured() || !db) {
        // console.warn('Firebase 尚未設定，僅執行本地模擬備份。');
        return Promise.resolve(true);
    }

    const payload = data || DataService.getAllData();
    
    try {
      // 使用 setDoc 覆寫整份文件
      const docRef = doc(db, CLINIC_DOC_REF);
      await setDoc(docRef, {
        ...payload,
        lastUpdated: new Date().toISOString(),
        updatedBy: 'System' 
      });

      return true;
    } catch (error) {
      console.error('Cloud upload error:', error);
      throw error;
    }
  },

  /**
   * 即時監聽雲端資料變更
   * 當雲端資料改變時，觸發 callback
   */
  subscribeToClinicData: (onDataUpdate: (data: any) => void) => {
    if (!isFirebaseConfigured() || !db) return () => {};

    const docRef = doc(db, CLINIC_DOC_REF);
    
    // onSnapshot 建立即時連線
    const unsubscribe = onSnapshot(docRef, (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        // console.log("收到雲端即時更新");
        onDataUpdate(data);
      }
    }, (error) => {
      console.error("監聽失敗:", error);
    });

    return unsubscribe;
  }
};