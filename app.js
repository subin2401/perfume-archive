const express = require('express');
const path = require('path');
const fs = require('fs');
const session = require('express-session');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
    secret: 'perfume-archive',
    resave: false,
    saveUninitialized: false
}));

app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/Image', express.static(path.join(__dirname, 'Image')));
app.use('/data.js', express.static(path.join(__dirname, 'data.js')));

const users = [
    {
        user_id: 1,
        username: 'test',
        password: '1234',
        nickname: '테스트유저'
    }
];

let nextUserId = 2;
let comments = [];
let nextCommentId = 1;

function getPerfumeData() {
    const filePath = path.join(__dirname, 'data.js');
    const fileContent = fs.readFileSync(filePath, 'utf8');

    const match = fileContent.match(/const perfumeData\s*=\s*(\[[\s\S]*?\]);/);

    if (!match) {
        return [];
    }

    return Function(`return ${match[1]}`)();
}

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/auth.html', (req, res) => res.sendFile(path.join(__dirname, 'auth.html')));
app.get('/signup.html', (req, res) => res.sendFile(path.join(__dirname, 'signup.html')));
app.get('/login.html', (req, res) => res.sendFile(path.join(__dirname, 'login.html')));
app.get('/detail.html', (req, res) => res.sendFile(path.join(__dirname, 'detail.html')));
app.get('/recommend.html', (req, res) => res.sendFile(path.join(__dirname, 'recommend.html')));
app.get('/sources.html', (req, res) => res.sendFile(path.join(__dirname, 'sources.html')));

/* 향수 목록 */
app.get('/api/perfumes', (req, res) => {
    res.json(getPerfumeData());
});

/* 회원가입 */
app.post('/signup', (req, res) => {
    const { username, password, nickname } = req.body;

    const exists = users.find(user => user.username === username);

    if (exists) {
        return res.json({
            success: false,
            message: '이미 존재하는 아이디입니다.'
        });
    }

    users.push({
        user_id: nextUserId++,
        username,
        password,
        nickname
    });

    res.json({
        success: true,
        message: '회원가입이 완료되었습니다.'
    });
});

/* 로그인 */
app.post('/login', (req, res) => {
    const { username, password } = req.body;

    const user = users.find(
        item => item.username === username && item.password === password
    );

    if (!user) {
        return res.json({
            success: false,
            message: '아이디 또는 비밀번호가 올바르지 않습니다.'
        });
    }

    req.session.user = {
        user_id: user.user_id,
        username: user.username,
        nickname: user.nickname
    };

    res.json({
        success: true,
        message: '로그인 성공',
        user: req.session.user,
        nickname: user.nickname
    });
});

/* 현재 로그인 정보 */
app.get('/user', (req, res) => {
    if (!req.session.user) {
        return res.json({ loggedIn: false });
    }

    res.json({
        loggedIn: true,
        user: req.session.user
    });
});

/* 로그아웃 */
app.post('/logout', (req, res) => {
    req.session.destroy(() => {
        res.json({ success: true });
    });
});

/* 댓글 불러오기 */
app.get('/comments/:perfumeId', (req, res) => {
    const perfumeId = Number(req.params.perfumeId);

    const result = comments
        .filter(comment => comment.perfume_id === perfumeId)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    res.json(result);
});

/* 댓글 작성 */
app.post('/comments', (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: '로그인이 필요합니다.'
        });
    }

    const { perfume_id, comment_text } = req.body;

    if (!comment_text || !comment_text.trim()) {
        return res.json({
            success: false,
            message: '댓글 내용을 입력해주세요.'
        });
    }

    comments.push({
        comment_id: nextCommentId++,
        perfume_id: Number(perfume_id),
        user_id: req.session.user.user_id,
        nickname: req.session.user.nickname,
        comment_text: comment_text.trim(),
        created_at: new Date().toISOString()
    });

    res.json({ success: true });
});

/* 댓글 수정 */
app.put('/comments/:commentId', (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: '로그인이 필요합니다.'
        });
    }

    const commentId = Number(req.params.commentId);
    const { comment_text } = req.body;

    const comment = comments.find(item => item.comment_id === commentId);

    if (!comment || comment.user_id !== req.session.user.user_id) {
        return res.json({
            success: false,
            message: '본인 댓글만 수정할 수 있습니다.'
        });
    }

    comment.comment_text = comment_text.trim();

    res.json({ success: true });
});

/* 댓글 삭제 */
app.delete('/comments/:commentId', (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: '로그인이 필요합니다.'
        });
    }

    const commentId = Number(req.params.commentId);
    const beforeLength = comments.length;

    comments = comments.filter(comment => {
        return !(comment.comment_id === commentId && comment.user_id === req.session.user.user_id);
    });

    if (comments.length === beforeLength) {
        return res.json({
            success: false,
            message: '본인 댓글만 삭제할 수 있습니다.'
        });
    }

    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});