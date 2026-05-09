const API_URL = 'http://localhost:3000/api';
let currentUser = null;
let currentMediaBase64 = null;

async function initDB() {
    // We are now using a real backend, so we just check if user is logged in
    const storedUserId = sessionStorage.getItem('currentUserId');
    if (storedUserId) {
        try {
            const res = await fetch(`${API_URL}/users/${storedUserId}`);
            if (res.ok) {
                const data = await res.json();
                currentUser = data.user;
            }
        } catch (err) {
            console.error("Failed to fetch user:", err);
        }
    }
    updateUIState();
}

function updateUIState() {
    const authModal = document.getElementById('authModal');
    const mainLayout = document.getElementById('mainLayout');
    
    if (currentUser && currentUser.username) {
        authModal.style.display = 'none';
        mainLayout.style.display = 'block';
        document.getElementById('currentUserAvatar').innerText = currentUser.username.charAt(0).toUpperCase();
        loadFeed();
        loadSuggestedUsers();
        updateProfileSummary();
    } else {
        authModal.style.display = 'flex';
        mainLayout.style.display = 'none';
    }
}

function switchAuthTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById('registerFields').style.display = tab === 'register' ? 'block' : 'none';
    document.getElementById('authSubmitBtn').innerText = tab === 'register' ? 'Register' : 'Login';
    
    if(tab === 'register') {
        document.querySelectorAll('.tab-btn')[1].classList.add('active');
        document.getElementById('username').required = true;
    } else {
        document.querySelectorAll('.tab-btn')[0].classList.add('active');
        document.getElementById('username').required = false;
    }
    document.getElementById('authError').innerText = '';
}

async function handleAuth(e) {
    e.preventDefault();
    const isRegister = document.getElementById('registerFields').style.display !== 'none';
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const errorEl = document.getElementById('authError');

    try {
        if (isRegister) {
            const username = document.getElementById('username').value.trim();
            const res = await fetch(`${API_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            currentUser = data.user;
        } else {
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            currentUser = data.user;
        }
        sessionStorage.setItem('currentUserId', currentUser.id);
        updateUIState();
    } catch (err) {
        errorEl.innerText = err.message || "An error occurred.";
    }
}

function logout() {
    currentUser = null;
    sessionStorage.removeItem('currentUserId');
    updateUIState();
}

function handleMediaSelect(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(event) {
        currentMediaBase64 = event.target.result;
        document.getElementById('mediaPreview').src = currentMediaBase64;
        document.getElementById('mediaPreviewContainer').style.display = 'block';
    };
    reader.readAsDataURL(file);
}

function removeMedia() {
    currentMediaBase64 = null;
    document.getElementById('mediaPreview').src = "";
    document.getElementById('mediaPreviewContainer').style.display = 'none';
    document.getElementById('mediaUpload').value = "";
}

async function createPost() {
    const content = document.getElementById('postContent').value.trim();
    if (!content && !currentMediaBase64) return;

    const tags = (content.match(/#[a-zA-Z0-9_]+/g) || []).join(' ');

    try {
        const res = await fetch(`${API_URL}/posts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: currentUser.id,
                content,
                media_data: currentMediaBase64,
                tags
            })
        });
        if (res.ok) {
            document.getElementById('postContent').value = '';
            removeMedia();
            loadFeed();
            updateProfileSummary();
        }
    } catch(err) {
        console.error(err);
    }
}

async function loadFeed() {
    const feedContainer = document.getElementById('postsFeed');
    feedContainer.innerHTML = '<div class="loading-spinner"><i class="fas fa-spinner fa-spin"></i> Loading posts...</div>';

    try {
        const res = await fetch(`${API_URL}/posts?userId=${currentUser ? currentUser.id : ''}`);
        const data = await res.json();
        
        feedContainer.innerHTML = '';
        data.posts.forEach(post => {
            renderPost(post, feedContainer);
        });
    } catch(e) {
        console.error(e);
        feedContainer.innerHTML = '<p class="error-text">Failed to load feed.</p>';
    }
}

