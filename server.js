const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASS = '36386184';

// التأكد من وجود مجلدات التحميل وملف قاعدة البيانات
const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const dataFile = path.join(__dirname, 'news.json');
if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify([]));
}

// إعداد Multer لرفع الصور وحفظها باسم فريد
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// جلب جميع الأخبار لجميع الأجهزة
app.get('/api/news', (req, res) => {
    try {
        const data = fs.readFileSync(dataFile, 'utf8');
        res.json(JSON.parse(data));
    } catch (err) {
        res.status(500).json({ error: 'فشل في قراءة الأخبار' });
    }
});

// التحقق من كلمة مرور الأدمن
app.post('/api/login', (req, res) => {
    const { password } = req.body;
    if (password === ADMIN_PASS) {
        res.json({ success: true });
    } else {
        res.status(401).json({ success: false, message: 'كلمة المرور غير صحيحة' });
    }
});

// نشر خبر جديد مع صورة
app.post('/api/news', upload.single('image'), (req, res) => {
    const { password, title, content } = req.body;

    if (password !== ADMIN_PASS) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(401).json({ error: 'غير مصرح لك بالنشر' });
    }

    const newsList = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    const newPost = {
        id: Date.now().toString(),
        title: title,
        content: content,
        image: req.file ? `/uploads/${req.file.filename}` : null,
        date: new Date().toLocaleString('ar-BH', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    };

    newsList.unshift(newPost); // إضافة الخبر في الأعلى
    fs.writeFileSync(dataFile, JSON.stringify(newsList, null, 2));
    res.json({ success: true, post: newPost });
});

// حذف خبر مع صورته من السيرفر
app.delete('/api/news/:id', (req, res) => {
    const { password } = req.body;
    if (password !== ADMIN_PASS) {
        return res.status(401).json({ error: 'غير مصرح لك بالحذف' });
    }

    let newsList = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    const postIndex = newsList.findIndex(item => item.id === req.params.id);

    if (postIndex > -1) {
        const post = newsList[postIndex];
        // حذف ملف الصورة من المجلد لتوفير المساحة
        if (post.image) {
            const imgPath = path.join(__dirname, 'public', post.image);
            if (fs.existsSync(imgPath)) {
                fs.unlinkSync(imgPath);
            }
        }
        newsList.splice(postIndex, 1);
        fs.writeFileSync(dataFile, JSON.stringify(newsList, null, 2));
        res.json({ success: true });
    } else {
        res.status(404).json({ error: 'الخبر غير موجود' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
