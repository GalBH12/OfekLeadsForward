// routes/articles.js

const express = require('express');
const router = express.Router();
const Article = require('../models/Article');
const { authenticateToken } = require('./middleware/auth');

// GET /api/articles - קבלת כל הכתבות
router.get('/', async (req, res) => {
  try {
    const articles = await Article.find();
    res.json(articles);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/articles/:id - קבלת כתבה לפי ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const article = await Article.findById(id);
    if (!article) {
      return res.status(404).json({ message: 'Article not found' });
    }
    res.json(article);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/articles/:id - עריכת כתבה
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, text, image, link, slot } = req.body;
    const user = req.user; // מהטוקן

    const article = await Article.findById(id);
    if (!article) {
      return res.status(404).json({ message: 'Article not found' });
    }

    // בדיקת הרשאות
    if (user.role === 'admin') {
      // Admin יכול לערוך הכל
    } else if (user.role === 'commander') {
      // Commander רק כתבות של היחידה שלו
      // אם ה-slot מייצג יחידה, בדוק:
      if (article.slot !== user.unit) {
        return res.status(403).json({ message: 'אין הרשאה לערוך כתבה זו' });
      }
    } else {
      return res.status(403).json({ message: 'אין הרשאה' });
    }

    // עדכון הכתבה
    article.title = title;
    article.text = text;
    article.image = image;
    article.link = link;
    article.slot = slot;
    
    await article.save();
    res.json(article);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/articles - יצירת כתבה חדשה
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { title, text, image, link, slot } = req.body;
    const user = req.user;

    // בדיקת הרשאות
    if (user.role === 'admin') {
      // Admin יכול להוסיף לכל slot
    } else if (user.role === 'commander') {
      // Commander רק ל-slot של היחידה שלו
      if (slot !== user.unit) {
        return res.status(403).json({ message: 'אין הרשאה להוסיף כתבה ליחידה זו' });
      }
    } else {
      return res.status(403).json({ message: 'אין הרשאה' });
    }

    const article = new Article({ title, text, image, link, slot });
    await article.save();
    res.status(201).json(article);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;