function renderPost(post, container) {
    const card = document.createElement('div');
    card.className = 'glass-panel post-card';
    card.id = `post-${post.id}`;

    let mediaHtml = '';
    if (post.media_data) {
        if(post.media_data.startsWith('data:video')) {
            mediaHtml = `<video class="post-media" controls src="${post.media_data}"></video>`;
        } else {
            mediaHtml = `<img class="post-media" src="${post.media_data}" alt="Post media">`;
        }
    }

    let tagsHtml = '';
    if (post.tags) {
        tagsHtml = `<div class="post-tags">${post.tags.split(' ').map(t => `<span>${t}</span>`).join(' ')}</div>`;
    }

    card.innerHTML = `
        <div class="post-header">
            <div class="avatar-placeholder">${post.username.charAt(0).toUpperCase()}</div>
            <div class="post-user-info">
                <h4>${post.username}</h4>
                <span>${new Date(post.created_at).toLocaleString()}</span>
            </div>
        </div>
        <div class="post-content">${post.content}</div>
        ${mediaHtml}
        ${tagsHtml}
        <div class="post-interactions">
            <button class="interaction-btn ${post.isLiked ? 'liked' : ''}" onclick="toggleLike(${post.id})">
                <i class="${post.isLiked ? 'fas' : 'far'} fa-heart"></i> <span id="like-count-${post.id}">${post.likeCount || 0}</span>
            </button>
            <button class="interaction-btn" onclick="toggleComments(${post.id})">
                <i class="far fa-comment"></i> <span id="comment-count-${post.id}">${post.commentCount || 0}</span>
            </button>
            <button class="interaction-btn">
                <i class="fas fa-share"></i> Share
            </button>
        </div>
        <div class="comments-section" id="comments-section-${post.id}" style="display: none;">
            <div class="comment-input-area">
                <input type="text" id="comment-input-${post.id}" placeholder="Write a comment..." onkeypress="handleComment(event, ${post.id})">
                <button class="btn-primary" style="padding: 0.5rem 1rem;" onclick="addComment(${post.id})">Post</button>
            </div>
            <div class="comment-list" id="comment-list-${post.id}"></div>
        </div>
    `;

    container.appendChild(card);
}

async function toggleLike(postId) {
    try {
        const res = await fetch(`${API_URL}/posts/${postId}/like`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUser.id })
        });
        if (res.ok) {
            const data = await res.json();
            if (data.liked) addNotification(postId, 'like');
            loadFeed();
        }
    } catch(e) { console.error(e); }
}

function toggleComments(postId) {
    const section = document.getElementById(`comments-section-${postId}`);
    if (section.style.display === 'block') {
        section.style.display = 'none';
    } else {
        section.style.display = 'block';
        loadComments(postId);
    }
}

function handleComment(e, postId) {
    if (e.key === 'Enter') {
        addComment(postId);
    }
}

