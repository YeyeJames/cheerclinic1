// 重要：請將下方的設定值替換為您從 Firebase Console (Project Settings > General > Your apps) 取得的內容
// 若尚未設定，系統將會維持在「本地模式」並顯示警告。

export const firebaseConfig = {
  apiKey: "AIzaSyAkkDNYyeTOz5YE08paIC6N7y1Ed8UnJCA",
  authDomain: "cheer-clinic.firebaseapp.com",
  projectId: "cheer-clinic",
  storageBucket: "cheer-clinic.firebasestorage.app",
  messagingSenderId: "876173343340",
  appId: "1:876173343340:web:afdacecc2dc7c8fa95f649",
  measurementId: "G-TJ67ZRFTGL"
};

// 檢查是否已設定
export const isFirebaseConfigured = () => {
  return firebaseConfig.apiKey !== "YOUR_API_KEY_HERE";
};