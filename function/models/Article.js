// server/models/Article.js

/**
 * Firestore Data Converter עבור קולקציית Articles.
 * המטרה שלו היא להחליף את המנגנון של Mongoose (timestamps/id)
 * ולהבטיח שכל מסמך שנשלף מ-Firestore יגיע כאובייקט JavaScript נקי ותואם.
 */
export const articleConverter = {
  // פונקציה שמופעלת כשמנסים לשמור מידע לתוך Firestore
  toFirestore: (article) => {
    return {
      title: article.title,
      text: article.text || "",
      image: article.image || "",
      link: article.link || "",
      slot: article.slot !== undefined ? article.slot : 0,
      articleGroupId: article.articleGroupId || null,
      createdAt: article.createdAt || new Date(),
      updatedAt: article.updatedAt || new Date()
    };
  },
  
  // פונקציה שמופעלת כששולפים מידע מ-Firestore
  fromFirestore: (snapshot, options) => {
    const data = snapshot.data(options);
    
    // Firestore שומר תאריכים כ-Timestamps מיוחדים, אנחנו ממירים אותם ל-Date רגיל של JS
    const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt;
    const updatedAt = data.updatedAt?.toDate ? data.updatedAt.toDate() : data.updatedAt;

    return {
      id: snapshot.id, // מחלץ את ה-ID הייחודי של המסמך מ-Firestore
      title: data.title,
      text: data.text,
      image: data.image,
      link: data.link,
      slot: data.slot,
      articleGroupId: data.articleGroupId,
      createdAt: createdAt || null,
      updatedAt: updatedAt || null
    };
  }
};

// ייצוא ברירת מחדל (Default Export) למקרה שחלק מהקבצים מייבאים את זה כ-Module שלם
export default articleConverter;