async function addComment(postId) {
    const input = document.getElementById(`comment-input-${postId}`);
    const content = input.value.trim();
    if (!content) return;

    try {
        const res = await fetch(`${API_URL}/posts/${postId}/comments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUser.id, content })
        });
        if (res.ok) {
            input.value = '';
            addNotification(postId, 'comment');
            loadComments(postId);
            
            let countEl = document.getElementById(`comment-count-${postId}`);
            countEl.innerText = parseInt(countEl.innerText) + 1;
        }
    } catch(e) { console.error(e); }
}

async function loadComments(postId) {
    const list = document.getElementById(`comment-list-${postId}`);
    list.innerHTML = '<div class="loading-spinner"><i class="fas fa-spinner fa-spin"></i></div>';
    
    try {
        const res = await fetch(`${API_URL}/posts/${postId}/comments`);
        const data = await res.json();
        list.innerHTML = '';
        data.comments.forEach(comment => {
            list.innerHTML += `
                <div class="comment-item">
                    <strong>${comment.username}:</strong> <span>${comment.content}</span>
                </div>
            `;
        });
    } catch(e) { console.error(e); }
}

function addNotification(postId, type) {
    const badge = document.getElementById('notificationBadge');
    badge.style.display = 'block';
    badge.innerText = parseInt(badge.innerText || 0) + 1;
    
    const list = document.getElementById('notificationsList');
    if(list.querySelector('.empty-state')) list.innerHTML = '';
    
    list.innerHTML = `
        <div style="padding: 0.5rem; border-bottom: 1px solid var(--glass-border); font-size:0.9rem">
            Someone ${type}d your post!
        </div>
    ` + list.innerHTML;
}

function toggleNotifications() {
    const dd = document.getElementById('notificationsDropdown');
    dd.style.display = dd.style.display === 'block' ? 'none' : 'block';
    document.getElementById('notificationBadge').style.display = 'none';
    document.getElementById('notificationBadge').innerText = '0';
}

async function loadSuggestedUsers() {
    const list = document.getElementById('suggestedUsersList');
    list.innerHTML = '';
    
    try {
        const res = await fetch(`${API_URL}/users/suggested?userId=${currentUser ? currentUser.id : ''}`);
        const data = await res.json();
        data.users.forEach(user => {
            list.innerHTML += `
                <div class="suggested-user-card">
                    <div class="suggested-user-info">
                        <div class="avatar-placeholder">${user.username.charAt(0).toUpperCase()}</div>
                        <span>${user.username}</span>
                    </div>
                    <button class="btn-follow ${user.isFollowing ? 'following' : ''}" onclick="toggleFollow(${user.id})">
                        ${user.isFollowing ? 'Following' : 'Follow'}
                    </button>
                </div>
            `;
        });
    } catch(e){ console.error(e); }
}

async function toggleFollow(userId) {
    try {
        const res = await fetch(`${API_URL}/users/${userId}/follow`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ followerId: currentUser.id })
        });
        if (res.ok) {
            loadSuggestedUsers();
            updateProfileSummary();
        }
    } catch(e) { console.error(e); }
}

async function updateProfileSummary() {
    const panel = document.getElementById('profileSummaryPanel');
    
    try {
        const res = await fetch(`${API_URL}/users/${currentUser.id}/profile`);
        const data = await res.json();
        
        panel.innerHTML = `
            <div style="display:flex; flex-direction:column; align-items:center; text-align:center;">
                <div class="avatar-placeholder" style="width: 80px; height: 80px; font-size: 2rem; margin-bottom: 1rem;">
                    ${currentUser.username.charAt(0).toUpperCase()}
                </div>
                <h3 style="margin-bottom: 0.2rem;">${currentUser.username}</h3>
                <p style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 1.5rem;">${currentUser.email}</p>
                
                <div style="display:flex; justify-content: space-around; width: 100%; border-top: 1px solid var(--glass-border); padding-top: 1rem;">
                    <div>
                        <strong style="display:block; font-size: 1.2rem; color: var(--accent-color);">${data.postCount || 0}</strong>
                        <span style="font-size: 0.8rem; color: var(--text-secondary);">Posts</span>
                    </div>
                    <div>
                        <strong style="display:block; font-size: 1.2rem; color: var(--accent-color);">${data.followerCount || 0}</strong>
                        <span style="font-size: 0.8rem; color: var(--text-secondary);">Followers</span>
                    </div>
                    <div>
                        <strong style="display:block; font-size: 1.2rem; color: var(--accent-color);">${data.followingCount || 0}</strong>
                        <span style="font-size: 0.8rem; color: var(--text-secondary);">Following</span>
                    </div>
                </div>
            </div>
        `;
    } catch(e) { console.error(e); }
}

function showProfile() {
    alert(`This is ${currentUser.username}'s profile view.`);
}

window.onload = initDB;
