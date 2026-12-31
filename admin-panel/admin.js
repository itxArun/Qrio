import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getFirestore, collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, sendPasswordResetEmail, updatePassword } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
// 🔥 FIREBASE CONFIGURATION 🔥
const firebaseConfig = {
    apiKey: "AIzaSyDHfU0QaryYKy7zfhFXQdMEqh1KdIApNXY",
    authDomain: "itx-arun-bdf24.firebaseapp.com",
    projectId: "itx-arun-bdf24",
    storageBucket: "itx-arun-bdf24.firebasestorage.app",
    messagingSenderId: "442083262265",
    appId: "1:442083262265:web:3e023b1211f752cb3132e8"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

window.currentRestaurantId = null; 

if(typeof Chart !== 'undefined' && typeof ChartDataLabels !== 'undefined') {
    Chart.register(ChartDataLabels);
}
const dateInput = document.getElementById('reportDate');
if(dateInput) dateInput.valueAsDate = new Date();

// ==========================================
// 🔐 AUTHENTICATION & MULTI-TENANT LOGIC
// ==========================================

window.showLoginError = (message) => {
    const errorBox = document.getElementById('loginErrorBox');
    const errorText = document.getElementById('loginErrorText');
    if (errorBox && errorText) {
        errorText.innerText = message;
        errorBox.style.display = 'flex';
    }
};

window.hideLoginError = () => {
    const errorBox = document.getElementById('loginErrorBox');
    if (errorBox) errorBox.style.display = 'none';
};

window.loginAdmin = () => {
    window.hideLoginError();
    const email = document.getElementById('adminEmail').value.trim();
    const pass = document.getElementById('adminPass').value.trim();
    const btn = document.getElementById('loginBtn');
    
    if(!email || !pass) {
        window.showLoginError("Please enter both Email and Password.");
        return;
    }

    if(btn) {
        btn.innerHTML = 'Verifying <i class="ph-bold ph-spinner ph-spin"></i>'; 
        btn.disabled = true;
    }
    
    signInWithEmailAndPassword(auth, email, pass).catch(error => {
        let errMsg = "Incorrect Email or Password! Please check and try again.";
        if (error.code === 'auth/invalid-email') {
            errMsg = "Please enter a valid email address.";
        } else if (error.code === 'auth/too-many-requests') {
            errMsg = "Too many failed attempts. Please try again later.";
        } else if (error.code === 'auth/network-request-failed') {
            errMsg = "Network error! Please check your internet connection.";
        }
        
        window.showLoginError(errMsg);
        
        if(btn) {
            btn.innerHTML = 'Login to Dashboard <i class="ph-bold ph-arrow-right"></i>'; 
            btn.disabled = false;
        }
    });
};

window.togglePasswordVisibility = () => {
    const passInput = document.getElementById('adminPass');
    const eyeIcon = document.getElementById('togglePassEye');
    if (passInput && eyeIcon) {
        if (passInput.type === 'password') {
            passInput.type = 'text';
            eyeIcon.classList.replace('ph-eye', 'ph-eye-slash');
        } else {
            passInput.type = 'password';
            eyeIcon.classList.replace('ph-eye-slash', 'ph-eye');
        }
    }
};

const loginBtn = document.getElementById('loginBtn');
if(loginBtn) loginBtn.onclick = window.loginAdmin;

const passInput = document.getElementById('adminPass');
if(passInput) {
    passInput.addEventListener('keypress', function (e) {
        if (e.key === 'Enter') window.loginAdmin();
    });
}

onAuthStateChanged(auth, async (user) => {
    const loginScreen = document.getElementById('loginScreen');
    const btn = document.getElementById('loginBtn');
    const shield = document.getElementById('zeroFlashShield');
    
    if (user) { 
        try {
            let merchantData = null;
            
            // 1. Pehle Naye Master Panel (clients) me check karega
            let q1 = query(collection(db, "clients"), where("email", "==", user.email));
            let snap1 = await getDocs(q1);
            
            if (!snap1.empty) {
                merchantData = snap1.docs[0].data();
                merchantData._docId = snap1.docs[0].id;
            } else {
                // 2. Agar nahi mila, toh purane (merchants) me check karega
                let q2 = query(collection(db, "merchants"), where("email", "==", user.email));
                let snap2 = await getDocs(q2);
                if (!snap2.empty) {
                    merchantData = snap2.docs[0].data();
                    merchantData._docId = snap2.docs[0].id;
                }
            }
            
          if (merchantData) {

            // 🚫 BLOCKED / DEACTIVATED CLIENT CHECK
            if (merchantData.status && merchantData.status.toLowerCase() === 'deactivated') {
                localStorage.removeItem('pos_is_logged_in');
                localStorage.removeItem('crave_hotel_name_cache');
                localStorage.removeItem('crave_restaurant_id_cache');
                if (shield) shield.remove();
                await signOut(auth);
                window.showLoginError("Your account has been deactivated. Please contact Qrio support to reactivate.");
                if (loginScreen) loginScreen.style.setProperty('display', 'flex', 'important');
                if (btn) {
                    btn.innerHTML = 'Login to Dashboard <i class="ph-bold ph-arrow-right"></i>';
                    btn.disabled = false;
                }
                return;
            }
                // 🌉 UNIVERSAL CATCHER: Har database field + Doc ID ko support karega
                window.currentRestaurantId = merchantData.clientId || merchantData.hotelId || merchantData.restaurantId || merchantData.id || merchantData._docId; 
                const realName = merchantData.clientName || merchantData.hotelName || merchantData.restaurantName || merchantData.name || "Qrio Partner";
                window.currentRestaurantName = realName;

                const brandLogos = document.querySelectorAll('#admin-restaurant-name, #qr-brand-name, .brand-logo');
                brandLogos.forEach(el => el.innerText = realName);
                
                localStorage.setItem('crave_hotel_name_cache', realName);
                localStorage.setItem('crave_restaurant_id_cache', window.currentRestaurantId);
                localStorage.setItem('pos_is_logged_in', 'true');

                if(loginScreen) loginScreen.style.setProperty('display', 'none', 'important'); 
                if(typeof window.initAdminData === 'function') window.initAdminData(); 

            } else {
                localStorage.removeItem('pos_is_logged_in');
                window.currentRestaurantId = null;
 window.currentRestaurantName = null;
                if (shield) shield.remove();
                await signOut(auth);
                window.showLoginError("No Qrio Restaurant Profile linked with this Account!");
                if(loginScreen) loginScreen.style.setProperty('display', 'flex', 'important');
                if(btn) { btn.innerHTML = 'Login to Dashboard <i class="ph-bold ph-arrow-right"></i>'; btn.disabled = false; }
            }

        } catch (error) {
            console.error("Auth Error:", error);
            localStorage.removeItem('pos_is_logged_in');
            if (shield) shield.remove();
            await signOut(auth);
            window.showLoginError("Error: " + error.message);
            if(loginScreen) loginScreen.style.setProperty('display', 'flex', 'important');
        }
    } else { 
        localStorage.removeItem('pos_is_logged_in');
        if (shield) shield.remove();
        if(loginScreen) loginScreen.style.setProperty('display', 'flex', 'important'); 
    }
});

window.triggerLogout = () => {
    const modal = document.getElementById('logoutConfirmModal');
    if(modal) modal.classList.add('show');
};

window.closeLogoutModal = () => {
    const modal = document.getElementById('logoutConfirmModal');
    if(modal) modal.classList.remove('show');
};

window.executeLogout = () => {
    const btn = document.querySelector('#logoutConfirmModal button:last-child');
    if(btn) {
        btn.innerHTML = 'Wait <i class="ph-bold ph-spinner ph-spin"></i>';
        btn.disabled = true;
    }
    
    localStorage.removeItem('crave_hotel_name_cache');
    localStorage.removeItem('crave_restaurant_id_cache');
    localStorage.removeItem('pos_is_logged_in');
    
    signOut(auth).then(() => {
        window.closeLogoutModal();
        if(btn) {
            btn.innerHTML = 'Yes, Logout';
            btn.disabled = false;
        }
        location.reload();
    });
};

// ==========================================
// ✨ QRIO CUSTOM POPUP & CONFIRM ENGINE (REPLACES BROWSER ALERT/CONFIRM)
// ==========================================
window.closeQrioPopup = () => {
    const overlay = document.getElementById('qrioGlobalPopupOverlay');
    if (overlay) overlay.remove();
};

window.showQrioPopup = (rawMessage, customTitle = null, customType = null) => {
    window.closeQrioPopup();
    const msg = String(rawMessage || '').trim();
    const lower = msg.toLowerCase();

    let type = customType;
    if (!type) {
        if (lower.includes('permission') || lower.includes('failed') || lower.includes('error') || lower.includes('invalid') || lower.includes('incorrect')) {
            type = 'error';
        } else if (msg.startsWith('⚠️') || lower.includes('unpaid') || lower.includes('please enter') || lower.includes('already')) {
            type = 'warning';
        } else if (msg.includes('✅') || msg.includes('🎉') || lower.includes('success') || lower.includes('approved')) {
            type = 'success';
        } else {
            type = 'info';
        }
    }

    const themes = {
        error: {
            title: customTitle || 'Action Failed',
            icon: 'ph-fill ph-warning-octagon',
            iconBg: '#fee2e2',
            iconColor: '#dc2626',
            btnBg: 'linear-gradient(135deg, #ef4444, #dc2626)'
        },
        warning: {
            title: customTitle || 'Attention Required',
            icon: 'ph-fill ph-warning-circle',
            iconBg: '#fef3c7',
            iconColor: '#d97706',
            btnBg: 'linear-gradient(135deg, #f59e0b, #d97706)'
        },
        success: {
            title: customTitle || 'Done!',
            icon: 'ph-fill ph-check-circle',
            iconBg: '#dcfce7',
            iconColor: '#16a34a',
            btnBg: 'linear-gradient(135deg, #16a34a, #15803d)'
        },
        info: {
            title: customTitle || 'Notice',
            icon: 'ph-fill ph-info',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            btnBg: 'linear-gradient(135deg, #FF6B00, #FF3B30)'
        }
    };

    const cfg = themes[type] || themes.info;
    const cleanText = msg.replace(/^⚠️\s*/, '').replace(/\n/g, '<br>');

    const overlay = document.createElement('div');
    overlay.id = 'qrioGlobalPopupOverlay';
    overlay.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.62); backdrop-filter:blur(5px); z-index:9999999; display:flex; align-items:center; justify-content:center; padding:16px; animation:modalPop 0.2s ease-out;';
    overlay.onclick = (e) => {
        if (e.target === overlay) window.closeQrioPopup();
    };

    overlay.innerHTML = `
        <div style="background:#ffffff; width:370px; max-width:92vw; border-radius:22px; padding:24px 20px; text-align:center; box-shadow:0 25px 60px rgba(0,0,0,0.32); border:1px solid #f1f5f9; font-family:'Poppins',sans-serif;">
            <div style="width:58px; height:58px; border-radius:50%; background:${cfg.iconBg}; color:${cfg.iconColor}; display:flex; align-items:center; justify-content:center; font-size:30px; margin:0 auto 14px auto;">
                <i class="${cfg.icon}"></i>
            </div>
            <h3 style="margin:0 0 8px 0; font-size:18px; font-weight:800; color:#0f172a;">${cfg.title}</h3>
            <p style="margin:0 0 20px 0; font-size:13px; font-weight:500; color:#475569; line-height:1.55;">${cleanText}</p>
            <button type="button" id="qrioPopupOkBtn" onclick="closeQrioPopup()" style="width:100%; padding:12px 16px; border-radius:12px; border:none; background:${cfg.btnBg}; color:#ffffff; font-family:'Poppins',sans-serif; font-size:13.5px; font-weight:800; cursor:pointer; box-shadow:0 6px 16px rgba(0,0,0,0.14);">
                OK, Got It
            </button>
        </div>
    `;

    document.body.appendChild(overlay);
    const okBtn = document.getElementById('qrioPopupOkBtn');
    if (okBtn) okBtn.focus();
};

// Override default browser alert globally
window.alert = (message) => {
    window.showQrioPopup(message);
};

// Custom Promise-based Confirmation Popup (Replaces browser confirm)
window.qrioConfirm = ({ title = 'Are you sure?', message = '', confirmText = 'Yes, Confirm', cancelText = 'Cancel', danger = true } = {}) => {
    return new Promise((resolve) => {
        const existing = document.getElementById('qrioGlobalConfirmOverlay');
        if (existing) existing.remove();

        const overlay = document.createElement('div');
        overlay.id = 'qrioGlobalConfirmOverlay';
        overlay.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.62); backdrop-filter:blur(5px); z-index:9999999; display:flex; align-items:center; justify-content:center; padding:16px; animation:modalPop 0.2s ease-out;';

        const finish = (result) => {
            overlay.remove();
            resolve(result);
        };

        overlay.onclick = (e) => {
            if (e.target === overlay) finish(false);
        };

        const iconBg = danger ? '#fee2e2' : '#eff6ff';
        const iconColor = danger ? '#dc2626' : '#2563eb';
        const iconClass = danger ? 'ph-fill ph-trash' : 'ph-fill ph-question';
        const confirmBg = danger ? 'linear-gradient(135deg, #ef4444, #dc2626)' : 'linear-gradient(135deg, #16a34a, #15803d)';

        overlay.innerHTML = `
            <div style="background:#ffffff; width:360px; max-width:92vw; border-radius:22px; padding:24px 20px; text-align:center; box-shadow:0 25px 60px rgba(0,0,0,0.32); border:1px solid #f1f5f9; font-family:'Poppins',sans-serif;">
                <div style="width:58px; height:58px; border-radius:50%; background:${iconBg}; color:${iconColor}; display:flex; align-items:center; justify-content:center; font-size:28px; margin:0 auto 14px auto;">
                    <i class="${iconClass}"></i>
                </div>
                <h3 style="margin:0 0 8px 0; font-size:18px; font-weight:800; color:#0f172a;">${title}</h3>
                <p style="margin:0 0 20px 0; font-size:13px; font-weight:500; color:#475569; line-height:1.5;">${message}</p>
                <div style="display:flex; gap:10px;">
                    <button type="button" id="qrioConfirmNoBtn" style="flex:0.45; padding:11px; border-radius:12px; border:1px solid #cbd5e1; background:#f8fafc; color:#334155; font-family:'Poppins',sans-serif; font-size:13px; font-weight:700; cursor:pointer;">${cancelText}</button>
                    <button type="button" id="qrioConfirmYesBtn" style="flex:0.55; padding:11px; border-radius:12px; border:none; background:${confirmBg}; color:#ffffff; font-family:'Poppins',sans-serif; font-size:13px; font-weight:800; cursor:pointer;">${confirmText}</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        document.getElementById('qrioConfirmNoBtn').onclick = () => finish(false);
        document.getElementById('qrioConfirmYesBtn').onclick = () => finish(true);
    });
};
// ==========================================
// 🔊 SOUND & UTILS (SILENT AUDIO AUTOPLAY)
// ==========================================
let soundActivated = false;

window.enableAudioContext = () => {
    const orderAud = document.getElementById('orderSound');
    const waiterAud = document.getElementById('waiterSound');
    if(orderAud) orderAud.play().then(() => { orderAud.pause(); orderAud.currentTime = 0; }).catch(e=>{});
    if(waiterAud) waiterAud.play().then(() => { waiterAud.pause(); waiterAud.currentTime = 0; }).catch(e=>{});
    soundActivated = true;
};

document.addEventListener('click', () => {
    if (!soundActivated) {
        window.enableAudioContext();
    }
}, { once: true });

setInterval(() => {
    document.querySelectorAll('.time-ago-tracker').forEach(el => {
        const orderTime = parseInt(el.getAttribute('data-time'));
        const diffMins = Math.floor((Date.now() - orderTime) / 60000);
        let text = diffMins <= 0 ? 'Just now' : `${diffMins} min ago`;
       let color = diffMins >= 30 ? '#EF4444' : '#14213D'; // Premium Colors natively
        el.innerText = `⏱️ ${text}`;
        el.style.color = color;
    });
}, 60000);

// ==========================================
// 📊 CHARTS & CRM
// ==========================================
let revenueChartInstance = null;
window.allCompletedOrdersForChart = [];

window.updateRevenueChart = (completedOrders) => {
    const filterType = document.getElementById('chartFilter').value;
    let labels = []; let revenueData = [];
    const now = new Date(); const currentYear = now.getFullYear();

    if (filterType === 'weekly') {
        labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        revenueData = [0, 0, 0, 0, 0, 0, 0];
        completedOrders.forEach(o => {
            if(o.timestamp) {
                let dayIdx = o.timestamp.toDate().getDay() - 1; 
                if(dayIdx === -1) dayIdx = 6;
                revenueData[dayIdx] += o.totalAmount;
            }
        });
    } else if (filterType === 'monthly') {
        labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        revenueData = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        completedOrders.forEach(o => {
            if(o.timestamp && o.timestamp.toDate().getFullYear() === currentYear) revenueData[o.timestamp.toDate().getMonth()] += o.totalAmount;
        });
    } else if (filterType === 'yearly') {
        labels = [currentYear-4, currentYear-3, currentYear-2, currentYear-1, currentYear];
        revenueData = [0, 0, 0, 0, 0];
        completedOrders.forEach(o => {
            if(o.timestamp) {
                const idx = labels.indexOf(o.timestamp.toDate().getFullYear());
                if(idx !== -1) revenueData[idx] += o.totalAmount;
            }
        });
    }

    let maxRev = 0; let bestLabel = "";
    revenueData.forEach((rev, idx) => { if(rev > maxRev) { maxRev = rev; bestLabel = labels[idx]; } });

    const bestDayText = document.getElementById('best-day-text');
    if(bestDayText) {
        if(maxRev > 0) bestDayText.innerText = `🔥 Highest: ${bestLabel} (₹${maxRev})`;
        else bestDayText.innerText = `Waiting for sales...`;
    }

    const ctx = document.getElementById('revenueBarChart');
    if(!ctx) return;
    if(revenueChartInstance) revenueChartInstance.destroy();
    
    const isDark = document.body.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#F5F5F5' : '#1C1C1E';

    revenueChartInstance = new Chart(ctx, {
        type: 'bar', 
        data: { labels: labels, datasets: [{ label: 'Revenue (₹)', data: revenueData, backgroundColor: '#E53935', borderRadius: 6, borderWidth: 0 }] },
        options: {
            responsive: true, maintainAspectRatio: false,
            scales: { y: { display: false, grid: { display: false } }, x: { grid: { display: false }, ticks: { color: textColor, font: { family: 'Poppins', size: 10 } } } },
            plugins: { legend: { display: false }, datalabels: { anchor: 'end', align: 'top', color: textColor, font: { family: 'Poppins', weight: 'bold', size: 10 }, formatter: (value) => value > 0 ? `₹${value}` : '' } },
            layout: { padding: { top: 20 } } 
        }
    });
};

window.sendPromoWhatsApp = (phone) => {
    const msgInput = document.getElementById('promoMessage');
    const msg = encodeURIComponent(msgInput ? msgInput.value : "Hello! Visit us again soon!");
    window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
};

// ==========================================
// 🍔 MENU & INVENTORY & 3-TAB PIPELINE DATA
// ==========================================
let allMenuData = [];
let isInitialLoad = true;
window.adminActiveCat = 'All';

window.initAdminData = function() {
    if (typeof window.initInventorySync === 'function') window.initInventorySync();
    if (typeof window.initStaffSync === 'function') window.initStaffSync();
    if (typeof window.initOffersSync === 'function') window.initOffersSync();
    if (typeof window.initTablesSync === 'function') window.initTablesSync();
    const reportDateEl = document.getElementById('reportDate');
    const selectedDate = reportDateEl ? reportDateEl.value : new Date().toISOString().split('T')[0];

    const qMenu = query(collection(db, "menu_items"), where("restaurantId", "==", window.currentRestaurantId));
    onSnapshot(qMenu, (snap) => {
        const totalDishes = document.getElementById('total-dishes');
        if(totalDishes) totalDishes.innerText = snap.size;
        
        allMenuData = [];
        snap.forEach(doc => {
            let d = doc.data();
            d.id = doc.id;
            d.photo1 = (Array.isArray(d.images) && d.images[0]) ? d.images[0] : (d.photo1 || '');
            allMenuData.push(d);
        });
        window.allMenuItems = allMenuData;
        window.filterAdminMenu();
    });

    const qWaiter = query(collection(db, "waiter_calls"), where("restaurantId", "==", window.currentRestaurantId));
    onSnapshot(qWaiter, (waiterSnap) => {
        const actionContainer = document.getElementById('action-center-container');
        const actionList = document.getElementById('action-alerts-list');
        if(!actionContainer || !actionList) return;

        actionList.innerHTML = ''; let hasActions = false;

        waiterSnap.forEach(doc => {
            const d = doc.data();
            if(d.status === 'New') {
                hasActions = true;
                actionList.innerHTML += `
                    <div class="action-alert">
                        <div><span style="font-size:20px; margin-right:10px;">🛎️</span><strong style="color:var(--danger);">Table ${d.tableNumber}</strong> needs Waiter! <br><span style="font-size:11px; color:var(--text-sub); margin-left:30px;">Remark: ${d.remark || 'None'}</span></div>
                        <button onclick="resolveAction('waiter_calls', '${doc.id}')" style="background:var(--danger); color:white; border:none; padding:8px 16px; border-radius:12px; font-weight:bold; cursor:pointer;">Done ✓</button>
                    </div>
                `;
                const soundToggle = document.getElementById('soundToggle');
                if(soundToggle && soundToggle.checked && !isInitialLoad && soundActivated) {
                    const now = new Date(); const callTime = d.timestamp ? d.timestamp.toDate() : now;
                    if((now - callTime) < 120000) document.getElementById('waiterSound').play().catch(e=>{});
                }
            }
        });
        actionContainer.style.display = hasActions ? 'block' : 'none';
        if (hasActions && !isInitialLoad) {
            const liveView = document.getElementById('view-live-orders');
            const isLiveOpen = liveView && liveView.style.display !== 'none';
            const dotW = document.getElementById('dot-tab-waiter');
            if (dotW && (!isLiveOpen || window.activeLiveOrderTab !== 'waiter')) {
                dotW.style.display = 'inline-flex';
            }
        }
    });

    const qReviews = query(collection(db, "reviews"), where("restaurantId", "==", window.currentRestaurantId));
    onSnapshot(qReviews, (revSnap) => {
        const reviewsContainer = document.getElementById('reviews-feed-list');
        const avgBadge = document.getElementById('avg-rating-badge');

        let totalStars = 0;
        let count = 0;
        window.allReviewsData = [];
        if (reviewsContainer) reviewsContainer.innerHTML = '';

        revSnap.forEach(docSnap => {
            const r = docSnap.data();
            r.docId = docSnap.id;
            window.allReviewsData.push(r);

            count++;
            totalStars += (Number(r.rating) || 5);

            if (reviewsContainer) {
                const starsHTML = "★".repeat(r.rating || 5) + "☆".repeat(5 - (r.rating || 5));
                const dateStr = r.timestamp ? r.timestamp.toDate().toLocaleDateString('en-US', {day: 'numeric', month: 'short'}) : 'Recent';

                reviewsContainer.innerHTML += `
                    <div style="padding: 14px 20px; border-bottom: 1px solid var(--border); background: var(--bg-card); display: flex; flex-direction: column; gap: 6px;">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <span style="font-weight: 700; font-size: 13px; color: var(--text-main);"><i class="ph-fill ph-user" style="color: var(--primary);"></i> ${r.customerName || "Happy Customer"}</span>
                            <span style="font-size: 11px; color: var(--text-sub); font-weight: 600;">${dateStr}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <span style="color: #FF9F00; font-weight: 800; font-size: 14px; letter-spacing: 2px;">${starsHTML}</span>
                            <span style="font-size: 12px; color: var(--text-sub); font-style: italic;">"${r.comment || 'Great food & service!'}"</span>
                        </div>
                    </div>
                `;
            }
        });

        if (count === 0) {
            if (reviewsContainer) reviewsContainer.innerHTML = '<div style="padding: 30px; text-align: center; color: var(--text-sub); font-size: 13px;"><i class="ph-fill ph-star" style="font-size: 32px; opacity: 0.3; margin-bottom: 6px;"></i><br>No customer reviews received yet.</div>';
            if (avgBadge) avgBadge.innerText = "No Ratings";
        } else {
            const avg = (totalStars / count).toFixed(1);
            if (avgBadge) avgBadge.innerText = `${avg} ★ (${count})`;
        }

        if (typeof window.renderFullReviewsPage === 'function') window.renderFullReviewsPage();
    });
    
    // Helper: Detect Pure Veg / Non-Veg / Mixed Pill (Matching Pro Card UI)
    const getOrderDietMeta = (items) => {
        let hasVeg = false;
        let hasNonVeg = false;
        const nonVegRegex = /\b(chicken|mutton|egg|anda|fish|prawn|keema|beef|pork|non-veg|non veg|meat|crab|lamb)\b/i;

        (items || []).forEach(item => {
            const itemName = (item.name || '').trim().toLowerCase();
            const menuDish = allMenuData.find(m => (m.name || '').trim().toLowerCase() === itemName);
            let isNonVeg = false;

            if (menuDish) {
                if (menuDish.foodType === 'Non-Veg' || menuDish.isVeg === false || menuDish.veg === false || menuDish.category === 'Non-Veg') {
                    isNonVeg = true;
                }
            } else if (nonVegRegex.test(itemName)) {
                isNonVeg = true;
            }

            if (isNonVeg) hasNonVeg = true;
            else hasVeg = true;
        });

        if (hasVeg && hasNonVeg) {
            return `<span style="background:#f3e8ff; color:#7e22ce; border:1px solid #d8b4fe; padding:4px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-cooking-pot"></i> MIXED</span>`;
        }
        if (hasNonVeg) {
            return `<span style="background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; padding:4px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-bone"></i> NON-VEG</span>`;
        }
        return `<span style="background:#dcfce7; color:#15803d; border:1px solid #bbf7d0; padding:4px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-leaf"></i> PURE VEG</span>`;
    };

    // Helper: Status-Wise Card Colors & Top Pill (Purple = Kitchen, Green = Ready, Orange = Served/New)
    const getOrderStatusTheme = (status) => {
        const st = (status || '').toLowerCase();
        if (st === 'ready') {
            return {
                bg: 'linear-gradient(180deg, #dcfce7 0%, #f0fdf4 28%, #ffffff 65%)',
                border: '#22c55e',
                accent: '#16a34a',
                topBadge: `<span style="background:#16a34a; color:#ffffff; padding:4px 11px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:5px; letter-spacing:0.3px;"><i class="ph-fill ph-check-circle"></i> READY TO SERVE</span>`
            };
        }
        if (st === 'accepted' || st === 'preparing') {
            return {
                bg: 'linear-gradient(180deg, #ede9fe 0%, #f5f3ff 28%, #ffffff 65%)',
                border: '#8b5cf6',
                accent: '#7c3aed',
                topBadge: `<span style="background:#7c3aed; color:#ffffff; padding:4px 11px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:5px; letter-spacing:0.3px;"><i class="ph-fill ph-fork-knife"></i> IN KITCHEN</span>`
            };
        }
        if (st === 'served' || st === 'completed') {
            return {
                bg: 'linear-gradient(180deg, #ffedd5 0%, #fff7ed 28%, #ffffff 65%)',
                border: '#f97316',
                accent: '#ea580c',
                topBadge: `<span style="background:#f97316; color:#ffffff; padding:4px 11px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:5px; letter-spacing:0.3px;"><i class="ph-fill ph-fork-knife"></i> SERVED</span>`
            };
        }
        return {
            bg: 'linear-gradient(180deg, #ffedd5 0%, #fff7ed 28%, #ffffff 65%)',
            border: '#fb923c',
            accent: '#ea580c',
            topBadge: `<span style="background:#ea580c; color:#ffffff; padding:4px 11px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:5px; letter-spacing:0.3px;"><i class="ph-fill ph-bell-ringing"></i> NEW ORDER</span>`
        };
    };

    // Helper: Animated 4-Step Order Progress + Stage Banner
    window.qrioPrevOrderSteps = window.qrioPrevOrderSteps || {};

    window.animateOrderProgressBars = () => {
        requestAnimationFrame(() => {
            document.querySelectorAll('.qrio-progress-fill-track[data-target-pct]').forEach(track => {
                const target = track.getAttribute('data-target-pct');
                if (target !== null) track.style.width = target + '%';
            });
        });
    };

    const buildOrderProgressBar = (status, docId) => {
        const st = (status || '').toLowerCase();
        if (st === 'new' || st === 'pending' || st === 'cancelled') return '';

        let activeStep = 1;
        let targetPct = 0;
        let stageBanner = `<div style="background:#f3e8ff; color:#6d28d9; font-size:11px; font-weight:800; padding:6px 10px; border-radius:10px; text-align:center; margin-top:8px;">📋 Current Stage: Accepted</div>`;

        if (st === 'preparing') {
            activeStep = 2;
            targetPct = 33.33;
            stageBanner = `<div style="background:#f3e8ff; color:#6d28d9; font-size:11px; font-weight:800; padding:6px 10px; border-radius:10px; text-align:center; margin-top:8px;">🔥 Current Stage: Cooking</div>`;
        } else if (st === 'ready') {
            activeStep = 3;
            targetPct = 66.66;
            stageBanner = `<div style="background:#dcfce7; color:#15803d; font-size:11px; font-weight:800; padding:6px 10px; border-radius:10px; text-align:center; margin-top:8px;">✅ Ready for Pickup</div>`;
        } else if (st === 'served' || st === 'completed') {
            activeStep = 5;
            targetPct = 100;
            stageBanner = `<div style="background:#dcfce7; color:#15803d; font-size:11px; font-weight:800; padding:6px 10px; border-radius:10px; text-align:center; margin-top:8px;">✅ Food Served</div>`;
        }

        const prevPct = (docId && window.qrioPrevOrderSteps[docId] !== undefined)
            ? window.qrioPrevOrderSteps[docId]
            : targetPct;
        if (docId) window.qrioPrevOrderSteps[docId] = targetPct;

        const steps = [
            { num: 1, label: 'Accepted' },
            { num: 2, label: 'Cooking' },
            { num: 3, label: 'Ready' },
            { num: 4, label: 'Served' }
        ];

        const nodesHtml = steps.map(step => {
            const isCompleted = step.num < activeStep;
            const isCurrent = step.num === activeStep;
            const isCookingStep = isCurrent && step.num === 2;

            const circleBg = isCookingStep ? '#7c3aed' : ((isCompleted || isCurrent) ? '#16a34a' : '#cbd5e1');
            const circleInner = isCookingStep ? '<i class="ph-fill ph-cooking-pot" style="font-size:11px;"></i>' : '✓';
            const labelBg = isCookingStep ? '#ede9fe' : (isCurrent ? '#dcfce7' : 'transparent');
            const labelColor = isCookingStep ? '#6d28d9' : ((isCompleted || isCurrent) ? '#15803d' : '#64748b');
            const pulseClass = isCurrent ? (isCookingStep ? 'qrio-step-pulse-purple' : 'qrio-step-active-pulse') : '';

            return `
                <div style="display:flex; flex-direction:column; align-items:center; z-index:2; width:56px;">
                    <div class="${pulseClass}" style="width:22px; height:22px; border-radius:50%; background:${circleBg}; color:#ffffff; font-size:11px; font-weight:800; display:flex; align-items:center; justify-content:center; transition:all 0.35s ease;">
                        ${circleInner}
                    </div>
                    <span style="margin-top:4px; font-size:9.5px; font-weight:800; color:${labelColor}; background:${labelBg}; padding:1px 6px; border-radius:8px; white-space:nowrap;">${step.label}</span>
                </div>`;
        }).join('');

        return `
            <div style="width:100%; margin-bottom:10px; pointer-events:none; user-select:none;">
                <div style="font-size:11px; font-weight:800; color:#1e293b; margin-bottom:7px; display:flex; align-items:center; gap:5px;">
                    <i class="ph-bold ph-chart-bar" style="color:#6366f1; font-size:13px;"></i> Order Progress
                </div>
                <div style="position:relative; padding:2px 0;">
                    <div style="position:absolute; top:12px; left:28px; right:28px; height:2.5px; background:#e2e8f0; border-radius:4px; z-index:1; overflow:hidden;">
                        <div class="qrio-progress-fill-track" data-target-pct="${targetPct}" style="width:${prevPct}%; height:100%; background:linear-gradient(90deg, #16a34a, #4ade80, #16a34a); background-size:200% 100%; animation:qrioTrackShimmer 2s linear infinite; transition:width 0.65s cubic-bezier(0.22, 1, 0.36, 1);"></div>
                    </div>
                    <div style="display:flex; align-items:flex-start; justify-content:space-between; position:relative; z-index:2;">
                        ${nodesHtml}
                    </div>
                </div>
                ${stageBanner}
            </div>`;
    };

    // Helper: Capture & Smoothly Glide Neighboring Cards (FLIP Animation)
    const captureGridPositions = (container) => {
        const posMap = new Map();
        if (!container) return posMap;
        container.querySelectorAll('.order-card[data-order-doc]').forEach(card => {
            const id = card.getAttribute('data-order-doc');
            const rect = card.getBoundingClientRect();
            if (id && rect.width > 0 && rect.height > 0) {
                posMap.set(id, rect);
            }
        });
        return posMap;
    };

    const playGridFlipAnimation = (container, prevPosMap, animateEntrance = false) => {
        if (!container) return;
        const cards = Array.from(container.querySelectorAll('.order-card[data-order-doc]'));
        const movingCards = [];

        cards.forEach(card => {
            const id = card.getAttribute('data-order-doc');
            const oldRect = prevPosMap.get(id);
            const newRect = card.getBoundingClientRect();
            if (!newRect.width || !newRect.height) return;

            if (oldRect) {
                const dx = oldRect.left - newRect.left;
                const dy = oldRect.top - newRect.top;
                if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
                    card.style.setProperty('transition', 'none', 'important');
                    card.style.setProperty('transform', `translate(${dx}px, ${dy}px)`, 'important');
                    movingCards.push({ card, type: 'glide' });
                }
            } else if (animateEntrance) {
                card.style.setProperty('transition', 'none', 'important');
                card.style.setProperty('opacity', '0', 'important');
                card.style.setProperty('transform', 'scale(0.92) translateY(14px)', 'important');
                movingCards.push({ card, type: 'enter' });
            }
        });

        if (movingCards.length === 0) return;

        void container.offsetWidth;

        requestAnimationFrame(() => {
            movingCards.forEach(({ card, type }) => {
                if (type === 'glide') {
                    card.style.setProperty('transition', 'transform 0.48s cubic-bezier(0.22, 1, 0.36, 1)', 'important');
                    card.style.setProperty('transform', 'translate(0px, 0px)', 'important');
                } else {
                    card.style.setProperty('transition', 'opacity 0.4s ease, transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)', 'important');
                    card.style.setProperty('opacity', '1', 'important');
                    card.style.setProperty('transform', 'scale(1) translateY(0px)', 'important');
                }
            });

            setTimeout(() => {
                movingCards.forEach(({ card }) => {
                    card.style.removeProperty('transition');
                    card.style.removeProperty('transform');
                    card.style.removeProperty('opacity');
                });
            }, 520);
        });
    };

    // 3. 🚨 3-TAB PIPELINE ORDERS BOUNCER & SAAS ANALYTICS
    const qLive = query(collection(db, "orders"), where("restaurantId", "==", window.currentRestaurantId));
    onSnapshot(qLive, (snap) => {
        const newList = document.getElementById('admin-new-orders');
        const activeList = document.getElementById('admin-active-orders');
        const unpaidList = document.getElementById('admin-unpaid-orders');
        
        if(!newList || !activeList) return;

     const prevNewPos = captureGridPositions(newList);
     const prevActivePos = captureGridPositions(activeList);
     const prevUnpaidPos = captureGridPositions(unpaidList);

     newList.innerHTML = '';
     activeList.innerHTML = '';
     if (unpaidList) unpaidList.innerHTML = '';
        
        let newCount = 0; let kitchenCount = 0; let pastCount = 0;
        let unpaidCount = 0; let unpaidTotalAmt = 0;
        let totalRev = 0; let allTimeRev = 0; let validOrdersCount = 0;
        window.crmCustomersMap.clear(); 
        window.allCompletedOrdersForChart = []; 

        let saasPending = 0; let saasPreparing = 0; let saasServed = 0; let saasCancelled = 0;
        let revWeek = 0; let revMonth = 0; let dishCount = {}; 

        let allOrders = [];
        snap.forEach((doc) => {
            let d = doc.data();
            d.docId = doc.id;
            allOrders.push(d);
        });

        allOrders.sort((a, b) => {
            const timeA = a.timestamp ? a.timestamp.toMillis() : 0;
            const timeB = b.timestamp ? b.timestamp.toMillis() : 0;
            return timeB - timeA;
        });

        allOrders.forEach((data) => {
            const date = data.timestamp ? data.timestamp.toDate() : new Date();
            const todayDate = new Date();
            const isToday = date.getDate() === todayDate.getDate() && date.getMonth() === todayDate.getMonth() && date.getFullYear() === todayDate.getFullYear();
            const orderDateStr = toLocalDateStr(date);
            const stLower = (data.status || '').toLowerCase();

            if (stLower !== 'cancelled') {
                validOrdersCount++;
            }

            if(data.customerPhone && data.customerPhone !== "N/A") {
                let phoneStr = String(data.customerPhone).replace(/\D/g, '');
                if(phoneStr.length >= 10) {
                    if(phoneStr.length === 10) phoneStr = '91' + phoneStr;
                    
                    if (!window.crmCustomersMap.has(phoneStr)) {
                        window.crmCustomersMap.set(phoneStr, {
                            name: data.customerName || "Customer",
                            phone: phoneStr,
                            totalSpend: 0,
                            orderCount: 0,
                            ordersList: [],
                            dishCount: {}
                        });
                    }
                    const cust = window.crmCustomersMap.get(phoneStr);
                    if (data.customerName && data.customerName !== "Customer") cust.name = data.customerName;
                    
                    if (stLower !== 'cancelled' && (data.status === 'Completed' || data.status === 'Served' || data.isPaid === true)) {
                        cust.totalSpend += (Number(data.totalAmount) || 0);
                        cust.orderCount += 1;
                        cust.ordersList.unshift(data);
                        (data.items || []).forEach(item => {
                            cust.dishCount[item.name] = (cust.dishCount[item.name] || 0) + (item.qty || 1);
                        });
                    }
                }
            }

            if (isToday) {
                if (data.status === 'New') saasPending++;
                if (data.status === 'Accepted' || data.status === 'Preparing') saasPreparing++;
                if (data.status === 'Completed' || data.status === 'Served') saasServed++;
                if (data.status === 'Cancelled') saasCancelled++;
            }

            if (stLower !== 'cancelled' && (data.status === 'Completed' || data.status === 'Served' || data.isPaid === true)) {
                const amt = Number(data.totalAmount) || 0;
                allTimeRev += amt;
                window.allCompletedOrdersForChart.unshift(data); 
                if(orderDateStr === selectedDate) totalRev += amt;
                
                const diffTime = Math.abs(todayDate - date);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
                if (diffDays <= 7) revWeek += amt;
                if (date.getMonth() === todayDate.getMonth() && date.getFullYear() === todayDate.getFullYear()) {
                    revMonth += amt;
                }
                if(data.items) {
                    data.items.forEach(item => { dishCount[item.name] = (dishCount[item.name] || 0) + (Number(item.qty) || 1); });
                }
            }

            const isPaid = data.isPaid === true;
            const dietPillHtml = getOrderDietMeta(data.items);
            const theme = getOrderStatusTheme(data.status);
            const cardInlineTheme = `background: ${theme.bg} !important; border: 1.5px solid ${theme.border} !important; border-radius: 18px !important; padding: 14px !important; box-shadow: 0 6px 18px rgba(0,0,0,0.05) !important;`;

            const orderItemsArr = data.items || [];
            const totalItemQty = orderItemsArr.reduce((s, it) => s + (Number(it.qty) || 1), 0);
            let itemsHTML = '';
            orderItemsArr.forEach((item, idx) => {
                const isExtra = idx >= 3;
                const cleanVar = (item.variant || '').replace(/^\(|\)$/g, '').trim();
                const matchedDish = allMenuData.find(m => (m.name || '').trim().toLowerCase() === (item.name || '').trim().toLowerCase());
                const hasPortions = matchedDish && (Number(matchedDish.priceHalf) > 0 || Number(matchedDish.pricePiece) > 0);
                const portionTag = cleanVar ? `(${cleanVar})` : (hasPortions ? '(Full)' : '');

                itemsHTML += `<div class="${isExtra ? 'qrio-extra-item' : ''}" style="display:${isExtra ? 'none' : 'flex'}; justify-content:space-between; align-items:center; padding:5px 0; font-size:12.5px; color:#1e293b;">
                    <span><b>${item.qty} ×</b> ${item.name} <span style="color:#64748b; font-size:11px; font-weight:700;">${portionTag}</span></span>
                    <span style="font-weight:700;">₹${item.price * item.qty}</span>
                </div>`;
            });
            if (orderItemsArr.length > 3) {
                itemsHTML += `<button type="button" class="qrio-expand-items-btn" data-expanded="false" onclick="toggleOrderCardItems(this)">+${orderItemsArr.length - 3} More Items <i class="ph-bold ph-caret-down"></i></button>`;
            }

            const notesHtml = (data.chefNotes && data.chefNotes !== "None" && data.chefNotes.trim() !== "") 
                ? `<div style="background:#fff7ed; border:1px solid #fed7aa; padding:8px 11px; border-radius:12px; margin-top:8px; display:flex; align-items:flex-start; gap:8px;">
                    <span style="width:20px; height:20px; border-radius:50%; background:#f97316; color:#fff; font-size:11px; font-weight:900; display:flex; align-items:center; justify-content:center; flex-shrink:0; margin-top:1px;">!</span>
                    <div style="font-size:11.5px; line-height:1.35;">
                        <strong style="color:#c2410c; display:block;">Special Instructions</strong>
                        <span style="color:#334155; font-weight:600;">${data.chefNotes}</span>
                    </div>
                   </div>` 
                : '';

            const progressStepperHtml = buildOrderProgressBar(data.status, data.docId);
            const cardTypeClass = data.orderType === 'Takeaway' ? 'type-takeaway' : 'type-dinein';
            const bigTitle = data.orderType === 'Takeaway' ? 'PARCEL' : `T-${String(data.tableNumber || '0').padStart(2, '0')}`;
            const shortOrderId = (data.docId || '').slice(-4).toUpperCase();

            let diffMins = Math.floor((Date.now() - date.getTime()) / 60000);
            let waitText = diffMins <= 0 ? 'Just now' : `${diffMins} min ago`;
            let waitColor = diffMins >= 15 ? '#dc2626' : '#64748b';
            const custLabel = (data.customerName && data.customerName !== 'N/A') ? ` • 👤 ${data.customerName}` : '';
            const phoneLink = (data.customerPhone && data.customerPhone !== "N/A") ? `<a href="tel:${data.customerPhone}" style="color:${theme.accent}; font-size:14px; margin-left:4px;"><i class="ph-bold ph-phone-call"></i></a>` : '';

            let paidBadgeHTML = '';
            if (!isPaid && data.paymentPending === true) {
                paidBadgeHTML = `<span style="background:#fef3c7; color:#b45309; border:1px solid #f59e0b; padding:4px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-bold ph-spinner ph-spin"></i> VERIFY UPI</span>`;
            } else if (isPaid) {
                const modeLabel = (data.paymentMethod || '').toUpperCase() === 'UPI' ? ' • UPI' : ' • CASH';
                paidBadgeHTML = `<button type="button" onclick="toggleOrderPayment('${data.docId}', true, event)" style="background:#16a34a; color:#ffffff; border:none; padding:4px 11px; border-radius:20px; font-size:10.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-credit-card"></i> PAID${modeLabel}</button>`;
            } else {
                paidBadgeHTML = `<button type="button" onclick="toggleOrderPayment('${data.docId}', false, event)" style="background:#ef4444; color:#ffffff; border:none; padding:4px 11px; border-radius:20px; font-size:10.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-credit-card"></i> UNPAID</button>`;
            }

            const headerAndItemsBox = `
                <div>
                    <!-- Top Row: Status Badge + Time -->
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        ${theme.topBadge}
                        <span class="time-ago-tracker" data-time="${date.getTime()}" style="font-size:11px; font-weight:700; color:${waitColor};">⏱️ ${waitText}</span>
                    </div>

                    <!-- Big Table Number + Diet Pill -->
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                        <div>
                            <div style="font-size:24px; font-weight:900; color:#0f172a; line-height:1.1; letter-spacing:-0.5px;">${bigTitle}</div>
                            <div style="font-size:11px; font-weight:600; color:#64748b; margin-top:2px;">Order #${shortOrderId}${custLabel}${phoneLink}</div>
                        </div>
                        ${dietPillHtml}
                    </div>

                    <!-- Payment Status Pill -->
                    <div style="margin-bottom:10px;">${paidBadgeHTML}</div>

                    <!-- Inner White Items + Total Box -->
                    <div style="background:rgba(255,255,255,0.92); border:1px solid rgba(0,0,0,0.06); border-radius:14px; padding:10px 12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:7px; margin-bottom:6px; border-bottom:1px solid #f1f5f9;">
                            <span style="font-size:12px; font-weight:800; color:#1e293b; display:inline-flex; align-items:center; gap:5px;">
                                <i class="ph-fill ph-shopping-bag" style="color:${theme.accent}; font-size:14px;"></i> Items (${orderItemsArr.length})
                            </span>
                            <span style="font-size:18px; font-weight:900; color:${theme.accent};">₹${data.totalAmount}</span>
                        </div>
                        ${itemsHTML}
                    </div>
                    ${notesHtml}
                </div>`;

            // 💰 DEDICATED UNPAID BILLS TAB (BILLING THEME + COMPACT STAGE TAG + SMOOTH EXIT ANIMATION)
            if (!isPaid && data.status !== 'Cancelled' && unpaidList) {
                unpaidCount++;
                unpaidTotalAmt += (Number(data.totalAmount) || 0);

                const stLower = (data.status || '').toLowerCase();
                let stageMiniPill = `<span style="background:#fef3c7; color:#b45309; padding:3px 9px; border-radius:20px; font-size:10px; font-weight:800;">🔔 New</span>`;
                if (stLower === 'accepted' || stLower === 'preparing') {
                    stageMiniPill = `<span style="background:#ede9fe; color:#6d28d9; padding:3px 9px; border-radius:20px; font-size:10px; font-weight:800;">🍳 Cooking</span>`;
                } else if (stLower === 'ready') {
                    stageMiniPill = `<span style="background:#dcfce7; color:#15803d; padding:3px 9px; border-radius:20px; font-size:10px; font-weight:800;">✅ Ready</span>`;
                } else if (stLower === 'served' || stLower === 'completed') {
                    stageMiniPill = `<span style="background:#e0f2fe; color:#0369a1; padding:3px 9px; border-radius:20px; font-size:10px; font-weight:800;">🍽️ Served</span>`;
                }

                const unpaidCardTheme = `background: linear-gradient(180deg, #ffe4e6 0%, #fff1f2 26%, #ffffff 62%) !important; border: 1.5px solid #f43f5e !important; border-radius: 18px !important; padding: 14px !important; box-shadow: 0 6px 18px rgba(244, 63, 94, 0.08) !important;`;

                unpaidList.innerHTML += `
                    <div class="order-card premium-hover ${cardTypeClass}" data-order-doc="${data.docId}" style="${unpaidCardTheme}">
                        <div>
                            <!-- Top Row: Payment Due + Current Food Stage + Time -->
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px;">
                                <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                                    <span style="background:#e11d48; color:#ffffff; padding:4px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px; letter-spacing:0.3px;">
                                        <i class="ph-fill ph-warning-circle"></i> PAYMENT DUE
                                    </span>
                                    ${stageMiniPill}
                                </div>
                                <span class="time-ago-tracker" data-time="${date.getTime()}" style="font-size:11px; font-weight:700; color:${waitColor}; white-space:nowrap;">⏱️ ${waitText}</span>
                            </div>

                            <!-- Big Table Number + Diet Pill -->
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px;">
                                <div>
                                    <div style="font-size:24px; font-weight:900; color:#0f172a; line-height:1.1; letter-spacing:-0.5px;">${bigTitle}</div>
                                    <div style="font-size:11px; font-weight:600; color:#64748b; margin-top:2px;">Order #${shortOrderId}${custLabel}${phoneLink}</div>
                                </div>
                                ${dietPillHtml}
                            </div>

                            <!-- Inner White Items + Total Box -->
                            <div style="background:rgba(255,255,255,0.95); border:1px solid rgba(244,63,94,0.14); border-radius:14px; padding:10px 12px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:7px; margin-bottom:6px; border-bottom:1px solid #f1f5f9;">
                                    <span style="font-size:12px; font-weight:800; color:#1e293b; display:inline-flex; align-items:center; gap:5px;">
                                        <i class="ph-fill ph-receipt" style="color:#e11d48; font-size:14px;"></i> Items (${orderItemsArr.length})
                                    </span>
                                    <span style="font-size:18px; font-weight:900; color:#e11d48;">₹${data.totalAmount}</span>
                                </div>
                                ${itemsHTML}
                            </div>
                            ${notesHtml}
                        </div>

                        <div class="qrio-card-footer" style="margin-top:12px; padding-top:10px; border-top:1px dashed rgba(244,63,94,0.25);">
                            <div class="qrio-action-btn-row">
                                <button type="button" onclick="printBill('${data.docId}')" style="background:#ffffff; color:#1e293b; border:1px solid #cbd5e1; padding:9px 12px; border-radius:10px; font-size:12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:4px; white-space:nowrap;">
                                    <i class="ph-bold ph-printer"></i> Bill
                                </button>
                                <button type="button" onclick="markUnpaidCardPaid('${data.docId}', this, event)" style="flex:1; background:#16a34a; color:#ffffff; border:none; padding:9px 12px; border-radius:10px; font-size:12.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:5px; white-space:nowrap; box-shadow:0 4px 12px rgba(22,163,74,0.25); transition:0.2s;">
                                    ✓ Mark Paid (₹${data.totalAmount})
                                </button>
                            </div>
                        </div>
                    </div>`;
            }

            // 🔥 ACTIVE PIPELINE CARDS (NEW INCOMING & ACTIVE IN KITCHEN)
            if(data.status === 'New' || data.status === 'Accepted' || data.status === 'Preparing' || data.status === 'Ready') {
                let paymentVerificationHtml = '';
                if (!isPaid && data.paymentPending === true) {
                    paymentVerificationHtml = `
                    <div style="background: rgba(255, 159, 0, 0.12); border: 1px dashed #f59e0b; padding: 8px; border-radius: 10px; margin-top: 8px; text-align: center;">
                        <div style="font-size: 11px; font-weight: 800; color: #b45309; margin-bottom: 6px;">⚠️ Verify UPI Payment Received?</div>
                        <div style="display: flex; gap: 6px;">
                            <button onclick="verifyCustomerPayment('${data.docId}', true)" style="flex: 1; background: #16a34a; color: white; border: none; padding: 6px; border-radius: 7px; font-weight: 700; font-size: 11px; cursor: pointer;">✓ Yes</button>
                            <button onclick="verifyCustomerPayment('${data.docId}', false)" style="flex: 1; background: #ef4444; color: white; border: none; padding: 6px; border-radius: 7px; font-weight: 700; font-size: 11px; cursor: pointer;">✗ No</button>
                        </div>
                    </div>`;
                }

                const utilBtn = "background:#ffffff; color:#1e293b; border:1px solid #cbd5e1; padding:8px 9px; border-radius:10px; font-size:11.5px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:4px; white-space:nowrap; flex-shrink:0;";
                const mainBtn = "flex:1; color:#ffffff; border:none; padding:9px 10px; border-radius:10px; font-size:12px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:5px; white-space:nowrap;";

                let actionButtons = '';
                if(data.status === 'New') {
                    actionButtons = `
                        <button type="button" onclick="updateOrderStatus('${data.docId}', 'Cancelled')" style="background:#fee2e2; color:#dc2626; border:1px solid #fecaca; padding:8px 11px; border-radius:10px; font-size:13px; font-weight:800; cursor:pointer;"><i class="ph-bold ph-x"></i></button>
                        <button type="button" onclick="updateOrderStatus('${data.docId}', 'Accepted')" style="${mainBtn} background:#16a34a;">✓ Accept Order</button>`;
                } else if(data.status === 'Accepted') {
                    actionButtons = `
                        <button type="button" onclick="printKOT('${data.docId}')" style="${utilBtn}"><i class="ph-bold ph-printer"></i> KOT</button>
                        <button type="button" onclick="printBill('${data.docId}')" style="${utilBtn}"><i class="ph-bold ph-receipt"></i> Bill</button>
                        <button type="button" onclick="updateOrderStatus('${data.docId}', 'Preparing')" style="${mainBtn} background:#7c3aed;">🍳 Start Cook</button>`;
                } else if(data.status === 'Preparing') {
                    actionButtons = `
                        <button type="button" onclick="printKOT('${data.docId}')" style="${utilBtn}"><i class="ph-bold ph-printer"></i> KOT</button>
                        <button type="button" onclick="printBill('${data.docId}')" style="${utilBtn}"><i class="ph-bold ph-receipt"></i> Bill</button>
                        <button type="button" onclick="updateOrderStatus('${data.docId}', 'Ready')" style="${mainBtn} background:#7c3aed;">✓ Mark Ready</button>`;
                } else if(data.status === 'Ready') {
                    actionButtons = `
                        <button type="button" onclick="printKOT('${data.docId}')" style="${utilBtn}"><i class="ph-bold ph-printer"></i> KOT</button>
                        <button type="button" onclick="printBill('${data.docId}')" style="${utilBtn}"><i class="ph-bold ph-receipt"></i> Bill</button>
                        <button type="button" onclick="updateOrderStatus('${data.docId}', 'Served')" style="${mainBtn} background:#16a34a;">✓ Mark Served</button>`;
                }

                let cardHtml = `
                 <div class="order-card premium-hover ${cardTypeClass} ${isPaid ? 'card-paid-done' : ''}" data-order-doc="${data.docId}" style="${cardInlineTheme}">
                        <div>
                            ${headerAndItemsBox}
                            ${paymentVerificationHtml}
                        </div>
                        <div class="qrio-card-footer" style="margin-top:12px; padding-top:10px; border-top:1px dashed rgba(0,0,0,0.1);">
                            ${progressStepperHtml}
                            <div class="qrio-action-btn-row">${actionButtons}</div>
                        </div>
                    </div>`;

                if (data.status === 'New') {
                    newCount++;
                    newList.innerHTML += cardHtml;
                    const soundToggle = document.getElementById('soundToggle');
                    if(soundToggle && soundToggle.checked && !isInitialLoad && soundActivated) {
                        if((new Date() - date) < 120000) document.getElementById('orderSound').play().catch(e=>{});
                    }
                    if (!isInitialLoad) {
                        const liveView = document.getElementById('view-live-orders');
                        const isLiveOpen = liveView && liveView.style.display !== 'none';
                        const dotN = document.getElementById('dot-tab-new');
                        if (dotN && (!isLiveOpen || window.activeLiveOrderTab !== 'new')) {
                            dotN.style.display = 'inline-flex';
                        }
                    }
                } else {
                    kitchenCount++;
                    activeList.innerHTML += cardHtml;
                }
            } else if (orderDateStr === selectedDate) {
                pastCount++;
            }
        });

        const wasBooted = !isInitialLoad;
        isInitialLoad = false;
        window.animateOrderProgressBars();
        playGridFlipAnimation(newList, prevNewPos, wasBooted);
        playGridFlipAnimation(activeList, prevActivePos, wasBooted);
        playGridFlipAnimation(unpaidList, prevUnpaidPos, wasBooted);
        
        const bNew = document.getElementById('badge-new-count');
        const bActive = document.getElementById('badge-active-count');
        const bPast = document.getElementById('badge-past-count');
        const bUnpaid = document.getElementById('badge-unpaid-count');
        const unpaidTotalLabel = document.getElementById('unpaid-total-cash-label');

        const bellBadge = document.getElementById('nav-bell-badge');
        if (bellBadge) {
            bellBadge.innerText = newCount;
            bellBadge.style.display = newCount > 0 ? 'flex' : 'none';
        }
        if(bNew) bNew.innerText = newCount;
        if(bActive) bActive.innerText = kitchenCount;
        if(bPast) bPast.innerText = pastCount;
        if(bUnpaid) bUnpaid.innerText = unpaidCount;
        if(unpaidTotalLabel) unpaidTotalLabel.innerText = `Total Pending: ₹${unpaidTotalAmt.toLocaleString('en-IN')}`;

        const pSale = document.getElementById('pulse-today-sale');
        const pTotal = document.getElementById('pulse-total-orders');
        const pActive = document.getElementById('pulse-kitchen-active');
        if(pSale) pSale.innerText = '₹' + totalRev;
        if(pTotal) pTotal.innerText = saasPending + saasPreparing + saasServed + saasCancelled;
        if(pActive) pActive.innerText = kitchenCount;

        const totOrders = document.getElementById('total-orders');
        const totRev = document.getElementById('total-revenue');
        if(totOrders) totOrders.innerText = validOrdersCount;
        if(totRev) totRev.innerText = '₹' + allTimeRev;

        const setStat = (id, val, prefix = "") => {
            const el = document.getElementById(id);
            if(el) {
                el.classList.remove('skeleton');
                let start = 0;
                const duration = 1000; 
                const stepTime = Math.abs(Math.floor(duration / (val || 1)));
                if(val === 0) { el.innerText = prefix + val; return; }
                const timer = setInterval(() => {
                    start += Math.ceil(val / 20);
                    if(start >= val) { start = val; clearInterval(timer); }
                    el.innerText = prefix + start;
                }, stepTime);
            }
        };

        setStat('saas-total-orders', saasPending + saasPreparing + saasServed + saasCancelled);
        setStat('saas-pending', saasPending);
        setStat('saas-preparing', saasPreparing);
        setStat('saas-served', saasServed);
        setStat('saas-cancelled', saasCancelled);
        setStat('rev-today', totalRev, "₹");
        setStat('rev-week', revWeek, "₹");
        setStat('rev-month', revMonth, "₹");

        let topDish = Object.keys(dishCount).sort((a,b) => dishCount[b] - dishCount[a])[0];
        const topDishEl = document.getElementById('top-dish-name');
        if(topDishEl) {
            topDishEl.classList.remove('skeleton');
            topDishEl.innerText = topDish ? `${topDish} (${dishCount[topDish]} sold)` : "Need more orders";
        }
        
        const topCatEl = document.getElementById('top-cat-name');
        if(topCatEl) {
            topCatEl.classList.remove('skeleton');
            topCatEl.innerText = topDish ? "Trending 🔥" : "Need more orders";
        }

        if(window.updateRevenueChart) window.updateRevenueChart(window.allCompletedOrdersForChart);
        
        if(newList.innerHTML === '') newList.innerHTML = '<div style="grid-column:1/-1; padding: 50px 20px; text-align: center; color: var(--text-sub);"><i class="ph-fill ph-bell-slash" style="font-size:40px; opacity:0.3; margin-bottom:10px;"></i><br><span style="font-size: 14px; font-weight:600;">No new incoming orders right now.</span></div>';
        if(activeList.innerHTML === '') activeList.innerHTML = '<div style="grid-column:1/-1; padding: 50px 20px; text-align: center; color: var(--text-sub);"><i class="ph-fill ph-check-circle" style="font-size:40px; color:var(--success); opacity:0.5; margin-bottom:10px;"></i><br><span style="font-size: 14px; font-weight:600;">Kitchen is clear! No cooking pending. 🎉</span></div>';
        if(unpaidList && unpaidList.innerHTML === '') unpaidList.innerHTML = '<div style="grid-column:1/-1; padding: 50px 20px; text-align: center; color: var(--text-sub);"><i class="ph-duotone ph-seal-check" style="font-size:46px; color:#16a34a; display:block; margin-bottom:10px;"></i><strong style="font-size:15px; color:var(--text-main); display:block;">All Bills Cleared!</strong><span style="font-size:13px;">Zero unpaid orders pending right now.</span></div>';

        const totCustomers = document.getElementById('total-customers');
        if(totCustomers) totCustomers.innerText = window.crmCustomersMap.size;
        
        // 🔥 MASTER ORDERS LIST UPDATE, TABLES & CRM TABLE RENDER
     window.allOrdersMaster = allOrders;
     if (typeof window.renderDashboardRecentOrders === 'function') window.renderDashboardRecentOrders();
     window.renderPastOrdersList();
     if (typeof window.renderTables === 'function') window.renderTables();

        const crmBody = document.getElementById('crm-body');
        if(crmBody) {
            crmBody.innerHTML = '';
            if(window.crmCustomersMap.size === 0) { 
                crmBody.innerHTML = '<div style="padding:40px 20px; text-align:center; color:var(--text-sub);"><i class="ph-fill ph-users-slash" style="font-size:40px; opacity:0.3; margin-bottom:10px;"></i><br><span style="font-size:13px; font-weight:600;">No customer phone numbers collected yet.</span></div>'; 
            } else {
                window.crmCustomersMap.forEach((c, phoneKey) => {
                    crmBody.innerHTML += `
                        <div class="crm-customer-row premium-hover" onclick="openCustomerHistory('${phoneKey}')" style="cursor: pointer; display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; border-bottom: 1px solid var(--border); background: var(--bg-card); margin-bottom: 8px; border-radius: 14px;">
                            <div>
                                <div style="font-weight: 700; font-size: 15px; color: var(--text-main); margin-bottom: 4px; display: flex; align-items: center; gap: 6px;">
                                    <i class="ph-fill ph-user-circle" style="color: var(--primary);"></i> ${c.name}
                                </div>
                                <div style="font-size: 12px; font-weight: 600; color: var(--text-sub);">
                                    <i class="ph-fill ph-phone" style="color: var(--info);"></i> +${c.phone} • <span style="color: var(--success); font-weight: 800;">₹${c.totalSpend} (${c.orderCount} orders)</span>
                                </div>
                            </div>
                            <button class="btn-wa" onclick="event.stopPropagation(); sendPromoWhatsApp('${c.phone}')" style="background: rgba(37, 211, 102, 0.15); color: #25D366; border: 1px solid rgba(37, 211, 102, 0.3); padding: 8px 12px; border-radius: 10px; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 6px;">
                                <i class="ph-bold ph-paper-plane-right"></i> Promo
                            </button>
                        </div>
                    `;
                });
            }
        }
    });
};

window.openPaymentModePicker = ({ title = 'Select Payment Mode', amountText = '', onSelect }) => {
    const existing = document.getElementById('qrioPayModeOverlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'qrioPayModeOverlay';
    overlay.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.62); backdrop-filter:blur(5px); z-index:9999999; display:flex; align-items:center; justify-content:center; padding:16px; animation:modalPop 0.2s ease-out;';
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

    overlay.innerHTML = `
        <div style="background:#ffffff; width:360px; max-width:92vw; border-radius:22px; padding:24px 20px; text-align:center; box-shadow:0 25px 60px rgba(0,0,0,0.32); font-family:'Poppins',sans-serif;">
            <div style="width:54px; height:54px; border-radius:50%; background:#dcfce7; color:#16a34a; display:flex; align-items:center; justify-content:center; font-size:28px; margin:0 auto 12px auto;">
                <i class="ph-fill ph-wallet"></i>
            </div>
            <h3 style="margin:0 0 6px 0; font-size:18px; font-weight:800; color:#0f172a;">${title}</h3>
            <p style="margin:0 0 18px 0; font-size:13px; font-weight:600; color:#475569;">${amountText ? `Amount: <strong style="color:#16a34a;">${amountText}</strong> • ` : ''}How did the customer pay?</p>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
                <button type="button" id="qrioPickCashBtn" style="padding:14px 10px; border-radius:14px; border:1.5px solid #a7f3d0; background:#ecfdf5; color:#047857; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:5px;">
                    <i class="ph-fill ph-money" style="font-size:24px;"></i> Cash
                </button>
                <button type="button" id="qrioPickUpiBtn" style="padding:14px 10px; border-radius:14px; border:1.5px solid #bfdbfe; background:#eff6ff; color:#1d4ed8; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:5px;">
                    <i class="ph-fill ph-qr-code" style="font-size:24px;"></i> UPI / Online
                </button>
            </div>
            <button type="button" onclick="document.getElementById('qrioPayModeOverlay').remove()" style="width:100%; padding:10px; border-radius:10px; border:none; background:#f1f5f9; color:#475569; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:700; cursor:pointer;">Cancel</button>
        </div>
    `;

    document.body.appendChild(overlay);
    document.getElementById('qrioPickCashBtn').onclick = () => { overlay.remove(); onSelect('Cash'); };
    document.getElementById('qrioPickUpiBtn').onclick = () => { overlay.remove(); onSelect('UPI'); };
};

window.markUnpaidCardPaid = (orderId, btn, event) => {
    if (event) event.stopPropagation();
    const targetOrder = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    const card = btn ? btn.closest('.order-card') : null;

    const finalizePaid = async (chosenMethod) => {
        if (btn) {
            btn.disabled = true;
            btn.style.background = '#15803d';
            btn.innerHTML = `✅ PAID (${chosenMethod})!`;
        }
        if (card) {
            card.style.setProperty('border-color', '#22c55e', 'important');
            card.style.setProperty('background', 'linear-gradient(180deg, #dcfce7 0%, #f0fdf4 100%)', 'important');
            setTimeout(() => {
                card.style.setProperty('transition', 'opacity 0.4s ease, transform 0.4s ease', 'important');
                card.style.setProperty('opacity', '0', 'important');
                card.style.setProperty('transform', 'scale(0.88) translateY(-14px)', 'important');
            }, 150);
        }
        setTimeout(async () => {
            try {
                await updateDoc(doc(db, "orders", orderId), {
                    isPaid: true,
                    paymentPending: false,
                    paymentMethod: chosenMethod
                });
            } catch (e) {
                alert("Payment update failed: " + e.message);
            }
        }, 480);
    };

    if (targetOrder && targetOrder.paymentPending === true) {
        finalizePaid('UPI');
        return;
    }

    window.openPaymentModePicker({
        title: 'Mark Bill Paid',
        amountText: targetOrder ? `₹${targetOrder.totalAmount}` : '',
        onSelect: finalizePaid
    });
};

window.toggleOrderPayment = (orderId, isCurrentlyPaid, event) => {
    if (event) event.stopPropagation();
    const targetOrder = (window.allOrdersMaster || []).find(o => o.docId === orderId);

    if (!isCurrentlyPaid) {
        window.openPaymentModePicker({
            title: 'Confirm Payment Received',
            amountText: targetOrder ? `₹${targetOrder.totalAmount}` : '',
            onSelect: async (chosenMethod) => {
                try {
                    await updateDoc(doc(db, "orders", orderId), {
                        isPaid: true,
                        paymentPending: false,
                        paymentMethod: chosenMethod
                    });
                } catch (e) {
                    alert("Payment status update failed: " + e.message);
                }
            }
        });
    } else {
        window.qrioConfirm({
            title: 'Mark as Unpaid?',
            message: 'Are you sure you want to revert this order back to <b>UNPAID</b>?',
            confirmText: 'Yes, Mark Unpaid'
        }).then(async (ok) => {
            if (!ok) return;
            try {
                await updateDoc(doc(db, "orders", orderId), { isPaid: false });
            } catch (e) {
                alert("Payment status update failed: " + e.message);
            }
        });
    }
};

window.adminDietFilter = 'All';

const detectMenuDishIsNonVeg = (item) => {
    const nonVegRegex = /\b(chicken|mutton|egg|anda|fish|prawn|keema|beef|pork|non-veg|non veg|meat|crab|lamb)\b/i;
    if (item.foodType === 'Non-Veg' || item.isVeg === false || item.veg === false || item.category === 'Non-Veg') {
        return true;
    }
    if (item.foodType === 'Veg' || item.isVeg === true) {
        return false;
    }
    if ((item.emoji || '').includes('🔴')) return true;
    return nonVegRegex.test(item.name || '');
};

window.setAdminDietFilter = (diet) => {
    window.adminDietFilter = diet;
    const activeStyles = {
        All: { bg: '#1e293b', color: '#ffffff', border: 'none' },
        Veg: { bg: '#16a34a', color: '#ffffff', border: '1px solid #16a34a' },
        'Non-Veg': { bg: '#dc2626', color: '#ffffff', border: '1px solid #dc2626' },
        OutOfStock: { bg: '#d97706', color: '#ffffff', border: '1px solid #d97706' }
    };
    const idleStyles = {
        All: { bg: '#f1f5f9', color: '#334155', border: 'none' },
        Veg: { bg: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' },
        'Non-Veg': { bg: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' },
        OutOfStock: { bg: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' }
    };

    ['All', 'Veg', 'Non-Veg', 'OutOfStock'].forEach(key => {
        const btn = document.getElementById('menu-diet-' + key);
        if (!btn) return;
        const cfg = (key === diet) ? activeStyles[key] : idleStyles[key];
        btn.style.background = cfg.bg;
        btn.style.color = cfg.color;
        btn.style.border = cfg.border;
    });
    window.filterAdminMenu();
};

window.filterAdminCat = (cat, element) => {
    document.querySelectorAll('.admin-cat-pill').forEach(p => p.classList.remove('active'));
    if (element) element.classList.add('active');
    window.adminActiveCat = cat;
    window.filterAdminMenu();
};

window.handleGlobalMenuSearch = (val) => {
    const menuView = document.getElementById('view-menus');
    if (menuView && menuView.style.display === 'none' && typeof window.switchV2View === 'function') {
        const menuNavBtn = document.querySelector("[onclick*=\"switchV2View('menus'\"]");
        window.switchV2View('menus', menuNavBtn || null);
    }
    window.filterAdminMenu(val);
};

window.filterAdminMenu = (typedVal) => {
    // Update Summary Strip Stats from full menu
    let vegTotal = 0;
    let nonVegTotal = 0;
    let outTotal = 0;

    allMenuData.forEach(d => {
        if (detectMenuDishIsNonVeg(d)) nonVegTotal++;
        else vegTotal++;
        if (d.inStock === false) outTotal++;
    });

    const elTotal = document.getElementById('menu-stat-total');
    const elVeg = document.getElementById('menu-stat-veg');
    const elNonVeg = document.getElementById('menu-stat-nonveg');
    const elOut = document.getElementById('menu-stat-out');
    if (elTotal) elTotal.innerText = allMenuData.length;
    if (elVeg) elVeg.innerText = vegTotal;
    if (elNonVeg) elNonVeg.innerText = nonVegTotal;
    if (elOut) elOut.innerText = outTotal;

    const topSearch = document.getElementById('adminSearchInput');
    const tabSearch = document.getElementById('menuTabSearchInput');

    if (typeof typedVal === 'string') {
        if (topSearch && topSearch.value !== typedVal) topSearch.value = typedVal;
        if (tabSearch && tabSearch.value !== typedVal) tabSearch.value = typedVal;
    }

    const rawQuery = (typeof typedVal === 'string')
        ? typedVal
        : ((tabSearch && tabSearch.value) || (topSearch && topSearch.value) || '');
    const q = rawQuery.trim().toLowerCase();

    let filtered = allMenuData;

    if (window.adminDietFilter === 'Veg') {
        filtered = filtered.filter(d => !detectMenuDishIsNonVeg(d));
    } else if (window.adminDietFilter === 'Non-Veg') {
        filtered = filtered.filter(d => detectMenuDishIsNonVeg(d));
    } else if (window.adminDietFilter === 'OutOfStock') {
        filtered = filtered.filter(d => d.inStock === false);
    }

    if (window.adminActiveCat !== 'All') {
        filtered = filtered.filter(d => d.category === window.adminActiveCat);
    }
    if (q) {
        filtered = filtered.filter(d =>
            (d.name || '').toLowerCase().includes(q) ||
            (d.category || '').toLowerCase().includes(q)
        );
    }
    renderAdminMenu(filtered);
};

function getPremiumIcon(category) {
    let cat = (category || '').toLowerCase();
    if (cat.includes('veg') && !cat.includes('non')) return '<i class="ph-fill ph-leaf" style="color: #16a34a;"></i>';
    if (cat.includes('non')) return '<i class="ph-fill ph-bone" style="color: #dc2626;"></i>';
    if (cat.includes('starter')) return '<i class="ph-fill ph-bowl-food" style="color: #ea580c;"></i>';
    if (cat.includes('main')) return '<i class="ph-fill ph-cooking-pot" style="color: #7c3aed;"></i>';
    if (cat.includes('bread')) return '<i class="ph-fill ph-bread" style="color: #b45309;"></i>';
    if (cat.includes('rice')) return '<i class="ph-fill ph-bowl-steam" style="color: #0284c7;"></i>';
    if (cat.includes('drink')) return '<i class="ph-fill ph-martini" style="color: #2563eb;"></i>';
    if (cat.includes('dessert')) return '<i class="ph-fill ph-ice-cream" style="color: #db2777;"></i>';
    return '<i class="ph-fill ph-fork-knife" style="color: #475569;"></i>';
}

window.renderAdminMenu = (data) => {
    const list = document.getElementById('menu-body');
    if(!list) return;

    list.style.display = 'grid';
    list.style.gridTemplateColumns = 'repeat(auto-fill, minmax(295px, 1fr))';
    list.style.gap = '16px';
    list.style.alignItems = 'stretch';
    list.innerHTML = '';

    if (data.length === 0) {
        list.innerHTML = `
            <div style="grid-column: 1 / -1; padding: 55px 20px; text-align: center; color: var(--text-sub);">
                <i class="ph-duotone ph-magnifying-glass" style="font-size: 46px; color: #94a3b8; display: block; margin-bottom: 10px;"></i>
                <strong style="font-size: 15px; color: var(--text-main); display: block;">No Matching Dishes Found</strong>
                <span style="font-size: 13px;">Try clearing your search or switching category/diet filters.</span>
            </div>`;
        return;
    }

    data.forEach(item => {
        const isNonVeg = detectMenuDishIsNonVeg(item);
        const inStock = item.inStock !== false;
        const safeName = (item.name || '').trim() || 'Unnamed Dish';
        const numPrice = Number(item.price);
        const safePrice = isNaN(numPrice) ? 0 : numPrice;
        const isIncomplete = !(item.name || '').trim() || isNaN(numPrice) || numPrice <= 0;

        // Card Theme matching Live Orders & Order History
        const cardBg = !inStock
            ? 'linear-gradient(180deg, #f1f5f9 0%, #f8fafc 30%, #ffffff 70%)'
            : (isNonVeg
                ? 'linear-gradient(180deg, #fee2e2 0%, #fef2f2 28%, #ffffff 65%)'
                : 'linear-gradient(180deg, #dcfce7 0%, #f0fdf4 28%, #ffffff 65%)');
        const borderCol = !inStock ? '#cbd5e1' : (isNonVeg ? '#ef4444' : '#22c55e');
        const accentCol = !inStock ? '#64748b' : (isNonVeg ? '#dc2626' : '#16a34a');

        const dietPill = isNonVeg
            ? `<span style="background:#dc2626; color:#ffffff; padding:3px 10px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:4px; letter-spacing:0.3px;"><i class="ph-fill ph-bone"></i> NON-VEG</span>`
            : `<span style="background:#16a34a; color:#ffffff; padding:3px 10px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:4px; letter-spacing:0.3px;"><i class="ph-fill ph-leaf"></i> PURE VEG</span>`;

        const arBadge = (item.modelUrl && item.modelUrl.trim() !== '')
            ? `<span style="background:#ede9fe; color:#6d28d9; border:1px solid #ddd6fe; padding:3px 8px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:3px;"><i class="ph-bold ph-cube"></i> 3D AR</span>`
            : '';

        const stockTopBadge = !inStock
            ? `<span style="background:#fef3c7; color:#b45309; border:1px solid #fcd34d; padding:3px 9px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:3px;">🚫 OUT OF STOCK</span>`
            : (isIncomplete
                ? `<span style="background:#fee2e2; color:#dc2626; padding:3px 9px; border-radius:20px; font-size:10px; font-weight:800;">⚠️ SET PRICE</span>`
                : '');

        // Fixed 56x56 Thumbnail / Icon (Prevents overflow)
        const hasPhoto = Array.isArray(item.images) && item.images.length > 0 && item.images[0].trim() !== '';
        const rawEmoji = (item.emoji || '').trim();
        const validEmoji = rawEmoji && rawEmoji.length <= 4 && !rawEmoji.includes('http') && rawEmoji !== '🍲' ? rawEmoji : '';
        const fallbackIconHtml = validEmoji
            ? `<span style="font-size:28px; line-height:1;">${validEmoji}</span>`
            : `<span style="font-size:26px; display:flex; align-items:center; justify-content:center;">${getPremiumIcon(item.category)}</span>`;

        const mediaBoxHtml = hasPhoto
            ? `<div style="width:56px; height:56px; border-radius:14px; overflow:hidden; background:#ffffff; border:1px solid rgba(0,0,0,0.08); flex-shrink:0; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 8px rgba(0,0,0,0.06);">
                   <img src="${item.images[0]}" alt="${safeName}" style="width:100%; height:100%; object-fit:cover;" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                   <div style="display:none; width:100%; height:100%; align-items:center; justify-content:center;">${fallbackIconHtml}</div>
               </div>`
            : `<div style="width:56px; height:56px; border-radius:14px; overflow:hidden; background:#ffffff; border:1px solid rgba(0,0,0,0.08); flex-shrink:0; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 8px rgba(0,0,0,0.06);">
                   ${fallbackIconHtml}
               </div>`;

        // Half & Piece Variant Chips
        let variantChips = '';
        if (item.priceHalf && Number(item.priceHalf) > 0) {
            variantChips += `<span style="background:#f1f5f9; color:#334155; padding:2px 8px; border-radius:8px; font-size:11px; font-weight:700;">Half: ₹${item.priceHalf}</span>`;
        }
        if (item.pricePiece && Number(item.pricePiece) > 0) {
            variantChips += `<span style="background:#f1f5f9; color:#334155; padding:2px 8px; border-radius:8px; font-size:11px; font-weight:700;">Pc: ₹${item.pricePiece}</span>`;
        }

        // 1-Click Stock Button
        const stockToggleBtn = inStock
            ? `<button type="button" onclick="toggleStock('${item.id}', true)" style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:7px 11px; border-radius:10px; font-size:11.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; white-space:nowrap;">
                   <span style="width:8px; height:8px; border-radius:50%; background:#16a34a;"></span> In Stock
               </button>`
            : `<button type="button" onclick="toggleStock('${item.id}', false)" style="background:#fee2e2; color:#dc2626; border:1px solid #fca5a5; padding:7px 11px; border-radius:10px; font-size:11.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; white-space:nowrap;">
                   <span style="width:8px; height:8px; border-radius:50%; background:#dc2626;"></span> Out of Stock
               </button>`;

        list.innerHTML += `
            <div class="premium-hover" style="background:${cardBg}; border:1.5px solid ${borderCol}; border-radius:18px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 6px 18px rgba(0,0,0,0.04); opacity:${inStock ? '1' : '0.82'}; transition:0.2s;">
                <div>
                    <!-- Top Badges Row -->
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
                        <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                            ${dietPill}
                            ${arBadge}
                        </div>
                        ${stockTopBadge}
                    </div>

                    <!-- Dish Photo/Icon + Name + Category -->
                    <div onclick="editDish('${item.id}')" style="display:flex; align-items:center; gap:12px; cursor:pointer; margin-bottom:12px;">
                        ${mediaBoxHtml}
                        <div style="min-width:0; flex:1;">
                            <div style="font-size:15.5px; font-weight:800; color:#0f172a; line-height:1.25; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${safeName}">${safeName}</div>
                            <div style="margin-top:4px;">
                                <span style="background:rgba(255,255,255,0.85); border:1px solid rgba(0,0,0,0.08); color:#475569; padding:2px 9px; border-radius:8px; font-size:11px; font-weight:700; display:inline-flex; align-items:center; gap:4px;">
                                    ${getPremiumIcon(item.category)} ${item.category || 'Menu Item'}
                                </span>
                            </div>
                        </div>
                    </div>

                    <!-- Inner White Rate Card -->
                    <div style="background:rgba(255,255,255,0.94); border:1px solid rgba(0,0,0,0.06); border-radius:13px; padding:9px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                        <div>
                            <span style="font-size:10px; font-weight:700; color:#64748b; text-transform:uppercase; display:block;">Full Price</span>
                            <span style="font-size:19px; font-weight:900; color:${accentCol};">₹${safePrice}</span>
                        </div>
                        <div style="display:flex; gap:5px; flex-wrap:wrap; justify-content:flex-end;">
                            ${variantChips || '<span style="font-size:11px; color:#94a3b8; font-weight:600;">Single Portion</span>'}
                        </div>
                    </div>
                </div>

                <!-- Footer: 1-Click Stock Toggle + Edit + Delete -->
                <div style="margin-top:12px; padding-top:10px; border-top:1px dashed rgba(0,0,0,0.1); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    ${stockToggleBtn}
                    <div style="display:flex; gap:6px; align-items:center;">
                        <button type="button" onclick="editDish('${item.id}')" style="background:#ffffff; color:#1e293b; border:1px solid #cbd5e1; padding:7px 12px; border-radius:10px; font-size:12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                            <i class="ph-bold ph-pencil-simple" style="color:#2563eb;"></i> Edit
                        </button>
                        <button type="button" onclick="triggerDeleteModal('${item.id}')" title="Delete Dish" style="background:#fee2e2; color:#dc2626; border:1px solid #fecaca; width:34px; height:34px; border-radius:10px; font-size:15px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;">
                            <i class="ph-bold ph-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
};

window.toggleItemMenu = (id) => {
    document.querySelectorAll('.dropdown-menu').forEach(menu => {
        if(menu.id !== `drop-${id}`) menu.classList.remove('show');
    });
    const drop = document.getElementById(`drop-${id}`);
    if(drop) drop.classList.toggle('show');
};

window.addEventListener('click', (e) => {
    if(!e.target.matches('.btn-dots')) {
        document.querySelectorAll('.dropdown-menu').forEach(menu => menu.classList.remove('show'));
    }
});

window.toggleStock = async (id, currentState) => {
    try { await updateDoc(doc(db, "menu_items", id), { inStock: !currentState }); } 
    catch(e) { alert("Failed to update stock status: " + e.message); }
};

window.openModal = () => {
    document.getElementById('modalTitle').innerHTML = '<i class="ph-fill ph-plus-circle text-primary"></i> Add New Dish';
    document.getElementById('dishId').value = "";
    document.getElementById('dishEmoji').value = "";
    document.getElementById('dishName').value = "";
    document.getElementById('dishCategory').value = "Starters";
    if (document.getElementById('dishFoodType')) document.getElementById('dishFoodType').value = "Veg";
    document.getElementById('dishPrice').value = "";
    document.getElementById('dishPriceHalf').value = "";
    document.getElementById('dishPricePiece').value = "";
    document.getElementById('dishModel').value = "";
    document.getElementById('dishPhoto1').value = "";
    document.getElementById('dishPhoto2').value = "";
    document.getElementById('dishPhoto3').value = "";
    document.getElementById('dishPhoto4').value = "";
    document.getElementById('addModal').classList.add('show');
};

window.closeModal = () => { document.getElementById('addModal').classList.remove('show'); };

window.editDish = (id) => {
    const dish = allMenuData.find(d => d.id === id);
    if(dish) {
        document.getElementById('modalTitle').innerHTML = '<i class="ph-fill ph-pencil-simple text-primary"></i> Edit Dish';
        document.getElementById('dishId').value = dish.id;
        document.getElementById('dishEmoji').value = dish.emoji || "🍲";
        document.getElementById('dishName').value = dish.name;
        document.getElementById('dishCategory').value = dish.category;
        if (document.getElementById('dishFoodType')) {
            document.getElementById('dishFoodType').value = dish.foodType || ((dish.emoji && dish.emoji.includes('🔴')) || dish.category === 'Non-Veg' ? "Non-Veg" : "Veg");
        }
        document.getElementById('dishPrice').value = dish.price;
        document.getElementById('dishPriceHalf').value = dish.priceHalf || "";
        document.getElementById('dishPricePiece').value = dish.pricePiece || "";
        document.getElementById('dishModel').value = dish.modelUrl || "";
        document.getElementById('dishPhoto1').value = (dish.images && dish.images[0]) ? dish.images[0] : "";
        document.getElementById('dishPhoto2').value = (dish.images && dish.images[1]) ? dish.images[1] : "";
        document.getElementById('dishPhoto3').value = (dish.images && dish.images[2]) ? dish.images[2] : "";
        document.getElementById('dishPhoto4').value = (dish.images && dish.images[3]) ? dish.images[3] : "";
        document.getElementById('addModal').classList.add('show');
    }
};

window.saveDish = async () => {
    const dishNameVal = document.getElementById('dishName').value.trim();
    const dishPriceVal = parseFloat(document.getElementById('dishPrice').value);

    if (!dishNameVal || isNaN(dishPriceVal) || dishPriceVal <= 0) {
        alert("Please enter a valid Dish Name and Price!");
        return;
    }

    const btn = document.getElementById('saveBtn');
    btn.innerHTML = 'Saving <i class="ph-bold ph-spinner ph-spin"></i>'; btn.disabled = true;
    const id = document.getElementById('dishId').value;
    const imagesArray = [document.getElementById('dishPhoto1').value, document.getElementById('dishPhoto2').value, document.getElementById('dishPhoto3').value, document.getElementById('dishPhoto4').value].filter(url => url.trim() !== "");

    const data = {
        emoji: document.getElementById('dishEmoji').value,
        name: dishNameVal,
        category: document.getElementById('dishCategory').value,
        foodType: document.getElementById('dishFoodType') ? document.getElementById('dishFoodType').value : "Veg",
        price: dishPriceVal,
        priceHalf: parseFloat(document.getElementById('dishPriceHalf').value) || null,
        pricePiece: parseFloat(document.getElementById('dishPricePiece').value) || null,
        modelUrl: document.getElementById('dishModel').value,
        images: imagesArray,
        restaurantId: window.currentRestaurantId
    };

    if(!id) data.inStock = true;

    try {
        if(id) await updateDoc(doc(db, "menu_items", id), data);
        else await addDoc(collection(db, "menu_items"), data);
        closeModal();
    } catch(e) { alert("Error: " + e.message); }
    btn.innerHTML = '<i class="ph-bold ph-floppy-disk"></i> Save & Publish'; btn.disabled = false;
};

let deleteIdTemp = null;
window.triggerDeleteModal = (id) => { deleteIdTemp = id; document.getElementById('deleteConfirmModal').classList.add('show'); };
window.closeDeleteModal = () => { deleteIdTemp = null; document.getElementById('deleteConfirmModal').classList.remove('show'); };

document.getElementById('confirmDeleteBtn').addEventListener('click', async () => {
    if(deleteIdTemp) {
        const btn = document.getElementById('confirmDeleteBtn');
        btn.innerText = "Deleting..."; btn.disabled = true;
        try {
            await deleteDoc(doc(db, "menu_items", deleteIdTemp));
            closeDeleteModal();
        } catch(e) { alert("Delete failed: " + e.message); }
        btn.innerText = "Yes, Delete"; btn.disabled = false;
    }
});

if (!document.getElementById('qrioCardPointerStyle')) {
    const st = document.createElement('style');
    st.id = 'qrioCardPointerStyle';
    st.innerHTML = `
        #admin-new-orders .order-card, #admin-active-orders .order-card, #admin-unpaid-orders .order-card, #history-cards-container .order-card {
            cursor: pointer !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
        }
        .qrio-card-footer {
            display: flex !important;
            flex-direction: column !important;
            width: 100% !important;
            box-sizing: border-box !important;
        }
        .qrio-action-btn-row {
            display: flex !important;
            flex-direction: row !important;
            align-items: center !important;
            gap: 6px !important;
            width: 100% !important;
        }
        @keyframes qrioStepPulse {
            0% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.55); transform: scale(1); }
            50% { box-shadow: 0 0 0 6px rgba(22, 163, 74, 0); transform: scale(1.08); }
            100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0); transform: scale(1); }
        }
        @keyframes qrioStepPulsePurple {
            0% { box-shadow: 0 0 0 0 rgba(124, 58, 237, 0.55); transform: scale(1); }
            50% { box-shadow: 0 0 0 6px rgba(124, 58, 237, 0); transform: scale(1.08); }
            100% { box-shadow: 0 0 0 0 rgba(124, 58, 237, 0); transform: scale(1); }
        }
        @keyframes qrioTrackShimmer {
            0% { background-position: 200% 0; }
            100% { background-position: -200% 0; }
        }
        .qrio-step-active-pulse { animation: qrioStepPulse 1.6s infinite ease-in-out; }
        .qrio-step-pulse-purple { animation: qrioStepPulsePurple 1.6s infinite ease-in-out; }
    `;
    document.head.appendChild(st);
}

window.closeOrderZoomModal = () => {
    const existing = document.getElementById('qrioOrderZoomOverlay');
    if (existing) existing.remove();
};

window.openOrderZoomCard = (card) => {
    if (!card) return;
    window.closeOrderZoomModal();

    const overlay = document.createElement('div');
    overlay.id = 'qrioOrderZoomOverlay';
    overlay.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.65); backdrop-filter:blur(5px); z-index:999999; display:flex; align-items:center; justify-content:center; padding:16px; animation:modalPop 0.2s ease-out;';
    overlay.onclick = (e) => {
        if (e.target === overlay) window.closeOrderZoomModal();
    };

    const clonedCard = card.cloneNode(true);
    clonedCard.style.cssText = card.getAttribute('style') || '';
    clonedCard.style.setProperty('width', '460px', 'important');
    clonedCard.style.setProperty('max-width', '95vw', 'important');
    clonedCard.style.setProperty('max-height', '88vh', 'important');
    clonedCard.style.setProperty('overflow-y', 'auto', 'important');
    clonedCard.style.setProperty('position', 'relative', 'important');
    clonedCard.style.setProperty('margin', '0', 'important');
    clonedCard.style.setProperty('padding', '20px', 'important');
    clonedCard.style.setProperty('cursor', 'default', 'important');
    clonedCard.style.setProperty('box-shadow', '0 25px 60px rgba(0,0,0,0.38)', 'important');

    // Show ALL items clearly inside the centered modal
    clonedCard.querySelectorAll('.qrio-extra-item').forEach(el => {
        el.style.setProperty('display', 'flex', 'important');
    });
    const expandBtnInClone = clonedCard.querySelector('.qrio-expand-items-btn');
    if (expandBtnInClone) expandBtnInClone.remove();

    // Top bar with title & Cross (X) icon
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.title = 'Close';
    closeBtn.innerHTML = '<i class="ph-bold ph-x"></i>';
    closeBtn.style.cssText = 'width:36px; height:36px; border-radius:50%; border:1px solid rgba(0,0,0,0.12); background:#ffffff; color:#1e293b; font-size:18px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 12px rgba(0,0,0,0.12); flex-shrink:0; transition:0.15s;';
    closeBtn.onclick = (e) => {
        e.stopPropagation();
        window.closeOrderZoomModal();
    };

    const topCloseBar = document.createElement('div');
    topCloseBar.style.cssText = 'display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; padding-bottom:10px; border-bottom:1px dashed rgba(0,0,0,0.15);';
    topCloseBar.innerHTML = '<span style="font-size:12px; font-weight:800; color:#334155; letter-spacing:0.4px; display:flex; align-items:center; gap:6px;"><i class="ph-bold ph-receipt" style="color:var(--primary); font-size:16px;"></i> COMPLETE ORDER DETAILS</span>';
    topCloseBar.appendChild(closeBtn);
    clonedCard.insertBefore(topCloseBar, clonedCard.firstChild);

    // Auto-close modal if any action button inside it is clicked
    clonedCard.querySelectorAll('button').forEach(b => {
        if (b === closeBtn) return;
        b.addEventListener('click', () => {
            setTimeout(() => window.closeOrderZoomModal(), 250);
        });
    });

    overlay.appendChild(clonedCard);
    document.body.appendChild(overlay);
};

window.toggleOrderCardItems = (btn) => {
    const card = btn.closest('.order-card');
    if (card) window.openOrderZoomCard(card);
};

if (!window.qrioCardClickDelegateAttached) {
    window.qrioCardClickDelegateAttached = true;
    document.addEventListener('click', (e) => {
        if (e.target.closest('#qrioOrderZoomOverlay')) return;
        if (e.target.closest('button, a, input, select')) return;

        const card = e.target.closest('#admin-new-orders .order-card, #admin-active-orders .order-card, #admin-unpaid-orders .order-card, #history-cards-container .order-card');
        if (card) {
            window.openOrderZoomCard(card);
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') window.closeOrderZoomModal();
    });
}
window.updateOrderStatus = async (orderId, newStatus) => {
    try {
        if (newStatus === 'Accepted') {
            const dotK = document.getElementById('dot-tab-kitchen');
            if (dotK) dotK.style.display = 'inline-flex';
        }
        if (newStatus === 'Served' && window.allOrdersMaster) {
            const targetOrder = window.allOrdersMaster.find(o => o.docId === orderId);
            if (targetOrder && targetOrder.isPaid !== true) {
                alert(`⚠️ Table ${targetOrder.tableNumber || ''} ka ₹${targetOrder.totalAmount} abhi UNPAID hai!\n\nKhana Served mark ho gaya hai, lekin yeh order "Unpaid Bills" tab mein save rahega jab tak aap "Mark Paid ✅" nahi dabate.`);
            }
        }
        await updateDoc(doc(db, "orders", orderId), { status: newStatus });
    } catch(e) {
        alert("Error updating order: " + e.message);
    }
};

window.resolveAction = async (collectionName, id) => {
    try { await updateDoc(doc(db, collectionName, id), { status: "Resolved" }); } catch(e) { console.error("Resolution Failed: ", e); }
};

window.switchTab = (tabId, element = null) => {
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    const activeSec = document.getElementById('section-' + tabId);
    if(activeSec) activeSec.classList.add('active');
    
    if(element) {
        document.querySelectorAll('.nav-tab').forEach(t => {
            t.classList.remove('active');
            t.style.color = ''; 
        });
        element.classList.add('active');
        element.style.color = 'var(--primary)';
    }

    if (tabId === 'settings') {
        setTimeout(() => {
            const qrBox = document.getElementById("qrcode-box");
           if (qrBox) {
                qrBox.innerHTML = ""; 
                
                const dynamicLink = `${window.getMenuBaseUrl()}?rest=${encodeURIComponent(window.currentRestaurantId)}`;
                
                const linkInput = document.getElementById("menu-link");
                if (linkInput) linkInput.value = dynamicLink;
                
                new QRCode(qrBox, { 
                    text: dynamicLink, 
                    width: 220, 
                    height: 220, 
                    colorDark: "#1C1C1E", 
                    colorLight: "#ffffff", 
                    correctLevel: QRCode.CorrectLevel.H 
                });
            }
        }, 100);
    }
};

window.switchAdminOrderTab = (tab) => {
    document.querySelectorAll('.admin-tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('#section-orders .menu-list').forEach(list => list.style.display = 'none');
    
    const targetBtn = document.getElementById(`tab-admin-${tab}`);
    const targetList = document.getElementById(`admin-${tab}-orders`);
    
    if(targetBtn) targetBtn.classList.add('active');
    if(targetList) targetList.style.display = 'grid'; // 🔥 FIX: Ab ye side-by-side Tables ki tarah aayega
};

window.downloadQR = () => {
    const cachedName = localStorage.getItem('crave_hotel_name_cache');
    const brandElement = document.getElementById("admin-restaurant-name") || document.querySelector(".brand-logo");
    const brandName = cachedName || (brandElement ? brandElement.innerText : "SMART MENU");
    
    const exportBrandElement = document.getElementById("export-brand-name");
    if (exportBrandElement) {
        exportBrandElement.innerText = brandName.toUpperCase();
    }
    
    const qrCanvas = document.querySelector("#qrcode-box canvas");
    const exportQrBox = document.getElementById("export-qr-box");
    
    if (!qrCanvas) {
        alert("Pehle Table QR generate hone dein!");
        return;
    }

    exportQrBox.innerHTML = ''; 
    const img = document.createElement("img");
    img.src = qrCanvas.toDataURL("image/png");
    img.style.width = "300px";
    img.style.height = "300px";
    exportQrBox.appendChild(img);

    if (typeof html2canvas !== 'undefined') {
        html2canvas(document.getElementById('premium-qr-export'), { 
            scale: 2, 
            useCORS: true 
        }).then(canvas => {
            let link = document.createElement('a');
            link.download = brandName.replace(/\s+/g, '_') + '_Table_QR.png';
            link.href = canvas.toDataURL("image/png");
            link.click();
        });
    } else {
        alert("Error: html2canvas library missing!");
    }
};
    
window.toggleTheme = () => {
    const tgl = document.getElementById('themeToggle');
    if(tgl && tgl.checked) document.body.setAttribute('data-theme', 'dark');
    else document.body.removeAttribute('data-theme');
    
    if(window.updateRevenueChart && window.allCompletedOrdersForChart.length > 0) {
       window.updateRevenueChart(window.allCompletedOrdersForChart);
    }
};

// =======================================================
// 🔥 NEW: UNIVERSAL ORDER HISTORY SEARCH & LIFETIME CRM
// =======================================================
window.historyFilterType = 'today';
window.historyCustomDate = '';
window.historyStatusFilter = 'all';
window.historySearchQuery = '';
window.allOrdersMaster = [];
window.crmCustomersMap = new Map();

const toLocalDateStr = (d) => {
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const dy = String(d.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${dy}`;
};

window.setHistoryFilter = (type) => {
    window.historyFilterType = type;
    window.historyCustomDate = '';
    const datePicker = document.getElementById('historyDateInput');
    if (datePicker) datePicker.value = '';

    ['today', 'yesterday', 'week', 'all'].forEach(key => {
        const btn = document.getElementById('btn-hist-' + key);
        if (!btn) return;
        const active = key === type;
        btn.style.background = active ? 'var(--primary, #FF6B00)' : 'transparent';
        btn.style.color = active ? '#ffffff' : 'var(--text-sub)';
    });
    window.renderPastOrdersList();
};

window.setHistoryCustomDate = (dateStr) => {
    window.historyCustomDate = dateStr || '';
    if (window.historyCustomDate) {
        window.historyFilterType = 'custom';
        ['today', 'yesterday', 'week', 'all'].forEach(key => {
            const btn = document.getElementById('btn-hist-' + key);
            if (btn) {
                btn.style.background = 'transparent';
                btn.style.color = 'var(--text-sub)';
            }
        });
    } else {
        window.setHistoryFilter('today');
        return;
    }
    window.renderPastOrdersList();
};

window.setHistoryStatusFilter = (st) => {
    window.historyStatusFilter = st;
    const styles = {
        all: { bg: '#1e293b', color: '#ffffff', border: 'none' },
        served: { bg: '#16a34a', color: '#ffffff', border: '1px solid #16a34a' },
        cancelled: { bg: '#dc2626', color: '#ffffff', border: '1px solid #dc2626' },
        unpaid: { bg: '#e11d48', color: '#ffffff', border: '1px solid #e11d48' }
    };
    const idle = {
        all: { bg: '#f1f5f9', color: '#334155', border: 'none' },
        served: { bg: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' },
        cancelled: { bg: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' },
        unpaid: { bg: '#fff1f2', color: '#e11d48', border: '1px solid #fecdd3' }
    };

    ['all', 'served', 'cancelled', 'unpaid'].forEach(key => {
        const btn = document.getElementById('hist-status-' + key);
        if (!btn) return;
        const cfg = (key === st) ? styles[key] : idle[key];
        btn.style.background = cfg.bg;
        btn.style.color = cfg.color;
        btn.style.border = cfg.border;
    });
    window.renderPastOrdersList();
};

window.filterHistoryOrders = () => {
    const input = document.getElementById('historySearchInput');
    window.historySearchQuery = input ? input.value.trim().toLowerCase() : '';
    window.renderPastOrdersList();
};

window.renderPastOrdersList = () => {
    const container = document.getElementById('history-cards-container');
    if (!container) return;

    const todayDate = new Date();
    const todayStr = toLocalDateStr(todayDate);
    const yesterdayDate = new Date(todayDate);
    yesterdayDate.setDate(todayDate.getDate() - 1);
    const yesterdayStr = toLocalDateStr(yesterdayDate);
    const todayStartMs = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate()).getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    // 1. Filter by Date Range first
    let dateMatched = window.allOrdersMaster.filter(data => {
        const date = data.timestamp ? data.timestamp.toDate() : new Date();
        const orderDayStr = toLocalDateStr(date);
        const orderDayMs = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

        if (window.historyFilterType === 'custom' && window.historyCustomDate) {
            if (orderDayStr !== window.historyCustomDate) return false;
        } else if (window.historyFilterType === 'today') {
            if (orderDayStr !== todayStr) return false;
        } else if (window.historyFilterType === 'yesterday') {
            if (orderDayStr !== yesterdayStr) return false;
        } else if (window.historyFilterType === 'week') {
            const diffDays = Math.floor((todayStartMs - orderDayMs) / dayMs);
            if (diffDays < 0 || diffDays >= 7) return false;
        }

        const st = (data.status || '').toLowerCase();
        if (window.historyStatusFilter === 'unpaid') {
            return !data.isPaid && st !== 'cancelled';
        }
        return (st === 'completed' || st === 'served' || st === 'cancelled' || orderDayStr !== todayStr);
    });

    // 2. Apply Search Query
    if (window.historySearchQuery) {
        dateMatched = dateMatched.filter(data => {
            const nameMatch = (data.customerName || "").toLowerCase().includes(window.historySearchQuery);
            const phoneMatch = String(data.customerPhone || "").includes(window.historySearchQuery);
            const tableMatch = String(data.tableNumber || "").includes(window.historySearchQuery);
            const dishMatch = (data.items || []).some(item => (item.name || "").toLowerCase().includes(window.historySearchQuery));
            return nameMatch || phoneMatch || tableMatch || dishMatch;
        });
    }

    // 3. Compute EOD Hisab-Kitab Stats (Cash vs UPI Split) before Status Pill narrowing
    let totalOrdersCount = dateMatched.length;
    let totalSaleAmt = 0;
    let cashCollectedAmt = 0;
    let upiCollectedAmt = 0;
    let unpaidPendingAmt = 0;
    let cancelledCount = 0;

    dateMatched.forEach(o => {
        const st = (o.status || '').toLowerCase();
        const amt = Number(o.totalAmount) || 0;
        if (st === 'cancelled') {
            cancelledCount++;
        } else {
            totalSaleAmt += amt;
            if (o.isPaid) {
                const pm = (o.paymentMethod || '').toLowerCase();
                if (pm === 'upi') upiCollectedAmt += amt;
                else cashCollectedAmt += amt;
            } else {
                unpaidPendingAmt += amt;
            }
        }
    });

    window.latestEodSummary = {
        totalOrdersCount,
        totalSaleAmt,
        cashCollectedAmt,
        upiCollectedAmt,
        unpaidPendingAmt,
        cancelledCount
    };

    const elOrders = document.getElementById('hist-stat-orders');
    const elRev = document.getElementById('hist-stat-revenue');
    const elCash = document.getElementById('hist-stat-cash');
    const elUpi = document.getElementById('hist-stat-upi');
    const elUnpaid = document.getElementById('hist-stat-unpaid');
    const elCanc = document.getElementById('hist-stat-cancelled');
    if (elOrders) elOrders.innerText = totalOrdersCount;
    if (elRev) elRev.innerText = '₹' + totalSaleAmt.toLocaleString('en-IN');
    if (elCash) elCash.innerText = '₹' + cashCollectedAmt.toLocaleString('en-IN');
    if (elUpi) elUpi.innerText = '₹' + upiCollectedAmt.toLocaleString('en-IN');
    if (elUnpaid) elUnpaid.innerText = '₹' + unpaidPendingAmt.toLocaleString('en-IN');
    if (elCanc) elCanc.innerText = cancelledCount;

    // 4. Filter by Status Pill
    const filtered = dateMatched.filter(data => {
        const st = (data.status || '').toLowerCase();
        if (window.historyStatusFilter === 'served') return st === 'served' || st === 'completed';
        if (window.historyStatusFilter === 'cancelled') return st === 'cancelled';
        if (window.historyStatusFilter === 'unpaid') return !data.isPaid && st !== 'cancelled';
        return true;
    });

    container.innerHTML = '';
    if (filtered.length === 0) {
        container.innerHTML = `
            <div style="grid-column: 1 / -1; padding: 55px 20px; text-align: center; color: var(--text-sub);">
                <i class="ph-duotone ph-clock-counter-clockwise" style="font-size: 46px; color: #94a3b8; display: block; margin-bottom: 10px;"></i>
                <strong style="font-size: 15px; color: var(--text-main); display: block;">No Matching Orders Found</strong>
                <span style="font-size: 13px;">Try switching to Yesterday, This Week, or All-Time to view older bills.</span>
            </div>`;
        return;
    }

    const nonVegRegex = /\b(chicken|mutton|egg|anda|fish|prawn|keema|beef|pork|non-veg|non veg|meat|crab|lamb)\b/i;

    filtered.forEach(data => {
        const date = data.timestamp ? data.timestamp.toDate() : new Date();
        const displayTimeStr = date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
        const cardTypeClass = data.orderType === 'Takeaway' ? 'type-takeaway' : 'type-dinein';
        const isCancelled = (data.status || '').toLowerCase() === 'cancelled';
        const isPaid = data.isPaid === true;

        // Detect Diet Pill
        let hasVeg = false, hasNonVeg = false;
        (data.items || []).forEach(it => {
            const nm = (it.name || '').trim().toLowerCase();
            const dish = allMenuData.find(m => (m.name || '').trim().toLowerCase() === nm);
            const isNV = dish
                ? (dish.foodType === 'Non-Veg' || dish.isVeg === false || dish.veg === false || dish.category === 'Non-Veg')
                : nonVegRegex.test(nm);
            if (isNV) hasNonVeg = true;
            else hasVeg = true;
        });

        const dietPillHtml = (hasVeg && hasNonVeg)
            ? `<span style="background:#f3e8ff; color:#7e22ce; border:1px solid #d8b4fe; padding:4px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-cooking-pot"></i> MIXED</span>`
            : (hasNonVeg
                ? `<span style="background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; padding:4px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-bone"></i> NON-VEG</span>`
                : `<span style="background:#dcfce7; color:#15803d; border:1px solid #bbf7d0; padding:4px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-leaf"></i> PURE VEG</span>`);

        // Card Theme by Status
        const cardTheme = isCancelled
            ? `background: linear-gradient(180deg, #fee2e2 0%, #fef2f2 26%, #ffffff 62%) !important; border: 1.5px solid #ef4444 !important; border-radius: 18px !important; padding: 14px !important; box-shadow: 0 6px 18px rgba(239,68,68,0.06) !important;`
            : `background: linear-gradient(180deg, #dcfce7 0%, #f0fdf4 26%, #ffffff 62%) !important; border: 1.5px solid #22c55e !important; border-radius: 18px !important; padding: 14px !important; box-shadow: 0 6px 18px rgba(34,197,94,0.06) !important;`;

        const accentColor = isCancelled ? '#dc2626' : '#16a34a';
        const topStatusBadge = isCancelled
            ? `<span style="background:#dc2626; color:#ffffff; padding:4px 11px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-bold ph-x-circle"></i> CANCELLED</span>`
            : `<span style="background:#16a34a; color:#ffffff; padding:4px 11px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-check-circle"></i> SERVED</span>`;

        const paidModeText = (data.paymentMethod || '').toUpperCase() === 'UPI' ? 'PAID • UPI' : 'PAID • CASH';
        const paymentPill = isCancelled
            ? `<span style="background:#f1f5f9; color:#64748b; padding:3px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;">VOID ORDER</span>`
            : (isPaid
                ? `<span style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:3px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-credit-card"></i> ${paidModeText}</span>`
                : `<span style="background:#fee2e2; color:#dc2626; border:1px solid #fca5a5; padding:3px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-warning-circle"></i> UNPAID</span>`);

        const bigTitle = data.orderType === 'Takeaway' ? 'PARCEL' : `T-${String(data.tableNumber || '0').padStart(2, '0')}`;
        const shortOrderId = (data.docId || '').slice(-4).toUpperCase();
        const custLabel = (data.customerName && data.customerName !== 'N/A') ? ` • 👤 ${data.customerName}` : '';
        const phoneText = (data.customerPhone && data.customerPhone !== 'N/A') ? ` (${data.customerPhone})` : '';

        const orderItemsArr = data.items || [];
        let itemsHTML = '';
        orderItemsArr.forEach((item, idx) => {
            const isExtra = idx >= 3;
            itemsHTML += `<div class="${isExtra ? 'qrio-extra-item' : ''}" style="display:${isExtra ? 'none' : 'flex'}; justify-content:space-between; align-items:center; padding:5px 0; font-size:12.5px; color:#1e293b;">
                <span><b>${item.qty} ×</b> ${item.name} <span style="color:#64748b; font-size:11px;">${item.variant || ""}</span></span>
                <span style="font-weight:700;">₹${item.price * item.qty}</span>
            </div>`;
        });
        if (orderItemsArr.length > 3) {
            itemsHTML += `<button type="button" class="qrio-expand-items-btn" data-expanded="false" onclick="toggleOrderCardItems(this)">+${orderItemsArr.length - 3} More Items <i class="ph-bold ph-caret-down"></i></button>`;
        }

        const notesHtml = (data.chefNotes && data.chefNotes !== "None" && data.chefNotes.trim() !== "")
            ? `<div style="background:#fff7ed; border:1px solid #fed7aa; padding:8px 11px; border-radius:12px; margin-top:8px; font-size:11.5px; color:#334155; font-weight:600;">
                <strong style="color:#c2410c;">Note:</strong> ${data.chefNotes}
               </div>`
            : '';

        container.innerHTML += `
            <div class="order-card premium-hover ${cardTypeClass}" style="${cardTheme}">
                <div>
                    <!-- Top Row: Served/Cancelled + Date & Time -->
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        ${topStatusBadge}
                        <span style="font-size:11px; font-weight:700; color:#64748b;">${displayTimeStr}</span>
                    </div>

                    <!-- Big Table Number + Diet Pill -->
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                        <div>
                            <div style="font-size:24px; font-weight:900; color:#0f172a; line-height:1.1; letter-spacing:-0.5px;">${bigTitle}</div>
                            <div style="font-size:11px; font-weight:600; color:#64748b; margin-top:2px;">Order #${shortOrderId}${custLabel}${phoneText}</div>
                        </div>
                        ${dietPillHtml}
                    </div>

                    <!-- Payment Pill -->
                    <div style="margin-bottom:10px;">${paymentPill}</div>

                    <!-- Inner White Items + Total Box -->
                    <div style="background:rgba(255,255,255,0.94); border:1px solid rgba(0,0,0,0.06); border-radius:14px; padding:10px 12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:7px; margin-bottom:6px; border-bottom:1px solid #f1f5f9;">
                            <span style="font-size:12px; font-weight:800; color:#1e293b; display:inline-flex; align-items:center; gap:5px;">
                                <i class="ph-fill ph-shopping-bag" style="color:${accentColor}; font-size:14px;"></i> Items (${orderItemsArr.length})
                            </span>
                            <span style="font-size:18px; font-weight:900; color:${accentColor};">₹${data.totalAmount || 0}</span>
                        </div>
                        ${itemsHTML}
                    </div>
                    ${notesHtml}
                </div>

                <!-- Footer: Print Bill Button -->
                <div class="qrio-card-footer" style="margin-top:12px; padding-top:10px; border-top:1px dashed rgba(0,0,0,0.1);">
                    <div class="qrio-action-btn-row">
                        <button type="button" onclick="printBill('${data.docId}')" style="width:100%; background:#ffffff; color:#1e293b; border:1px solid #cbd5e1; padding:9px 14px; border-radius:10px; font-size:12.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; box-shadow:0 2px 6px rgba(0,0,0,0.04);">
                            <i class="ph-bold ph-printer" style="font-size:16px; color:var(--primary);"></i> Print Bill
                        </button>
                    </div>
                </div>
            </div>`;
    });
};

// =======================================================
// 📊 DASHBOARD RECENT ORDERS TABLE RENDERER
// =======================================================
window.renderDashboardRecentOrders = () => {
    let target = document.getElementById('dashboard-recent-orders')
        || document.getElementById('recent-orders-body')
        || document.getElementById('recent-orders-list')
        || document.querySelector('[data-qrio-recent-orders="true"]');

    if (!target) {
        const dashView = document.getElementById('view-dashboard') || document;
        const cards = dashView.querySelectorAll('.dashboard-card');
        for (const card of cards) {
            if ((card.textContent || '').includes('Recent Orders')) {
                target = card.querySelector('tbody');
                if (!target) {
                    const loaderNode = Array.from(card.querySelectorAll('div')).find(
                        el => el.children.length === 0 && (el.textContent || '').includes('Loading live orders')
                    );
                    if (loaderNode) target = loaderNode.parentElement;
                }
                break;
            }
        }
    }

    if (!target) return;
    target.setAttribute('data-qrio-recent-orders', 'true');

    const recentOrders = (window.allOrdersMaster || []).slice(0, 6);
    const isTableBody = target.tagName === 'TBODY';

    if (recentOrders.length === 0) {
        target.innerHTML = isTableBody
            ? `<tr><td colspan="4" style="padding: 28px 12px; text-align: center; color: var(--text-sub); font-size: 13px; font-weight: 600;">No orders received yet.</td></tr>`
            : `<div style="padding: 28px 12px; text-align: center; color: var(--text-sub); font-size: 13px; font-weight: 600;">No orders received yet.</div>`;
        return;
    }

    const getStatusPill = (status) => {
        const st = (status || '').toLowerCase();
        if (st === 'new') {
            return `<span style="background:#ffedd5; color:#c2410c; border:1px solid #fed7aa; padding:3px 10px; border-radius:20px; font-size:11px; font-weight:800; white-space:nowrap;">🔔 New</span>`;
        }
        if (st === 'accepted' || st === 'preparing') {
            return `<span style="background:#ede9fe; color:#6d28d9; border:1px solid #ddd6fe; padding:3px 10px; border-radius:20px; font-size:11px; font-weight:800; white-space:nowrap;">🍳 In Kitchen</span>`;
        }
        if (st === 'ready') {
            return `<span style="background:#dcfce7; color:#15803d; border:1px solid #bbf7d0; padding:3px 10px; border-radius:20px; font-size:11px; font-weight:800; white-space:nowrap;">✅ Ready</span>`;
        }
        if (st === 'served' || st === 'completed') {
            return `<span style="background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd; padding:3px 10px; border-radius:20px; font-size:11px; font-weight:800; white-space:nowrap;">🍽️ Served</span>`;
        }
        return `<span style="background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; padding:3px 10px; border-radius:20px; font-size:11px; font-weight:800; white-space:nowrap;">✕ Cancelled</span>`;
    };

    target.innerHTML = recentOrders.map(o => {
        const shortId = (o.docId || '').slice(-4).toUpperCase();
        const tableLabel = o.orderType === 'Takeaway' ? 'Parcel' : `T-${String(o.tableNumber || '0').padStart(2, '0')}`;
        const custName = (o.customerName && o.customerName !== 'N/A') ? o.customerName : 'Walk-in Guest';
        const itemsCount = Array.isArray(o.items) ? o.items.length : 0;
        const amt = Number(o.totalAmount || 0).toLocaleString('en-IN');
        const isPaid = o.isPaid === true;
        const stLower = (o.status || '').toLowerCase();
        const targetTab = (stLower === 'served' || stLower === 'completed' || stLower === 'cancelled') ? 'history' : 'live-orders';

        const payDot = isPaid
            ? `<span style="font-size:10px; font-weight:800; color:#16a34a; background:#f0fdf4; padding:1px 6px; border-radius:6px; margin-left:5px;">PAID</span>`
            : `<span style="font-size:10px; font-weight:800; color:#dc2626; background:#fef2f2; padding:1px 6px; border-radius:6px; margin-left:5px;">UNPAID</span>`;

        const rowClick = `if(typeof switchV2View==='function'){ const btn=document.querySelector('[onclick*=\\'switchV2View(\\'${targetTab}\\')\\']'); switchV2View('${targetTab}', btn||null); }`;

        if (isTableBody) {
            return `
                <tr onclick="${rowClick}" style="border-bottom: 1px solid #f1f5f9; cursor: pointer; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
                    <td style="padding: 11px 8px; font-size: 12.5px; font-weight: 800; color: #0f172a; white-space: nowrap;">
                        #${shortId} <span style="background:#f1f5f9; color:#475569; padding:2px 7px; border-radius:6px; font-size:11px; margin-left:4px;">${tableLabel}</span>
                    </td>
                    <td style="padding: 11px 8px; font-size: 12.5px; font-weight: 600; color: #334155;">
                        ${custName} <span style="font-size:11px; color:#94a3b8;">(${itemsCount} items)</span>
                    </td>
                    <td style="padding: 11px 8px; font-size: 13px; font-weight: 800; color: #0f172a; white-space: nowrap;">
                        ₹${amt}${payDot}
                    </td>
                    <td style="padding: 11px 8px; text-align: right;">
                        ${getStatusPill(o.status)}
                    </td>
                </tr>`;
        }

        return `
            <div onclick="${rowClick}" style="display: grid; grid-template-columns: 1.1fr 1.2fr 1fr 0.9fr; align-items: center; padding: 11px 8px; border-bottom: 1px solid #f1f5f9; cursor: pointer; gap: 8px;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
                <div style="font-size: 12.5px; font-weight: 800; color: #0f172a;">#${shortId} <span style="background:#f1f5f9; color:#475569; padding:2px 7px; border-radius:6px; font-size:11px;">${tableLabel}</span></div>
                <div style="font-size: 12.5px; font-weight: 600; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${custName}</div>
                <div style="font-size: 13px; font-weight: 800; color: #0f172a;">₹${amt}${payDot}</div>
                <div>${getStatusPill(o.status)}</div>
            </div>`;
    }).join('');
};

window.openCustomerHistory = (phoneKey) => {
    const customer = window.crmCustomersMap.get(String(phoneKey));
    if (!customer) return;

    document.getElementById('custModalName').innerHTML = `<i class="ph-fill ph-user-circle" style="color: var(--primary); font-size: 24px;"></i> ${customer.name}`;
    document.getElementById('custModalPhone').innerText = `+${customer.phone}`;
    document.getElementById('custModalSpend').innerText = `₹${customer.totalSpend}`;
    document.getElementById('custModalCount').innerText = `${customer.orderCount}`;

    let favDish = "N/A";
    let maxQty = 0;
    Object.keys(customer.dishCount || {}).forEach(dish => {
        if (customer.dishCount[dish] > maxQty) {
            maxQty = customer.dishCount[dish];
            favDish = dish;
        }
    });
    document.getElementById('custModalFav').innerText = favDish;

    const timelineEl = document.getElementById('customer-orders-timeline');
    timelineEl.innerHTML = '';
    
    (customer.ordersList || []).forEach(order => {
        const date = order.timestamp ? order.timestamp.toDate() : new Date();
        const dateStr = date.toLocaleDateString('en-US', {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'});
        let itemsStr = (order.items || []).map(i => `${i.qty}x ${i.name}`).join(", ");

        timelineEl.innerHTML += `
            <div style="background: var(--bg-main); padding: 12px; border-radius: 12px; border: 1px solid var(--border);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <span style="font-size: 11px; font-weight: 700; color: var(--text-sub);">${dateStr}</span>
                    <span style="font-size: 13px; font-weight: 800; color: var(--success);">₹${order.totalAmount}</span>
                </div>
                <div style="font-size: 12px; color: var(--text-main); font-weight: 600;">🍽️ ${itemsStr}</div>
            </div>
        `;
    });

    document.getElementById('customerHistoryModal').classList.add('show');
};

window.closeCustomerHistoryModal = () => {
    document.getElementById('customerHistoryModal').classList.remove('show');
};

// =======================================================
// 🔥 NEW: ADMIN PILL DROPDOWN & NOTIFICATION BELL LOGIC
// =======================================================

window.toggleAdminMenu = (e) => {
    if (e) e.stopPropagation();
    const drop = document.getElementById('adminProfileDropdown');
    if (drop) {
        drop.style.display = drop.style.display === 'flex' ? 'none' : 'flex';
    }
};

document.addEventListener('click', () => {
    const drop = document.getElementById('adminProfileDropdown');
    if (drop && drop.style.display === 'flex') {
        drop.style.display = 'none';
    }
});

window.toggleNavSound = (checked) => {
    const mainSound = document.getElementById('soundToggle');
    if (mainSound) mainSound.checked = checked;
};

window.syncNavTheme = (checked) => {
    const mainTheme = document.getElementById('themeToggle');
    if (mainTheme) mainTheme.checked = checked;
};

// =======================================================
// 🔑 FORGOT PASSWORD LOGIC (ZOMATO STYLE)
// =======================================================

window.showForgotPassword = () => {
    try {
        const emailInput = document.getElementById('adminEmail') || document.querySelector('input[type="email"]');
        const resetInput = document.getElementById('resetEmailInput');
        const feedbackMsg = document.getElementById('resetFeedbackMsg');
        const modal = document.getElementById('forgotPassModal');
        
        if (!modal) return;

        if (emailInput && emailInput.value && resetInput) {
            resetInput.value = emailInput.value; 
        }
        
        if (feedbackMsg) feedbackMsg.style.display = 'none'; 
        
        modal.classList.add('show');
    } catch (error) {
        console.error("Modal open error:", error);
    }
};

window.closeForgotPassword = () => {
    document.getElementById('forgotPassModal').classList.remove('show');
};

window.executePasswordReset = async () => {
    const email = document.getElementById('resetEmailInput').value.trim();
    const feedbackMsg = document.getElementById('resetFeedbackMsg');
    const btn = document.getElementById('btnSendReset');

    if (!email) {
        feedbackMsg.style.display = 'block';
        feedbackMsg.style.color = '#E53935';
        feedbackMsg.innerText = '⚠️ Please enter your email address.';
        return;
    }

    btn.innerHTML = '<i class="ph-bold ph-spinner ph-spin"></i> Sending...';
    btn.style.opacity = '0.7';
    btn.disabled = true;

    try {
        await sendPasswordResetEmail(auth, email);
        
        feedbackMsg.style.display = 'block';
        feedbackMsg.style.color = '#24963F'; 
        feedbackMsg.innerText = '✅ Reset link sent! Check your email inbox.';
        
        setTimeout(() => {
            closeForgotPassword();
            btn.innerHTML = 'Send Link';
            btn.style.opacity = '1';
            btn.disabled = false;
        }, 3000);

    } catch (error) {
        console.error("Password reset error:", error);
        feedbackMsg.style.display = 'block';
        feedbackMsg.style.color = '#E53935'; 
        
        if (error.code === 'auth/user-not-found') {
            feedbackMsg.innerText = '⚠️ No account found with this email.';
        } else if (error.code === 'auth/invalid-email') {
            feedbackMsg.innerText = '⚠️ Please enter a valid email format.';
        } else {
            feedbackMsg.innerText = '⚠️ Failed to send reset link. Please try again.';
        }
        
        btn.innerHTML = 'Send Link';
        btn.style.opacity = '1';
        btn.disabled = false;
    }
};

// =======================================================
// 🖨️ THERMAL PRINTER LOGIC (WITH PORTION, DISCOUNT & GST)
// =======================================================
window.printBill = (orderId) => {
    const targetOrder = window.allOrdersMaster.find(o => o.docId === orderId);
    
    if (!targetOrder) {
        alert("Order details not found for printing!");
        return;
    }

    const cachedName = localStorage.getItem('crave_hotel_name_cache') || 'Restaurant Bill';
    const hotelNameEl = document.getElementById('print-hotel-name');
    if (hotelNameEl) hotelNameEl.innerText = cachedName;

    const taxInfo = window.merchantTaxSettings || { gstPercent: 0, gstin: '' };
    let gstinEl = document.getElementById('print-gstin-line');
    if (taxInfo.gstin) {
        if (!gstinEl && hotelNameEl && hotelNameEl.parentElement) {
            gstinEl = document.createElement('p');
            gstinEl.id = 'print-gstin-line';
            gstinEl.style.cssText = 'margin: 2px 0; font-size: 11px; font-weight: bold;';
            hotelNameEl.after(gstinEl);
        }
        if (gstinEl) gstinEl.innerText = `GSTIN: ${taxInfo.gstin}`;
    } else if (gstinEl) {
        gstinEl.remove();
    }

    document.getElementById('print-order-id').innerText = orderId.substring(0, 6).toUpperCase();
    
    let typeText = targetOrder.orderType === 'Takeaway' ? 'Takeaway' : `Dine-in (Table ${targetOrder.tableNumber})`;
    document.getElementById('print-type').innerText = typeText;
    document.getElementById('print-total').innerText = targetOrder.totalAmount;

    const tbody = document.getElementById('print-items-body');
    tbody.innerHTML = ''; 

    let computedSubtotal = 0;
    (targetOrder.items || []).forEach(item => {
        const cleanVar = (item.variant || '').replace(/^\(|\)$/g, '').trim();
        const matchedDish = allMenuData.find(m => (m.name || '').trim().toLowerCase() === (item.name || '').trim().toLowerCase());
        const hasPortions = matchedDish && (Number(matchedDish.priceHalf) > 0 || Number(matchedDish.pricePiece) > 0);
        const finalPortion = cleanVar || (hasPortions ? 'Full' : '');
        const portionTag = finalPortion ? ` (${finalPortion})` : '';
        const lineAmt = (Number(item.price) || 0) * (Number(item.qty) || 1);
        computedSubtotal += lineAmt;

        let tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="padding: 3px 0;">${item.name}${portionTag}</td>
            <td style="padding: 3px 0; text-align: center;">x${item.qty}</td>
            <td style="padding: 3px 0; text-align: right;">₹${lineAmt}</td>
        `;
        tbody.appendChild(tr);
    });

    const subTotal = Number(targetOrder.subTotal) || computedSubtotal;
    const discountAmt = Number(targetOrder.discountAmount) || 0;
    const promoCode = (targetOrder.promoCode || '').trim();
    const gstPct = Number(targetOrder.gstPercent) || Number(taxInfo.gstPercent) || 0;
    let gstAmt = Number(targetOrder.gstAmount) || 0;

    if (gstAmt === 0 && (Number(targetOrder.totalAmount) || 0) > (subTotal - discountAmt)) {
        gstAmt = (Number(targetOrder.totalAmount) || 0) - (subTotal - discountAmt);
    }

    if (discountAmt > 0 || gstAmt > 0) {
        const sepTr = document.createElement('tr');
        sepTr.innerHTML = `<td colspan="3" style="padding-top: 6px; border-top: 1px dashed #000;"></td>`;
        tbody.appendChild(sepTr);

        const subTr = document.createElement('tr');
        subTr.innerHTML = `<td colspan="2" style="padding: 2px 0;">Subtotal</td><td style="padding: 2px 0; text-align: right;">₹${subTotal}</td>`;
        tbody.appendChild(subTr);

        if (discountAmt > 0) {
            const discLabel = promoCode ? `Discount (${promoCode})` : 'Discount';
            const discTr = document.createElement('tr');
            discTr.innerHTML = `<td colspan="2" style="padding: 2px 0;">${discLabel}</td><td style="padding: 2px 0; text-align: right;">-₹${discountAmt}</td>`;
            tbody.appendChild(discTr);
        }

        if (gstAmt > 0) {
            const gstTr = document.createElement('tr');
            gstTr.innerHTML = `<td colspan="2" style="padding: 2px 0;">GST (${gstPct || 'Tax'}%)</td><td style="padding: 2px 0; text-align: right;">+₹${gstAmt}</td>`;
            tbody.appendChild(gstTr);
        }
    }

    setTimeout(() => {
        window.print();
    }, 300);
};

// =======================================================
// 🔒 UPDATE ADMIN PASSWORD LOGIC
// =======================================================
window.updateAdminPassword = async () => {
    const newPass = document.getElementById('newPassInput').value;
    const confirmPass = document.getElementById('confirmNewPassInput').value;
    const feedback = document.getElementById('changePassFeedback');

    feedback.style.display = 'block';

    if (!newPass || !confirmPass) {
        feedback.style.color = 'var(--danger)';
        feedback.innerText = 'Please fill both password fields!';
        return;
    }

    if (newPass.length < 6) {
        feedback.style.color = 'var(--danger)';
        feedback.innerText = 'Password must be at least 6 characters long!';
        return;
    }

    if (newPass !== confirmPass) {
        feedback.style.color = 'var(--danger)';
        feedback.innerText = 'Passwords do not match!';
        return;
    }

    feedback.style.color = 'var(--warning)';
    feedback.innerText = 'Updating your password...';

    try {
        const user = auth.currentUser; 
        
        if (user) {
            await updatePassword(user, newPass);
            feedback.style.color = 'var(--success)';
            feedback.innerText = 'Password updated successfully! 🎉';
            
            setTimeout(() => {
                document.getElementById('changePassModal').classList.remove('show');
                document.getElementById('newPassInput').value = '';
                document.getElementById('confirmNewPassInput').value = '';
                feedback.style.display = 'none';
            }, 2000);
        } else {
            feedback.style.color = 'var(--danger)';
            feedback.innerText = 'Error: You must be logged in to change password!';
        }
    } catch (error) {
        console.error("Password update error:", error);
        feedback.style.color = 'var(--danger)';
        if (error.code === 'auth/requires-recent-login') {
            feedback.innerText = 'Security Alert: Please logout and login again to change your password.';
        } else {
            feedback.innerText = error.message;
        }
    }
};

// =======================================================
// 🪑 LIVE TABLE MANAGER (STRICT MULTI-TENANT CLOUD SYNC)
// =======================================================
window.restaurantTables = [];
let activeTablesUnsub = null;

window.initTablesSync = () => {
    if (!window.currentRestaurantId) return;
    if (typeof activeTablesUnsub === 'function') {
        activeTablesUnsub();
        activeTablesUnsub = null;
    }

    window.restaurantTables = [];
    if (typeof window.renderTables === 'function') window.renderTables();

    const qTables = query(collection(db, "tables"), where("restaurantId", "==", window.currentRestaurantId));
    activeTablesUnsub = onSnapshot(qTables, (snap) => {
        window.restaurantTables = [];
        snap.forEach(docSnap => {
            window.restaurantTables.push({ id: docSnap.id, number: Number(docSnap.data().tableNumber) });
        });
        if (typeof window.renderTables === 'function') window.renderTables();
    });
};

window.addNewTable = () => {
    document.getElementById('newTableInput').value = ''; 
    document.getElementById('addTableError').style.display = 'none'; 
    document.getElementById('addTableModal').classList.add('show');
};

window.confirmAddNewTable = async () => {
    const tableNumInput = document.getElementById('newTableInput').value;
    const errorText = document.getElementById('addTableError');
    
    if (!window.currentRestaurantId) {
        errorText.innerText = "Restaurant profile loading, please wait 2 seconds!";
        errorText.style.display = "block";
        return;
    }

    if (!tableNumInput || isNaN(tableNumInput) || Number(tableNumInput) <= 0) {
        errorText.innerText = "Please enter a valid table number!";
        errorText.style.display = "block";
        return;
    }

    const tableNum = Number(tableNumInput);

    if (window.restaurantTables.find(t => t.number === tableNum)) {
        errorText.innerText = `Table ${tableNum} is already added!`;
        errorText.style.display = "block";
        return;
    }

    document.getElementById('addTableModal').classList.remove('show');
    
    try {
        await addDoc(collection(db, "tables"), {
            restaurantId: window.currentRestaurantId,
            tableNumber: tableNum,
            timestamp: new Date()
        });
    } catch(e) {
        alert("Error adding table: " + e.message);
    }
};

// =======================================================
// 🎛️ FLOOR FILTER & STRICT MULTI-TENANT BRAND NAME HELPER
// =======================================================
window.currentTableFilter = 'All';

window.getLoggedInRestaurantName = () => {
    if (window.currentRestaurantName && window.currentRestaurantName.trim() !== '') {
        return window.currentRestaurantName.trim();
    }
    const headerBrand = document.getElementById('admin-restaurant-name');
    if (headerBrand && headerBrand.innerText && headerBrand.innerText.trim() !== '' && headerBrand.innerText.trim() !== 'Loading...') {
        return headerBrand.innerText.trim();
    }
    const cached = localStorage.getItem('crave_hotel_name_cache');
    return (cached && cached.trim() !== '') ? cached.trim() : 'Qrio Partner';
};

window.setTableFloorFilter = (filter) => {
    window.currentTableFilter = filter;
    const activeStyles = {
        All: { bg: '#1e293b', color: '#ffffff', border: 'none' },
        Available: { bg: '#16a34a', color: '#ffffff', border: '1px solid #16a34a' },
        Dining: { bg: '#ea580c', color: '#ffffff', border: '1px solid #ea580c' },
        Paid: { bg: '#2563eb', color: '#ffffff', border: '1px solid #2563eb' }
    };
    const idleStyles = {
        All: { bg: '#f1f5f9', color: '#334155', border: 'none' },
        Available: { bg: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' },
        Dining: { bg: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa' },
        Paid: { bg: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe' }
    };

    ['All', 'Available', 'Dining', 'Paid'].forEach(key => {
        const btn = document.getElementById('tbl-filter-' + key);
        if (!btn) return;
        const cfg = (key === filter) ? activeStyles[key] : idleStyles[key];
        btn.style.background = cfg.bg;
        btn.style.color = cfg.color;
        btn.style.border = cfg.border;
    });
    window.renderTables();
};

// =======================================================
// 🚦 PRO GRADIENT TABLE & QR RENDERER (NORMALIZED MATCHING)
// =======================================================
window.normalizeAdminTableKey = (val) => {
    const cleaned = String(val ?? '').trim().replace(/^(table|t)\s*#?-?/i, '').trim();
    if (!cleaned) return '';
    if (/^\d+$/.test(cleaned)) return String(parseInt(cleaned, 10));
    return cleaned.toLowerCase();
};

window.isSameAdminTable = (orderTableVal, targetTableNum) => {
    const a = window.normalizeAdminTableKey(orderTableVal);
    const b = window.normalizeAdminTableKey(targetTableNum);
    return Boolean(a && b && a === b);
};

window.renderTables = () => {
    const grid = document.getElementById('tables-grid');
    if (!grid) return;

    grid.style.display = 'grid';
    grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(255px, 1fr))';
    grid.style.gap = '16px';
    grid.style.alignItems = 'stretch';
    grid.style.paddingBottom = '40px';
    grid.innerHTML = '';

    let totalTables = window.restaurantTables.length;
    let availableCount = 0;
    let diningCount = 0;
    let floorRunningBill = 0;

    const enrichedTables = [...window.restaurantTables]
        .sort((a, b) => a.number - b.number)
        .map(table => {
            const tableNum = table.number;
            const activeOrders = window.allOrdersMaster ? window.allOrdersMaster.filter(o =>
                o.orderType !== 'Takeaway' &&
                window.isSameAdminTable(o.tableNumber, tableNum) &&
                (o.status === 'New' || o.status === 'Accepted' || o.status === 'Preparing' || o.status === 'Ready' || o.status === 'Served')
            ) : [];

            let tableStatus = 'Available';
            let totalUnpaid = 0;
            let paidOrdersToClear = [];
            let totalItemsCount = 0;
            let custName = '';
            let custPhone = '';
            let diningStartTime = null;

            if (activeOrders.length > 0) {
                const oldestOrder = activeOrders.reduce((prev, curr) => {
                    if (!prev.timestamp) return curr;
                    if (!curr.timestamp) return prev;
                    return (prev.timestamp.toDate() < curr.timestamp.toDate()) ? prev : curr;
                });
                if (oldestOrder.timestamp) diningStartTime = oldestOrder.timestamp.toDate().getTime();

                const firstOrder = activeOrders[0];
                if (firstOrder.customerName && firstOrder.customerName !== 'N/A') custName = firstOrder.customerName;
                if (firstOrder.customerPhone && firstOrder.customerPhone !== 'N/A') custPhone = firstOrder.customerPhone;

                activeOrders.forEach(o => {
                    if (o.isPaid !== true) totalUnpaid += (Number(o.totalAmount) || 0);
                    else paidOrdersToClear.push(o.docId);
                    if (o.items) o.items.forEach(item => totalItemsCount += (Number(item.qty) || 1));
                });

                if (totalUnpaid > 0) {
                    tableStatus = 'Dining';
                    diningCount++;
                    floorRunningBill += totalUnpaid;
                } else if (paidOrdersToClear.length > 0) {
                    tableStatus = 'Paid';
                } else {
                    availableCount++;
                }
            } else {
                availableCount++;
            }

            return {
                ...table,
                tableStatus,
                totalUnpaid,
                paidOrdersToClear,
                totalItemsCount,
                custName,
                custPhone,
                diningStartTime
            };
        });

    const elTotal = document.getElementById('table-stat-total');
    const elAvail = document.getElementById('table-stat-available');
    const elDining = document.getElementById('table-stat-dining');
    const elBill = document.getElementById('table-stat-bill');
    if (elTotal) elTotal.innerText = totalTables;
    if (elAvail) elAvail.innerText = availableCount;
    if (elDining) elDining.innerText = diningCount;
    if (elBill) elBill.innerText = '₹' + floorRunningBill.toLocaleString('en-IN');

    const visibleTables = enrichedTables.filter(t =>
        window.currentTableFilter === 'All' || t.tableStatus === window.currentTableFilter
    );

    if (visibleTables.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; padding: 55px 20px; text-align: center; color: var(--text-sub);">
                <i class="ph-duotone ph-squares-four" style="font-size: 46px; color: #94a3b8; display: block; margin-bottom: 10px;"></i>
                <strong style="font-size: 15px; color: var(--text-main); display: block;">No Tables in This View</strong>
                <span style="font-size: 13px;">Click "+ Add New Table" or switch floor filter above.</span>
            </div>`;
        return;
    }

    visibleTables.forEach(t => {
        const tableNum = t.number;
        const formattedNum = String(tableNum).padStart(2, '0');
        const isAvailable = t.tableStatus === 'Available';
        const isPaid = t.tableStatus === 'Paid';

        const cardBg = isAvailable
            ? 'linear-gradient(180deg, #dcfce7 0%, #f0fdf4 28%, #ffffff 65%)'
            : (isPaid
                ? 'linear-gradient(180deg, #dbeafe 0%, #eff6ff 28%, #ffffff 65%)'
                : 'linear-gradient(180deg, #ffedd5 0%, #fff7ed 28%, #ffffff 65%)');
        const borderCol = isAvailable ? '#22c55e' : (isPaid ? '#3b82f6' : '#f97316');

        const statusPill = isAvailable
            ? `<span style="background:#16a34a; color:#ffffff; padding:3px 10px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:4px; letter-spacing:0.3px;"><i class="ph-fill ph-check-circle"></i> AVAILABLE</span>`
            : (isPaid
                ? `<span style="background:#2563eb; color:#ffffff; padding:3px 10px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:4px; letter-spacing:0.3px;"><i class="ph-fill ph-seal-check"></i> BILL PAID</span>`
                : `<span style="background:#ea580c; color:#ffffff; padding:3px 10px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:4px; letter-spacing:0.3px;"><i class="ph-fill ph-fork-knife"></i> DINING</span>`);

        const timerAndItemsBadge = (!isAvailable && t.diningStartTime)
            ? `<div style="display:flex; align-items:center; gap:4px;">
                   <span style="background:rgba(255,255,255,0.9); border:1px solid rgba(0,0,0,0.08); color:#c2410c; padding:3px 7px; border-radius:10px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:3px;">
                       <i class="ph-bold ph-hourglass-high"></i> <span class="live-dining-timer" data-start="${t.diningStartTime}">00:00</span>
                   </span>
                   ${t.totalItemsCount > 0 ? `<span style="background:rgba(255,255,255,0.9); border:1px solid rgba(0,0,0,0.08); color:#334155; padding:3px 7px; border-radius:10px; font-size:10.5px; font-weight:800;">🍽️ ${t.totalItemsCount}</span>` : ''}
               </div>`
            : `<button type="button" onclick="event.stopPropagation(); deleteTable('${t.id}')" title="Delete Table" style="background:rgba(255,255,255,0.85); color:#dc2626; border:1px solid #fecaca; width:28px; height:28px; border-radius:8px; font-size:13px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;">
                   <i class="ph-bold ph-trash"></i>
               </button>`;

        let centerBodyHtml = '';
        if (isAvailable) {
            centerBodyHtml = `
                <div style="text-align:center; padding:12px 0;">
                    <div style="font-size:32px; font-weight:900; color:#0f172a; letter-spacing:-0.8px; line-height:1;">T-${formattedNum}</div>
                    <div style="font-size:11.5px; font-weight:700; color:#15803d; margin-top:6px;">Ready for Walk-in / QR</div>
                </div>`;
        } else if (isPaid) {
            centerBodyHtml = `
                <div style="text-align:center; padding:8px 0;">
                    <div style="font-size:30px; font-weight:900; color:#0f172a; letter-spacing:-0.8px; line-height:1;">T-${formattedNum}</div>
                    <div style="background:rgba(255,255,255,0.92); border:1px solid #bfdbfe; border-radius:12px; padding:8px 10px; margin-top:8px;">
                        <div style="font-size:13px; font-weight:900; color:#1d4ed8;">PAYMENT SETTLED ✓</div>
                        ${t.custName ? `<div style="font-size:11px; font-weight:600; color:#475569; margin-top:2px;">👤 ${t.custName}</div>` : ''}
                    </div>
                </div>`;
        } else {
            centerBodyHtml = `
                <div style="text-align:center; padding:6px 0;">
                    <div style="font-size:30px; font-weight:900; color:#0f172a; letter-spacing:-0.8px; line-height:1;">T-${formattedNum}</div>
                    <div style="background:rgba(255,255,255,0.94); border:1px solid #fed7aa; border-radius:12px; padding:8px 10px; margin-top:8px;">
                        <div style="font-size:10px; font-weight:700; color:#64748b; text-transform:uppercase;">Running Bill</div>
                        <div style="font-size:20px; font-weight:900; color:#ea580c; line-height:1.15;">₹${t.totalUnpaid.toLocaleString('en-IN')}</div>
                        ${(t.custName || t.custPhone) ? `<div style="font-size:11px; font-weight:600; color:#475569; margin-top:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${t.custName ? '👤 ' + t.custName : ''} ${t.custPhone ? '• ' + t.custPhone : ''}</div>` : ''}
                    </div>
                </div>`;
        }

        let footerButtonsHtml = '';
        if (isAvailable) {
            footerButtonsHtml = `
                <button type="button" onclick="event.stopPropagation(); openTableQRModal(${tableNum})" style="width:100%; background:#ffffff; color:#0f172a; border:1px solid #cbd5e1; padding:8px 12px; border-radius:10px; font-size:12px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; box-shadow:0 2px 6px rgba(0,0,0,0.04);">
                    <i class="ph-bold ph-qr-code" style="color:#16a34a; font-size:16px;"></i> Table QR
                </button>`;
        } else if (isPaid) {
            footerButtonsHtml = `
                <button type="button" onclick="event.stopPropagation(); openTableQRModal(${tableNum})" title="Table QR" style="background:#ffffff; color:#1e293b; border:1px solid #cbd5e1; padding:8px 10px; border-radius:10px; font-size:15px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;">
                    <i class="ph-bold ph-qr-code"></i>
                </button>
                <button type="button" onclick="event.stopPropagation(); forceClearTable('${t.paidOrdersToClear.join(',')}')" style="flex:1; background:#2563eb; color:#ffffff; border:none; padding:8px 12px; border-radius:10px; font-size:12px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:5px;">
                    <i class="ph-bold ph-broom"></i> Clear Table
                </button>`;
        } else {
            footerButtonsHtml = `
                <button type="button" onclick="event.stopPropagation(); openTableQRModal(${tableNum})" title="Table QR" style="background:#ffffff; color:#1e293b; border:1px solid #cbd5e1; padding:8px 10px; border-radius:10px; font-size:15px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;">
                    <i class="ph-bold ph-qr-code"></i>
                </button>
                <button type="button" onclick="event.stopPropagation(); viewTableDetails(${tableNum})" style="flex:1; background:#ea580c; color:#ffffff; border:none; padding:8px 12px; border-radius:10px; font-size:12px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:5px;">
                    <i class="ph-bold ph-receipt"></i> View / Settle
                </button>`;
        }

        grid.insertAdjacentHTML('beforeend', `
            <div class="premium-hover" onclick="if(!${isAvailable}) viewTableDetails(${tableNum})" style="background:${cardBg}; border:1.5px solid ${borderCol}; border-radius:18px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 6px 18px rgba(0,0,0,0.04); cursor:${isAvailable ? 'default' : 'pointer'}; transition:0.2s;">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                        ${statusPill}
                        ${timerAndItemsBadge}
                    </div>
                    ${centerBodyHtml}
                </div>
                <div style="margin-top:10px; padding-top:10px; border-top:1px dashed rgba(0,0,0,0.1); display:flex; gap:6px; align-items:center;">
                    ${footerButtonsHtml}
                </div>
            </div>
        `);
    });
};

// =======================================================
// 📱 BRANDED TABLE TENT QR POPUP (LOCKED TO LOGGED-IN HOTEL)
// =======================================================
window.closeTableQRModal = () => {
    const existing = document.getElementById('qrioBrandedTableQRModal');
    if (existing) existing.remove();
};

window.getMenuBaseUrl = () => {
    const origin = window.location.origin;
    const pathname = window.location.pathname || '';
    const adminIdx = pathname.toLowerCase().indexOf('/admin-panel');
    const basePath = adminIdx !== -1 ? pathname.substring(0, adminIdx) : '';
    return `${origin}${basePath}/menu/index.html`;
};

window.buildTableMenuLink = (tableNum) => {
    const restId = window.currentRestaurantId || localStorage.getItem('crave_restaurant_id_cache');
    if (!restId) return '';
    return `${window.getMenuBaseUrl()}?rest=${encodeURIComponent(restId)}&table=${encodeURIComponent(tableNum)}`;
};

window.openTableQRModal = (tableNum) => {
    window.closeTableQRModal();

    const hotelName = window.getLoggedInRestaurantName();
    const qrUrl = window.buildTableMenuLink(tableNum);
    if (!qrUrl) {
        alert("Restaurant profile abhi load ho raha hai, कृपया 2 second baad try karein.");
        return;
    }

    const overlay = document.createElement('div');
    overlay.id = 'qrioBrandedTableQRModal';
    overlay.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.68); backdrop-filter:blur(5px); z-index:999999; display:flex; align-items:center; justify-content:center; padding:16px; animation:modalPop 0.2s ease-out;';
    overlay.onclick = (e) => {
        if (e.target === overlay) window.closeTableQRModal();
    };

    const formattedTable = String(tableNum).padStart(2, '0');

    overlay.innerHTML = `
        <div style="background:#ffffff; width:380px; max-width:95vw; border-radius:24px; padding:20px; box-shadow:0 25px 60px rgba(0,0,0,0.35); position:relative; text-align:center;">
            <!-- Modal Header -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                <span style="font-size:12px; font-weight:800; color:#475569; letter-spacing:0.4px; display:flex; align-items:center; gap:6px;">
                    <i class="ph-bold ph-qr-code" style="color:var(--primary); font-size:16px;"></i> BRANDED TABLE QR
                </span>
                <button type="button" onclick="closeTableQRModal()" style="width:32px; height:32px; border-radius:50%; border:1px solid #e2e8f0; background:#f8fafc; color:#1e293b; font-size:16px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center;">
                    <i class="ph-bold ph-x"></i>
                </button>
            </div>

            <!-- Printable Branded Tent Card Preview -->
            <div id="branded-tent-preview" style="border:2px solid #e2e8f0; border-radius:20px; overflow:hidden; background:#ffffff; box-shadow:0 10px 25px rgba(0,0,0,0.06); margin-bottom:16px;">
                <div style="background:linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color:#ffffff; padding:18px 14px 16px 14px;">
                    <div style="font-size:10px; font-weight:800; letter-spacing:1.8px; color:#fb923c; text-transform:uppercase; margin-bottom:4px;">DIGITAL MENU & ORDERING</div>
                    <div style="font-size:21px; font-weight:900; letter-spacing:0.5px; line-height:1.2; word-break:break-word;">${hotelName.toUpperCase()}</div>
                </div>

                <div style="padding:20px 16px 18px 16px; background:linear-gradient(180deg, #fff7ed 0%, #ffffff 45%);">
                    <div id="branded-qr-code-box" style="width:204px; height:204px; margin:0 auto; padding:10px; background:#ffffff; border-radius:16px; border:2px solid #fed7aa; display:flex; align-items:center; justify-content:center; box-shadow:0 6px 18px rgba(234,88,12,0.1);"></div>

                    <div style="margin-top:14px; display:inline-block; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; padding:7px 22px; border-radius:30px; font-size:17px; font-weight:900; letter-spacing:0.8px; box-shadow:0 6px 14px rgba(255,107,0,0.28);">
                        TABLE ${formattedTable}
                    </div>

                    <div style="margin-top:10px; font-size:11.5px; font-weight:700; color:#475569;">
                        📱 Scan QR with Phone Camera to Order Food
                    </div>
                </div>
            </div>

            <!-- Action Buttons -->
            <div style="display:flex; gap:8px;">
                <button type="button" onclick="printBrandedTableQR(${tableNum})" style="flex:0.42; background:#f1f5f9; color:#1e293b; border:1px solid #cbd5e1; padding:11px 12px; border-radius:12px; font-size:12.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
                    <i class="ph-bold ph-printer" style="font-size:16px;"></i> Print
                </button>
                <button type="button" onclick="downloadBrandedTableQR(${tableNum})" style="flex:0.58; background:linear-gradient(135deg, #16a34a, #15803d); color:#ffffff; border:none; padding:11px 14px; border-radius:12px; font-size:12.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; box-shadow:0 6px 16px rgba(22,163,74,0.28);">
                    <i class="ph-bold ph-download-simple" style="font-size:16px;"></i> Download PNG
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const qrBox = document.getElementById('branded-qr-code-box');
    if (qrBox && typeof QRCode !== 'undefined') {
        new QRCode(qrBox, {
            text: qrUrl,
            width: 180,
            height: 180,
            colorDark: '#0f172a',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H
        });
    }
};

window.downloadBrandedTableQR = (tableNum) => {
    const hotelName = window.getLoggedInRestaurantName().toUpperCase();
    const formattedTable = String(tableNum).padStart(2, '0');
    const qrCanvas = document.querySelector('#branded-qr-code-box canvas');
    const qrImg = document.querySelector('#branded-qr-code-box img');
    const qrSource = qrCanvas || qrImg;

    if (!qrSource) {
        alert("QR abhi generate ho raha hai, कृपया ek second baad click karein.");
        return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 860;
    const ctx = canvas.getContext('2d');

    // Outer white card
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top dark header
    const headerGrad = ctx.createLinearGradient(0, 0, 640, 190);
    headerGrad.addColorStop(0, '#0f172a');
    headerGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(0, 0, 640, 190);

    // Subtitle
    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 18px Poppins, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DIGITAL MENU & INSTANT ORDERING', 320, 68);

    // Logged-in Hotel Name (Auto-fit font size)
    ctx.fillStyle = '#ffffff';
    const nameFontSize = hotelName.length > 22 ? 28 : (hotelName.length > 15 ? 34 : 42);
    ctx.font = `900 ${nameFontSize}px Poppins, sans-serif`;
    ctx.fillText(hotelName, 320, 132);

    // QR Frame border
    ctx.fillStyle = '#fff7ed';
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(130, 235, 380, 380, 28);
    ctx.fill();
    ctx.stroke();

    // Draw QR code inside frame
    ctx.drawImage(qrSource, 160, 265, 320, 320);

    // Table Badge Pill
    const pillGrad = ctx.createLinearGradient(170, 655, 470, 725);
    pillGrad.addColorStop(0, '#FF6B00');
    pillGrad.addColorStop(1, '#FF3B30');
    ctx.fillStyle = pillGrad;
    ctx.beginPath();
    ctx.roundRect(170, 655, 300, 68, 34);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px Poppins, sans-serif';
    ctx.fillText(`TABLE ${formattedTable}`, 320, 700);

    // Footer Instruction
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 21px Poppins, sans-serif';
    ctx.fillText('Scan QR with Phone Camera to Order Food', 320, 785);

    const safeFileHotel = hotelName.replace(/[^A-Z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'Restaurant';
    const link = document.createElement('a');
    link.download = `${safeFileHotel}_Table_${formattedTable}_QR.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

window.printBrandedTableQR = (tableNum) => {
    const hotelName = window.getLoggedInRestaurantName().toUpperCase();
    const formattedTable = String(tableNum).padStart(2, '0');
    const qrCanvas = document.querySelector('#branded-qr-code-box canvas');
    const qrImg = document.querySelector('#branded-qr-code-box img');
    const qrDataUrl = qrCanvas ? qrCanvas.toDataURL('image/png') : (qrImg ? qrImg.src : '');

    if (!qrDataUrl) return;

    const win = window.open('', '', 'width=420,height=640');
    win.document.write(`
        <html><head><title>${hotelName} - Table ${formattedTable} QR</title>
        <style>
            body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #fff; }
            .tent { width: 320px; border: 2px solid #cbd5e1; border-radius: 20px; overflow: hidden; text-align: center; }
            .hdr { background: #0f172a; color: #fff; padding: 20px 14px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .sub { font-size: 10px; font-weight: 800; color: #fb923c; letter-spacing: 1.5px; margin-bottom: 5px; }
            .title { font-size: 22px; font-weight: 900; }
            .body { padding: 24px 16px; }
            .qr { width: 200px; height: 200px; border: 2px solid #fed7aa; border-radius: 14px; padding: 8px; }
            .tbl { display: inline-block; margin-top: 16px; background: #FF6B00; color: #fff; padding: 8px 24px; border-radius: 30px; font-size: 18px; font-weight: 900; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .ftr { margin-top: 12px; font-size: 12px; font-weight: 700; color: #475569; }
        </style></head><body>
            <div class="tent">
                <div class="hdr">
                    <div class="sub">DIGITAL MENU & ORDERING</div>
                    <div class="title">${hotelName}</div>
                </div>
                <div class="body">
                    <img class="qr" src="${qrDataUrl}" />
                    <div><span class="tbl">TABLE ${formattedTable}</span></div>
                    <div class="ftr">Scan QR with Phone Camera to Order</div>
                </div>
            </div>
        </body></html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => {
        win.print();
        win.close();
    }, 350);
};

window.safeDownloadTableQR = (tableNum) => window.openTableQRModal(tableNum);

// =======================================================
// 👁️ DYNAMIC POPUP FOR TABLE ORDER DETAILS & ACTIONS
// =======================================================
window.viewTableDetails = (tableNum) => {
    const existingModal = document.getElementById('dynamicTableModal');
    if(existingModal) existingModal.remove();

    let activeOrders = window.allOrdersMaster.filter(o => 
        o.orderType !== 'Takeaway' && window.isSameAdminTable(o.tableNumber, tableNum) && 
        (o.status === 'New' || o.status === 'Accepted' || o.status === 'Preparing' || o.status === 'Ready' || o.status === 'Served')
    );
    
    if(activeOrders.length === 0) return;

    let totalUnpaid = 0;
    let paidOrdersToClear = [];

    let detailsHtml = activeOrders.map(o => {
        if (o.isPaid !== true) totalUnpaid += (o.totalAmount || 0);
        else paidOrdersToClear.push(o.docId);

        let itemsList = o.items.map(i => `<div style="display:flex; justify-content:space-between; padding: 4px 0; border-bottom: 1px dashed rgba(0,0,0,0.05);"><span><b>${i.qty}x</b> ${i.name}</span> <span>₹${i.price * i.qty}</span></div>`).join('');
        let custName = o.customerName !== 'N/A' ? o.customerName : 'Guest Customer';
        let custPhone = o.customerPhone && o.customerPhone !== 'N/A' ? o.customerPhone : 'No Number';
        let chefNote = o.chefNotes && o.chefNotes !== 'None' ? `<div style="margin-top:8px; font-size: 11px; background: #FFE5E5; color: #E53935; padding: 6px; border-radius: 6px;"><b>Note:</b> ${o.chefNotes}</div>` : '';

        return `
            <div style="background: var(--input-bg); border: 1px solid var(--border); padding: 12px; border-radius: 12px; margin-bottom: 15px; text-align: left;">
                <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); padding-bottom: 8px; margin-bottom: 8px;">
                    <span style="font-weight: 800; font-size: 14px;">Order #${o.docId.slice(-4)}</span>
                    <span style="font-weight: 800; color: ${o.isPaid ? 'var(--success)' : 'var(--primary)'};">${o.isPaid ? 'PAID ✓' : '₹'+o.totalAmount}</span>
                </div>
                <div style="font-size: 12px; color: var(--text-sub); margin-bottom: 10px;">
                    <div><i class="ph-fill ph-user-circle"></i> <b>${custName}</b></div>
                    <div><i class="ph-fill ph-phone"></i> ${custPhone}</div>
                </div>
                <div style="font-size: 12px; color: var(--text-main);">
                    ${itemsList}
                </div>
                ${chefNote}
            </div>
        `;
    }).join('');

// 🔥 SMART ACTION BUTTONS LOGIC
    let actionButtonsHtml = '';
    if (totalUnpaid > 0) {
        // Sirf Payment ka button (Print icon ab upar jayega)
        actionButtonsHtml = `
            <button onclick="document.getElementById('dynamicTableModal').remove(); settleTablePayment(${tableNum}, 'Cash/UPI')" style="width: 100%; background: #40C057; color: white; padding: 16px; border-radius: 12px; border: none; font-weight: 800; font-size: 15px; cursor: pointer; box-shadow: 0 4px 15px rgba(64,192,87,0.3); margin-bottom: 10px; display:flex; justify-content:center; align-items:center; gap:8px;"><i class="ph-bold ph-check-circle" style="font-size:18px;"></i> Payment Done (₹${totalUnpaid})</button>
        `;
    } else if (paidOrdersToClear.length > 0) {
        // Clear Table Button
        actionButtonsHtml = `<button onclick="document.getElementById('dynamicTableModal').remove(); forceClearTable('${paidOrdersToClear.join(',')}')" style="width: 100%; background: #228BE6; color: white; padding: 16px; border-radius: 12px; border: none; font-weight: 800; font-size: 15px; cursor: pointer; box-shadow: 0 4px 15px rgba(34,139,230,0.3); margin-bottom: 10px; display:flex; justify-content:center; align-items:center; gap:8px;"><i class="ph-bold ph-broom" style="font-size:18px;"></i> Clear Table</button>`;
    }

    let modal = document.createElement('div');
    modal.className = 'modal-overlay show';
    modal.style.alignItems = 'center';
    modal.style.zIndex = '999999';
    modal.id = 'dynamicTableModal';
    modal.innerHTML = `
        <div class="modal-card" style="transform: none; margin: auto; max-width: 400px; text-align: center; border-radius: 20px; padding: 25px 20px; max-height: 85vh; overflow-y: auto; background: var(--bg-card); box-shadow: 0 15px 40px rgba(0,0,0,0.2);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 20px;">
                <h3 style="margin: 0; color: var(--text-main); font-size: 20px; font-weight: 800;">
                    <i class="ph-fill ph-receipt" style="color: var(--primary);"></i> Table ${tableNum}
                </h3>
                <div style="display: flex; align-items: center; gap: 15px;">
                    <!-- 🔥 NAYA LOGIC: Top Corner Print Icon -->
                    <button onclick="printTableBill(${tableNum})" style="background:transparent; border:none; font-size:22px; color:var(--info); cursor:pointer; display:flex; align-items:center;" title="Print Full Bill">
                        <i class="ph-bold ph-printer"></i>
                    </button>
                    <!-- Close (Cross) Button -->
                    <button onclick="document.getElementById('dynamicTableModal').remove()" style="background:transparent; border:none; font-size:24px; color:var(--text-sub); cursor:pointer;">
                        <i class="ph-bold ph-x"></i>
                    </button>
                </div>
            </div>
            
            ${detailsHtml}
            
            <div style="margin-top: 25px; padding-top: 15px; border-top: 1px dashed var(--border-light);">
                ${actionButtonsHtml}
                <button onclick="document.getElementById('dynamicTableModal').remove()" style="width: 100%; background: var(--input-bg); color: var(--text-main); padding: 14px; border-radius: 12px; border: none; font-weight: 700; font-size: 14px; cursor: pointer;">
                    Close
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    };
// =======================================================
// 🧹 FAILSAFE: INSTANT CLEAR TABLE (WITH AUTO-REFRESH FIX)
// =======================================================
window.forceClearTable = async (docIdsString) => {
    if(!docIdsString) return;
    const docIds = docIdsString.split(',');
    
    for(let id of docIds) {
        if(id) {
            try {
                await updateDoc(doc(db, "orders", id), { status: 'Completed' });
                setTimeout(() => { if (typeof window.renderTables === 'function') window.renderTables(); }, 500);
            } catch(e) { console.error("Failsafe Clear Error: ", e); }
        }
    }
};

// =======================================================
// 💸 1-CLICK BILL SETTLEMENT (CASH VS UPI SPLIT)
// =======================================================
window.settleTablePayment = (tableNum) => {
    window.openPaymentModePicker({
        title: `Settle Table ${tableNum}`,
        onSelect: (chosenMethod) => window.executeTablePayment(tableNum, chosenMethod)
    });
};

// =======================================================
// ⚙️ ASLI PAYMENT LOGIC
// =======================================================
window.executeTablePayment = async (tableNum, method) => {
    const modal = document.getElementById('paymentConfirmModal');
    if(modal) modal.remove();

    let activeOrders = window.allOrdersMaster.filter(o => 
        o.orderType !== 'Takeaway' && window.isSameAdminTable(o.tableNumber, tableNum) && 
        (o.status === 'New' || o.status === 'Accepted' || o.status === 'Preparing' || o.status === 'Ready' || o.status === 'Served') &&
        o.isPaid !== true
    );
    
    for (let order of activeOrders) {
        try {
            await updateDoc(doc(db, "orders", order.docId), { 
                isPaid: true,
                paymentMethod: method
            });
            
            setTimeout(async () => {
                try {
                    await updateDoc(doc(db, "orders", order.docId), { status: 'Completed' });
                } catch(err) {
                    console.error("Auto-clear failed: ", err);
                }
            }, 5000); 

        } catch(e) {
            console.error("Payment update failed: ", e);
        }
    }
};

// =======================================================
// 🗑️ VIP DELETE TABLE LOGIC
// =======================================================
let tableIdToDelete = null;

window.deleteTable = (docId) => {
    tableIdToDelete = docId;
    document.getElementById('deleteTableModal').classList.add('show');
};

window.closeDeleteTableModal = () => {
    tableIdToDelete = null;
    document.getElementById('deleteTableModal').classList.remove('show');
};

window.confirmDeleteTableAction = async () => {
    if (!tableIdToDelete) return;
    
    const btn = document.querySelector('#deleteTableModal button:last-child');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="ph-bold ph-spinner ph-spin"></i> Wait...';
    btn.style.pointerEvents = "none";

    try {
        await deleteDoc(doc(db, "tables", tableIdToDelete));
        closeDeleteTableModal();
    } catch(e) {
        alert("Failed to delete table: " + e.message);
        closeDeleteTableModal();
    } finally {
        btn.innerHTML = originalText;
        btn.style.pointerEvents = "auto";
    }
};

// =======================================================
// 🖨️ KITCHEN ORDER TICKET (KOT) LOGIC
// =======================================================
window.printKOT = (orderId) => {
    const targetOrder = window.allOrdersMaster.find(o => o.docId === orderId);
    if (!targetOrder) {
        alert("Order details not found!");
        return;
    }

    let typeText = targetOrder.orderType === 'Takeaway' ? 'Takeaway' : `Table ${targetOrder.tableNumber}`;
    let printWindow = window.open('', '', 'width=320,height=500');
    
    printWindow.document.write(`
        <html><head><style>
            body { font-family: 'Courier New', Courier, monospace; text-align: left; margin: 0; padding: 15px; color: #000; }
            .kot-header { text-align: center; font-size: 22px; font-weight: 900; border-bottom: 2px dashed #000; padding-bottom: 10px; margin-bottom: 10px; }
            .order-info { font-size: 14px; margin-bottom: 5px; font-weight: bold; }
            .item-row { font-size: 16px; font-weight: bold; margin-bottom: 8px; display: flex; justify-content: space-between; }
            .notes-box { font-size: 14px; font-weight: bold; border: 2px solid #000; padding: 10px; margin-top: 15px; }
            .divider { border-bottom: 2px dashed #000; margin: 10px 0; }
        </style></head><body>
        
        <div class="kot-header">KOT - ${typeText}</div>
        <div class="order-info">ID: #${orderId.substring(0,6).toUpperCase()}</div>
        <div class="order-info">Time: ${new Date().toLocaleTimeString()}</div>
        <div class="divider"></div>
    `);

    targetOrder.items.forEach(item => {
        const cleanVar = (item.variant || '').replace(/^\(|\)$/g, '').trim();
        const matchedDish = allMenuData.find(m => (m.name || '').trim().toLowerCase() === (item.name || '').trim().toLowerCase());
        const hasPortions = matchedDish && (Number(matchedDish.priceHalf) > 0 || Number(matchedDish.pricePiece) > 0);
        const finalPortion = cleanVar || (hasPortions ? 'Full' : '');
        let variant = finalPortion ? `<span style="font-size:13px; font-weight:900;">(${finalPortion})</span>` : '';
        printWindow.document.write(`<div class="item-row"><span>${item.qty} x ${item.name} ${variant}</span></div>`);
    });

    if (targetOrder.chefNotes && targetOrder.chefNotes !== 'None' && targetOrder.chefNotes.trim() !== '') {
        printWindow.document.write(`<div class="notes-box">⚠️ NOTE: ${targetOrder.chefNotes}</div>`);
    }

    printWindow.document.write(`
        <div class="divider"></div>
        <div style="text-align: center; font-size: 12px; margin-top: 10px;">* Send this slip with food *</div>
        </body></html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { 
        printWindow.print(); 
        printWindow.close(); 
    }, 500);
};

// =======================================================
// 💸 HOTEL UPI & TAX SETTINGS LOGIC (CLIENTS + MERCHANTS SUPPORT)
// =======================================================
async function findLoggedInRestaurantDoc() {
    const restId = window.currentRestaurantId;
    const collections = ["clients", "merchants"];
    const idFields = ["clientId", "hotelId", "restaurantId", "id"];

    if (restId) {
        for (const colName of collections) {
            for (const field of idFields) {
                const snap = await getDocs(query(collection(db, colName), where(field, "==", restId)));
                if (!snap.empty) {
                    return { colName, docId: snap.docs[0].id, data: snap.docs[0].data() };
                }
            }
        }
    }

    const userEmail = auth.currentUser ? auth.currentUser.email : null;
    if (userEmail) {
        for (const colName of collections) {
            const snap = await getDocs(query(collection(db, colName), where("email", "==", userEmail)));
            if (!snap.empty) {
                return { colName, docId: snap.docs[0].id, data: snap.docs[0].data() };
            }
        }
    }

    return null;
}

window.saveHotelUPI = async () => {
    const upiInput = document.getElementById('adminUpiInput').value.trim();
    const btn = document.getElementById('btnSaveUpi');

    if (!upiInput || !upiInput.includes('@')) {
        alert("Please enter a valid UPI ID (e.g., yourname@upi)!");
        return;
    }

    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="ph-bold ph-spinner ph-spin"></i> Saving...';
    btn.disabled = true;

    try {
        const profile = await findLoggedInRestaurantDoc();
        if (!profile) {
            alert("Restaurant profile not found! Please refresh and try again.");
            btn.innerHTML = originalText;
            btn.disabled = false;
            return;
        }

        await updateDoc(doc(db, profile.colName, profile.docId), {
            upiId: upiInput
        });

        btn.innerHTML = '<i class="ph-bold ph-check"></i> Saved!';
        btn.style.background = 'var(--success)';
        setTimeout(() => {
            btn.innerHTML = originalText;
            btn.style.background = 'var(--primary)';
            btn.disabled = false;
        }, 2500);
    } catch (e) {
        alert("Failed to save UPI: " + e.message);
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
};

window.merchantTaxSettings = { gstPercent: 0, gstin: '' };

window.saveHotelTax = async () => {
    const gstVal = parseFloat(document.getElementById('adminGstInput')?.value) || 0;
    const gstinVal = (document.getElementById('adminGstinInput')?.value || '').trim().toUpperCase();
    const btn = document.getElementById('btnSaveTax');

    if (gstVal < 0 || gstVal > 28) {
        alert("Please enter a valid GST percentage between 0 and 28.");
        return;
    }

    const originalText = btn ? btn.innerHTML : 'Save Tax Settings';
    if (btn) {
        btn.innerHTML = '<i class="ph-bold ph-spinner ph-spin"></i> Saving...';
        btn.disabled = true;
    }

    try {
        const profile = await findLoggedInRestaurantDoc();
        if (!profile) {
            alert("Restaurant profile not found! Please refresh and try again.");
            if (btn) {
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
            return;
        }

        await updateDoc(doc(db, profile.colName, profile.docId), {
            gstPercent: gstVal,
            gstin: gstinVal
        });
        window.merchantTaxSettings = { gstPercent: gstVal, gstin: gstinVal };

        if (btn) {
            btn.innerHTML = '<i class="ph-bold ph-check"></i> Tax Saved!';
            btn.style.background = 'var(--success)';
            setTimeout(() => {
                btn.innerHTML = originalText;
                btn.style.background = '#2b3674';
                btn.disabled = false;
            }, 2500);
        }
    } catch (e) {
        alert("Failed to save tax settings: " + e.message);
        if (btn) {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    }
};

const originalSwitchTab = window.switchTab;
window.switchTab = async (tabId, element = null) => {
    originalSwitchTab(tabId, element);

    if (tabId === 'settings') {
        try {
            const profile = await findLoggedInRestaurantDoc();
            if (profile && profile.data) {
                const mData = profile.data;
                const upiBox = document.getElementById('adminUpiInput');
                const gstBox = document.getElementById('adminGstInput');
                const gstinBox = document.getElementById('adminGstinInput');

                const waBox = document.getElementById('adminOwnerWaInput');
                const revBox = document.getElementById('adminGoogleReviewInput');
                if (upiBox && !upiBox.value && mData.upiId) upiBox.value = mData.upiId;
                if (waBox && !waBox.value && mData.ownerWhatsApp) waBox.value = mData.ownerWhatsApp;
                if (revBox && !revBox.value && mData.googleReviewLink) revBox.value = mData.googleReviewLink;
                if (gstBox && mData.gstPercent !== undefined) gstBox.value = mData.gstPercent;
                if (gstinBox && mData.gstin) gstinBox.value = mData.gstin;
                window.merchantOwnerWhatsApp = mData.ownerWhatsApp || '';
                window.merchantGoogleReviewLink = (mData.googleReviewLink || '').trim();
                window.merchantTaxSettings = {
                    gstPercent: Number(mData.gstPercent) || 0,
                    gstin: mData.gstin || ''
                };
            }
        } catch (e) {}
    }
};


// =======================================================
// 🔒 SECURE PAYMENT VERIFICATION HANDLER
// =======================================================
window.verifyCustomerPayment = async (orderId, isApproved) => {
    try {
        if (isApproved) {
            // Manager ne approve kar diya
            await updateDoc(doc(db, "orders", orderId), {
                isPaid: true,
                paymentPending: false
            });
            if(typeof window.showToast === 'function') window.showToast("Payment Approved! ✅");
        } else {
            // Manager ne reject kar diya
            await updateDoc(doc(db, "orders", orderId), {
                isPaid: false,
                paymentPending: false
            });
            alert("Payment rejected! Mark as unpaid.");
        }
    } catch(e) {
        console.error("Verification error: ", e);
        alert("Failed to verify payment.");
    }
};
// =======================================================
// ⏱️ LIVE DINING TIMER TICKER (RUNS EVERY SECOND)
// =======================================================
setInterval(() => {
    document.querySelectorAll('.live-dining-timer').forEach(el => {
        const startTime = parseInt(el.getAttribute('data-start'));
        if(isNaN(startTime)) return;
        
        const diffSecs = Math.floor((Date.now() - startTime) / 1000);
        if (diffSecs >= 0) {
            const hours = Math.floor(diffSecs / 3600);
            const mins = Math.floor((diffSecs % 3600) / 60);
            const secs = diffSecs % 60;
            
            let timeStr = '';
            if (hours > 0) {
                // Agar 1 ghante se upar ho gaya
                timeStr = `${hours}h ${mins}m`; 
            } else {
                // Normal Minutes : Seconds format (e.g., 14:05)
                timeStr = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
            }
            el.innerText = timeStr;
            
            // 🔥 Pro Feature: Agar customer 45 Minutes (2700 seconds) se baitha hai, 
            // toh timer apne aap RED color ka ho jayega alert karne ke liye!
            if (diffSecs > 2700) {
                el.parentElement.style.color = '#E53935'; 
                el.parentElement.style.background = 'rgba(229, 57, 53, 0.1)';
                el.parentElement.style.borderColor = 'rgba(229, 57, 53, 0.3)';
            }
        }
    });
}, 1000);
// =======================================================
// 🖨️ PRINT CONSOLIDATED FULL TABLE BILL (WITH GST SUPPORT)
// =======================================================
window.printTableBill = (tableNum) => {
    let activeOrders = window.allOrdersMaster.filter(o =>
        o.orderType !== 'Takeaway' && window.isSameAdminTable(o.tableNumber, tableNum) &&
        (o.status === 'New' || o.status === 'Accepted' || o.status === 'Preparing' || o.status === 'Ready' || o.status === 'Served')
    );

    if (activeOrders.length === 0) return;

    let consolidatedItems = {};
    let itemsSubtotal = 0;
    let recordedDiscountTotal = 0;
    let recordedGstTotal = 0;
    let grandTotal = 0;
    let customerName = "Guest";

    activeOrders.forEach(o => {
        if (o.customerName && o.customerName !== 'N/A') customerName = o.customerName;
        grandTotal += (o.totalAmount || 0);
        recordedDiscountTotal += (Number(o.discountAmount) || 0);
        recordedGstTotal += (o.gstAmount || 0);

        (o.items || []).forEach(item => {
            const cleanVar = (item.variant || '').replace(/^\(|\)$/g, '').trim();
            const matchedDish = allMenuData.find(m => (m.name || '').trim().toLowerCase() === (item.name || '').trim().toLowerCase());
            const hasPortions = matchedDish && (Number(matchedDish.priceHalf) > 0 || Number(matchedDish.pricePiece) > 0);
            const finalPortion = cleanVar || (hasPortions ? 'Full' : '');
            let key = item.name + (finalPortion ? `_${finalPortion}` : '');
            if (!consolidatedItems[key]) {
                consolidatedItems[key] = { name: item.name, variant: finalPortion, price: item.price, qty: 0 };
            }
            consolidatedItems[key].qty += item.qty;
            itemsSubtotal += (item.price * item.qty);
        });
    });

    const taxInfo = window.merchantTaxSettings || { gstPercent: 0, gstin: '' };
    const netAfterDiscount = Math.max(0, itemsSubtotal - recordedDiscountTotal);
    if (recordedGstTotal === 0 && grandTotal === netAfterDiscount && taxInfo.gstPercent > 0) {
        recordedGstTotal = Math.round((netAfterDiscount * taxInfo.gstPercent) / 100);
        grandTotal = netAfterDiscount + recordedGstTotal;
    }

    const cachedName = localStorage.getItem('crave_hotel_name_cache') || 'Restaurant Bill';
    const gstinLine = taxInfo.gstin ? `<div class="order-info">GSTIN: ${taxInfo.gstin}</div>` : '';
    const gstRowsHtml = (recordedDiscountTotal > 0 || recordedGstTotal > 0) ? `
        <div class="divider"></div>
        <div class="item-row"><span>Subtotal:</span><span>₹${itemsSubtotal}</span></div>
        ${recordedDiscountTotal > 0 ? `<div class="item-row"><span>Promo Discount:</span><span>-₹${recordedDiscountTotal}</span></div>` : ''}
        ${recordedGstTotal > 0 ? `<div class="item-row"><span>GST (${taxInfo.gstPercent || 'Tax'}%):</span><span>+₹${recordedGstTotal}</span></div>` : ''}
    ` : '';

    let printWindow = window.open('', '', 'width=320,height=600');

    printWindow.document.write(`
        <html><head><style>
            body { font-family: 'Courier New', Courier, monospace; text-align: left; margin: 0; padding: 15px; color: #000; }
            .kot-header { text-align: center; font-size: 22px; font-weight: 900; border-bottom: 2px dashed #000; padding-bottom: 10px; margin-bottom: 10px; }
            .order-info { font-size: 13px; margin-bottom: 4px; font-weight: bold; }
            .item-row { font-size: 14px; font-weight: bold; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: flex-start;}
            .divider { border-bottom: 2px dashed #000; margin: 10px 0; }
            .total-row { font-size: 18px; font-weight: 900; text-align: right; margin-top: 8px; }
        </style></head><body>
        
        <div class="kot-header">${cachedName}</div>
        ${gstinLine}
        <div class="order-info">Table: ${tableNum}</div>
        <div class="order-info">Customer: ${customerName}</div>
        <div class="order-info">Date: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}</div>
        <div class="divider"></div>
    `);

    Object.values(consolidatedItems).forEach(item => {
        let variant = item.variant ? `<br><span style="font-size:11px; font-weight: normal;">(${item.variant})</span>` : '';
        printWindow.document.write(`
            <div class="item-row">
                <span style="flex: 1; padding-right: 10px;">${item.name} ${variant}</span>
                <span style="width: 30px; text-align: center;">x${item.qty}</span>
                <span style="width: 60px; text-align: right;">₹${item.price * item.qty}</span>
            </div>
        `);
    });

    printWindow.document.write(`
        ${gstRowsHtml}
        <div class="divider"></div>
        <div class="total-row">Grand Total: ₹${grandTotal}</div>
        <div class="divider"></div>
        <div style="text-align: center; font-size: 12px; margin-top: 10px;">Thank You! Visit Again</div>
        </body></html>
    `);

    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
        printWindow.print();
        printWindow.close();
    }, 500);
};

// =======================================================
// 📦 MULTI-TENANT INVENTORY & STOCK MANAGER
// =======================================================
window.allInventoryData = [];
window.invStatusFilter = 'All';
window.invCatFilter = 'All';
let activeInventoryUnsub = null;

window.initInventorySync = () => {
    if (!window.currentRestaurantId) return;
    if (typeof activeInventoryUnsub === 'function') {
        activeInventoryUnsub();
        activeInventoryUnsub = null;
    }

    const qInv = query(collection(db, "inventory"), where("restaurantId", "==", window.currentRestaurantId));
    activeInventoryUnsub = onSnapshot(qInv, (snap) => {
        window.allInventoryData = [];
        snap.forEach(d => {
            const item = d.data();
            item.docId = d.id;
            window.allInventoryData.push(item);
        });
        window.allInventoryData.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        window.filterInventory();
    });
};

const getInventoryState = (item) => {
    const qty = Number(item.qty) || 0;
    const minAlert = Number(item.minAlert) || 0;
    if (qty <= 0) return 'Out';
    if (qty <= minAlert) return 'Low';
    return 'Healthy';
};

window.setInvStatusFilter = (status) => {
    window.invStatusFilter = status;
    const activeStyles = {
        All: { bg: '#1e293b', color: '#ffffff', border: 'none' },
        Healthy: { bg: '#16a34a', color: '#ffffff', border: '1px solid #16a34a' },
        Low: { bg: '#ea580c', color: '#ffffff', border: '1px solid #ea580c' },
        Out: { bg: '#dc2626', color: '#ffffff', border: '1px solid #dc2626' }
    };
    const idleStyles = {
        All: { bg: '#f1f5f9', color: '#334155', border: 'none' },
        Healthy: { bg: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' },
        Low: { bg: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa' },
        Out: { bg: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }
    };

    ['All', 'Healthy', 'Low', 'Out'].forEach(key => {
        const btn = document.getElementById('inv-status-' + key);
        if (!btn) return;
        const cfg = (key === status) ? activeStyles[key] : idleStyles[key];
        btn.style.background = cfg.bg;
        btn.style.color = cfg.color;
        btn.style.border = cfg.border;
    });
    window.filterInventory();
};

window.setInvCatFilter = (cat, el) => {
    window.invCatFilter = cat;
    document.querySelectorAll('.inv-cat-pill').forEach(btn => {
        const isSelected = btn === el || btn.getAttribute('data-cat') === cat;
        btn.style.background = isSelected ? 'var(--primary, #FF6B00)' : '#f8fafc';
        btn.style.color = isSelected ? '#ffffff' : '#475569';
        btn.style.border = isSelected ? 'none' : '1px solid #e2e8f0';
    });
    window.filterInventory();
};

window.filterInventory = () => {
    let healthyCount = 0;
    let lowCount = 0;
    let outCount = 0;

    window.allInventoryData.forEach(item => {
        const st = getInventoryState(item);
        if (st === 'Healthy') healthyCount++;
        else if (st === 'Low') lowCount++;
        else outCount++;
    });

    const elTotal = document.getElementById('inv-stat-total');
    const elHealthy = document.getElementById('inv-stat-healthy');
    const elLow = document.getElementById('inv-stat-low');
    const elOut = document.getElementById('inv-stat-out');
    if (elTotal) elTotal.innerText = window.allInventoryData.length;
    if (elHealthy) elHealthy.innerText = healthyCount;
    if (elLow) elLow.innerText = lowCount;
    if (elOut) elOut.innerText = outCount;

    const searchEl = document.getElementById('invSearchInput');
    const q = searchEl ? searchEl.value.trim().toLowerCase() : '';

    let filtered = window.allInventoryData;
    if (window.invStatusFilter !== 'All') {
        filtered = filtered.filter(item => getInventoryState(item) === window.invStatusFilter);
    }
    if (window.invCatFilter !== 'All') {
        filtered = filtered.filter(item => (item.category || '') === window.invCatFilter);
    }
    if (q) {
        filtered = filtered.filter(item =>
            (item.name || '').toLowerCase().includes(q) ||
            (item.category || '').toLowerCase().includes(q)
        );
    }

    renderInventoryGrid(filtered);
};

const getInvCategoryIcon = (cat) => {
    const c = (cat || '').toLowerCase();
    if (c.includes('dairy')) return '🥛';
    if (c.includes('meat')) return '🍗';
    if (c.includes('grocer') || c.includes('spice')) return '🌾';
    if (c.includes('beverag')) return '🥤';
    if (c.includes('packag')) return '🥡';
    return '📦';
};

window.renderInventoryGrid = (items) => {
    const grid = document.getElementById('inventory-grid');
    if (!grid) return;

    grid.innerHTML = '';
    if (items.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; padding: 55px 20px; text-align: center; color: var(--text-sub);">
                <i class="ph-duotone ph-package" style="font-size: 46px; color: #94a3b8; display: block; margin-bottom: 10px;"></i>
                <strong style="font-size: 15px; color: var(--text-main); display: block;">No Stock Items Found</strong>
                <span style="font-size: 13px;">Click "+ Add Stock Item" to start tracking your kitchen inventory.</span>
            </div>`;
        return;
    }

    items.forEach(item => {
        const state = getInventoryState(item);
        const qty = Number(item.qty) || 0;
        const minAlert = Number(item.minAlert) || 0;
        const unit = item.unit || 'kg';
        const cost = Number(item.unitCost) || 0;

        const isOut = state === 'Out';
        const isLow = state === 'Low';

        const cardBg = isOut
            ? 'linear-gradient(180deg, #fee2e2 0%, #fef2f2 28%, #ffffff 65%)'
            : (isLow
                ? 'linear-gradient(180deg, #ffedd5 0%, #fff7ed 28%, #ffffff 65%)'
                : 'linear-gradient(180deg, #dcfce7 0%, #f0fdf4 28%, #ffffff 65%)');
        const borderCol = isOut ? '#ef4444' : (isLow ? '#f97316' : '#22c55e');
        const accentCol = isOut ? '#dc2626' : (isLow ? '#ea580c' : '#16a34a');

        const statusBadge = isOut
            ? `<span style="background:#dc2626; color:#ffffff; padding:3px 10px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-prohibit"></i> OUT OF STOCK</span>`
            : (isLow
                ? `<span style="background:#ea580c; color:#ffffff; padding:3px 10px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-warning"></i> LOW STOCK</span>`
                : `<span style="background:#16a34a; color:#ffffff; padding:3px 10px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-check-circle"></i> IN STOCK</span>`);

        const catBadge = `<span style="background:rgba(255,255,255,0.88); border:1px solid rgba(0,0,0,0.08); color:#475569; padding:3px 9px; border-radius:20px; font-size:10.5px; font-weight:700;">${getInvCategoryIcon(item.category)} ${item.category || 'General'}</span>`;
        const costLine = cost > 0 ? ` • Rate: ₹${cost}/${unit}` : '';

        grid.insertAdjacentHTML('beforeend', `
            <div class="premium-hover" style="background:${cardBg}; border:1.5px solid ${borderCol}; border-radius:18px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 6px 18px rgba(0,0,0,0.04); transition:0.2s;">
                <div>
                    <!-- Top Row: Status + Category -->
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
                        ${statusBadge}
                        ${catBadge}
                    </div>

                    <!-- Item Title & Min Limit -->
                    <div style="margin-bottom:10px;">
                        <div style="font-size:17px; font-weight:900; color:#0f172a; line-height:1.2;">${item.name}</div>
                        <div style="font-size:11px; font-weight:600; color:#64748b; margin-top:3px;">Alert below: <b>${minAlert} ${unit}</b>${costLine}</div>
                    </div>

                    <!-- Inner White Stock Box with 1-Click - / + Controls -->
                    <div style="background:rgba(255,255,255,0.95); border:1px solid rgba(0,0,0,0.06); border-radius:14px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div>
                            <span style="font-size:10px; font-weight:700; color:#64748b; text-transform:uppercase; display:block;">Available Stock</span>
                            <span style="font-size:21px; font-weight:900; color:${accentCol};">${qty} <span style="font-size:13px; font-weight:800;">${unit}</span></span>
                        </div>

                        <div style="display:flex; align-items:center; gap:6px;">
                            <button type="button" onclick="adjustInventoryQty('${item.docId}', -1)" title="Decrease 1 ${unit}" style="width:34px; height:34px; border-radius:10px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:17px; font-weight:900; cursor:pointer; display:flex; align-items:center; justify-content:center;">−</button>
                            <button type="button" onclick="adjustInventoryQty('${item.docId}', 1)" title="Add 1 ${unit}" style="width:34px; height:34px; border-radius:10px; border:1px solid #bbf7d0; background:#dcfce7; color:#15803d; font-size:17px; font-weight:900; cursor:pointer; display:flex; align-items:center; justify-content:center;">+</button>
                        </div>
                    </div>
                </div>

                <!-- Footer: Edit & Delete -->
                <div style="margin-top:12px; padding-top:10px; border-top:1px dashed rgba(0,0,0,0.1); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <button type="button" onclick="openInventoryModal('${item.docId}')" style="flex:1; background:#ffffff; color:#1e293b; border:1px solid #cbd5e1; padding:8px 12px; border-radius:10px; font-size:12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:5px;">
                        <i class="ph-bold ph-pencil-simple" style="color:#2563eb;"></i> Edit Item
                    </button>
                    <button type="button" onclick="deleteInventoryItem('${item.docId}', '${(item.name || '').replace(/'/g, "\\'")}')" title="Delete Stock Item" style="background:#fee2e2; color:#dc2626; border:1px solid #fecaca; width:36px; height:36px; border-radius:10px; font-size:15px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;">
                        <i class="ph-bold ph-trash"></i>
                    </button>
                </div>
            </div>
        `);
    });
};

window.adjustInventoryQty = async (docId, delta) => {
    const item = window.allInventoryData.find(i => i.docId === docId);
    if (!item) return;
    const nextQty = Math.max(0, Number(((Number(item.qty) || 0) + delta).toFixed(2)));
    try {
        await updateDoc(doc(db, "inventory", docId), {
            qty: nextQty,
            updatedAt: new Date()
        });
    } catch (e) {
        alert("Stock update failed: " + e.message);
    }
};

window.openInventoryModal = (docId = null) => {
    const modal = document.getElementById('inventoryItemModal');
    const title = document.getElementById('invModalTitle');
    if (!modal) return;

    if (docId) {
        const item = window.allInventoryData.find(i => i.docId === docId);
        if (!item) return;
        if (title) title.innerHTML = '<i class="ph-fill ph-pencil-simple" style="color: #2563eb;"></i> Edit Stock Item';
        document.getElementById('invDocId').value = item.docId;
        document.getElementById('invItemName').value = item.name || '';
        document.getElementById('invItemCategory').value = item.category || 'Dairy & Veg';
        document.getElementById('invItemUnit').value = item.unit || 'kg';
        document.getElementById('invItemQty').value = item.qty ?? 0;
        document.getElementById('invItemMin').value = item.minAlert ?? 5;
        document.getElementById('invItemCost').value = item.unitCost || '';
    } else {
        if (title) title.innerHTML = '<i class="ph-fill ph-plus-circle" style="color: var(--primary);"></i> Add Stock Item';
        document.getElementById('invDocId').value = '';
        document.getElementById('invItemName').value = '';
        document.getElementById('invItemCategory').value = 'Dairy & Veg';
        document.getElementById('invItemUnit').value = 'kg';
        document.getElementById('invItemQty').value = '';
        document.getElementById('invItemMin').value = '5';
        document.getElementById('invItemCost').value = '';
    }

    modal.style.display = 'flex';
};

window.closeInventoryModal = () => {
    const modal = document.getElementById('inventoryItemModal');
    if (modal) modal.style.display = 'none';
};

window.saveInventoryItem = async () => {
    const name = document.getElementById('invItemName').value.trim();
    const category = document.getElementById('invItemCategory').value;
    const unit = document.getElementById('invItemUnit').value;
    const qtyVal = parseFloat(document.getElementById('invItemQty').value);
    const minVal = parseFloat(document.getElementById('invItemMin').value);
    const costVal = parseFloat(document.getElementById('invItemCost').value) || 0;
    const docId = document.getElementById('invDocId').value;

    if (!name || isNaN(qtyVal) || qtyVal < 0) {
        alert("Please enter a valid Item Name and Current Stock quantity!");
        return;
    }

    const btn = document.getElementById('btnSaveInventory');
    if (btn) {
        btn.innerHTML = '<i class="ph-bold ph-spinner ph-spin"></i> Saving...';
        btn.disabled = true;
    }

    const payload = {
        name,
        category,
        unit,
        qty: qtyVal,
        minAlert: isNaN(minVal) ? 0 : minVal,
        unitCost: costVal,
        restaurantId: window.currentRestaurantId,
        updatedAt: new Date()
    };

    try {
        if (docId) {
            await updateDoc(doc(db, "inventory", docId), payload);
        } else {
            payload.createdAt = new Date();
            await addDoc(collection(db, "inventory"), payload);
        }
        window.closeInventoryModal();
    } catch (e) {
        alert("Failed to save stock item: " + e.message);
    } finally {
        if (btn) {
            btn.innerHTML = 'Save Stock ✓';
            btn.disabled = false;
        }
    }
};

window.deleteInventoryItem = async (docId, itemName) => {
    const ok = await window.qrioConfirm({
        title: 'Delete Stock Item?',
        message: `Are you sure you want to delete <b>"${itemName}"</b> from inventory?`,
        confirmText: 'Yes, Delete'
    });
    if (!ok) return;
    try {
        await deleteDoc(doc(db, "inventory", docId));
    } catch (e) {
        window.showQrioPopup("Failed to delete stock item: " + e.message, 'Delete Failed', 'error');
    }
};

// =======================================================
// 👨‍🍳 MULTI-TENANT STAFF & SHIFT MANAGER
// =======================================================
window.allStaffData = [];
window.staffDutyFilter = 'All';
window.staffRoleFilter = 'All';
let activeStaffUnsub = null;

window.initStaffSync = () => {
    if (!window.currentRestaurantId) return;
    if (typeof activeStaffUnsub === 'function') {
        activeStaffUnsub();
        activeStaffUnsub = null;
    }

    const qStaff = query(collection(db, "staff"), where("restaurantId", "==", window.currentRestaurantId));
    activeStaffUnsub = onSnapshot(qStaff, (snap) => {
        window.allStaffData = [];
        snap.forEach(d => {
            const member = d.data();
            member.docId = d.id;
            window.allStaffData.push(member);
        });
        window.allStaffData.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        window.filterStaff();
    });
};

window.setStaffDutyFilter = (duty) => {
    window.staffDutyFilter = duty;
    const activeStyles = {
        All: { bg: '#1e293b', color: '#ffffff', border: 'none' },
        OnDuty: { bg: '#16a34a', color: '#ffffff', border: '1px solid #16a34a' },
        OffDuty: { bg: '#ea580c', color: '#ffffff', border: '1px solid #ea580c' }
    };
    const idleStyles = {
        All: { bg: '#f1f5f9', color: '#334155', border: 'none' },
        OnDuty: { bg: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' },
        OffDuty: { bg: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa' }
    };

    ['All', 'OnDuty', 'OffDuty'].forEach(key => {
        const btn = document.getElementById('staff-duty-' + key);
        if (!btn) return;
        const cfg = (key === duty) ? activeStyles[key] : idleStyles[key];
        btn.style.background = cfg.bg;
        btn.style.color = cfg.color;
        btn.style.border = cfg.border;
    });
    window.filterStaff();
};

window.setStaffRoleFilter = (role, el) => {
    window.staffRoleFilter = role;
    document.querySelectorAll('.staff-role-pill').forEach(btn => {
        const isSelected = btn === el || btn.getAttribute('data-role') === role;
        btn.style.background = isSelected ? 'var(--primary, #FF6B00)' : '#f8fafc';
        btn.style.color = isSelected ? '#ffffff' : '#475569';
        btn.style.border = isSelected ? 'none' : '1px solid #e2e8f0';
    });
    window.filterStaff();
};

window.filterStaff = () => {
    let onDutyCount = 0;
    let offDutyCount = 0;
    let totalPayroll = 0;

    window.allStaffData.forEach(s => {
        const isOnDuty = s.onDuty !== false;
        if (isOnDuty) onDutyCount++;
        else offDutyCount++;
        totalPayroll += (Number(s.salary) || 0);
    });

    const elTotal = document.getElementById('staff-stat-total');
    const elOn = document.getElementById('staff-stat-onduty');
    const elOff = document.getElementById('staff-stat-offduty');
    const elPay = document.getElementById('staff-stat-payroll');
    if (elTotal) elTotal.innerText = window.allStaffData.length;
    if (elOn) elOn.innerText = onDutyCount;
    if (elOff) elOff.innerText = offDutyCount;
    if (elPay) elPay.innerText = '₹' + totalPayroll.toLocaleString('en-IN');

    const searchEl = document.getElementById('staffSearchInput');
    const q = searchEl ? searchEl.value.trim().toLowerCase() : '';

    let filtered = window.allStaffData;
    if (window.staffDutyFilter === 'OnDuty') {
        filtered = filtered.filter(s => s.onDuty !== false);
    } else if (window.staffDutyFilter === 'OffDuty') {
        filtered = filtered.filter(s => s.onDuty === false);
    }

    if (window.staffRoleFilter !== 'All') {
        filtered = filtered.filter(s => (s.role || '') === window.staffRoleFilter);
    }

    if (q) {
        filtered = filtered.filter(s =>
            (s.name || '').toLowerCase().includes(q) ||
            String(s.phone || '').includes(q) ||
            (s.role || '').toLowerCase().includes(q)
        );
    }

    renderStaffGrid(filtered);
};

const getStaffRoleMeta = (role) => {
    const r = (role || '').toLowerCase();
    if (r.includes('chef') || r.includes('kitchen')) return { icon: '👨‍🍳', badgeBg: '#fef3c7', badgeColor: '#b45309' };
    if (r.includes('waiter') || r.includes('captain')) return { icon: '🛎️', badgeBg: '#e0f2fe', badgeColor: '#0369a1' };
    if (r.includes('cashier') || r.includes('manager')) return { icon: '🧾', badgeBg: '#ede9fe', badgeColor: '#6d28d9' };
    if (r.includes('housekeeping')) return { icon: '🧹', badgeBg: '#f1f5f9', badgeColor: '#334155' };
    return { icon: '👤', badgeBg: '#f1f5f9', badgeColor: '#334155' };
};

window.renderStaffGrid = (members) => {
    const grid = document.getElementById('staff-grid');
    if (!grid) return;

    grid.innerHTML = '';
    if (members.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; padding: 55px 20px; text-align: center; color: var(--text-sub);">
                <i class="ph-duotone ph-users-three" style="font-size: 46px; color: #94a3b8; display: block; margin-bottom: 10px;"></i>
                <strong style="font-size: 15px; color: var(--text-main); display: block;">No Staff Members Found</strong>
                <span style="font-size: 13px;">Click "+ Add Staff" to add chefs, waiters, or managers to your team.</span>
            </div>`;
        return;
    }

    members.forEach(s => {
        const isOnDuty = s.onDuty !== false;
        const roleMeta = getStaffRoleMeta(s.role);
        const salaryAmt = Number(s.salary) || 0;
        const rawPhone = String(s.phone || '').trim();
        const digitsPhone = rawPhone.replace(/\D/g, '');
        const waPhone = digitsPhone.length === 10 ? `91${digitsPhone}` : digitsPhone;
        const initials = (s.name || 'ST').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();

        const cardBg = isOnDuty
            ? 'linear-gradient(180deg, #dcfce7 0%, #f0fdf4 28%, #ffffff 65%)'
            : 'linear-gradient(180deg, #ffedd5 0%, #fff7ed 28%, #ffffff 65%)';
        const borderCol = isOnDuty ? '#22c55e' : '#f97316';
        const accentCol = isOnDuty ? '#16a34a' : '#ea580c';

        const statusPill = isOnDuty
            ? `<span style="background:#16a34a; color:#ffffff; padding:3px 10px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-check-circle"></i> ON DUTY</span>`
            : `<span style="background:#ea580c; color:#ffffff; padding:3px 10px; border-radius:20px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i class="ph-fill ph-clock-afternoon"></i> OFF DUTY</span>`;

        const roleBadge = `<span style="background:${roleMeta.badgeBg}; color:${roleMeta.badgeColor}; padding:3px 10px; border-radius:20px; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; gap:4px;">${roleMeta.icon} ${s.role || 'Staff'}</span>`;

        const contactBtns = digitsPhone
            ? `<div style="display:flex; align-items:center; gap:5px;">
                   <a href="tel:${rawPhone}" title="Call ${s.name}" style="width:32px; height:32px; border-radius:9px; background:#eff6ff; color:#2563eb; border:1px solid #bfdbfe; display:inline-flex; align-items:center; justify-content:center; font-size:15px; text-decoration:none;">
                       <i class="ph-bold ph-phone-call"></i>
                   </a>
                   <a href="https://wa.me/${waPhone}" target="_blank" title="WhatsApp ${s.name}" style="width:32px; height:32px; border-radius:9px; background:#f0fdf4; color:#16a34a; border:1px solid #bbf7d0; display:inline-flex; align-items:center; justify-content:center; font-size:16px; text-decoration:none;">
                       <i class="ph-bold ph-whatsapp-logo"></i>
                   </a>
               </div>`
            : '';

        const dutyToggleBtn = isOnDuty
            ? `<button type="button" onclick="toggleStaffDuty('${s.docId}', true)" style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:7px 11px; border-radius:10px; font-size:11.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; white-space:nowrap;">
                   <span style="width:8px; height:8px; border-radius:50%; background:#16a34a;"></span> On Duty
               </button>`
            : `<button type="button" onclick="toggleStaffDuty('${s.docId}', false)" style="background:#ffedd5; color:#c2410c; border:1px solid #fdba74; padding:7px 11px; border-radius:10px; font-size:11.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; white-space:nowrap;">
                   <span style="width:8px; height:8px; border-radius:50%; background:#ea580c;"></span> Off Duty
               </button>`;

        grid.insertAdjacentHTML('beforeend', `
            <div class="premium-hover" style="background:${cardBg}; border:1.5px solid ${borderCol}; border-radius:18px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 6px 18px rgba(0,0,0,0.04); transition:0.2s;">
                <div>
                    <!-- Top Row: Duty Pill + Role Pill -->
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
                        ${statusPill}
                        ${roleBadge}
                    </div>

                    <!-- Avatar + Name + Shift -->
                    <div style="display:flex; align-items:center; gap:11px; margin-bottom:10px;">
                        <div style="width:46px; height:46px; border-radius:13px; background:#ffffff; border:1px solid rgba(0,0,0,0.08); color:${accentCol}; font-size:16px; font-weight:900; display:flex; align-items:center; justify-content:center; flex-shrink:0; box-shadow:0 3px 8px rgba(0,0,0,0.05);">
                            ${initials}
                        </div>
                        <div style="min-width:0; flex:1;">
                            <div style="font-size:16px; font-weight:900; color:#0f172a; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${s.name}</div>
                            <div style="font-size:11px; font-weight:600; color:#64748b; margin-top:3px;">🕒 ${s.shift || 'Full Day'}</div>
                        </div>
                    </div>

                    <!-- Inner White Box: Salary + Phone + Direct Call/WhatsApp -->
                    <div style="background:rgba(255,255,255,0.95); border:1px solid rgba(0,0,0,0.06); border-radius:14px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div>
                            <span style="font-size:10px; font-weight:700; color:#64748b; text-transform:uppercase; display:block;">Monthly Salary</span>
                            <span style="font-size:18px; font-weight:900; color:${accentCol};">₹${salaryAmt.toLocaleString('en-IN')}</span>
                            ${rawPhone ? `<div style="font-size:11px; font-weight:600; color:#475569; margin-top:1px;">📞 ${rawPhone}</div>` : ''}
                        </div>
                        ${contactBtns}
                    </div>
                </div>

                <!-- Footer: 1-Click Duty Toggle + Edit + Delete -->
                <div style="margin-top:12px; padding-top:10px; border-top:1px dashed rgba(0,0,0,0.1); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    ${dutyToggleBtn}
                    <div style="display:flex; gap:6px; align-items:center;">
                        <button type="button" onclick="openStaffModal('${s.docId}')" style="background:#ffffff; color:#1e293b; border:1px solid #cbd5e1; padding:7px 11px; border-radius:10px; font-size:12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                            <i class="ph-bold ph-pencil-simple" style="color:#2563eb;"></i> Edit
                        </button>
                        <button type="button" onclick="deleteStaffMember('${s.docId}', '${(s.name || '').replace(/'/g, "\\'")}')" title="Remove Staff" style="background:#fee2e2; color:#dc2626; border:1px solid #fecaca; width:34px; height:34px; border-radius:10px; font-size:15px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;">
                            <i class="ph-bold ph-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `);
    });
};

window.toggleStaffDuty = async (docId, currentDuty) => {
    try {
        await updateDoc(doc(db, "staff", docId), {
            onDuty: !currentDuty,
            updatedAt: new Date()
        });
    } catch (e) {
        alert("Failed to update duty status: " + e.message);
    }
};

window.openStaffModal = (docId = null) => {
    const modal = document.getElementById('staffItemModal');
    const title = document.getElementById('staffModalTitle');
    if (!modal) return;

    if (docId) {
        const s = window.allStaffData.find(m => m.docId === docId);
        if (!s) return;
        if (title) title.innerHTML = '<i class="ph-fill ph-pencil-simple" style="color: #2563eb;"></i> Edit Staff Member';
        document.getElementById('staffDocId').value = s.docId;
        document.getElementById('staffNameInput').value = s.name || '';
        document.getElementById('staffRoleInput').value = s.role || 'Chef / Kitchen';
        document.getElementById('staffShiftInput').value = s.shift || 'Full Day (10 AM - 10 PM)';
        document.getElementById('staffPhoneInput').value = s.phone || '';
        document.getElementById('staffSalaryInput').value = s.salary || '';
        document.getElementById('staffDutyInput').value = s.onDuty === false ? 'false' : 'true';
    } else {
        if (title) title.innerHTML = '<i class="ph-fill ph-user-plus" style="color: var(--primary);"></i> Add Staff Member';
        document.getElementById('staffDocId').value = '';
        document.getElementById('staffNameInput').value = '';
        document.getElementById('staffRoleInput').value = 'Chef / Kitchen';
        document.getElementById('staffShiftInput').value = 'Full Day (10 AM - 10 PM)';
        document.getElementById('staffPhoneInput').value = '';
        document.getElementById('staffSalaryInput').value = '';
        document.getElementById('staffDutyInput').value = 'true';
    }

    modal.style.display = 'flex';
};

window.closeStaffModal = () => {
    const modal = document.getElementById('staffItemModal');
    if (modal) modal.style.display = 'none';
};

window.saveStaffMember = async () => {
    const name = document.getElementById('staffNameInput').value.trim();
    const role = document.getElementById('staffRoleInput').value;
    const shift = document.getElementById('staffShiftInput').value;
    const phone = document.getElementById('staffPhoneInput').value.trim();
    const salary = parseFloat(document.getElementById('staffSalaryInput').value) || 0;
    const onDuty = document.getElementById('staffDutyInput').value === 'true';
    const docId = document.getElementById('staffDocId').value;

    if (!name || !phone) {
        alert("Please enter both Staff Name and Phone Number!");
        return;
    }

    const btn = document.getElementById('btnSaveStaff');
    if (btn) {
        btn.innerHTML = '<i class="ph-bold ph-spinner ph-spin"></i> Saving...';
        btn.disabled = true;
    }

    const payload = {
        name,
        role,
        shift,
        phone,
        salary,
        onDuty,
        restaurantId: window.currentRestaurantId,
        updatedAt: new Date()
    };

    try {
        if (docId) {
            await updateDoc(doc(db, "staff", docId), payload);
        } else {
            payload.createdAt = new Date();
            await addDoc(collection(db, "staff"), payload);
        }
        window.closeStaffModal();
    } catch (e) {
        alert("Failed to save staff member: " + e.message);
    } finally {
        if (btn) {
            btn.innerHTML = 'Save Staff ✓';
            btn.disabled = false;
        }
    }
};

window.deleteStaffMember = async (docId, staffName) => {
    const ok = await window.qrioConfirm({
        title: 'Remove Staff Member?',
        message: `Are you sure you want to remove <b>"${staffName}"</b> from your staff list?`,
        confirmText: 'Yes, Remove'
    });
    if (!ok) return;
    try {
        await deleteDoc(doc(db, "staff", docId));
    } catch (e) {
        window.showQrioPopup("Failed to remove staff: " + e.message, 'Remove Failed', 'error');
    }
};

// =======================================================
// 🎟️ MULTI-TENANT OFFERS & PROMO MANAGER
// =======================================================
window.allOffersData = [];
let activeOffersUnsub = null;

window.initOffersSync = () => {
    if (!window.currentRestaurantId) return;
    if (typeof activeOffersUnsub === 'function') {
        activeOffersUnsub();
        activeOffersUnsub = null;
    }

    const qOffers = query(collection(db, "offers"), where("restaurantId", "==", window.currentRestaurantId));
    activeOffersUnsub = onSnapshot(qOffers, (snap) => {
        window.allOffersData = [];
        snap.forEach(d => {
            const item = d.data();
            item.docId = d.id;
            window.allOffersData.push(item);
        });
        window.filterOffersGrid();
    });
};

window.filterOffersGrid = () => {
    let activeCount = 0;
    let pausedCount = 0;
    window.allOffersData.forEach(o => {
        if (o.active !== false) activeCount++;
        else pausedCount++;
    });

    const elTotal = document.getElementById('offer-stat-total');
    const elAct = document.getElementById('offer-stat-active');
    const elPause = document.getElementById('offer-stat-paused');
    if (elTotal) elTotal.innerText = window.allOffersData.length;
    if (elAct) elAct.innerText = activeCount;
    if (elPause) elPause.innerText = pausedCount;

    const q = (document.getElementById('offerSearchInput')?.value || '').trim().toLowerCase();
    const filtered = q
        ? window.allOffersData.filter(o => (o.code || '').toLowerCase().includes(q) || (o.title || '').toLowerCase().includes(q))
        : window.allOffersData;

    const grid = document.getElementById('offers-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; padding: 55px 20px; text-align: center; color: var(--text-sub);">
                <i class="ph-duotone ph-ticket" style="font-size: 46px; color: #94a3b8; display: block; margin-bottom: 10px;"></i>
                <strong style="font-size: 15px; color: var(--text-main); display: block;">No Offers Created Yet</strong>
                <span style="font-size: 13px;">Click "+ Create Offer" to launch a promo code for your customers.</span>
            </div>`;
        return;
    }

    filtered.forEach(o => {
        const isActive = o.active !== false;
        const cardBg = isActive
            ? 'linear-gradient(180deg, #dcfce7 0%, #f0fdf4 28%, #ffffff 65%)'
            : 'linear-gradient(180deg, #ffedd5 0%, #fff7ed 28%, #ffffff 65%)';
        const borderCol = isActive ? '#22c55e' : '#f97316';
        const accentCol = isActive ? '#16a34a' : '#ea580c';
        const discText = o.discountType === 'flat' ? `₹${o.discountValue} OFF` : `${o.discountValue}% OFF`;
        const minText = Number(o.minOrder) > 0 ? `Min Order: ₹${o.minOrder}` : 'No Minimum Order';

        grid.insertAdjacentHTML('beforeend', `
            <div class="premium-hover" style="background:${cardBg}; border:1.5px solid ${borderCol}; border-radius:18px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 6px 18px rgba(0,0,0,0.04);">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:10px;">
                        <span style="background:${isActive ? '#16a34a' : '#ea580c'}; color:#ffffff; padding:3px 10px; border-radius:20px; font-size:10px; font-weight:800;">
                            ${isActive ? '● ACTIVE' : '❚❚ PAUSED'}
                        </span>
                        <span style="background:#ffffff; border:1px dashed ${borderCol}; color:${accentCol}; padding:3px 10px; border-radius:8px; font-size:12px; font-weight:900; letter-spacing:0.6px;">
                            ${o.code}
                        </span>
                    </div>

                    <div style="font-size:15px; font-weight:800; color:#0f172a; margin-bottom:8px;">${o.title}</div>

                    <div style="background:rgba(255,255,255,0.95); border:1px solid rgba(0,0,0,0.06); border-radius:13px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center;">
                        <div>
                            <span style="font-size:10px; font-weight:700; color:#64748b; text-transform:uppercase; display:block;">Discount</span>
                            <span style="font-size:19px; font-weight:900; color:${accentCol};">${discText}</span>
                        </div>
                        <span style="font-size:11px; font-weight:700; color:#475569; background:#f1f5f9; padding:4px 9px; border-radius:8px;">${minText}</span>
                    </div>
                </div>

                <div style="margin-top:12px; padding-top:10px; border-top:1px dashed rgba(0,0,0,0.1); display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <button type="button" onclick="toggleOfferStatus('${o.docId}', ${isActive})" style="background:${isActive ? '#dcfce7' : '#ffedd5'}; color:${isActive ? '#15803d' : '#c2410c'}; border:1px solid ${isActive ? '#86efac' : '#fdba74'}; padding:7px 11px; border-radius:10px; font-size:11.5px; font-weight:800; cursor:pointer;">
                        ${isActive ? 'Active' : 'Paused'}
                    </button>
                    <div style="display:flex; gap:6px;">
                        <button type="button" onclick="openOfferModal('${o.docId}')" style="background:#ffffff; color:#1e293b; border:1px solid #cbd5e1; padding:7px 11px; border-radius:10px; font-size:12px; font-weight:700; cursor:pointer;">Edit</button>
                        <button type="button" onclick="deleteOfferItem('${o.docId}', '${(o.code || '').replace(/'/g, "\\'")}')" style="background:#fee2e2; color:#dc2626; border:1px solid #fecaca; width:34px; height:34px; border-radius:10px; font-size:15px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;">
                            <i class="ph-bold ph-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `);
    });
};

window.openOfferModal = (docId = null) => {
    const modal = document.getElementById('offerItemModal');
    if (!modal) return;
    if (docId) {
        const o = window.allOffersData.find(item => item.docId === docId);
        if (!o) return;
        document.getElementById('offerModalTitle').innerHTML = '<i class="ph-fill ph-pencil-simple" style="color: #2563eb;"></i> Edit Offer';
        document.getElementById('offerDocId').value = o.docId;
        document.getElementById('offerCodeInput').value = o.code || '';
        document.getElementById('offerTitleInput').value = o.title || '';
        document.getElementById('offerDiscountType').value = o.discountType || 'percent';
        document.getElementById('offerDiscountVal').value = o.discountValue || '';
        document.getElementById('offerMinOrder').value = o.minOrder || '';
        document.getElementById('offerStatusInput').value = o.active === false ? 'false' : 'true';
    } else {
        document.getElementById('offerModalTitle').innerHTML = '<i class="ph-fill ph-ticket" style="color: var(--primary);"></i> Create New Offer';
        document.getElementById('offerDocId').value = '';
        document.getElementById('offerCodeInput').value = '';
        document.getElementById('offerTitleInput').value = '';
        document.getElementById('offerDiscountType').value = 'percent';
        document.getElementById('offerDiscountVal').value = '';
        document.getElementById('offerMinOrder').value = '';
        document.getElementById('offerStatusInput').value = 'true';
    }
    modal.style.display = 'flex';
};

window.closeOfferModal = () => {
    const modal = document.getElementById('offerItemModal');
    if (modal) modal.style.display = 'none';
};

window.saveOfferItem = async () => {
    const code = document.getElementById('offerCodeInput').value.trim().toUpperCase();
    const title = document.getElementById('offerTitleInput').value.trim();
    const discountType = document.getElementById('offerDiscountType').value;
    const discountValue = parseFloat(document.getElementById('offerDiscountVal').value);
    const minOrder = parseFloat(document.getElementById('offerMinOrder').value) || 0;
    const active = document.getElementById('offerStatusInput').value === 'true';
    const docId = document.getElementById('offerDocId').value;

    if (!code || !title || isNaN(discountValue) || discountValue <= 0) {
        alert("Please enter Coupon Code, Description, and Discount Value!");
        return;
    }

    const btn = document.getElementById('btnSaveOffer');
    if (btn) { btn.disabled = true; btn.innerText = 'Saving...'; }

    const payload = {
        code,
        title,
        discountType,
        discountValue,
        minOrder,
        active,
        restaurantId: window.currentRestaurantId,
        updatedAt: new Date()
    };

    try {
        if (docId) await updateDoc(doc(db, "offers", docId), payload);
        else {
            payload.createdAt = new Date();
            await addDoc(collection(db, "offers"), payload);
        }
        window.closeOfferModal();
    } catch (e) {
        alert("Failed to save offer: " + e.message);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = 'Save Offer ✓'; }
    }
};

window.toggleOfferStatus = async (docId, currentActive) => {
    try {
        await updateDoc(doc(db, "offers", docId), { active: !currentActive });
    } catch (e) {
        alert("Failed to update offer status: " + e.message);
    }
};

window.deleteOfferItem = async (docId, code) => {
    const ok = await window.qrioConfirm({
        title: 'Delete Offer?',
        message: `Are you sure you want to delete promo code <b>"${code}"</b>?`,
        confirmText: 'Yes, Delete'
    });
    if (!ok) return;
    try {
        await deleteDoc(doc(db, "offers", docId));
    } catch (e) {
        alert("Failed to delete offer: " + e.message);
    }
};

// =======================================================
// ⭐ FULL CUSTOMER REVIEWS PAGE RENDERER
// =======================================================
window.allReviewsData = window.allReviewsData || [];
window.reviewStarFilter = 'all';

window.setReviewStarFilter = (star) => {
    window.reviewStarFilter = star;
    const activeMap = {
        all: { bg: '#1e293b', color: '#ffffff', border: 'none' },
        '5': { bg: '#16a34a', color: '#ffffff', border: '1px solid #16a34a' },
        '4': { bg: '#d97706', color: '#ffffff', border: '1px solid #d97706' },
        low: { bg: '#dc2626', color: '#ffffff', border: '1px solid #dc2626' }
    };
    const idleMap = {
        all: { bg: '#f1f5f9', color: '#334155', border: 'none' },
        '5': { bg: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' },
        '4': { bg: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' },
        low: { bg: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }
    };

    ['all', '5', '4', 'low'].forEach(k => {
        const btn = document.getElementById('rev-star-' + k);
        if (!btn) return;
        const cfg = k === star ? activeMap[k] : idleMap[k];
        btn.style.background = cfg.bg;
        btn.style.color = cfg.color;
        btn.style.border = cfg.border;
    });
    window.renderFullReviewsPage();
};

window.renderFullReviewsPage = () => {
    const list = window.allReviewsData || [];
    let sum = 0;
    let fiveCount = 0;
    list.forEach(r => {
        const rt = Number(r.rating) || 5;
        sum += rt;
        if (rt === 5) fiveCount++;
    });

    const avgStr = list.length > 0 ? (sum / list.length).toFixed(1) : '0.0';
    const elAvg = document.getElementById('rev-stat-avg');
    const elTot = document.getElementById('rev-stat-total');
    const elFive = document.getElementById('rev-stat-five');
    if (elAvg) elAvg.innerText = `${avgStr} ★`;
    if (elTot) elTot.innerText = list.length;
    if (elFive) elFive.innerText = fiveCount;

    const q = (document.getElementById('reviewSearchInput')?.value || '').trim().toLowerCase();
    let filtered = list;

    if (window.reviewStarFilter === '5') filtered = filtered.filter(r => Number(r.rating) === 5);
    else if (window.reviewStarFilter === '4') filtered = filtered.filter(r => Number(r.rating) === 4);
    else if (window.reviewStarFilter === 'low') filtered = filtered.filter(r => Number(r.rating) <= 3);

    if (q) {
        filtered = filtered.filter(r =>
            (r.dishName || '').toLowerCase().includes(q) ||
            (r.customerName || '').toLowerCase().includes(q) ||
            (r.comment || '').toLowerCase().includes(q)
        );
    }

    const grid = document.getElementById('reviews-full-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; padding: 55px 20px; text-align: center; color: var(--text-sub);">
                <i class="ph-duotone ph-star" style="font-size: 46px; color: #94a3b8; display: block; margin-bottom: 10px;"></i>
                <strong style="font-size: 15px; color: var(--text-main); display: block;">No Reviews Found</strong>
                <span style="font-size: 13px;">Customer dish ratings and feedback will appear here automatically.</span>
            </div>`;
        return;
    }

    filtered.forEach(r => {
        const rating = Number(r.rating) || 5;
        const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
        const dateStr = r.timestamp ? r.timestamp.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recent';
        const isGood = rating >= 4;
        const cardBg = isGood
            ? 'linear-gradient(180deg, #fefce8 0%, #fffbeb 28%, #ffffff 65%)'
            : 'linear-gradient(180deg, #fee2e2 0%, #fef2f2 28%, #ffffff 65%)';
        const borderCol = isGood ? '#facc15' : '#f87171';

        grid.insertAdjacentHTML('beforeend', `
            <div class="premium-hover" style="background:${cardBg}; border:1.5px solid ${borderCol}; border-radius:18px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 6px 18px rgba(0,0,0,0.04);">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <span style="color:#f59e0b; font-size:16px; font-weight:900; letter-spacing:1.5px;">${stars}</span>
                        <span style="font-size:11px; font-weight:700; color:#64748b;">${dateStr}</span>
                    </div>
                    <div style="font-size:14.5px; font-weight:800; color:#0f172a; margin-bottom:6px;">
                        ${r.dishName || r.customerName || 'Guest Diner'}
                    </div>
                    <div style="background:rgba(255,255,255,0.92); border:1px solid rgba(0,0,0,0.06); border-radius:12px; padding:10px 12px; font-size:12.5px; color:#334155; font-style:italic; line-height:1.45;">
                        "${r.comment || 'Great food & service!'}"
                    </div>
                </div>
                <div style="margin-top:12px; padding-top:8px; border-top:1px dashed rgba(0,0,0,0.1); display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-size:11px; font-weight:700; color:#64748b;">${r.customerName || 'Verified Diner'}</span>
                    <button type="button" onclick="deleteCustomerReview('${r.docId}')" style="background:#fee2e2; color:#dc2626; border:1px solid #fecaca; padding:5px 10px; border-radius:8px; font-size:11px; font-weight:700; cursor:pointer;">Delete</button>
                </div>
            </div>
        `);
    });
};

window.deleteCustomerReview = async (docId) => {
    const ok = await window.qrioConfirm({
        title: 'Delete Review?',
        message: 'Are you sure you want to remove this customer review?',
        confirmText: 'Yes, Delete'
    });
    if (!ok) return;
    try {
        await deleteDoc(doc(db, "reviews", docId));
    } catch (e) {
        alert("Failed to delete review: " + e.message);
    }
};

// =======================================================
// 🧾 WALK-IN & COUNTER QUICK POS ORDER ENGINE
// =======================================================
window.posCart = {};
window.posOrderType = 'Dine-in';
window.posActiveCat = 'All';

window.openQuickPosModal = () => {
    const modal = document.getElementById('quickPosModal');
    if (!modal) return;

    window.posCart = {};
    window.posOrderType = 'Dine-in';
    window.posActiveCat = 'All';

    const searchInp = document.getElementById('posDishSearchInput');
    const nameInp = document.getElementById('posCustNameInput');
    const phoneInp = document.getElementById('posCustPhoneInput');
    const noteInp = document.getElementById('posChefNotesInput');
    const paySel = document.getElementById('posPaymentStateSelect');
    if (searchInp) searchInp.value = '';
    if (nameInp) nameInp.value = '';
    if (phoneInp) phoneInp.value = '';
    if (noteInp) noteInp.value = '';
    if (paySel) paySel.value = 'unpaid';

    window.setPosOrderType('Dine-in');
    window.populatePosTableDropdown();
    window.renderPosDishGrid();
    window.renderPosCart();
    modal.classList.add('show');
};

window.closeQuickPosModal = () => {
    const modal = document.getElementById('quickPosModal');
    if (modal) modal.classList.remove('show');
};

window.populatePosTableDropdown = () => {
    const sel = document.getElementById('posTableSelect');
    if (!sel) return;

    const sortedTables = [...(window.restaurantTables || [])].sort((a, b) => a.number - b.number);
    if (sortedTables.length === 0) {
        sel.innerHTML = `<option value="">No Tables Added (Add Table First)</option>`;
        return;
    }

    sel.innerHTML = `<option value="">Select Table *</option>` + sortedTables.map(t => {
        const isBusy = (window.allOrdersMaster || []).some(o =>
            o.orderType !== 'Takeaway' &&
            window.isSameAdminTable(o.tableNumber, t.number) &&
            ['New', 'Accepted', 'Preparing', 'Ready', 'Served'].includes(o.status) &&
            o.isPaid !== true
        );
        const tag = isBusy ? '🟠 Occupied' : '🟢 Free';
        return `<option value="${t.number}">Table ${String(t.number).padStart(2, '0')} (${tag})</option>`;
    }).join('');
};

window.setPosOrderType = (type) => {
    window.posOrderType = type;
    const btnDine = document.getElementById('posTypeDineIn');
    const btnTake = document.getElementById('posTypeTakeaway');
    const tblWrap = document.getElementById('posTableSelectWrap');
    const nameInp = document.getElementById('posCustNameInput');

    if (btnDine) {
        btnDine.style.background = type === 'Dine-in' ? 'var(--primary)' : 'transparent';
        btnDine.style.color = type === 'Dine-in' ? '#ffffff' : '#475569';
    }
    if (btnTake) {
        btnTake.style.background = type === 'Takeaway' ? 'var(--primary)' : 'transparent';
        btnTake.style.color = type === 'Takeaway' ? '#ffffff' : '#475569';
    }
    if (tblWrap) tblWrap.style.display = type === 'Dine-in' ? 'block' : 'none';
    if (nameInp) {
        nameInp.placeholder = type === 'Takeaway' ? 'Customer Name *' : 'Customer Name (Opt)';
    }
};

window.setPosCategory = (cat, btnEl) => {
    window.posActiveCat = cat;
    document.querySelectorAll('.pos-cat-btn').forEach(b => {
        const active = b === btnEl || b.getAttribute('data-cat') === cat;
        b.style.background = active ? '#0f172a' : '#ffffff';
        b.style.color = active ? '#ffffff' : '#334155';
        b.style.border = active ? 'none' : '1px solid #cbd5e1';
    });
    window.renderPosDishGrid();
};

window.renderPosDishGrid = () => {
    const grid = document.getElementById('posDishesGrid');
    if (!grid) return;

    const q = (document.getElementById('posDishSearchInput')?.value || '').trim().toLowerCase();
    let list = allMenuData || [];

    if (window.posActiveCat !== 'All') {
        list = list.filter(d => (d.category || '') === window.posActiveCat);
    }
    if (q) {
        list = list.filter(d =>
            (d.name || '').toLowerCase().includes(q) ||
            (d.category || '').toLowerCase().includes(q)
        );
    }

    if (list.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 35px 10px; color: #94a3b8; font-size: 12px; font-weight: 600;">No matching dishes found</div>`;
        return;
    }

    grid.innerHTML = list.map(dish => {
        const inStock = dish.inStock !== false;
        const isNV = detectMenuDishIsNonVeg(dish);
        const dotColor = isNV ? '#dc2626' : '#16a34a';
        const fullP = Number(dish.price) || 0;
        const halfP = Number(dish.priceHalf) || 0;
        const pieceP = Number(dish.pricePiece) || 0;
        const hasVariants = halfP > 0 || pieceP > 0;

        if (!inStock) {
            return `
                <div style="background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px; opacity: 0.6;">
                    <div style="font-size: 12px; font-weight: 800; color: #475569; margin-bottom: 4px;">${dish.name}</div>
                    <span style="font-size: 10px; font-weight: 800; color: #dc2626;">Out of Stock</span>
                </div>`;
        }

        if (hasVariants) {
            return `
                <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px; display: flex; flex-direction: column; justify-content: space-between; box-shadow: 0 2px 6px rgba(0,0,0,0.03);">
                    <div style="display: flex; align-items: flex-start; gap: 5px; margin-bottom: 8px;">
                        <span style="width: 8px; height: 8px; border-radius: 50%; background: ${dotColor}; margin-top: 4px; flex-shrink: 0;"></span>
                        <span style="font-size: 12px; font-weight: 800; color: #0f172a; line-height: 1.25;">${dish.name}</span>
                    </div>
                    <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                        <button type="button" onclick="addPosItem('${dish.id}', 'full')" style="flex: 1; background: #fff7ed; color: #c2410c; border: 1px solid #fed7aa; padding: 4px 6px; border-radius: 7px; font-size: 10.5px; font-weight: 800; cursor: pointer;">Full ₹${fullP}</button>
                        ${halfP > 0 ? `<button type="button" onclick="addPosItem('${dish.id}', 'half')" style="flex: 1; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 4px 6px; border-radius: 7px; font-size: 10.5px; font-weight: 800; cursor: pointer;">Half ₹${halfP}</button>` : ''}
                        ${pieceP > 0 ? `<button type="button" onclick="addPosItem('${dish.id}', 'piece')" style="flex: 1; background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; padding: 4px 6px; border-radius: 7px; font-size: 10.5px; font-weight: 800; cursor: pointer;">Pc ₹${pieceP}</button>` : ''}
                    </div>
                </div>`;
        }

        return `
            <div onclick="addPosItem('${dish.id}', 'full')" style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px; cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; box-shadow: 0 2px 6px rgba(0,0,0,0.03); transition: 0.15s;" onmouseover="this.style.borderColor='#FF6B00'" onmouseout="this.style.borderColor='#e2e8f0'">
                <div style="display: flex; align-items: flex-start; gap: 5px; margin-bottom: 8px;">
                    <span style="width: 8px; height: 8px; border-radius: 50%; background: ${dotColor}; margin-top: 4px; flex-shrink: 0;"></span>
                    <span style="font-size: 12px; font-weight: 800; color: #0f172a; line-height: 1.25;">${dish.name}</span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-size: 13px; font-weight: 900; color: #16a34a;">₹${fullP}</span>
                    <span style="background: #FFF0E6; color: var(--primary); padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 800;">+ Add</span>
                </div>
            </div>`;
    }).join('');
};

window.addPosItem = (dishId, variantType = 'full') => {
    const dish = (allMenuData || []).find(d => d.id === dishId);
    if (!dish) return;

    let price = Number(dish.price) || 0;
    let variantLabel = '';
    if (variantType === 'half' && Number(dish.priceHalf) > 0) {
        price = Number(dish.priceHalf);
        variantLabel = '(Half)';
    } else if (variantType === 'piece' && Number(dish.pricePiece) > 0) {
        price = Number(dish.pricePiece);
        variantLabel = '(Per Piece)';
    }

    const key = `${dish.id}_${variantType}`;
    if (window.posCart[key]) {
        window.posCart[key].qty += 1;
    } else {
        window.posCart[key] = {
            id: dish.id,
            name: dish.name,
            price: price,
            variant: variantLabel,
            qty: 1
        };
    }
    window.renderPosCart();
};

window.changePosItemQty = (key, delta) => {
    if (!window.posCart[key]) return;
    window.posCart[key].qty += delta;
    if (window.posCart[key].qty <= 0) delete window.posCart[key];
    window.renderPosCart();
};

window.clearPosCart = () => {
    window.posCart = {};
    window.renderPosCart();
};

window.renderPosCart = () => {
    const listEl = document.getElementById('posCartItemsList');
    const summaryEl = document.getElementById('posTotalsSummary');
    if (!listEl || !summaryEl) return;

    const keys = Object.keys(window.posCart);
    if (keys.length === 0) {
        listEl.innerHTML = `<div style="text-align: center; padding: 26px 10px; color: #94a3b8; font-size: 12px; font-weight: 600;">Tap dishes on left to add items</div>`;
        summaryEl.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 13px; font-weight: 800; color: #0f172a;">Grand Total</span>
                <span id="posGrandTotalText" style="font-size: 20px; font-weight: 900; color: #16a34a;">₹0</span>
            </div>`;
        return;
    }

    let subTotal = 0;
    listEl.innerHTML = keys.map(k => {
        const it = window.posCart[k];
        const lineTotal = it.price * it.qty;
        subTotal += lineTotal;
        return `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 4px; border-bottom: 1px solid #f1f5f9; gap: 6px;">
                <div style="min-width: 0; flex: 1;">
                    <div style="font-size: 12px; font-weight: 800; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${it.name} <span style="color: var(--primary); font-size: 10.5px;">${it.variant}</span></div>
                    <div style="font-size: 11px; color: #64748b; font-weight: 600;">₹${it.price} × ${it.qty} = <b>₹${lineTotal}</b></div>
                </div>
                <div style="display: flex; align-items: center; gap: 5px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 2px 5px;">
                    <button type="button" onclick="changePosItemQty('${k}', -1)" style="width: 22px; height: 22px; border: none; background: #fee2e2; color: #dc2626; border-radius: 6px; font-weight: 900; cursor: pointer;">−</button>
                    <span style="font-size: 12px; font-weight: 800; min-width: 16px; text-align: center;">${it.qty}</span>
                    <button type="button" onclick="changePosItemQty('${k}', 1)" style="width: 22px; height: 22px; border: none; background: #dcfce7; color: #16a34a; border-radius: 6px; font-weight: 900; cursor: pointer;">+</button>
                </div>
            </div>`;
    }).join('');

    const gstPct = Number((window.merchantTaxSettings || {}).gstPercent) || 0;
    const gstAmt = gstPct > 0 ? Math.round((subTotal * gstPct) / 100) : 0;
    const grandTotal = subTotal + gstAmt;

    summaryEl.innerHTML = gstAmt > 0 ? `
        <div style="display: flex; justify-content: space-between; font-size: 11.5px; color: #64748b; font-weight: 600; margin-bottom: 3px;">
            <span>Subtotal</span><span>₹${subTotal}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 11.5px; color: #64748b; font-weight: 600; margin-bottom: 6px; padding-bottom: 5px; border-bottom: 1px dashed #cbd5e1;">
            <span>GST (${gstPct}%)</span><span>+₹${gstAmt}</span>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 13px; font-weight: 800; color: #0f172a;">Grand Total</span>
            <span id="posGrandTotalText" style="font-size: 20px; font-weight: 900; color: #16a34a;">₹${grandTotal}</span>
        </div>
    ` : `
        <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 13px; font-weight: 800; color: #0f172a;">Grand Total</span>
            <span id="posGrandTotalText" style="font-size: 20px; font-weight: 900; color: #16a34a;">₹${grandTotal}</span>
        </div>`;
};

window.submitQuickPosOrder = async () => {
    const keys = Object.keys(window.posCart);
    if (keys.length === 0) {
        alert("Please add at least one dish to create an order!");
        return;
    }

    const tableNo = document.getElementById('posTableSelect')?.value || '';
    const custName = (document.getElementById('posCustNameInput')?.value || '').trim();
    const custPhone = (document.getElementById('posCustPhoneInput')?.value || '').trim();
    const notes = (document.getElementById('posChefNotesInput')?.value || '').trim();
    const payState = document.getElementById('posPaymentStateSelect')?.value || 'unpaid';
    const autoKot = document.getElementById('posAutoKotCheck')?.checked === true;

    if (window.posOrderType === 'Dine-in' && !tableNo) {
        alert("Please select a Table Number for Dine-in order!");
        return;
    }
    if (window.posOrderType === 'Takeaway' && !custName) {
        alert("Please enter Customer Name for Parcel / Takeaway order!");
        return;
    }

    const orderItems = [];
    let subTotal = 0;
    keys.forEach(k => {
        const it = window.posCart[k];
        orderItems.push({
            id: it.id,
            name: it.name,
            price: Number(it.price),
            variant: it.variant || '',
            qty: Number(it.qty)
        });
        subTotal += it.price * it.qty;
    });

    const gstPct = Number((window.merchantTaxSettings || {}).gstPercent) || 0;
    const gstAmt = gstPct > 0 ? Math.round((subTotal * gstPct) / 100) : 0;
    const grandTotal = subTotal + gstAmt;

    const isPaid = payState === 'cash' || payState === 'upi';
    const paymentMethod = payState === 'upi' ? 'UPI' : 'Cash';

    const btn = document.getElementById('btnSubmitPosOrder');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="ph-bold ph-spinner ph-spin"></i> Creating Order...';
    }

    try {
        const docRef = await addDoc(collection(db, "orders"), {
            restaurantId: window.currentRestaurantId,
            orderType: window.posOrderType,
            tableNumber: window.posOrderType === 'Dine-in' ? String(tableNo) : 'N/A',
            customerName: custName || 'Walk-in Guest',
            customerPhone: custPhone || 'N/A',
            chefNotes: notes || 'None',
            items: orderItems,
            subTotal: Number(subTotal),
            gstPercent: Number(gstPct),
            gstAmount: Number(gstAmt),
            totalAmount: Number(grandTotal),
            status: 'Accepted',
            isPaid: isPaid,
            paymentMethod: paymentMethod,
            source: 'POS',
            timestamp: new Date()
        });

        window.closeQuickPosModal();
        if (typeof window.switchView === 'function') {
            window.switchView('live-orders');
            if (typeof window.switchLiveOrderTab === 'function') window.switchLiveOrderTab('kitchen');
        }

        if (autoKot && typeof window.printKOT === 'function') {
            setTimeout(() => window.printKOT(docRef.id), 450);
        }
    } catch (e) {
        alert("Failed to create POS order: " + e.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="ph-bold ph-check-circle" style="font-size: 18px;"></i> Send to Kitchen & Save Order';
        }
    }
};
// =======================================================
// 📲 OWNER WHATSAPP & DAILY CLOSING (EOD) REPORT
// =======================================================
window.saveOwnerWhatsApp = async () => {
    const rawWa = (document.getElementById('adminOwnerWaInput')?.value || '').replace(/\D/g, '');
    const btn = document.getElementById('btnSaveOwnerWa');

    if (rawWa.length < 10) {
        alert("Please enter a valid 10 or 12 digit WhatsApp number!");
        return;
    }

    const formattedWa = rawWa.length === 10 ? `91${rawWa}` : rawWa;
    const originalText = btn ? btn.innerHTML : 'Save WhatsApp Number';
    if (btn) { btn.disabled = true; btn.innerText = 'Saving...'; }

    try {
        const profile = await findLoggedInRestaurantDoc();
        if (!profile) {
            alert("Restaurant profile not found!");
            return;
        }
        await updateDoc(doc(db, profile.colName, profile.docId), {
            ownerWhatsApp: formattedWa
        });
        window.merchantOwnerWhatsApp = formattedWa;
        if (btn) {
            btn.innerHTML = '✓ Saved!';
            setTimeout(() => { btn.innerHTML = originalText; btn.disabled = false; }, 2200);
        }
    } catch (e) {
        alert("Failed to save WhatsApp number: " + e.message);
        if (btn) { btn.innerHTML = originalText; btn.disabled = false; }
    }
};

window.sendEodWhatsAppReport = () => {
    const stats = window.latestEodSummary || {
        totalOrdersCount: 0,
        totalSaleAmt: 0,
        cashCollectedAmt: 0,
        upiCollectedAmt: 0,
        unpaidPendingAmt: 0,
        cancelledCount: 0
    };

    const hotelName = window.getLoggedInRestaurantName ? window.getLoggedInRestaurantName() : 'Restaurant';
    const filterMap = {
        today: `Today (${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})`,
        yesterday: 'Yesterday',
        week: 'Last 7 Days',
        all: 'All-Time',
        custom: window.historyCustomDate || 'Selected Date'
    };
    const periodLabel = filterMap[window.historyFilterType] || 'Today';

    const msgLines = [
        `📊 *${hotelName.toUpperCase()} — CLOSING REPORT*`,
        `📅 Period: ${periodLabel}`,
        `━━━━━━━━━━━━━━━━━━`,
        `🧾 Total Orders: *${stats.totalOrdersCount}*`,
        `💰 Total Sale: *₹${stats.totalSaleAmt.toLocaleString('en-IN')}*`,
        `💵 Cash in Drawer: *₹${stats.cashCollectedAmt.toLocaleString('en-IN')}*`,
        `📱 UPI / Bank: *₹${stats.upiCollectedAmt.toLocaleString('en-IN')}*`,
        `⏳ Unpaid Pending: *₹${stats.unpaidPendingAmt.toLocaleString('en-IN')}*`,
        `❌ Cancelled: *${stats.cancelledCount}*`,
        `━━━━━━━━━━━━━━━━━━`,
        `Generated via Qrio Restaurant OS`
    ];

    const encodedMsg = encodeURIComponent(msgLines.join('\n'));
    const targetWa = (window.merchantOwnerWhatsApp || document.getElementById('adminOwnerWaInput')?.value || '').replace(/\D/g, '');
    const waUrl = targetWa.length >= 10
        ? `https://wa.me/${targetWa.length === 10 ? '91' + targetWa : targetWa}?text=${encodedMsg}`
        : `https://wa.me/?text=${encodedMsg}`;

    window.open(waUrl, '_blank');
};

// =======================================================
// 📦 1-CLICK BULK MENU UPLOAD & STARTER TEMPLATES ENGINE
// =======================================================
window.bulkMenuDraftItems = [];

const QRIO_STARTER_MENUS = {
    north_indian: [
        { name: 'Paneer Tikka', category: 'Starters', foodType: 'Veg', price: 220, priceHalf: 130, emoji: '🍢' },
        { name: 'Tandoori Chicken', category: 'Starters', foodType: 'Non-Veg', price: 320, priceHalf: 180, emoji: '🍗' },
        { name: 'Hara Bhara Kabab', category: 'Starters', foodType: 'Veg', price: 180, priceHalf: null, emoji: '🥬' },
        { name: 'Dal Makhani', category: 'Main Course', foodType: 'Veg', price: 210, priceHalf: 120, emoji: '🍲' },
        { name: 'Paneer Butter Masala', category: 'Main Course', foodType: 'Veg', price: 250, priceHalf: 145, emoji: '🍛' },
        { name: 'Butter Chicken', category: 'Main Course', foodType: 'Non-Veg', price: 340, priceHalf: 190, emoji: '🍗' },
        { name: 'Butter Tandoori Roti', category: 'Breads', foodType: 'Veg', price: 25, priceHalf: null, emoji: '🫓' },
        { name: 'Garlic Naan', category: 'Breads', foodType: 'Veg', price: 55, priceHalf: null, emoji: '🥖' },
        { name: 'Jeera Rice', category: 'Rice', foodType: 'Veg', price: 130, priceHalf: 80, emoji: '🍚' },
        { name: 'Hyderabadi Chicken Biryani', category: 'Rice', foodType: 'Non-Veg', price: 280, priceHalf: 160, emoji: '🍛' },
        { name: 'Masala Chaas', category: 'Drinks', foodType: 'Veg', price: 45, priceHalf: null, emoji: '🥛' },
        { name: 'Hot Gulab Jamun (2 Pcs)', category: 'Desserts', foodType: 'Veg', price: 70, priceHalf: null, emoji: '🍨' }
    ],
    cafe_fastfood: [
        { name: 'Peri Peri French Fries', category: 'Starters', foodType: 'Veg', price: 120, priceHalf: null, emoji: '🍟' },
        { name: 'Cheese Garlic Bread', category: 'Starters', foodType: 'Veg', price: 140, priceHalf: null, emoji: '🥖' },
        { name: 'Crispy Veg Supreme Burger', category: 'Main Course', foodType: 'Veg', price: 130, priceHalf: null, emoji: '🍔' },
        { name: 'Spicy Chicken Zinger Burger', category: 'Main Course', foodType: 'Non-Veg', price: 170, priceHalf: null, emoji: '🍔' },
        { name: 'Margherita Cheese Pizza', category: 'Main Course', foodType: 'Veg', price: 220, priceHalf: 140, emoji: '🍕' },
        { name: 'Alfredo White Sauce Pasta', category: 'Main Course', foodType: 'Veg', price: 210, priceHalf: null, emoji: '🍝' },
        { name: 'Classic Cold Coffee', category: 'Drinks', foodType: 'Veg', price: 110, priceHalf: null, emoji: '🥤' },
        { name: 'Oreo Chocolate Shake', category: 'Drinks', foodType: 'Veg', price: 140, priceHalf: null, emoji: '🥤' },
        { name: 'Virgin Mint Mojito', category: 'Drinks', foodType: 'Veg', price: 100, priceHalf: null, emoji: '🍹' },
        { name: 'Sizzling Brownie with Ice Cream', category: 'Desserts', foodType: 'Veg', price: 160, priceHalf: null, emoji: '🍨' }
    ],
    chinese: [
        { name: 'Veg Manchurian Dry', category: 'Starters', foodType: 'Veg', price: 170, priceHalf: 100, emoji: '🥡' },
        { name: 'Crispy Chilli Paneer', category: 'Starters', foodType: 'Veg', price: 210, priceHalf: 120, emoji: '🌶️' },
        { name: 'Chilli Chicken Dry', category: 'Starters', foodType: 'Non-Veg', price: 240, priceHalf: 140, emoji: '🍗' },
        { name: 'Honey Chilli Potato', category: 'Starters', foodType: 'Veg', price: 160, priceHalf: 95, emoji: '🍟' },
        { name: 'Veg Steamed Momos (8 Pcs)', category: 'Starters', foodType: 'Veg', price: 110, priceHalf: 65, emoji: '🥟' },
        { name: 'Veg Hakka Noodles', category: 'Main Course', foodType: 'Veg', price: 160, priceHalf: 95, emoji: '🍜' },
        { name: 'Chicken Schezwan Noodles', category: 'Main Course', foodType: 'Non-Veg', price: 200, priceHalf: 115, emoji: '🍜' },
        { name: 'Veg Fried Rice', category: 'Rice', foodType: 'Veg', price: 150, priceHalf: 90, emoji: '🍚' },
        { name: 'Chicken Triple Schezwan Rice', category: 'Rice', foodType: 'Non-Veg', price: 230, priceHalf: 135, emoji: '🍚' },
        { name: 'Fresh Lime Soda', category: 'Drinks', foodType: 'Veg', price: 60, priceHalf: null, emoji: '🍋' }
    ]
};

window.openBulkMenuModal = () => {
    const modal = document.getElementById('bulkMenuModal');
    if (!modal) return;
    window.bulkMenuDraftItems = [];
    const pasteBox = document.getElementById('bulkMenuPasteInput');
    if (pasteBox) pasteBox.value = '';
    window.switchBulkMenuTab('templates');
    window.renderBulkPreview();
    modal.classList.add('show');
};

window.closeBulkMenuModal = () => {
    const modal = document.getElementById('bulkMenuModal');
    if (modal) modal.classList.remove('show');
};

window.switchBulkMenuTab = (tab) => {
    const tBtn = document.getElementById('bulkTabTemplates');
    const cBtn = document.getElementById('bulkTabCsv');
    const tPanel = document.getElementById('bulkPanelTemplates');
    const cPanel = document.getElementById('bulkPanelCsv');

    if (tPanel) tPanel.style.display = tab === 'templates' ? 'block' : 'none';
    if (cPanel) cPanel.style.display = tab === 'csv' ? 'block' : 'none';

    if (tBtn) {
        tBtn.style.background = tab === 'templates' ? 'var(--primary)' : '#f8fafc';
        tBtn.style.color = tab === 'templates' ? '#ffffff' : '#334155';
        tBtn.style.border = tab === 'templates' ? 'none' : '1px solid #e2e8f0';
    }
    if (cBtn) {
        cBtn.style.background = tab === 'csv' ? 'var(--primary)' : '#f8fafc';
        cBtn.style.color = tab === 'csv' ? '#ffffff' : '#334155';
        cBtn.style.border = tab === 'csv' ? 'none' : '1px solid #e2e8f0';
    }
};

window.loadStarterTemplate = (packKey) => {
    const items = QRIO_STARTER_MENUS[packKey] || [];
    window.bulkMenuDraftItems = items.map(it => ({ ...it }));
    window.renderBulkPreview();
};

function normalizeBulkCategory(rawCat) {
    const c = (rawCat || '').trim().toLowerCase();
    if (c.includes('starter') || c.includes('snack')) return 'Starters';
    if (c.includes('bread') || c.includes('roti') || c.includes('naan')) return 'Breads';
    if (c.includes('rice') || c.includes('biryani')) return 'Rice';
    if (c.includes('drink') || c.includes('shake') || c.includes('beverage')) return 'Drinks';
    if (c.includes('dessert') || c.includes('sweet')) return 'Desserts';
    return 'Main Course';
}

function splitCsvLineSafe(line) {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
            out.push(cur.trim());
            cur = '';
        } else {
            cur += ch;
        }
    }
    out.push(cur.trim());
    return out;
}

window.parseBulkMenuText = (rawText) => {
    const lines = String(rawText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const parsed = [];

    lines.forEach((line, idx) => {
        const cols = splitCsvLineSafe(line);
        if (cols.length < 2) return;
        if (idx === 0 && cols[0].toLowerCase().includes('dish') && cols[1].toLowerCase().includes('cat')) return;

        const name = cols[0].replace(/^["']|["']$/g, '').trim();
        const category = normalizeBulkCategory(cols[1]);
        const rawType = (cols[2] || 'Veg').toLowerCase();
        const foodType = (rawType.includes('non') || rawType === 'nv') ? 'Non-Veg' : 'Veg';
        const price = parseFloat(cols[3]);
        const halfVal = parseFloat(cols[4]);

        if (!name || isNaN(price) || price <= 0) return;

        parsed.push({
            name,
            category,
            foodType,
            price,
            priceHalf: (!isNaN(halfVal) && halfVal > 0) ? halfVal : null,
            emoji: foodType === 'Non-Veg' ? '🍗' : '🍲'
        });
    });

    window.bulkMenuDraftItems = parsed;
    window.renderBulkPreview();
};

window.handleBulkCsvUpload = (fileInput) => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        const text = e.target.result || '';
        const pasteBox = document.getElementById('bulkMenuPasteInput');
        if (pasteBox) pasteBox.value = text;
        window.parseBulkMenuText(text);
    };
    reader.readAsText(file);
    fileInput.value = '';
};

window.downloadSampleMenuCsv = () => {
    const sampleRows = [
        'Dish Name,Category,Food Type,Full Price,Half Price',
        'Paneer Butter Masala,Main Course,Veg,240,140',
        'Butter Chicken,Main Course,Non-Veg,320,180',
        'Paneer Tikka,Starters,Veg,210,120',
        'Butter Garlic Naan,Breads,Veg,55,0',
        'Chicken Biryani,Rice,Non-Veg,260,150',
        'Cold Coffee,Drinks,Veg,110,0',
        'Gulab Jamun,Desserts,Veg,70,0'
    ].join('\n');

    const blob = new Blob([sampleRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Qrio_Menu_Template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
};

window.clearBulkPreview = () => {
    window.bulkMenuDraftItems = [];
    const pasteBox = document.getElementById('bulkMenuPasteInput');
    if (pasteBox) pasteBox.value = '';
    window.renderBulkPreview();
};

window.renderBulkPreview = () => {
    const wrap = document.getElementById('bulkPreviewWrap');
    const tbody = document.getElementById('bulkPreviewTableBody');
    const label = document.getElementById('bulkPreviewCountLabel');
    const btn = document.getElementById('btnConfirmBulkImport');
    if (!wrap || !tbody) return;

    const existingNames = new Set((allMenuData || []).map(d => (d.name || '').trim().toLowerCase()));
    const items = window.bulkMenuDraftItems || [];

    if (items.length === 0) {
        wrap.style.display = 'none';
        if (btn) { btn.disabled = true; btn.style.opacity = '0.5'; }
        return;
    }

    wrap.style.display = 'block';
    const newCount = items.filter(it => !existingNames.has(it.name.toLowerCase())).length;
    if (label) {
        label.innerText = `${items.length} Dishes Listed (${newCount} New • ${items.length - newCount} Already in Menu)`;
    }
    if (btn) {
        btn.disabled = newCount === 0;
        btn.style.opacity = newCount === 0 ? '0.5' : '1';
    }

    tbody.innerHTML = items.map(it => {
        const isDup = existingNames.has(it.name.toLowerCase());
        const typeBadge = it.foodType === 'Non-Veg'
            ? `<span style="color:#dc2626; font-weight:800;">🔴 Non-Veg</span>`
            : `<span style="color:#16a34a; font-weight:800;">🟢 Veg</span>`;
        return `
            <tr style="border-bottom: 1px solid #f1f5f9; opacity: ${isDup ? '0.5' : '1'};">
                <td style="padding: 8px 12px; font-weight: 700; color: #0f172a;">${it.name} ${isDup ? '<span style="font-size:10px; color:#d97706;">(Exists)</span>' : ''}</td>
                <td style="padding: 8px 10px; color: #475569;">${it.category}</td>
                <td style="padding: 8px 10px;">${typeBadge}</td>
                <td style="padding: 8px 10px; font-weight: 800; color: #0f172a;">₹${it.price}</td>
                <td style="padding: 8px 10px; color: #64748b;">${it.priceHalf ? '₹' + it.priceHalf : '—'}</td>
            </tr>`;
    }).join('');
};

window.executeBulkMenuImport = async () => {
    if (!window.currentRestaurantId) {
        alert("Restaurant profile abhi load ho raha hai, 2 second baad try karein.");
        return;
    }

    const existingNames = new Set((allMenuData || []).map(d => (d.name || '').trim().toLowerCase()));
    const toInsert = (window.bulkMenuDraftItems || []).filter(it => !existingNames.has(it.name.toLowerCase()));

    if (toInsert.length === 0) {
        alert("Saari dishes pehle se aapke menu mein maujood hain!");
        return;
    }

    const btn = document.getElementById('btnConfirmBulkImport');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<i class="ph-bold ph-spinner ph-spin"></i> Importing ${toInsert.length} Dishes...`;
    }

    try {
        for (const item of toInsert) {
            await addDoc(collection(db, "menu_items"), {
                emoji: item.emoji || '🍲',
                name: item.name,
                category: item.category,
                foodType: item.foodType,
                price: Number(item.price),
                priceHalf: item.priceHalf ? Number(item.priceHalf) : null,
                pricePiece: null,
                modelUrl: '',
                images: [],
                inStock: true,
                restaurantId: window.currentRestaurantId
            });
        }

        window.closeBulkMenuModal();
        window.showQrioPopup(`${toInsert.length} dishes aapke live menu mein add ho gayi hain!`, 'Menu Imported 🎉', 'success');
    } catch (e) {
        alert("Bulk import failed: " + e.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="ph-bold ph-check-circle"></i> Import All to Live Menu';
        }
    }
};

// =======================================================
// 📲 WHATSAPP DIGITAL RECEIPT & GOOGLE MAPS REVIEW BOOSTER
// =======================================================
window.saveGoogleReviewLink = async () => {
    const rawLink = (document.getElementById('adminGoogleReviewInput')?.value || '').trim();
    const btn = document.getElementById('btnSaveGoogleReview');

    if (rawLink && !/^https?:\/\//i.test(rawLink)) {
        alert("Please enter a valid URL starting with https:// (e.g. https://g.page/r/...)");
        return;
    }

    const originalText = btn ? btn.innerHTML : 'Save Google Review Link';
    if (btn) { btn.disabled = true; btn.innerText = 'Saving...'; }

    try {
        const profile = await findLoggedInRestaurantDoc();
        if (!profile) {
            alert("Restaurant profile not found!");
            return;
        }
        await updateDoc(doc(db, profile.colName, profile.docId), {
            googleReviewLink: rawLink
        });
        window.merchantGoogleReviewLink = rawLink;
        if (btn) {
            btn.innerHTML = '✓ Saved!';
            setTimeout(() => { btn.innerHTML = originalText; btn.disabled = false; }, 2200);
        }
    } catch (e) {
        alert("Failed to save review link: " + e.message);
        if (btn) { btn.innerHTML = originalText; btn.disabled = false; }
    }
};

function buildWhatsAppReceiptMessage(order) {
    const hotelName = window.getLoggedInRestaurantName ? window.getLoggedInRestaurantName() : 'Restaurant';
    const shortId = (order.docId || '').slice(-4).toUpperCase();
    const isTakeaway = (order.orderType || '').toLowerCase() === 'takeaway';
    const whereTxt = isTakeaway ? 'Takeaway / Parcel' : `Dine-in (Table #${order.tableNumber || '?'})`;
    const guestTxt = (order.customerName && order.customerName !== 'N/A') ? order.customerName : 'Valued Guest';

    const dt = order.timestamp && typeof order.timestamp.toDate === 'function'
        ? order.timestamp.toDate()
        : new Date();
    const dateLine = dt.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

    let computedSub = 0;
    const itemLines = (order.items || []).map(it => {
        const cleanVar = (it.variant || '').replace(/^\(|\)$/g, '').trim();
        const varSuffix = cleanVar ? ` (${cleanVar})` : '';
        const qty = Number(it.qty) || 1;
        const lineTotal = (Number(it.price) || 0) * qty;
        computedSub += lineTotal;
        return `• ${qty}× ${it.name}${varSuffix} — *₹${lineTotal}*`;
    });

    const subTotal = Number(order.subTotal) || computedSub;
    const discAmt = Number(order.discountAmount) || 0;
    const promoCode = (order.promoCode || '').trim();
    const gstAmt = Number(order.gstAmount) || 0;
    const gstPct = Number(order.gstPercent) || 0;
    const grandTotal = Number(order.totalAmount) || Math.max(0, subTotal - discAmt + gstAmt);

    const statusLine = order.isPaid
        ? `✅ Status: *PAID (${(order.paymentMethod || 'Cash').toUpperCase()})*`
        : `⏳ Status: *Payment Pending (₹${grandTotal})*`;

    const lines = [
        `🧾 *${hotelName.toUpperCase()} — DIGITAL BILL*`,
        `Bill #${shortId} • ${dateLine}`,
        `👤 ${guestTxt} | ${whereTxt}`,
        `━━━━━━━━━━━━━━━━━━`,
        ...itemLines,
        `━━━━━━━━━━━━━━━━━━`
    ];

    if (discAmt > 0 || gstAmt > 0) {
        lines.push(`Subtotal: ₹${subTotal}`);
        if (discAmt > 0) lines.push(`🎟️ Discount${promoCode ? ` (${promoCode})` : ''}: -₹${discAmt}`);
        if (gstAmt > 0) lines.push(`GST (${gstPct || 'Tax'}%): +₹${gstAmt}`);
    }

    lines.push(`💰 *Grand Total: ₹${grandTotal}*`);
    lines.push(statusLine);

    const reviewUrl = (window.merchantGoogleReviewLink || '').trim();
    if (reviewUrl) {
        lines.push(`━━━━━━━━━━━━━━━━━━`);
        lines.push(`⭐ *Loved our food & service?*`);
        lines.push(`Tap below to rate us 5 stars on Google:`);
        lines.push(reviewUrl);
    }

    lines.push(`\nThank you for visiting *${hotelName}*! 🙏`);
    return lines.join('\n');
}

window.sendWhatsAppCustomerReceipt = (orderId) => {
    const targetOrder = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    if (!targetOrder) {
        alert("Order details not found!");
        return;
    }

    const messageText = buildWhatsAppReceiptMessage(targetOrder);
    const encoded = encodeURIComponent(messageText);
    const rawDigits = String(targetOrder.customerPhone || '').replace(/\D/g, '');

    if (rawDigits.length >= 10) {
        const waNum = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
        window.open(`https://wa.me/${waNum}?text=${encoded}`, '_blank');
        return;
    }

    // If customer didn't enter phone during order, prompt cashier for 10-digit WhatsApp number
    const existing = document.getElementById('qrioWaReceiptPrompt');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'qrioWaReceiptPrompt';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.6); backdrop-filter:blur(4px); z-index:9999999; display:flex; align-items:center; justify-content:center; padding:16px;';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    modal.innerHTML = `
        <div style="background:#ffffff; width:360px; max-width:92vw; border-radius:22px; padding:22px; text-align:center; box-shadow:0 25px 55px rgba(0,0,0,0.3); font-family:'Poppins',sans-serif;">
            <div style="width:52px; height:52px; border-radius:50%; background:#dcfce7; color:#16a34a; display:flex; align-items:center; justify-content:center; font-size:28px; margin:0 auto 10px auto;">
                <i class="ph-fill ph-whatsapp-logo"></i>
            </div>
            <h3 style="margin:0 0 6px 0; font-size:17px; font-weight:800; color:#0f172a;">Send WhatsApp Receipt</h3>
            <p style="margin:0 0 14px 0; font-size:12px; color:#64748b; font-weight:600;">Enter customer's WhatsApp number to send Digital Bill${window.merchantGoogleReviewLink ? ' + Google Review Link' : ''}</p>
            <input type="tel" id="qrioWaPromptInput" placeholder="Enter 10-digit mobile number" maxlength="13" style="width:100%; box-sizing:border-box; padding:12px; border-radius:12px; border:1.5px solid #cbd5e1; font-family:'Poppins',sans-serif; font-size:14px; font-weight:700; text-align:center; margin-bottom:12px; outline:none;">
            <button type="button" id="qrioWaSendDirectBtn" style="width:100%; background:linear-gradient(135deg, #25D366, #128C7E); color:#ffffff; border:none; padding:12px; border-radius:12px; font-family:'Poppins',sans-serif; font-size:13.5px; font-weight:800; cursor:pointer; margin-bottom:8px;">
                Send on WhatsApp
            </button>
            <button type="button" id="qrioWaPickContactBtn" style="width:100%; background:#f1f5f9; color:#334155; border:none; padding:10px; border-radius:10px; font-family:'Poppins',sans-serif; font-size:12px; font-weight:700; cursor:pointer;">
                Open WhatsApp & Pick Contact
            </button>
        </div>
    `;
    document.body.appendChild(modal);

    const inp = document.getElementById('qrioWaPromptInput');
    if (inp) inp.focus();

    document.getElementById('qrioWaSendDirectBtn').onclick = () => {
        const digits = (inp?.value || '').replace(/\D/g, '');
        if (digits.length < 10) {
            alert("Please enter a valid 10-digit WhatsApp number!");
            return;
        }
        const target = digits.length === 10 ? `91${digits}` : digits;
        modal.remove();
        window.open(`https://wa.me/${target}?text=${encoded}`, '_blank');
    };

    document.getElementById('qrioWaPickContactBtn').onclick = () => {
        modal.remove();
        window.open(`https://wa.me/?text=${encoded}`, '_blank');
    };
};

// Convert KOT, Bill, WA & Delete into compact square icon buttons so action buttons never overflow
function injectWhatsAppReceiptButtons() {
    const iconBoxCss = 'width:36px; height:36px; min-width:36px; padding:0; border-radius:10px; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0;';

    document.querySelectorAll('button[onclick*="printKOT("]').forEach(kotBtn => {
        if (kotBtn.dataset.iconified === 'true') return;
        kotBtn.dataset.iconified = 'true';
        kotBtn.title = 'Print KOT';
        kotBtn.style.cssText = `${iconBoxCss} background:#f8fafc; color:#334155; border:1px solid #cbd5e1;`;
        kotBtn.innerHTML = '<i class="ph-bold ph-printer" style="font-size:16px;"></i>';
    });

    document.querySelectorAll('button[onclick*="printBill("]').forEach(billBtn => {
        if (billBtn.dataset.waInjected === 'true') return;
        const rawAttr = billBtn.getAttribute('onclick') || '';
        const match = rawAttr.match(/printBill\(\s*['"]([^'"]+)['"]\s*\)/);
        if (!match || !match[1]) return;

        billBtn.dataset.waInjected = 'true';
        const orderId = match[1];

        billBtn.title = 'Print Customer Bill';
        billBtn.style.cssText = `${iconBoxCss} background:#f8fafc; color:#0f172a; border:1px solid #cbd5e1;`;
        billBtn.innerHTML = '<i class="ph-bold ph-receipt" style="font-size:16px;"></i>';

        const waBtn = document.createElement('button');
        waBtn.type = 'button';
        waBtn.title = 'Send WhatsApp Bill & Review Link';
        waBtn.style.cssText = `${iconBoxCss} background:#dcfce7; color:#15803d; border:1px solid #86efac;`;
        waBtn.innerHTML = '<i class="ph-fill ph-whatsapp-logo" style="font-size:17px;"></i>';
        waBtn.onclick = (e) => {
            e.stopPropagation();
            window.sendWhatsAppCustomerReceipt(orderId);
        };
        billBtn.after(waBtn);

        const row = billBtn.parentElement;
        if (row) {
            row.style.display = 'flex';
            row.style.alignItems = 'center';
            row.style.gap = '6px';
            row.style.width = '100%';

            row.querySelectorAll('button').forEach(b => {
                const oc = b.getAttribute('onclick') || '';
                if (b === billBtn || b === waBtn || oc.includes('printKOT(')) return;
                if (oc.toLowerCase().includes('delete')) {
                    b.title = 'Delete Order';
                    b.style.cssText = `${iconBoxCss} background:#fee2e2; color:#dc2626; border:1px solid #fecaca;`;
                    b.innerHTML = '<i class="ph-bold ph-trash" style="font-size:16px;"></i>';
                } else {
                    b.style.flex = '1';
                    b.style.minWidth = '0';
                    b.style.height = '36px';
                    b.style.padding = '0 10px';
                    b.style.fontSize = '12.5px';
                    b.style.whiteSpace = 'nowrap';
                    b.style.justifyContent = 'center';
                }
            });
        }
    });
}

setInterval(injectWhatsAppReceiptButtons, 700);

// =======================================================
// 🖨️ ALL-TABLES QR A4 PRINT SHEET & OWNER SETUP CHECKLIST
// =======================================================
function buildTableMenuQrLink(tableNumber) {
    const restId = window.currentRestaurantId || '';
    const origin = window.location.origin;
    const path = window.location.pathname || '';
    const idx = path.toLowerCase().search(/\/admin-panel/);
    const rootPath = idx !== -1 ? path.substring(0, idx) : '';
    return `${origin}${rootPath}/menu/index.html?rest=${encodeURIComponent(restId)}&table=${encodeURIComponent(tableNumber)}&scan=true`;
}

window.printAllTableQRs = () => {
    const tables = [...(window.restaurantTables || [])].sort((a, b) => a.number - b.number);
    if (tables.length === 0) {
        alert("Pehle kam se kam 1 table add karein, phir sabhi QRs print karein!");
        return;
    }

    const restId = window.currentRestaurantId || 'default';
    try { localStorage.setItem(`qrio_qr_printed_${restId}`, 'true'); } catch (e) {}
    if (typeof window.renderOwnerSetupChecklist === 'function') window.renderOwnerSetupChecklist();

    const hotelName = (window.getLoggedInRestaurantName ? window.getLoggedInRestaurantName() : '') ||
        localStorage.getItem('crave_hotel_name_cache') || 'Restaurant';

    const cardsHtml = tables.map(t => {
        const paddedNum = String(t.number).padStart(2, '0');
        const targetUrl = buildTableMenuQrLink(t.number);
        const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=8&data=${encodeURIComponent(targetUrl)}`;

        return `
            <div class="qr-tent-card">
                <div class="tent-top-badge">SCAN TO ORDER • 3D AR MENU</div>
                <div class="tent-hotel">${hotelName}</div>
                <div class="tent-table-pill">TABLE ${paddedNum}</div>
                <div class="tent-qr-box">
                    <img src="${qrImgUrl}" alt="Table ${paddedNum} QR" onload="window.__qrioQrLoaded && window.__qrioQrLoaded()">
                </div>
                <div class="tent-steps">1. Scan with Camera &nbsp;•&nbsp; 2. View 3D & Order &nbsp;•&nbsp; 3. Pay UPI / Cash</div>
                <div class="tent-brand">Powered by <strong>Qrio</strong></div>
            </div>
        `;
    }).join('');

    const printWin = window.open('', '_blank', 'width=940,height=780');
    if (!printWin) {
        alert("Pop-up blocked! Browser mein pop-ups allow karke dobara click karein.");
        return;
    }

    printWin.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>${hotelName} - All Table QR Standees (A4)</title>
            <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700;800;900&display=swap" rel="stylesheet">
            <style>
                * { box-sizing: border-box; }
                body {
                    margin: 0;
                    padding: 18px;
                    font-family: 'Poppins', sans-serif;
                    background: #f1f5f9;
                    color: #0f172a;
                }
                .toolbar {
                    max-width: 820px;
                    margin: 0 auto 16px auto;
                    background: #0f172a;
                    color: #ffffff;
                    padding: 14px 20px;
                    border-radius: 14px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                }
                .toolbar button {
                    background: linear-gradient(135deg, #FF6B00, #FF3B30);
                    color: #ffffff;
                    border: none;
                    padding: 10px 18px;
                    border-radius: 10px;
                    font-family: 'Poppins', sans-serif;
                    font-size: 13px;
                    font-weight: 800;
                    cursor: pointer;
                }
                .a4-sheet {
                    max-width: 820px;
                    margin: 0 auto;
                    display: grid;
                    grid-template-columns: repeat(2, 1fr);
                    gap: 16px;
                }
                .qr-tent-card {
                    background: #ffffff;
                    border: 2px dashed #cbd5e1;
                    border-radius: 20px;
                    padding: 18px 16px;
                    text-align: center;
                    page-break-inside: avoid;
                    break-inside: avoid;
                }
                .tent-top-badge {
                    display: inline-block;
                    background: #fff7ed;
                    color: #ea580c;
                    border: 1px solid #fed7aa;
                    font-size: 10px;
                    font-weight: 800;
                    padding: 4px 11px;
                    border-radius: 20px;
                    letter-spacing: 0.4px;
                }
                .tent-hotel {
                    font-size: 17px;
                    font-weight: 900;
                    color: #0f172a;
                    margin: 8px 0 6px 0;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .tent-table-pill {
                    display: inline-block;
                    background: #0f172a;
                    color: #ffffff;
                    font-size: 15px;
                    font-weight: 900;
                    padding: 5px 18px;
                    border-radius: 10px;
                    letter-spacing: 1px;
                    margin-bottom: 12px;
                }
                .tent-qr-box {
                    width: 176px;
                    height: 176px;
                    margin: 0 auto 10px auto;
                    padding: 8px;
                    border: 2px solid #0f172a;
                    border-radius: 16px;
                    background: #ffffff;
                }
                .tent-qr-box img {
                    width: 100%;
                    height: 100%;
                    display: block;
                }
                .tent-steps {
                    font-size: 10px;
                    font-weight: 700;
                    color: #475569;
                    margin-bottom: 6px;
                }
                .tent-brand {
                    font-size: 10.5px;
                    color: #94a3b8;
                    font-weight: 600;
                }
                .tent-brand strong { color: #FF6B00; }
                @media print {
                    body { background: #ffffff; padding: 0; }
                    .no-print { display: none !important; }
                    .a4-sheet { max-width: 100%; gap: 12px; }
                    .qr-tent-card { border: 1.5px dashed #94a3b8; }
                }
            </style>
        </head>
        <body>
            <div class="toolbar no-print">
                <div>
                    <strong style="font-size: 15px; display: block;">${hotelName} • ${tables.length} Table QR Cards Ready</strong>
                    <span style="font-size: 11.5px; color: #cbd5e1;">A4 Sheet Layout (6 Tent Cards per page)</span>
                </div>
                <button type="button" onclick="window.print()">🖨️ Print All QRs (A4)</button>
            </div>
            <div class="a4-sheet">${cardsHtml}</div>
            <script>
                let loadedCount = 0;
                const totalImgs = ${tables.length};
                window.__qrioQrLoaded = function() {
                    loadedCount++;
                    if (loadedCount >= totalImgs) {
                        setTimeout(function() { window.print(); }, 350);
                    }
                };
            </script>
        </body>
        </html>
    `);
    printWin.document.close();
};

function injectAllTablesPrintToolbar() {
    const grid = document.getElementById('tables-grid');
    if (!grid || !grid.parentElement) return;
    if (document.getElementById('qrioPrintAllTablesBar')) return;

    const bar = document.createElement('div');
    bar.id = 'qrioPrintAllTablesBar';
    bar.style.cssText = 'display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; background:linear-gradient(135deg, #fff7ed, #ffffff); border:1.5px solid #fed7aa; border-radius:16px; padding:12px 16px; margin-bottom:16px;';
    bar.innerHTML = `
        <div style="display:flex; align-items:center; gap:10px;">
            <div style="width:38px; height:38px; border-radius:11px; background:#ffedd5; color:#ea580c; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">
                <i class="ph-fill ph-chair"></i>
            </div>
            <div>
                <strong style="font-size:13.5px; font-weight:800; color:#0f172a; display:block;">Bulk Tables & QR Standees</strong>
                <span style="font-size:11.5px; color:#64748b; font-weight:600;">Add multiple tables in 1 click or print all table QR cards together</span>
            </div>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
            <button type="button" onclick="openSmartAddTableModal('bulk')" style="background:#0f172a; color:#ffffff; border:none; padding:10px 15px; border-radius:11px; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:6px;">
                <i class="ph-bold ph-plus-circle" style="font-size:16px; color:#fb923c;"></i> Bulk Add Tables
            </button>
            <button type="button" onclick="printAllTableQRs()" style="background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; border:none; padding:10px 16px; border-radius:11px; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:0 4px 12px rgba(255,107,0,0.25);">
                <i class="ph-bold ph-qr-code" style="font-size:16px;"></i> Print All Table QRs (A4)
            </button>
        </div>
    `;
    grid.parentElement.insertBefore(bar, grid);
}

window.dismissOwnerSetupChecklist = () => {
    const restId = window.currentRestaurantId || 'default';
    try { localStorage.setItem(`qrio_hide_setup_guide_${restId}`, 'true'); } catch (e) {}
    const box = document.getElementById('qrioOwnerSetupChecklist');
    if (box) box.remove();
};

window.renderOwnerSetupChecklist = () => {
    const restId = window.currentRestaurantId;
    if (!restId) return;
    if (localStorage.getItem(`qrio_hide_setup_guide_${restId}`) === 'true') return;

    const upiVal = (document.getElementById('adminUpiInput')?.value || '').trim();
    const hasUpi = upiVal.includes('@');
    const hasMenu = (allMenuData || []).length > 0;
    const hasTables = (window.restaurantTables || []).length > 0;
    const hasPrintedQr = localStorage.getItem(`qrio_qr_printed_${restId}`) === 'true';

    const steps = [
        {
            done: hasUpi,
            title: '1. Add UPI ID',
            sub: hasUpi ? upiVal : 'Enable direct UPI payments',
            btnText: hasUpi ? 'Done' : 'Set UPI',
            action: "switchView('settings')"
        },
        {
            done: hasMenu,
            title: '2. Upload Menu',
            sub: hasMenu ? `${allMenuData.length} dishes live` : 'Load starter pack or CSV',
            btnText: hasMenu ? 'Done' : 'Add Menu',
            action: 'openBulkMenuModal()'
        },
        {
            done: hasTables,
            title: '3. Add Tables',
            sub: hasTables ? `${window.restaurantTables.length} tables active` : 'Create table numbers',
            btnText: hasTables ? 'Done' : 'Add Table',
            action: "switchView('tables'); if (typeof addNewTable === 'function') addNewTable();"
        },
        {
            done: hasPrintedQr,
            title: '4. Print Table QRs',
            sub: hasPrintedQr ? 'A4 QR sheet generated' : 'Print A4 table standees',
            btnText: hasPrintedQr ? 'Re-Print' : 'Print QRs',
            action: 'printAllTableQRs()'
        }
    ];

    const completedCount = steps.filter(s => s.done).length;
    const pct = Math.round((completedCount / steps.length) * 100);

    let card = document.getElementById('qrioOwnerSetupChecklist');
    if (!card) {
        card = document.createElement('div');
        card.id = 'qrioOwnerSetupChecklist';
        card.style.cssText = 'background:#ffffff; border:1.5px solid #e2e8f0; border-radius:18px; padding:16px 18px; margin:14px 18px 6px 18px; box-shadow:0 6px 20px rgba(15,23,42,0.05); font-family:"Poppins",sans-serif;';

        const headerBtn = document.getElementById('quickPosHeaderBtn');
        const topHeader = headerBtn ? (headerBtn.closest('header, .top-header, .topbar') || headerBtn.parentElement?.parentElement) : null;
        if (topHeader && topHeader.parentElement) {
            topHeader.after(card);
        } else {
            const tablesGrid = document.getElementById('tables-grid');
            if (tablesGrid && tablesGrid.parentElement) {
                tablesGrid.parentElement.prepend(card);
            } else {
                return;
            }
        }
    }

    card.innerHTML = `
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
            <div style="display:flex; align-items:center; gap:8px;">
                <span style="background:${completedCount === 4 ? '#dcfce7' : '#fff7ed'}; color:${completedCount === 4 ? '#15803d' : '#ea580c'}; font-size:11px; font-weight:800; padding:3px 10px; border-radius:20px;">
                    ${completedCount === 4 ? '🎉 100% LAUNCH READY' : `🚀 QUICK SETUP (${completedCount}/4)`}
                </span>
                <strong style="font-size:14px; font-weight:800; color:#0f172a;">Restaurant Launch Checklist</strong>
            </div>
            <button type="button" onclick="dismissOwnerSetupChecklist()" title="Hide Checklist" style="background:#f1f5f9; border:none; color:#64748b; width:26px; height:26px; border-radius:50%; font-size:13px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center;">✕</button>
        </div>

        <div style="width:100%; height:6px; background:#f1f5f9; border-radius:99px; overflow:hidden; margin-bottom:12px;">
            <div style="width:${pct}%; height:100%; background:linear-gradient(90deg, #FF6B00, #16a34a); border-radius:99px; transition:width 0.35s ease;"></div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(195px, 1fr)); gap:10px;">
            ${steps.map(s => `
                <div style="background:${s.done ? '#f0fdf4' : '#f8fafc'}; border:1px solid ${s.done ? '#bbf7d0' : '#e2e8f0'}; border-radius:12px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div style="min-width:0;">
                        <div style="font-size:12px; font-weight:800; color:${s.done ? '#15803d' : '#0f172a'};">${s.done ? '✅ ' : ''}${s.title}</div>
                        <div style="font-size:10.5px; color:#64748b; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${s.sub}</div>
                    </div>
                    <button type="button" onclick="${s.action}" style="background:${s.done ? '#dcfce7' : 'var(--primary)'}; color:${s.done ? '#15803d' : '#ffffff'}; border:none; padding:6px 10px; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer; white-space:nowrap; flex-shrink:0;">${s.btnText}</button>
                </div>
            `).join('')}
        </div>
    `;
};

setInterval(() => {
    injectAllTablesPrintToolbar();
    window.renderOwnerSetupChecklist();
}, 1200);

// =======================================================
// 👨‍🍳 KITCHEN DISPLAY SCREEN (KDS) — CHEF-ONLY MODE
// =======================================================
window.kdsModeActive = false;

window.getKdsPin = () => {
    const restId = window.currentRestaurantId || 'default';
    return localStorage.getItem(`qrio_kds_pin_${restId}`) || '1234';
};

window.enterKitchenKdsMode = () => {
    window.kdsModeActive = true;
    let overlay = document.getElementById('qrioKdsOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'qrioKdsOverlay';
        overlay.style.cssText = 'position:fixed; inset:0; background:#0b0f19; color:#ffffff; z-index:9999995; display:flex; flex-direction:column; font-family:"Poppins",sans-serif; overflow:hidden;';
        document.body.appendChild(overlay);
    }
    overlay.style.display = 'flex';
    window.renderKitchenKdsBoard();
};

window.exitKitchenKdsMode = () => {
    const expectedPin = window.getKdsPin();
    const entered = prompt(`Enter 4-Digit Kitchen Exit PIN (Default: ${expectedPin}):`);
    if (entered === null) return;
    if (entered.trim() !== expectedPin) {
        alert("Incorrect Kitchen PIN!");
        return;
    }
    window.kdsModeActive = false;
    const overlay = document.getElementById('qrioKdsOverlay');
    if (overlay) overlay.style.display = 'none';
};

window.changeKitchenKdsPin = () => {
    const currentPin = window.getKdsPin();
    const check = prompt("Enter current Kitchen PIN:");
    if (check === null) return;
    if (check.trim() !== currentPin) {
        alert("Current PIN galat hai!");
        return;
    }
    const nextPin = prompt("Enter new 4-digit Kitchen PIN:");
    if (!nextPin || !/^\d{4}$/.test(nextPin.trim())) {
        alert("Please enter a valid 4-digit number (e.g. 4321)!");
        return;
    }
    const restId = window.currentRestaurantId || 'default';
    localStorage.setItem(`qrio_kds_pin_${restId}`, nextPin.trim());
    alert("Kitchen Exit PIN updated!");
};

window.updateKdsOrderStatus = async (orderId, nextStatus) => {
    try {
        await updateDoc(doc(db, "orders", orderId), { status: nextStatus });
        setTimeout(() => window.renderKitchenKdsBoard(), 200);
    } catch (e) {
        alert("Status update failed: " + e.message);
    }
};

window.renderKitchenKdsBoard = () => {
    if (!window.kdsModeActive) return;
    const overlay = document.getElementById('qrioKdsOverlay');
    if (!overlay) return;

    const hotelName = (window.getLoggedInRestaurantName ? window.getLoggedInRestaurantName() : '') ||
        localStorage.getItem('crave_hotel_name_cache') || 'Kitchen Display';

    const orders = (window.allOrdersMaster || []).filter(o =>
        ['New', 'Accepted', 'Preparing'].includes(o.status)
    ).sort((a, b) => {
        const tA = a.timestamp && typeof a.timestamp.toMillis === 'function' ? a.timestamp.toMillis() : 0;
        const tB = b.timestamp && typeof b.timestamp.toMillis === 'function' ? b.timestamp.toMillis() : 0;
        return tA - tB; // Oldest order first (FIFO for kitchen)
    });

    const newCount = orders.filter(o => o.status === 'New').length;
    const cookingCount = orders.filter(o => o.status === 'Accepted' || o.status === 'Preparing').length;

    const cardsHtml = orders.length === 0
        ? `<div style="grid-column:1 / -1; text-align:center; padding:80px 20px; color:#64748b;">
               <i class="ph-duotone ph-cooking-pot" style="font-size:64px; color:#00d084; display:block; margin-bottom:12px;"></i>
               <h2 style="margin:0 0 6px 0; font-size:22px; color:#f8fafc;">Kitchen Clear! No Pending Orders</h2>
               <p style="margin:0; font-size:13px;">New customer & POS orders will appear here automatically with sound alert.</p>
           </div>`
        : orders.map(o => {
            const isNew = o.status === 'New';
            const shortId = (o.docId || '').slice(-4).toUpperCase();
            const isTakeaway = (o.orderType || '').toLowerCase() === 'takeaway';
            const badgeTitle = isTakeaway ? '🛍️ PARCEL / TAKEAWAY' : `🍽️ TABLE #${o.tableNumber || '?'}`;

            const createdMs = o.timestamp && typeof o.timestamp.toMillis === 'function' ? o.timestamp.toMillis() : Date.now();
            const minsAgo = Math.max(0, Math.floor((Date.now() - createdMs) / 60000));
            const isLate = minsAgo >= 15;

            const itemsListHtml = (o.items || []).map(it => {
                const cleanVar = (it.variant || '').replace(/^\(|\)$/g, '').trim();
                const varBadge = cleanVar ? `<span style="background:rgba(255,107,0,0.22); color:#fb923c; padding:2px 7px; border-radius:6px; font-size:12px; margin-left:6px;">${cleanVar}</span>` : '';
                return `
                    <div style="display:flex; align-items:center; gap:10px; padding:8px 0; border-bottom:1px solid rgba(255,255,255,0.08); font-size:16px; font-weight:700;">
                        <span style="background:#FF6B00; color:#fff; min-width:30px; height:30px; border-radius:8px; display:inline-flex; align-items:center; justify-content:center; font-size:15px; font-weight:900;">${it.qty}×</span>
                        <span style="color:#f8fafc; line-height:1.3;">${it.name}${varBadge}</span>
                    </div>`;
            }).join('');

            const hasNotes = o.chefNotes && o.chefNotes !== 'None' && o.chefNotes.trim() !== '';
            const notesHtml = hasNotes
                ? `<div style="background:rgba(245,158,11,0.16); border:1px dashed #f59e0b; color:#fcd34d; padding:9px 11px; border-radius:10px; font-size:13px; font-weight:700; margin-top:10px;">
                       ⚠️ Note: ${o.chefNotes}
                   </div>`
                : '';

            const actionBtnHtml = isNew
                ? `<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:14px;">
                       <button type="button" onclick="updateKdsOrderStatus('${o.docId}', 'Preparing')" style="background:#2563eb; color:#fff; border:none; padding:13px 10px; border-radius:12px; font-family:'Poppins',sans-serif; font-size:13.5px; font-weight:800; cursor:pointer;">🔥 Start Cooking</button>
                       <button type="button" onclick="updateKdsOrderStatus('${o.docId}', 'Ready')" style="background:#16a34a; color:#fff; border:none; padding:13px 10px; border-radius:12px; font-family:'Poppins',sans-serif; font-size:13.5px; font-weight:800; cursor:pointer;">✅ Mark Ready</button>
                   </div>`
                : `<button type="button" onclick="updateKdsOrderStatus('${o.docId}', 'Ready')" style="width:100%; margin-top:14px; background:linear-gradient(135deg, #16a34a, #15803d); color:#fff; border:none; padding:14px; border-radius:12px; font-family:'Poppins',sans-serif; font-size:14.5px; font-weight:800; cursor:pointer; box-shadow:0 6px 18px rgba(22,163,74,0.35);">
                       ✅ Food Ready to Serve
                   </button>`;

            return `
                <div style="background:#131a2a; border:2px solid ${isNew ? '#FF6B00' : '#2563eb'}; border-radius:18px; padding:16px; display:flex; flex-direction:column; justify-content:space-between;">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
                            <span style="background:${isNew ? '#FF6B00' : '#2563eb'}; color:#fff; font-size:13px; font-weight:900; padding:5px 12px; border-radius:9px;">${badgeTitle}</span>
                            <span style="background:${isLate ? 'rgba(239,68,68,0.2)' : 'rgba(255,255,255,0.08)'}; color:${isLate ? '#f87171' : '#cbd5e1'}; font-size:12px; font-weight:800; padding:4px 10px; border-radius:8px;">
                                #${shortId} • ${window.formatSmartOrderTime(o.timestamp)}
                            </span>
                        </div>
                        <div>${itemsListHtml}</div>
                        ${notesHtml}
                    </div>
                    ${actionBtnHtml}
                </div>`;
        }).join('');

    overlay.innerHTML = `
        <div style="background:#111827; border-bottom:1px solid rgba(255,255,255,0.1); padding:14px 20px; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; flex-shrink:0;">
            <div style="display:flex; align-items:center; gap:12px;">
                <div style="width:40px; height:40px; border-radius:12px; background:rgba(255,107,0,0.2); color:#FF6B00; display:flex; align-items:center; justify-content:center; font-size:22px;">
                    <i class="ph-fill ph-cooking-pot"></i>
                </div>
                <div>
                    <h2 style="margin:0; font-size:17px; font-weight:800; color:#fff;">${hotelName} — Kitchen Display (KDS)</h2>
                    <span style="font-size:12px; color:#94a3b8; font-weight:600;">
                        🟠 New: <strong style="color:#fb923c;">${newCount}</strong> &nbsp;•&nbsp; 🔵 Cooking: <strong style="color:#60a5fa;">${cookingCount}</strong>
                    </span>
                </div>
            </div>

            <div style="display:flex; align-items:center; gap:8px;">
                <button type="button" onclick="changeKitchenKdsPin()" style="background:rgba(255,255,255,0.08); color:#cbd5e1; border:1px solid rgba(255,255,255,0.15); padding:9px 12px; border-radius:10px; font-family:'Poppins',sans-serif; font-size:12px; font-weight:700; cursor:pointer;">🔑 Set PIN</button>
                <button type="button" onclick="exitKitchenKdsMode()" style="background:#ef4444; color:#fff; border:none; padding:9px 15px; border-radius:10px; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:6px;">
                    <i class="ph-bold ph-lock-key-open"></i> Exit KDS
                </button>
            </div>
        </div>

        <div style="flex:1; overflow-y:auto; padding:18px; display:grid; grid-template-columns:repeat(auto-fill, minmax(300px, 1fr)); gap:16px; align-content:start;">
            ${cardsHtml}
        </div>
    `;
};

function injectKitchenKdsHeaderButton() {
    const posBtn = document.getElementById('quickPosHeaderBtn');
    if (!posBtn || !posBtn.parentElement) return;
    if (document.getElementById('kitchenKdsHeaderBtn')) return;

    const kdsBtn = document.createElement('button');
    kdsBtn.id = 'kitchenKdsHeaderBtn';
    kdsBtn.type = 'button';
    kdsBtn.className = 'icon-btn';
    kdsBtn.title = 'Kitchen Display (KDS)';
    kdsBtn.onclick = () => window.enterKitchenKdsMode();
    kdsBtn.style.cssText = 'background:#e2e8f0; color:#0f172a; border:none; padding:0; flex-shrink:0;';
    kdsBtn.innerHTML = '<i class="ph-bold ph-cooking-pot"></i>';
    posBtn.after(kdsBtn);
}

setInterval(() => {
    injectKitchenKdsHeaderButton();
    if (window.kdsModeActive) window.renderKitchenKdsBoard();
}, 1500);

if (new URLSearchParams(window.location.search).get('kds') === 'true') {
    setTimeout(() => window.enterKitchenKdsMode(), 900);
}

// =======================================================
// 🪑 SMART SINGLE + BULK TABLE CREATOR (CONNECTED TO TOP +)
// =======================================================
window.smartTableModalMode = 'bulk';

window.openSmartAddTableModal = (defaultMode = 'bulk') => {
    window.smartTableModalMode = defaultMode;

    const existingNums = (window.restaurantTables || []).map(t => Number(t.number)).filter(n => !isNaN(n));
    const maxNum = existingNums.length > 0 ? Math.max(...existingNums) : 0;
    const nextStart = maxNum + 1;
    const nextEnd = nextStart + 9;

    let overlay = document.getElementById('qrioSmartAddTableOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'qrioSmartAddTableOverlay';
        overlay.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.62); backdrop-filter:blur(5px); z-index:9999996; display:flex; align-items:center; justify-content:center; padding:16px; font-family:"Poppins",sans-serif;';
        overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
        document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
        <div style="background:#ffffff; width:470px; max-width:95vw; border-radius:24px; padding:22px; box-shadow:0 25px 60px rgba(0,0,0,0.3); text-align:left;">
            <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:12px; border-bottom:1px dashed #e2e8f0; margin-bottom:14px;">
                <div style="display:flex; align-items:center; gap:10px;">
                    <div style="width:38px; height:38px; border-radius:11px; background:#ffedd5; color:#ea580c; display:flex; align-items:center; justify-content:center; font-size:20px;">
                        <i class="ph-fill ph-chair"></i>
                    </div>
                    <div>
                        <h3 style="margin:0; font-size:17px; font-weight:800; color:#0f172a;">Add Dining Tables</h3>
                        <span style="font-size:11.5px; color:#64748b; font-weight:600;">Create 1 table or generate a full range in seconds</span>
                    </div>
                </div>
                <button type="button" onclick="document.getElementById('qrioSmartAddTableOverlay').remove()" style="width:34px; height:34px; border-radius:50%; border:1px solid #e2e8f0; background:#f8fafc; color:#1e293b; font-size:16px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center;">✕</button>
            </div>

            <!-- Mode Toggle Pills -->
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; background:#f1f5f9; padding:4px; border-radius:12px; margin-bottom:14px;">
                <button type="button" id="qrioTblTabBulk" onclick="switchSmartTableMode('bulk')" style="padding:9px; border-radius:9px; border:none; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer;">⚡ Bulk Range (1 to 20)</button>
                <button type="button" id="qrioTblTabSingle" onclick="switchSmartTableMode('single')" style="padding:9px; border-radius:9px; border:none; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer;">1️⃣ Single Table</button>
            </div>

            <!-- BULK MODE PANEL -->
            <div id="qrioTblPanelBulk">
                <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px;">
                    <button type="button" onclick="applyBulkTablePreset(1, 10)" style="background:#fff7ed; color:#c2410c; border:1px solid #fed7aa; padding:5px 10px; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">1 to 10</button>
                    <button type="button" onclick="applyBulkTablePreset(1, 15)" style="background:#fff7ed; color:#c2410c; border:1px solid #fed7aa; padding:5px 10px; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">1 to 15</button>
                    <button type="button" onclick="applyBulkTablePreset(1, 20)" style="background:#fff7ed; color:#c2410c; border:1px solid #fed7aa; padding:5px 10px; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">1 to 20</button>
                    <button type="button" onclick="applyBulkTablePreset(${nextStart}, ${nextStart + 4})" style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:5px 10px; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">+${5} Next (${nextStart}–${nextStart + 4})</button>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
                    <div>
                        <label style="font-size:11.5px; font-weight:700; color:#475569; display:block; margin-bottom:4px;">From Table #</label>
                        <input type="number" id="qrioBulkTableStart" min="1" max="200" value="${nextStart}" oninput="updateBulkTablePreview()" style="width:100%; box-sizing:border-box; padding:10px 12px; border-radius:11px; border:1.5px solid #cbd5e1; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; outline:none;">
                    </div>
                    <div>
                        <label style="font-size:11.5px; font-weight:700; color:#475569; display:block; margin-bottom:4px;">To Table #</label>
                        <input type="number" id="qrioBulkTableEnd" min="1" max="200" value="${nextEnd}" oninput="updateBulkTablePreview()" style="width:100%; box-sizing:border-box; padding:10px 12px; border-radius:11px; border:1.5px solid #cbd5e1; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; outline:none;">
                    </div>
                </div>

                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:10px 12px; margin-bottom:14px;">
                    <div id="qrioBulkTableSummary" style="font-size:11.5px; font-weight:800; color:#0f172a; margin-bottom:7px;">Preview</div>
                    <div id="qrioBulkTableChips" style="display:flex; flex-wrap:wrap; gap:5px; max-height:110px; overflow-y:auto;"></div>
                </div>
            </div>

            <!-- SINGLE MODE PANEL -->
            <div id="qrioTblPanelSingle" style="display:none; margin-bottom:14px;">
                <label style="font-size:12px; font-weight:700; color:#475569; display:block; margin-bottom:5px;">Enter Table Number</label>
                <input type="number" id="qrioSingleTableNum" min="1" max="500" value="${nextStart}" placeholder="e.g. 5" style="width:100%; box-sizing:border-box; padding:12px; border-radius:12px; border:1.5px solid #cbd5e1; font-family:'Poppins',sans-serif; font-size:16px; font-weight:800; outline:none;">
            </div>

            <button type="button" id="btnConfirmSmartAddTables" onclick="executeSmartAddTables()" style="width:100%; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; border:none; padding:13px; border-radius:12px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; box-shadow:0 6px 18px rgba(255,107,0,0.28);">
                Create Tables Now
            </button>
        </div>
    `;

    window.switchSmartTableMode(defaultMode);
    window.updateBulkTablePreview();
};

window.switchSmartTableMode = (mode) => {
    window.smartTableModalMode = mode;
    const bTab = document.getElementById('qrioTblTabBulk');
    const sTab = document.getElementById('qrioTblTabSingle');
    const bPanel = document.getElementById('qrioTblPanelBulk');
    const sPanel = document.getElementById('qrioTblPanelSingle');

    if (bPanel) bPanel.style.display = mode === 'bulk' ? 'block' : 'none';
    if (sPanel) sPanel.style.display = mode === 'single' ? 'block' : 'none';

    if (bTab) {
        bTab.style.background = mode === 'bulk' ? 'var(--primary)' : 'transparent';
        bTab.style.color = mode === 'bulk' ? '#ffffff' : '#475569';
    }
    if (sTab) {
        sTab.style.background = mode === 'single' ? 'var(--primary)' : 'transparent';
        sTab.style.color = mode === 'single' ? '#ffffff' : '#475569';
    }
};

window.applyBulkTablePreset = (startNum, endNum) => {
    const sInp = document.getElementById('qrioBulkTableStart');
    const eInp = document.getElementById('qrioBulkTableEnd');
    if (sInp) sInp.value = startNum;
    if (eInp) eInp.value = endNum;
    window.updateBulkTablePreview();
};

window.updateBulkTablePreview = () => {
    const sVal = parseInt(document.getElementById('qrioBulkTableStart')?.value, 10);
    const eVal = parseInt(document.getElementById('qrioBulkTableEnd')?.value, 10);
    const sumEl = document.getElementById('qrioBulkTableSummary');
    const chipsEl = document.getElementById('qrioBulkTableChips');
    if (!sumEl || !chipsEl) return;

    if (isNaN(sVal) || isNaN(eVal) || sVal < 1 || eVal < sVal) {
        sumEl.innerText = 'Please enter a valid range (From ≤ To)';
        chipsEl.innerHTML = '';
        return;
    }

    const cappedEnd = Math.min(eVal, sVal + 49);
    const existingSet = new Set((window.restaurantTables || []).map(t => Number(t.number)));
    const nums = [];
    for (let n = sVal; n <= cappedEnd; n++) nums.push(n);

    const newCount = nums.filter(n => !existingSet.has(n)).length;
    sumEl.innerText = `${nums.length} Selected (${newCount} New • ${nums.length - newCount} Already Exist)`;

    chipsEl.innerHTML = nums.map(n => {
        const exists = existingSet.has(n);
        const pad = String(n).padStart(2, '0');
        return `<span style="background:${exists ? '#fef3c7' : '#dcfce7'}; color:${exists ? '#b45309' : '#15803d'}; border:1px solid ${exists ? '#fde68a' : '#86efac'}; padding:3px 8px; border-radius:7px; font-size:11px; font-weight:800;">
            T-${pad}${exists ? ' (Exists)' : ''}
        </span>`;
    }).join('');
};

window.executeSmartAddTables = async () => {
    if (!window.currentRestaurantId) {
        alert("Restaurant profile load ho raha hai, 2 second baad try karein.");
        return;
    }

    const existingSet = new Set((window.restaurantTables || []).map(t => Number(t.number)));
    let targetNums = [];

    if (window.smartTableModalMode === 'single') {
        const singleNum = parseInt(document.getElementById('qrioSingleTableNum')?.value, 10);
        if (isNaN(singleNum) || singleNum < 1) {
            alert("Please enter a valid table number!");
            return;
        }
        if (existingSet.has(singleNum)) {
            alert(`Table #${singleNum} pehle se maujood hai!`);
            return;
        }
        targetNums = [singleNum];
    } else {
        const sVal = parseInt(document.getElementById('qrioBulkTableStart')?.value, 10);
        const eVal = parseInt(document.getElementById('qrioBulkTableEnd')?.value, 10);
        if (isNaN(sVal) || isNaN(eVal) || sVal < 1 || eVal < sVal) {
            alert("Please enter a valid table range (e.g. 1 to 15)!");
            return;
        }
        const cappedEnd = Math.min(eVal, sVal + 49);
        for (let n = sVal; n <= cappedEnd; n++) {
            if (!existingSet.has(n)) targetNums.push(n);
        }
        if (targetNums.length === 0) {
            alert("Is range ke saare tables pehle se maujood hain!");
            return;
        }
    }

    const btn = document.getElementById('btnConfirmSmartAddTables');
    if (btn) {
        btn.disabled = true;
        btn.innerText = `Creating ${targetNums.length} Table${targetNums.length > 1 ? 's' : ''}...`;
    }

    try {
        for (const num of targetNums) {
            await addDoc(collection(db, "tables"), {
                restaurantId: window.currentRestaurantId,
                number: Number(num),
                tableNumber: Number(num),
                status: 'Available',
                createdAt: new Date()
            });
        }

        const overlay = document.getElementById('qrioSmartAddTableOverlay');
        if (overlay) overlay.remove();

        if (typeof window.renderOwnerSetupChecklist === 'function') {
            setTimeout(() => window.renderOwnerSetupChecklist(), 400);
        }
        if (typeof window.showQrioPopup === 'function') {
            window.showQrioPopup(`${targetNums.length} naye table${targetNums.length > 1 ? 's' : ''} add ho gaye hain!`, 'Tables Added 🎉', 'success');
        }
    } catch (e) {
        alert("Failed to create tables: " + e.message);
        if (btn) {
            btn.disabled = false;
            btn.innerText = 'Create Tables Now';
        }
    }
};

// Connect top orange '+' header icon directly to Single + Bulk Table Creator
window.addNewTable = () => window.openSmartAddTableModal('bulk');

// =======================================================
// 🕒 UNIVERSAL SMART TIME ENGINE (ORDERS, TABLES & KDS)
// =======================================================
window.parseAnyTimestamp = (ts) => {
    if (!ts) return null;
    if (typeof ts.toDate === 'function') return ts.toDate();
    if (typeof ts.seconds === 'number') return new Date(ts.seconds * 1000);
    const d = new Date(ts);
    return isNaN(d.getTime()) ? null : d;
};

window.formatSmartOrderTime = (ts, withAgoSuffix = true) => {
    const d = window.parseAnyTimestamp(ts);
    if (!d) return 'Just now';

    const ms = d.getTime();
    const diffMins = Math.max(0, Math.floor((Date.now() - ms) / 60000));

    if (diffMins === 0) return 'Just now';
    if (diffMins < 60) return withAgoSuffix ? `${diffMins}m ago` : `${diffMins}m`;

    if (diffMins < 1440) {
        const hrs = Math.floor(diffMins / 60);
        const rem = diffMins % 60;
        const core = rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
        return withAgoSuffix ? `${core} ago` : core;
    }

    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startYesterday = startToday - 86400000;
    const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    if (ms >= startYesterday && ms < startToday) {
        return `Yesterday, ${timeStr}`;
    }
    const dateStr = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    return `${dateStr}, ${timeStr}`;
};

function normalizeDashboardTimeTextNodes() {
    if (!document.body) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    let node;

    while ((node = walker.nextNode())) {
        const parentTag = node.parentElement ? node.parentElement.tagName : '';
        if (parentTag === 'SCRIPT' || parentTag === 'STYLE' || parentTag === 'INPUT' || parentTag === 'TEXTAREA') continue;

        const txt = node.nodeValue;
        if (!txt) continue;

        let updated = txt;

        // 1. Convert "28535 min ago" / "45 mins ago" / "0 min ago"
        if (/\b\d+\s*(?:mins?|minutes?)\s*ago\b/i.test(updated)) {
            updated = updated.replace(/\b(\d+)\s*(?:mins?|minutes?)\s*ago\b/gi, (_, rawMins) => {
                const mins = parseInt(rawMins, 10);
                if (isNaN(mins)) return _;
                return window.formatSmartOrderTime(new Date(Date.now() - mins * 60000), true);
            });
        }

        // 2. Convert Table duration "2775h 16m" / "475h 46m" / "0h 12m"
        if (/\b\d+\s*h\s*\d+\s*m\b/i.test(updated)) {
            updated = updated.replace(/\b(\d+)\s*h\s*(\d+)\s*m\b/gi, (_, rawHrs, rawMins) => {
                const hrs = parseInt(rawHrs, 10);
                const mins = parseInt(rawMins, 10);
                if (isNaN(hrs) || isNaN(mins)) return _;
                const totalMins = (hrs * 60) + mins;
                if (totalMins === 0) return 'Just now';
                if (hrs === 0) return `${mins}m`;
                if (hrs < 24) return `${hrs}h ${mins}m`;
                return window.formatSmartOrderTime(new Date(Date.now() - totalMins * 60000), false);
            });
        }

        // 3. Convert "72 hrs ago" / "120 hours ago"
        if (/\b\d+\s*(?:hrs?|hours?)\s*ago\b/i.test(updated)) {
            updated = updated.replace(/\b(\d+)\s*(?:hrs?|hours?)\s*ago\b/gi, (_, rawHrs) => {
                const hrs = parseInt(rawHrs, 10);
                if (isNaN(hrs)) return _;
                return window.formatSmartOrderTime(new Date(Date.now() - hrs * 3600000), true);
            });
        }

        if (updated !== txt) {
            node.nodeValue = updated;
        }
    }
}

// Instant DOM observer + periodic sync so no raw minutes or 2000h+ badges ever flicker
const qrioTimeObserver = new MutationObserver(() => normalizeDashboardTimeTextNodes());
if (document.body) {
    qrioTimeObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
}
setInterval(normalizeDashboardTimeTextNodes, 500);
// =======================================================
// 💰 NATIVE DAILY CASHBOOK & PAYMENT HISTORY (ALL-IN-ONE MODULE)
// =======================================================
window.cashbookState = {
    datePreset: 'today',
    customDate: '',
    modeFilter: 'paid',
    searchQuery: ''
};

function normalizeAdminTableKey(val) {
    const cleaned = String(val || '').trim().replace(/^(?:table|tbl|t)\s*#?-?\s*/i, '').trim();
    if (!cleaned || cleaned.toLowerCase() === 'n/a') return '';
    if (/^\d+$/.test(cleaned)) return String(parseInt(cleaned, 10));
    return cleaned.toLowerCase();
}

function parseOrderDateSafe(ts) {
    if (!ts) return null;
    if (window.parseAnyTimestamp) {
        const parsed = window.parseAnyTimestamp(ts);
        if (parsed instanceof Date && !isNaN(parsed.getTime())) return parsed;
    }
    if (typeof ts.toDate === 'function') return ts.toDate();
    if (typeof ts === 'object' && typeof ts.seconds === 'number') return new Date(ts.seconds * 1000);
    const d = new Date(ts);
    return isNaN(d.getTime()) ? null : d;
}

function formatShortDateTime(dateObj) {
    if (!dateObj) return '';
    const datePart = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const timePart = dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `${datePart}, ${timePart}`;
}

function isDifferentCalendarDay(d1, d2) {
    if (!d1 || !d2) return false;
    return d1.getFullYear() !== d2.getFullYear() ||
           d1.getMonth() !== d2.getMonth() ||
           d1.getDate() !== d2.getDate();
}

function getOrderPaymentSplit(o) {
    const amt = Number(o.totalAmount) || 0;
    const pm = (o.paymentMethod || 'Cash').toLowerCase();
    const isSplit = pm.includes('split') && (Number(o.cashPaidAmount) > 0 || Number(o.upiPaidAmount) > 0);
    if (isSplit) {
        return {
            mode: 'split',
            cashAmt: Number(o.cashPaidAmount) || 0,
            upiAmt: Number(o.upiPaidAmount) || 0
        };
    }
    const isUpi = pm.includes('upi') || pm.includes('online') || pm.includes('card');
    return {
        mode: isUpi ? 'upi' : 'cash',
        cashAmt: isUpi ? 0 : amt,
        upiAmt: isUpi ? amt : 0
    };
}

function getCashbookDateRange() {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 86400000 - 1;
    const preset = window.cashbookState.datePreset;

    if (preset === 'today') return { startMs: startOfToday, endMs: endOfToday, label: 'Today' };
    if (preset === 'yesterday') return { startMs: startOfToday - 86400000, endMs: startOfToday - 1, label: 'Yesterday' };
    if (preset === 'week') return { startMs: startOfToday - (6 * 86400000), endMs: endOfToday, label: 'Last 7 Days' };
    if (preset === 'month') {
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        return { startMs: startOfMonth, endMs: endOfToday, label: 'This Month' };
    }
    if (preset === 'custom' && window.cashbookState.customDate) {
        const [y, m, d] = window.cashbookState.customDate.split('-').map(Number);
        if (y && m && d) {
            const cStart = new Date(y, m - 1, d).getTime();
            return { startMs: cStart, endMs: cStart + 86400000 - 1, label: window.cashbookState.customDate };
        }
    }
    return { startMs: 0, endMs: Infinity, label: 'All Time' };
}

function getFilteredCashbookData() {
    const { startMs, endMs } = getCashbookDateRange();
    const q = (window.cashbookState.searchQuery || '').trim().toLowerCase();
    const mode = window.cashbookState.modeFilter;

    let paidTotal = 0, paidCount = 0;
    let upiTotal = 0, upiCount = 0;
    let cashTotal = 0, cashCount = 0;
    let gstTotal = 0;
    let unpaidTotal = 0, unpaidCount = 0;
    let allTimeUnpaidTotal = 0, allTimeUnpaidCount = 0;

    const validOrders = (window.allOrdersMaster || []).filter(o => {
        if (!o) return false;
        return (o.status || '').toLowerCase() !== 'cancelled';
    });

    validOrders.forEach(o => {
        const amt = Number(o.totalAmount) || 0;
        const gst = Number(o.gstAmount) || 0;
        const createdDate = parseOrderDateSafe(o.timestamp);
        const createdMs = createdDate ? createdDate.getTime() : 0;

        if (o.isPaid === true) {
            const settledDate = parseOrderDateSafe(o.paidAt || o.settledAt || o.timestamp);
            const settledMs = settledDate ? settledDate.getTime() : createdMs;

            if (settledMs >= startMs && settledMs <= endMs) {
                const splitInfo = getOrderPaymentSplit(o);
                paidTotal += amt;
                paidCount += 1;
                gstTotal += gst;
                if (splitInfo.upiAmt > 0) {
                    upiTotal += splitInfo.upiAmt;
                    upiCount += 1;
                }
                if (splitInfo.cashAmt > 0) {
                    cashTotal += splitInfo.cashAmt;
                    cashCount += 1;
                }
            }
        } else {
            allTimeUnpaidTotal += amt;
            allTimeUnpaidCount += 1;
            if (createdMs >= startMs && createdMs <= endMs) {
                unpaidTotal += amt;
                unpaidCount += 1;
            }
        }
    });

    const rows = validOrders.filter(o => {
        const isPaid = o.isPaid === true;
        const splitInfo = getOrderPaymentSplit(o);
        const createdDate = parseOrderDateSafe(o.timestamp);
        const createdMs = createdDate ? createdDate.getTime() : 0;
        const settledDate = parseOrderDateSafe(o.paidAt || o.settledAt || o.timestamp);
        const settledMs = settledDate ? settledDate.getTime() : createdMs;

        const effectiveMs = isPaid ? settledMs : createdMs;
        if (effectiveMs < startMs || effectiveMs > endMs) return false;

        if (mode === 'paid' && !isPaid) return false;
        if (mode === 'upi' && (!isPaid || splitInfo.upiAmt <= 0)) return false;
        if (mode === 'cash' && (!isPaid || splitInfo.cashAmt <= 0)) return false;
        if (mode === 'unpaid' && isPaid) return false;

        if (q) {
            const shortId = (o.docId || '').slice(-4).toLowerCase();
            const tbl = String(o.tableNumber || '').toLowerCase();
            const cust = String(o.customerName || '').toLowerCase();
            const phone = String(o.customerPhone || o.phone || '').toLowerCase();
            const dishNames = (o.items || []).map(i => i.name || '').join(' ').toLowerCase();
            if (!shortId.includes(q) && !tbl.includes(q) && !cust.includes(q) && !phone.includes(q) && !dishNames.includes(q)) {
                return false;
            }
        }
        return true;
    }).sort((a, b) => {
        const msA = (a.isPaid === true ? parseOrderDateSafe(a.paidAt || a.settledAt || a.timestamp) : parseOrderDateSafe(a.timestamp))?.getTime() || 0;
        const msB = (b.isPaid === true ? parseOrderDateSafe(b.paidAt || b.settledAt || b.timestamp) : parseOrderDateSafe(b.timestamp))?.getTime() || 0;
        return msB - msA;
    });

    return {
        rows,
        summary: {
            paidTotal, paidCount,
            upiTotal, upiCount,
            cashTotal, cashCount,
            gstTotal,
            unpaidTotal, unpaidCount,
            allTimeUnpaidTotal, allTimeUnpaidCount
        }
    };
}

window.setCashbookDatePreset = (preset) => {
    window.cashbookState.datePreset = preset;
    if (preset !== 'custom') window.cashbookState.customDate = '';
    window.renderDailyCashbook();
};

window.setCashbookCustomDate = (dateVal) => {
    if (!dateVal) return;
    window.cashbookState.datePreset = 'custom';
    window.cashbookState.customDate = dateVal;
    window.renderDailyCashbook();
};

window.setCashbookModeFilter = (mode) => {
    window.cashbookState.modeFilter = mode;
    window.renderDailyCashbook();
};

window.setCashbookSearch = (val) => {
    window.cashbookState.searchQuery = val || '';
    window.renderDailyCashbook();
};

window.viewAllPendingUnpaid = () => {
    window.cashbookState.datePreset = 'all';
    window.cashbookState.customDate = '';
    window.cashbookState.modeFilter = 'unpaid';
    window.renderDailyCashbook();
};

window.sendCashbookReceiptWhatsApp = (docId) => {
    const o = (window.allOrdersMaster || []).find(item => item.docId === docId);
    if (!o) return;

    const hotelName = (window.getLoggedInRestaurantName ? window.getLoggedInRestaurantName() : '') || 'Restaurant';
    const shortId = `#${(o.docId || '').slice(-4).toUpperCase()}`;
    const placeTag = (o.orderType || '').toLowerCase() === 'takeaway' ? 'Takeaway' : `Table #${o.tableNumber || '-'}`;
    const itemLines = (o.items || []).map(it => `• ${it.qty}× ${it.name}${it.variant ? ` (${it.variant})` : ''} — ₹${(Number(it.price) || 0) * (Number(it.qty) || 1)}`);
    const splitInfo = getOrderPaymentSplit(o);
    const payLine = o.isPaid === true
        ? (splitInfo.mode === 'split' ? `Paid (Cash ₹${splitInfo.cashAmt} + UPI ₹${splitInfo.upiAmt})` : `Paid via ${splitInfo.mode.toUpperCase()}`)
        : 'Payment Pending';

    const msg = [
        `🧾 *${hotelName} — Digital Bill*`,
        `Order: *${shortId}* • ${placeTag}`,
        o.customerName && !/^(n\/?a|null|undefined)$/i.test(o.customerName.trim()) ? `Customer: *${o.customerName.trim()}*` : '',
        `━━━━━━━━━━━━━━━━━━`,
        ...itemLines,
        `━━━━━━━━━━━━━━━━━━`,
        Number(o.discountAmount) > 0 ? `Discount: -₹${o.discountAmount}` : '',
        Number(o.gstAmount) > 0 ? `GST: ₹${o.gstAmount}` : '',
        `*Grand Total: ₹${Number(o.totalAmount) || 0}*`,
        `Status: *${payLine}*`,
        `Thank you for dining with us! 🙏`
    ].filter(Boolean).join('\n');

    const rawPhone = String(o.customerPhone || o.phone || o.mobile || '').replace(/\D/g, '');
    const waPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const waUrl = waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
};

window.exportCashbookCsv = () => {
    const { rows } = getFilteredCashbookData();
    const { label } = getCashbookDateRange();
    if (!rows || rows.length === 0) {
        alert("Is filter mein export karne ke liye koi transaction nahi hai.");
        return;
    }

    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
        'Order Date & Time', 'Settled / Paid Date & Time', 'Order ID', 'Type / Table',
        'Customer Name', 'Customer Phone', 'Dishes', 'Subtotal (INR)', 'Discount (INR)',
        'GST (INR)', 'Grand Total (INR)', 'Cash Paid (INR)', 'UPI Paid (INR)', 'Payment Mode', 'Status'
    ];

    const csvLines = [headers.map(esc).join(',')];
    rows.forEach(o => {
        const orderD = parseOrderDateSafe(o.timestamp);
        const paidD = o.isPaid === true ? parseOrderDateSafe(o.paidAt || o.settledAt || o.timestamp) : null;
        const orderStr = orderD ? `${orderD.toLocaleDateString('en-IN')} ${orderD.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}` : '';
        const paidStr = paidD ? `${paidD.toLocaleDateString('en-IN')} ${paidD.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}` : 'Unpaid';
        const shortId = `#${(o.docId || '').slice(-4).toUpperCase()}`;
        const typeTbl = (o.orderType || '').toLowerCase() === 'takeaway' ? 'Takeaway' : `Table #${o.tableNumber || '-'}`;
        const dishesText = (o.items || []).map(i => `${i.qty}x ${i.name}`).join('; ');
        const splitInfo = getOrderPaymentSplit(o);
        const pmLabel = splitInfo.mode === 'split' ? 'Split (Cash + UPI)' : (splitInfo.mode === 'upi' ? 'UPI' : 'Cash');
        const statusStr = o.isPaid === true ? 'Paid' : 'Unpaid';
        const rawP = String(o.customerPhone || o.phone || '').trim();
        const cleanP = /^(n\/?a|null|undefined|-|0+)$/i.test(rawP) ? '-' : rawP;

        csvLines.push([
            orderStr,
            paidStr,
            shortId,
            typeTbl,
            o.customerName || 'Walk-in',
            cleanP,
            dishesText,
            Number(o.subTotal) || Number(o.totalAmount) || 0,
            Number(o.discountAmount) || 0,
            Number(o.gstAmount) || 0,
            Number(o.totalAmount) || 0,
            o.isPaid === true ? splitInfo.cashAmt : 0,
            o.isPaid === true ? splitInfo.upiAmt : 0,
            pmLabel,
            statusStr
        ].map(esc).join(','));
    });

    const hotelName = ((window.getLoggedInRestaurantName ? window.getLoggedInRestaurantName() : '') || 'Qrio_Restaurant').replace(/[^a-zA-Z0-9_-]/g, '_');
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${hotelName}_Cashbook_${label.replace(/\s+/g, '_')}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
};

function buildDailyCashbookHtml() {
    const { rows, summary } = getFilteredCashbookData();
    const { datePreset, customDate, modeFilter, searchQuery } = window.cashbookState;
    const upiPct = summary.paidTotal > 0 ? Math.round((summary.upiTotal / summary.paidTotal) * 100) : 0;
    const cashPct = summary.paidTotal > 0 ? Math.max(0, 100 - upiPct) : 0;

    const presetBtn = (id, text) => {
        const active = datePreset === id;
        return `<button type="button" onclick="setCashbookDatePreset('${id}')" style="padding:8px 14px; border-radius:11px; border:${active ? 'none' : '1px solid #e2e8f0'}; background:${active ? 'linear-gradient(135deg, #FF6B00, #FF3B30)' : '#ffffff'}; color:${active ? '#ffffff' : '#475569'}; font-family:'Poppins',sans-serif; font-size:12px; font-weight:700; cursor:pointer; white-space:nowrap; box-shadow:${active ? '0 4px 12px rgba(255,107,0,0.25)' : 'none'};">${text}</button>`;
    };

    const modeBtn = (id, text) => {
        const active = modeFilter === id;
        return `<button type="button" onclick="setCashbookModeFilter('${id}')" style="padding:7px 14px; border-radius:10px; border:none; background:${active ? '#ffffff' : 'transparent'}; color:${active ? '#FF6B00' : '#64748b'}; box-shadow:${active ? '0 2px 8px rgba(0,0,0,0.06)' : 'none'}; font-family:'Poppins',sans-serif; font-size:12px; font-weight:800; cursor:pointer; white-space:nowrap;">${text}</button>`;
    };

    const cardsHtml = rows.length === 0
        ? `<div style="grid-column: 1 / -1; text-align:center; padding:54px 20px; background:#ffffff; border:1.5px dashed #e2e8f0; border-radius:20px; color:#64748b;">
               <div style="width:56px; height:56px; border-radius:16px; background:#fff7ed; color:#FF6B00; display:flex; align-items:center; justify-content:center; font-size:28px; margin:0 auto 12px auto;">
                   <i class="ph-duotone ph-wallet"></i>
               </div>
               <strong style="font-size:15px; color:#1e293b; display:block; margin-bottom:4px;">No Transactions Found</strong>
               <span style="font-size:12.5px;">Try switching the date filter or payment mode above.</span>
           </div>`
        : rows.map(o => {
            const isPaid = o.isPaid === true;
            const splitInfo = getOrderPaymentSplit(o);
            const totalAmt = Number(o.totalAmount) || 0;
            const shortId = (o.docId || '').slice(-4).toUpperCase();
            const isTakeaway = (o.orderType || '').toLowerCase() === 'takeaway';
            const placeTag = isTakeaway ? 'Takeaway' : `Table #${o.tableNumber || '-'}`;

            const orderDateObj = parseOrderDateSafe(o.timestamp);
            const paidDateObj = isPaid ? parseOrderDateSafe(o.paidAt || o.settledAt || o.timestamp) : null;
            const orderedStr = formatShortDateTime(orderDateObj);
            const paidStr = formatShortDateTime(paidDateObj);
            const delayedSettlement = isPaid && orderDateObj && paidDateObj && isDifferentCalendarDay(orderDateObj, paidDateObj);

            const rawName = String(o.customerName || '').trim();
            const custName = (!rawName || /^(n\/?a|null|undefined|-)$/i.test(rawName)) ? 'Walk-in Guest' : rawName;
            const rawPhoneClean = String(o.customerPhone || o.phone || o.mobile || '').trim();
            const custPhone = /^(n\/?a|null|undefined|-|0+)$/i.test(rawPhoneClean) ? '' : rawPhoneClean;

            const itemsList = Array.isArray(o.items) ? o.items : [];
            const totalQty = itemsList.reduce((s, i) => s + (Number(i.qty) || 1), 0);
            const previewItems = itemsList.slice(0, 3).map(i => `${i.qty}× ${i.name}`).join(', ');
            const extraCount = itemsList.length > 3 ? ` +${itemsList.length - 3} more` : '';
            const dishesSummary = previewItems ? `${previewItems}${extraCount}` : `${totalQty} items`;

            const gstVal = Number(o.gstAmount) || 0;
            const discVal = Number(o.discountAmount) || 0;
            const subVal = Number(o.subTotal) || totalAmt;

            let iconBg = '#dcfce7', iconColor = '#16a34a', iconClass = 'ph-money';
            let badgeBg = '#dcfce7', badgeColor = '#15803d', badgeText = 'CASH PAID';
            let borderCol = '#e2e8f0';

            if (!isPaid) {
                iconBg = '#fee2e2'; iconColor = '#dc2626'; iconClass = 'ph-clock-countdown';
                badgeBg = '#fee2e2'; badgeColor = '#dc2626'; badgeText = 'UNPAID DUE';
                borderCol = '#fecaca';
            } else if (splitInfo.mode === 'split') {
                iconBg = '#f3e8ff'; iconColor = '#7e22ce'; iconClass = 'ph-arrows-split';
                badgeBg = '#f3e8ff'; badgeColor = '#7e22ce'; badgeText = 'SPLIT PAID';
            } else if (splitInfo.mode === 'upi') {
                iconBg = '#dbeafe'; iconColor = '#2563eb'; iconClass = 'ph-qr-code';
                badgeBg = '#dbeafe'; badgeColor = '#1d4ed8'; badgeText = 'UPI PAID';
            }

            let shareSubNote = '';
            if (isPaid && splitInfo.mode === 'split') {
                if (modeFilter === 'upi') shareSubNote = `<div style="font-size:10.5px; font-weight:800; color:#2563eb;">UPI Share: ₹${splitInfo.upiAmt}</div>`;
                else if (modeFilter === 'cash') shareSubNote = `<div style="font-size:10.5px; font-weight:800; color:#16a34a;">Cash Share: ₹${splitInfo.cashAmt}</div>`;
            }

            return `
                <div style="background:#ffffff; border:1px solid ${borderCol}; border-radius:20px; padding:16px; display:flex; flex-direction:column; justify-content:space-between; gap:12px; box-shadow:0 6px 18px rgba(15,23,42,0.035);">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                        <div style="display:flex; align-items:center; gap:11px; min-width:0;">
                            <div style="width:42px; height:42px; border-radius:13px; background:${iconBg}; color:${iconColor}; display:flex; align-items:center; justify-content:center; font-size:21px; flex-shrink:0;">
                                <i class="ph-fill ${iconClass}"></i>
                            </div>
                            <div style="min-width:0;">
                                <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                                    <strong style="font-size:15px; font-weight:800; color:#0f172a;">${placeTag}</strong>
                                    <span style="background:#f1f5f9; color:#475569; font-size:11px; font-weight:800; padding:2px 8px; border-radius:6px;">#${shortId}</span>
                                </div>
                                <div style="font-size:12.5px; font-weight:700; color:#334155; margin-top:3px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                    <span><i class="ph-fill ph-user" style="color:#94a3b8; font-size:12px;"></i> ${custName}</span>
                                    ${custPhone ? `<a href="tel:${custPhone}" style="color:#2563eb; text-decoration:none; font-size:11.5px; font-weight:700;">• ${custPhone}</a>` : ''}
                                </div>
                            </div>
                        </div>

                        <div style="text-align:right; flex-shrink:0;">
                            <div style="font-size:19px; font-weight:900; color:#0f172a; line-height:1.1;">₹${totalAmt}</div>
                            ${shareSubNote}
                            <span style="display:inline-block; margin-top:4px; background:${badgeBg}; color:${badgeColor}; font-size:10px; font-weight:800; padding:3px 9px; border-radius:7px; letter-spacing:0.3px;">${badgeText}</span>
                        </div>
                    </div>

                    <div style="background:#f8fafc; border:1px solid #f1f5f9; border-radius:12px; padding:10px 12px;">
                        <div style="font-size:12px; font-weight:700; color:#1e293b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${dishesSummary}">
                            🍽️ ${dishesSummary}
                        </div>
                        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:6px; margin-top:6px; padding-top:6px; border-top:1px dashed #e2e8f0; font-size:11px; color:#64748b; font-weight:600;">
                            <span>Sub: ₹${subVal}${discVal > 0 ? ` • Disc: -₹${discVal}` : ''}${gstVal > 0 ? ` • GST: ₹${gstVal}` : ''}</span>
                            ${splitInfo.mode === 'split' ? `<span style="color:#7e22ce; font-weight:800;">💵 ₹${splitInfo.cashAmt} + 📲 ₹${splitInfo.upiAmt}</span>` : ''}
                        </div>
                    </div>

                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; padding-top:2px;">
                        <div style="font-size:11px; font-weight:600; color:#64748b; line-height:1.45;">
                            <div>🕒 Ordered: <strong style="color:#334155;">${orderedStr}</strong></div>
                            ${isPaid
                                ? `<div style="color:${delayedSettlement ? '#b45309' : '#15803d'};">✅ Paid: <strong>${paidStr}</strong>${delayedSettlement ? ' (Late Settle)' : ''}</div>`
                                : `<div style="color:#dc2626;">⏳ Awaiting Counter / UPI Settlement</div>`
                            }
                        </div>

                        <div class="qrio-cb-actions" style="display:flex; align-items:center; gap:7px; margin-left:auto; flex-shrink:0;">
                            ${!isPaid ? `
                                <button type="button" class="qrio-cb-keep" onclick="openSingleOrderSettleModal('${o.docId}')" style="height:34px; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; border:none; padding:0 12px; border-radius:10px; font-family:'Poppins',sans-serif; font-size:11.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; box-shadow:0 4px 10px rgba(255,107,0,0.22); flex-shrink:0;">
                                    <i class="ph-bold ph-check-circle"></i> Settle
                                </button>` : ''}
                            <button type="button" class="qrio-cb-keep qrio-cb-icon-btn" data-bill-id="${o.docId}" onclick="window.printBill(this.dataset.billId)" title="Print / View Bill" style="width:34px; height:34px; min-width:34px; max-width:34px; padding:0; border-radius:10px; border:1px solid #e2e8f0; background:#ffffff; color:#1e293b; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">
                                <i class="ph-bold ph-receipt" style="font-size:16px;"></i>
                            </button>
                            <button type="button" class="qrio-cb-keep qrio-cb-icon-btn qrio-cb-wa-btn" onclick="sendCashbookReceiptWhatsApp('${o.docId}')" title="Send Bill on WhatsApp" style="width:34px; height:34px; min-width:34px; max-width:34px; padding:0; border-radius:10px; border:1px solid #bbf7d0; background:#f0fdf4; color:#16a34a; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">
                                <i class="ph-fill ph-whatsapp-logo" style="font-size:17px;"></i>
                            </button>
                        </div>
                    </div>
                </div>`;
        }).join('');

    const olderUnpaidNote = (summary.allTimeUnpaidCount > summary.unpaidCount)
        ? ` • <button type="button" onclick="viewAllPendingUnpaid()" style="background:none; border:none; color:#FF6B00; font-weight:800; text-decoration:underline; cursor:pointer; padding:0; font-family:'Poppins',sans-serif; font-size:12px;">Total Pending: ₹${summary.allTimeUnpaidTotal.toLocaleString('en-IN')} (${summary.allTimeUnpaidCount})</button>`
        : '';

    return `
        <div style="font-family:'Poppins',sans-serif; width:100%; box-sizing:border-box;">
            <style>
                #qrio-payments-view .qrio-cb-actions > button:not(.qrio-cb-keep) { display: none !important; }
                #qrio-payments-view .qrio-cb-icon-btn { width: 34px !important; height: 34px !important; min-width: 34px !important; max-width: 34px !important; padding: 0 !important; flex: 0 0 34px !important; }
            </style>

            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; margin-bottom:18px;">
                <div>
                    <h2 style="margin:0; font-size:21px; font-weight:800; color:#1e293b; display:flex; align-items:center; gap:9px;">
                        <span style="width:36px; height:36px; border-radius:11px; background:#fff7ed; color:#FF6B00; display:inline-flex; align-items:center; justify-content:center; font-size:20px;">
                            <i class="ph-fill ph-wallet"></i>
                        </span>
                        Payment History & Daily Cashbook
                    </h2>
                    <span style="font-size:12.5px; color:#64748b; font-weight:600; display:block; margin-top:3px;">Grouped by actual payment settlement date (paidAt) for 100% galla accuracy</span>
                </div>
                <button type="button" onclick="exportCashbookCsv()" style="background:linear-gradient(135deg, #16a34a, #15803d); color:#ffffff; border:none; padding:11px 18px; border-radius:12px; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:7px; box-shadow:0 6px 16px rgba(22,163,74,0.24);">
                    <i class="ph-bold ph-file-csv" style="font-size:18px;"></i> Export CA CSV
                </button>
            </div>

            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:16px; margin-bottom:14px; width:100%;">
                <div style="background:linear-gradient(135deg, #FF6B00, #FF8A00); color:#ffffff; border-radius:20px; padding:20px; box-shadow:0 10px 24px rgba(255,107,0,0.22);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <span style="font-size:12.5px; font-weight:700; color:rgba(255,255,255,0.9);">Total Collection (Settled)</span>
                        <span style="background:rgba(255,255,255,0.22); color:#ffffff; padding:4px 10px; border-radius:9px; font-size:11px; font-weight:800;">${summary.paidCount} Bills</span>
                    </div>
                    <div style="font-size:30px; font-weight:900; letter-spacing:-0.5px;">₹${summary.paidTotal.toLocaleString('en-IN')}</div>
                </div>

                <div style="background:#ffffff; border:1.5px solid #dbeafe; border-radius:20px; padding:20px; box-shadow:0 6px 20px rgba(15,23,42,0.03);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <span style="font-size:12.5px; font-weight:700; color:#2563eb; display:flex; align-items:center; gap:6px;">
                            <i class="ph-fill ph-qr-code" style="font-size:16px;"></i> Online / UPI Received
                        </span>
                        <span style="background:#eff6ff; color:#1d4ed8; padding:4px 10px; border-radius:9px; font-size:11px; font-weight:800;">${summary.upiCount} UPI • ${upiPct}%</span>
                    </div>
                    <div style="font-size:30px; font-weight:900; color:#1e293b; letter-spacing:-0.5px;">₹${summary.upiTotal.toLocaleString('en-IN')}</div>
                </div>

                <div style="background:#ffffff; border:1.5px solid #dcfce7; border-radius:20px; padding:20px; box-shadow:0 6px 20px rgba(15,23,42,0.03);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <span style="font-size:12.5px; font-weight:700; color:#16a34a; display:flex; align-items:center; gap:6px;">
                            <i class="ph-fill ph-money" style="font-size:16px;"></i> Cash in Drawer (Galla)
                        </span>
                        <span style="background:#f0fdf4; color:#15803d; padding:4px 10px; border-radius:9px; font-size:11px; font-weight:800;">${summary.cashCount} Cash • ${cashPct}%</span>
                    </div>
                    <div style="font-size:30px; font-weight:900; color:#1e293b; letter-spacing:-0.5px;">₹${summary.cashTotal.toLocaleString('en-IN')}</div>
                </div>
            </div>

            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; background:#fff7ed; border:1px solid #fed7aa; border-radius:14px; padding:10px 16px; margin-bottom:16px; font-size:12.5px; font-weight:700; color:#7c2d12;">
                <span>🧾 GST Collected (Settled Bills): <strong style="color:#1e293b;">₹${summary.gstTotal.toLocaleString('en-IN')}</strong></span>
                <span>⏳ Unpaid Bills (Selected Range): <strong style="color:${summary.unpaidTotal > 0 ? '#dc2626' : '#16a34a'};">₹${summary.unpaidTotal.toLocaleString('en-IN')} (${summary.unpaidCount})</strong>${olderUnpaidNote}</span>
            </div>

            <div style="background:#ffffff; border:1px solid #f1f5f9; border-radius:18px; padding:14px 16px; margin-bottom:16px; display:flex; flex-direction:column; gap:12px; box-shadow:0 4px 14px rgba(15,23,42,0.02);">
                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
                    ${presetBtn('today', 'Today')}
                    ${presetBtn('yesterday', 'Yesterday')}
                    ${presetBtn('week', '7 Days')}
                    ${presetBtn('month', 'This Month')}
                    ${presetBtn('all', 'All Time')}
                    <input type="date" value="${customDate}" onchange="setCashbookCustomDate(this.value)" title="Select Specific Settlement Date" style="padding:7px 11px; border-radius:11px; border:1px solid #e2e8f0; font-family:'Poppins',sans-serif; font-size:12px; font-weight:700; color:#1e293b; background:#f8fafc; cursor:pointer;">
                </div>

                <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px;">
                    <div style="display:inline-flex; gap:4px; background:#f1f5f9; padding:4px; border-radius:12px; overflow-x:auto;">
                        ${modeBtn('paid', 'All Paid')}
                        ${modeBtn('upi', 'UPI Only')}
                        ${modeBtn('cash', 'Cash Only')}
                        ${modeBtn('unpaid', 'Unpaid Due')}
                    </div>

                    <input type="text" value="${searchQuery.replace(/"/g, '"')}" oninput="setCashbookSearch(this.value)" placeholder="Search Order #, Table, Customer, Dish..." style="padding:9px 14px; border-radius:11px; border:1px solid #e2e8f0; background:#f8fafc; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:600; min-width:250px; outline:none;">
                </div>
            </div>

            <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(350px, 1fr)); gap:14px; width:100%;">
                ${cardsHtml}
            </div>
        </div>
    `;
}

// =======================================================
// 💳 SINGLE ORDER SETTLEMENT MODAL (RECORDS EXACT paidAt)
// =======================================================
window.activeSingleSettleState = {
    orderId: '',
    mode: 'cash',
    cashAmt: 0,
    upiAmt: 0
};

window.openSingleOrderSettleModal = (orderId) => {
    const ord = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    if (!ord) return;
    if (ord.isPaid === true) {
        if (typeof window.showToast === 'function') window.showToast("This order is already settled!");
        return;
    }

    const total = Number(ord.totalAmount) || 0;
    const isUpiHint = ord.paymentPending === true || (ord.paymentMethod || '').toLowerCase().includes('upi');

    window.activeSingleSettleState = {
        orderId,
        mode: isUpiHint ? 'upi' : 'cash',
        cashAmt: Math.floor(total / 2),
        upiAmt: total - Math.floor(total / 2)
    };

    const existing = document.getElementById('qrioSingleSettleModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'qrioSingleSettleModal';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.58); backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); z-index:999999; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box; font-family:"Poppins",sans-serif;';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    document.body.appendChild(modal);
    window.renderSingleSettleModalContent();
};

window.setSingleSettleMode = (mode) => {
    window.activeSingleSettleState.mode = mode;
    window.renderSingleSettleModalContent();
};

window.onSingleSplitInputChange = (field, rawVal) => {
    const ord = (window.allOrdersMaster || []).find(o => o.docId === window.activeSingleSettleState.orderId);
    if (!ord) return;
    const total = Number(ord.totalAmount) || 0;
    const val = Math.max(0, Math.min(total, Math.round(Number(rawVal) || 0)));

    if (field === 'cash') {
        window.activeSingleSettleState.cashAmt = val;
        window.activeSingleSettleState.upiAmt = Math.max(0, total - val);
        const upiInp = document.getElementById('qrioSingleSplitUpi');
        if (upiInp) upiInp.value = window.activeSingleSettleState.upiAmt;
    } else {
        window.activeSingleSettleState.upiAmt = val;
        window.activeSingleSettleState.cashAmt = Math.max(0, total - val);
        const cashInp = document.getElementById('qrioSingleSplitCash');
        if (cashInp) cashInp.value = window.activeSingleSettleState.cashAmt;
    }

    const checkEl = document.getElementById('qrioSingleSplitCheck');
    if (checkEl) {
        checkEl.innerHTML = `Cash: <strong>₹${window.activeSingleSettleState.cashAmt}</strong> + UPI: <strong>₹${window.activeSingleSettleState.upiAmt}</strong> = <strong>₹${total}</strong>`;
    }
};

window.renderSingleSettleModalContent = () => {
    const modal = document.getElementById('qrioSingleSettleModal');
    if (!modal) return;
    const { orderId, mode, cashAmt, upiAmt } = window.activeSingleSettleState;
    const ord = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    if (!ord) { modal.remove(); return; }

    const total = Number(ord.totalAmount) || 0;
    const shortId = `#${(ord.docId || '').slice(-4).toUpperCase()}`;
    const placeTag = (ord.orderType || '').toLowerCase() === 'takeaway' ? 'Takeaway' : `Table #${ord.tableNumber || '-'}`;
    const orderDateStr = formatShortDateTime(parseOrderDateSafe(ord.timestamp));

    const tabBtn = (id, icon, label) => {
        const active = mode === id;
        return `<button type="button" onclick="setSingleSettleMode('${id}')" style="flex:1; padding:10px 8px; border-radius:12px; border:${active ? '1.5px solid #FF6B00' : '1px solid #e2e8f0'}; background:${active ? '#fff7ed' : '#ffffff'}; color:${active ? '#FF6B00' : '#475569'}; font-family:'Poppins',sans-serif; font-size:12px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:5px;">
            <i class="ph-fill ${icon}" style="font-size:15px;"></i> ${label}
        </button>`;
    };

    let actionHtml = '';
    if (mode === 'cash') {
        actionHtml = `<button type="button" id="btnConfirmSingleSettle" onclick="confirmSingleOrderSettlement()" style="width:100%; background:linear-gradient(135deg, #16a34a, #15803d); color:#fff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:7px;"><i class="ph-bold ph-money" style="font-size:18px;"></i> Receive ₹${total} via Cash</button>`;
    } else if (mode === 'upi') {
        actionHtml = `<button type="button" id="btnConfirmSingleSettle" onclick="confirmSingleOrderSettlement()" style="width:100%; background:linear-gradient(135deg, #2563eb, #1d4ed8); color:#fff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:7px;"><i class="ph-bold ph-qr-code" style="font-size:18px;"></i> Receive ₹${total} via UPI</button>`;
    } else {
        actionHtml = `
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; padding:12px; margin-bottom:10px;">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:8px;">
                    <div>
                        <label style="display:block; font-size:11px; font-weight:800; color:#15803d; margin-bottom:4px;">💵 Cash (₹)</label>
                        <input type="number" id="qrioSingleSplitCash" value="${cashAmt}" min="0" max="${total}" oninput="onSingleSplitInputChange('cash', this.value)" style="width:100%; box-sizing:border-box; padding:10px; border-radius:10px; border:1.5px solid #bbf7d0; font-family:'Poppins',sans-serif; font-size:15px; font-weight:800;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11px; font-weight:800; color:#1d4ed8; margin-bottom:4px;">📲 UPI (₹)</label>
                        <input type="number" id="qrioSingleSplitUpi" value="${upiAmt}" min="0" max="${total}" oninput="onSingleSplitInputChange('upi', this.value)" style="width:100%; box-sizing:border-box; padding:10px; border-radius:10px; border:1.5px solid #bfdbfe; font-family:'Poppins',sans-serif; font-size:15px; font-weight:800;">
                    </div>
                </div>
                <div id="qrioSingleSplitCheck" style="text-align:center; font-size:11.5px; color:#475569; font-weight:600;">
                    Cash: <strong>₹${cashAmt}</strong> + UPI: <strong>₹${upiAmt}</strong> = <strong>₹${total}</strong>
                </div>
            </div>
            <button type="button" id="btnConfirmSingleSettle" onclick="confirmSingleOrderSettlement()" style="width:100%; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#fff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:7px;"><i class="ph-bold ph-arrows-split" style="font-size:18px;"></i> Confirm Split (₹${total})</button>`;
    }

    modal.innerHTML = `
        <div style="background:#ffffff; width:100%; max-width:390px; border-radius:24px; padding:20px; box-sizing:border-box; box-shadow:0 24px 60px rgba(15,23,42,0.28);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <div>
                    <span style="background:#fff7ed; color:#FF6B00; font-size:10.5px; font-weight:800; padding:3px 9px; border-radius:20px;">SETTLE ORDER ${shortId}</span>
                    <h3 style="margin:5px 0 0 0; font-size:18px; font-weight:800; color:#0f172a;">${placeTag} • ₹${total}</h3>
                    <span style="font-size:11px; color:#64748b; font-weight:600;">Ordered: ${orderDateStr} • Will record in Today's Cashbook</span>
                </div>
                <button type="button" onclick="document.getElementById('qrioSingleSettleModal').remove()" style="width:34px; height:34px; border-radius:10px; border:1px solid #e2e8f0; background:#fff; color:#64748b; font-weight:800; cursor:pointer;">✕</button>
            </div>
            <div style="display:flex; gap:7px; margin-bottom:12px;">
                ${tabBtn('cash', 'ph-money', 'Cash')}
                ${tabBtn('upi', 'ph-qr-code', 'UPI')}
                ${tabBtn('split', 'ph-arrows-split', 'Split')}
            </div>
            ${actionHtml}
        </div>
    `;
};

window.confirmSingleOrderSettlement = async () => {
    const { orderId, mode, cashAmt, upiAmt } = window.activeSingleSettleState;
    const ord = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    if (!ord) return;

    const total = Number(ord.totalAmount) || 0;
    if (mode === 'split' && (Number(cashAmt) + Number(upiAmt)) !== total) {
        alert(`Cash (₹${cashAmt}) + UPI (₹${upiAmt}) ka total ₹${total} hona chahiye!`);
        return;
    }

    const btn = document.getElementById('btnConfirmSingleSettle');
    if (btn) { btn.disabled = true; btn.innerText = 'Saving Payment...'; }

    const allocCash = mode === 'cash' ? total : (mode === 'split' ? Number(cashAmt) : 0);
    const allocUpi = mode === 'upi' ? total : (mode === 'split' ? Number(upiAmt) : 0);
    const pmLabel = mode === 'split' ? `Split (Cash ₹${allocCash} + UPI ₹${allocUpi})` : (mode === 'upi' ? 'UPI' : 'Cash');

    try {
        await updateDoc(doc(db, "orders", orderId), {
            isPaid: true,
            paymentPending: false,
            paymentMethod: pmLabel,
            cashPaidAmount: allocCash,
            upiPaidAmount: allocUpi,
            paidAt: new Date()
        });
        const modal = document.getElementById('qrioSingleSettleModal');
        if (modal) modal.remove();
        if (typeof window.showToast === 'function') window.showToast(`₹${total} settled in Today's Cashbook! ✅`);
        window.renderDailyCashbook();
        window.enhanceTablesViewWithCombinedBilling();
        window._lastMasterLiveOrdersHash = '';
        window.renderMasterTableLiveOrders();
    } catch (err) {
        console.error("Single order settle error:", err);
        alert("Payment update failed! Check internet and retry.");
        if (btn) { btn.disabled = false; btn.innerText = 'Retry'; }
    }
};

(function bindLegacyMarkPaidInterceptor() {
    if (window._qrioLegacyPaidHooked) return;
    window._qrioLegacyPaidHooked = true;

    document.addEventListener('click', (e) => {
        const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('button') : null;
        if (!btn) return;
        if (btn.id === 'btnConfirmTableSettle' || btn.id === 'btnConfirmSingleSettle') return;

        const onClickAttr = btn.getAttribute('onclick') || '';
        const btnText = (btn.innerText || '').trim().toLowerCase();
        const isMarkPaidCall = /mark.*paid|settle.*order|toggle.*paid|confirm.*payment/i.test(onClickAttr) ||
            (btnText === 'mark paid' || btnText === 'mark as paid' || btnText === 'confirm upi paid');

        if (!isMarkPaidCall) return;

        const idMatch = onClickAttr.match(/['"]([a-zA-Z0-9_-]{8,})['"]/);
        const targetOrderId = idMatch ? idMatch[1] : '';
        const targetOrd = targetOrderId ? (window.allOrdersMaster || []).find(o => o.docId === targetOrderId) : null;

        if (targetOrd && targetOrd.isPaid !== true) {
            e.preventDefault();
            e.stopImmediatePropagation();
            window.openSingleOrderSettleModal(targetOrderId);
        }
    }, true);
})();

// =======================================================
// 🧭 SIDEBAR PAYMENTS TAB & NAVIGATION BRIDGE
// =======================================================
function getNativePaymentsContainer() {
    let container = document.getElementById('qrio-payments-view') || document.getElementById('view-payments') || document.getElementById('payments-view');
    if (container) return container;

    const refView = document.getElementById('tables-grid')?.closest('[id*="view"], section, .view-section, .tab-pane')
        || document.querySelector('[id$="-view"], [id^="view-"], .view-section');

    if (refView && refView.parentElement) {
        container = document.createElement('div');
        container.id = 'qrio-payments-view';
        container.className = refView.className || '';
        container.style.cssText = 'display:none; width:100%; box-sizing:border-box;';
        refView.parentElement.appendChild(container);
        return container;
    }
    return null;
}

function injectSidebarPaymentsTab() {
    if (document.getElementById('nav-payments-btn')) return;

    const historyNav = document.querySelector('[onclick*="switchView(\'history\')"], [onclick*="switchView(\\"history\\")"]')
        || document.querySelector('i.ph-clock-counter-clockwise')?.closest('button, a, div');

    if (!historyNav || !historyNav.parentElement) return;

    const payNav = historyNav.cloneNode(true);
    payNav.id = 'nav-payments-btn';
    payNav.classList.remove('active');
    payNav.removeAttribute('style');
    payNav.setAttribute('title', 'Payment History & Cashbook');
    payNav.setAttribute('onclick', "switchView('payments')");

    const iconEl = payNav.querySelector('i');
    if (iconEl) iconEl.className = 'ph-bold ph-wallet';
    const labelEl = payNav.querySelector('span');
    if (labelEl) labelEl.innerText = 'Payments';

    historyNav.after(payNav);
}

function bindDashboardRevenueCardShortcut() {
    document.querySelectorAll('div, section, article').forEach(card => {
        if (card.dataset.revenueCardBound === 'true') return;
        const txt = (card.innerText || '').trim();
        if (txt.length > 140 || !txt.includes('₹')) return;
        if (!/today'?s\s*revenue|total\s*revenue|daily\s*sales/i.test(txt)) return;
        if (card.offsetHeight < 60 || card.offsetHeight > 220) return;

        card.dataset.revenueCardBound = 'true';
        card.style.cursor = 'pointer';
        card.title = 'Click to open Payment History & Daily Cashbook';
        card.addEventListener('click', (e) => {
            if (e.target && e.target.closest('button, a, input')) return;
            if (typeof window.switchView === 'function') window.switchView('payments');
        });
    });
}

window.renderDailyCashbook = () => {
    const container = getNativePaymentsContainer();
    if (container) container.innerHTML = buildDailyCashbookHtml();
};

window.openDailyCashbookView = () => {
    if (typeof window.switchView === 'function') {
        window.switchView('payments');
    } else {
        const container = getNativePaymentsContainer();
        if (container) {
            container.style.display = 'block';
            window.renderDailyCashbook();
        }
    }
};

function setupPaymentsNavigationBridge() {
    injectSidebarPaymentsTab();
    getNativePaymentsContainer();
    bindDashboardRevenueCardShortcut();

    if (typeof window.switchView === 'function' && !window.switchView._paymentsIntegrated) {
        const origSwitchView = window.switchView;
        window.switchView = function(viewName, ...rest) {
            const isPayments = String(viewName || '').toLowerCase() === 'payments';
            const payContainer = getNativePaymentsContainer();
            const payNav = document.getElementById('nav-payments-btn');

            if (isPayments) {
                origSwitchView.apply(this, [viewName, ...rest]);
                if (payContainer && payContainer.parentElement) {
                    Array.from(payContainer.parentElement.children).forEach(child => {
                        if (child !== payContainer && (child.id?.includes('view') || child.classList?.contains('view-section') || child.tagName === 'SECTION')) {
                            child.style.display = 'none';
                        }
                    });
                    payContainer.style.display = 'block';
                }
                if (payNav && payNav.parentElement) {
                    Array.from(payNav.parentElement.children).forEach(el => el.classList.remove('active'));
                    payNav.classList.add('active');
                }
                window.renderDailyCashbook();
                return;
            }

            if (payContainer) payContainer.style.display = 'none';
            if (payNav) payNav.classList.remove('active');
            origSwitchView.apply(this, [viewName, ...rest]);
        };
        window.switchView._paymentsIntegrated = true;
    }
}

// =======================================================
// ❌ SINGLE-ITEM PARTIAL CANCELLATION & AUTO BILL RECALC
// =======================================================
window.activeItemCancelState = {
    orderId: '',
    itemIndex: -1,
    cancelQty: 1,
    reason: 'Out of Stock'
};

window.openCancelSingleItemModal = (orderId, itemIndex) => {
    const ord = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    if (!ord || !Array.isArray(ord.items) || !ord.items[itemIndex]) return;
    if (ord.isPaid === true) {
        alert("Yeh bill pehle hi settle (Paid) ho chuka hai.");
        return;
    }

    const item = ord.items[itemIndex];
    window.activeItemCancelState = {
        orderId,
        itemIndex,
        cancelQty: Number(item.qty) || 1,
        reason: 'Out of Stock'
    };

    const existing = document.getElementById('qrioCancelSingleItemModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'qrioCancelSingleItemModal';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.6); backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); z-index:9999999; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box; font-family:"Poppins",sans-serif;';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    document.body.appendChild(modal);
    window.renderCancelSingleItemModal();
};

window.setSingleItemCancelQty = (delta) => {
    const { orderId, itemIndex, cancelQty } = window.activeItemCancelState;
    const ord = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    const maxQty = Number(ord?.items?.[itemIndex]?.qty) || 1;
    window.activeItemCancelState.cancelQty = Math.max(1, Math.min(maxQty, cancelQty + delta));
    window.renderCancelSingleItemModal();
};

window.setSingleItemCancelReason = (reason) => {
    window.activeItemCancelState.reason = reason;
    window.renderCancelSingleItemModal();
};

window.renderCancelSingleItemModal = () => {
    const modal = document.getElementById('qrioCancelSingleItemModal');
    if (!modal) return;
    const { orderId, itemIndex, cancelQty, reason } = window.activeItemCancelState;
    const ord = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    const item = ord?.items?.[itemIndex];
    if (!ord || !item) { modal.remove(); return; }

    const maxQty = Number(item.qty) || 1;
    const unitPrice = Number(item.price) || 0;
    const deductedSub = unitPrice * cancelQty;
    const shortId = `#${(ord.docId || '').slice(-4).toUpperCase()}`;
    const placeTag = (ord.orderType || '').toLowerCase() === 'takeaway' ? 'Takeaway' : `Table #${ord.tableNumber || '-'}`;

    const reasons = ['Out of Stock', 'Kitchen Busy', 'Customer Request'];
    const reasonChips = reasons.map(r => {
        const active = reason === r;
        return `<button type="button" onclick="setSingleItemCancelReason('${r}')" style="padding:7px 11px; border-radius:10px; border:${active ? '1.5px solid #dc2626' : '1px solid #e2e8f0'}; background:${active ? '#fef2f2' : '#ffffff'}; color:${active ? '#dc2626' : '#475569'}; font-family:'Poppins',sans-serif; font-size:11.5px; font-weight:700; cursor:pointer;">${r}</button>`;
    }).join('');

    modal.innerHTML = `
        <div style="background:#ffffff; width:100%; max-width:390px; border-radius:24px; padding:20px; box-sizing:border-box; box-shadow:0 24px 60px rgba(15,23,42,0.3);">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
                <div>
                    <span style="background:#fee2e2; color:#dc2626; font-size:10.5px; font-weight:800; padding:3px 9px; border-radius:20px;">CANCEL SINGLE DISH</span>
                    <h3 style="margin:6px 0 2px 0; font-size:17px; font-weight:800; color:#0f172a;">${item.name} ${item.variant || ''}</h3>
                    <span style="font-size:11.5px; color:#64748b; font-weight:600;">${placeTag} • Order ${shortId}</span>
                </div>
                <button type="button" onclick="document.getElementById('qrioCancelSingleItemModal').remove()" style="width:32px; height:32px; border-radius:10px; border:1px solid #e2e8f0; background:#fff; color:#64748b; font-weight:800; cursor:pointer;">✕</button>
            </div>

            ${maxQty > 1 ? `
                <div style="display:flex; justify-content:space-between; align-items:center; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:10px 14px; margin-bottom:12px;">
                    <span style="font-size:12.5px; font-weight:700; color:#1e293b;">Cancel Quantity (of ${maxQty})</span>
                    <div style="display:inline-flex; align-items:center; gap:10px;">
                        <button type="button" onclick="setSingleItemCancelQty(-1)" style="width:30px; height:30px; border-radius:8px; border:1px solid #cbd5e1; background:#fff; font-weight:900; cursor:pointer;">−</button>
                        <strong style="font-size:15px; color:#0f172a;">${cancelQty}</strong>
                        <button type="button" onclick="setSingleItemCancelQty(1)" style="width:30px; height:30px; border-radius:8px; border:1px solid #cbd5e1; background:#fff; font-weight:900; cursor:pointer;">+</button>
                    </div>
                </div>
            ` : ''}

            <div style="margin-bottom:14px;">
                <div style="font-size:11.5px; font-weight:700; color:#64748b; margin-bottom:6px;">Reason (Customer ko dikhega):</div>
                <div style="display:flex; flex-wrap:wrap; gap:6px;">${reasonChips}</div>
            </div>

            <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:12px; padding:10px 13px; margin-bottom:14px; font-size:12px; color:#991b1b; font-weight:700; display:flex; justify-content:space-between; align-items:center;">
                <span>Bill se minus hoga (+GST adj.):</span>
                <strong style="font-size:15px;">− ₹${deductedSub}</strong>
            </div>

            <button type="button" id="btnConfirmSingleItemCancel" onclick="confirmCancelSingleItem()" style="width:100%; background:linear-gradient(135deg, #ef4444, #dc2626); color:#ffffff; border:none; padding:13px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:13.5px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:7px; box-shadow:0 8px 20px rgba(220,38,38,0.28);">
                <i class="ph-bold ph-trash"></i> Cancel ${cancelQty}× ${item.name}
            </button>
        </div>
    `;
};

window.confirmCancelSingleItem = async () => {
    const { orderId, itemIndex, cancelQty, reason } = window.activeItemCancelState;
    const ord = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    if (!ord || !Array.isArray(ord.items) || !ord.items[itemIndex]) return;

    const btn = document.getElementById('btnConfirmSingleItemCancel');
    if (btn) { btn.disabled = true; btn.innerText = 'Updating Bill...'; }

    try {
        const oldItems = ord.items.map(i => ({ ...i }));
        const targetItem = oldItems[itemIndex];
        const origQty = Number(targetItem.qty) || 1;
        const actualCancelQty = Math.min(origQty, Math.max(1, Number(cancelQty) || 1));

        const cancelledLog = Array.isArray(ord.cancelledItems) ? [...ord.cancelledItems] : [];
        cancelledLog.push({
            name: targetItem.name,
            variant: targetItem.variant || '',
            qty: actualCancelQty,
            price: Number(targetItem.price) || 0,
            reason: reason || 'Unavailable',
            cancelledAt: new Date().toISOString()
        });

        if (origQty - actualCancelQty <= 0) {
            oldItems.splice(itemIndex, 1);
        } else {
            oldItems[itemIndex].qty = origQty - actualCancelQty;
        }

        const oldSubTotal = Number(ord.subTotal) || ord.items.reduce((s, it) => s + ((Number(it.price) || 0) * (Number(it.qty) || 1)), 0);
        const oldDiscount = Number(ord.discountAmount) || 0;
        const oldGst = Number(ord.gstAmount) || 0;
        const oldTaxable = Math.max(0, oldSubTotal - oldDiscount);
        const effectiveGstRate = oldTaxable > 0 ? (oldGst / oldTaxable) : 0;

        const newSubTotal = oldItems.reduce((s, it) => s + ((Number(it.price) || 0) * (Number(it.qty) || 1)), 0);

        let updatePayload = {};
        if (oldItems.length === 0 || newSubTotal <= 0) {
            updatePayload = {
                items: [],
                cancelledItems: cancelledLog,
                subTotal: 0,
                discountAmount: 0,
                gstAmount: 0,
                totalAmount: 0,
                status: 'Cancelled'
            };
        } else {
            const newDiscount = oldSubTotal > 0 ? Math.min(newSubTotal, Math.round((oldDiscount / oldSubTotal) * newSubTotal)) : 0;
            const newTaxable = Math.max(0, newSubTotal - newDiscount);
            const newGst = Math.round(newTaxable * effectiveGstRate);
            const newTotal = Math.max(0, newTaxable + newGst);

            updatePayload = {
                items: oldItems,
                cancelledItems: cancelledLog,
                subTotal: newSubTotal,
                discountAmount: newDiscount,
                gstAmount: newGst,
                totalAmount: newTotal
            };
        }

        await updateDoc(doc(db, "orders", orderId), updatePayload);

        const modal = document.getElementById('qrioCancelSingleItemModal');
        if (modal) modal.remove();

        if (typeof window.showToast === 'function') {
            window.showToast(`${actualCancelQty}× ${targetItem.name} cancelled & bill updated! ✅`);
        }

        setTimeout(() => {
            if (document.getElementById('qrioTableSettleModal')) window.renderTableSettleModalContent();
            window._lastMasterLiveOrdersHash = '';
            window.renderMasterTableLiveOrders();
            window.enhanceTablesViewWithCombinedBilling();
        }, 120);
    } catch (err) {
        console.error("Cancel single item error:", err);
        alert("Item cancel nahi ho paya! Internet check karke dubara try karein.");
        if (btn) { btn.disabled = false; btn.innerText = 'Retry'; }
    }
};

// =======================================================
// 👑 COMPACT UNIFORM CARDS (READ MORE) + CLICK-TO-OPEN FULL CARD
// =======================================================
window.activeDetailModalTarget = {
    type: 'table', // 'table' | 'takeaway'
    tableKey: '',
    orderId: ''
};

window.acceptAllNewRoundsForTable = async (rawTableKey) => {
    const tKey = normalizeAdminTableKey(rawTableKey);
    const newOrders = (window.allOrdersMaster || []).filter(o => {
        if (!o || (o.orderType || '').toLowerCase() === 'takeaway') return false;
        return normalizeAdminTableKey(o.tableNumber) === tKey && (o.status || '').toLowerCase() === 'new';
    });
    if (newOrders.length === 0) return;

    try {
        await Promise.all(newOrders.map(o => updateDoc(doc(db, "orders", o.docId), { status: 'Accepted' })));
        if (typeof window.showToast === 'function') {
            window.showToast(`Table #${tKey}: ${newOrders.length > 1 ? `${newOrders.length} orders` : 'Order'} sent to Kitchen! 🍳`);
        }
        window._lastMasterLiveOrdersHash = '';
        window.renderMasterTableLiveOrders();
        if (document.getElementById('qrioTableDetailModal')) window.renderTableDetailCardModal();
    } catch (err) {
        console.error("Accept rounds error:", err);
        alert("Order accept failed! Please retry.");
    }
};

window.advanceKitchenRoundsForTable = async (rawTableKey, fromStatuses, nextStatus) => {
    const tKey = normalizeAdminTableKey(rawTableKey);
    const targets = (window.allOrdersMaster || []).filter(o => {
        if (!o || (o.orderType || '').toLowerCase() === 'takeaway') return false;
        const st = (o.status || '').toLowerCase();
        return normalizeAdminTableKey(o.tableNumber) === tKey && fromStatuses.includes(st);
    });
    if (targets.length === 0) return;

    try {
        await Promise.all(targets.map(o => updateDoc(doc(db, "orders", o.docId), { status: nextStatus })));
        if (typeof window.showToast === 'function') {
            window.showToast(`Table #${tKey} → ${nextStatus} ✅`);
        }
        window._lastMasterLiveOrdersHash = '';
        window.renderMasterTableLiveOrders();
        if (document.getElementById('qrioTableDetailModal')) window.renderTableDetailCardModal();
    } catch (err) {
        console.error("Advance rounds error:", err);
    }
};

window.updateSingleRoundStatus = async (orderId, nextStatus) => {
    try {
        await updateDoc(doc(db, "orders", orderId), { status: nextStatus });
        if (typeof window.showToast === 'function') {
            window.showToast(`Order #${orderId.slice(-4).toUpperCase()} → ${nextStatus}`);
        }
        window._lastMasterLiveOrdersHash = '';
        window.renderMasterTableLiveOrders();
        if (document.getElementById('qrioTableDetailModal')) window.renderTableDetailCardModal();
    } catch (err) {
        console.error("Status update error:", err);
    }
};

window.sendTableWhatsAppSummary = (rawTableKey) => {
    const tKey = normalizeAdminTableKey(rawTableKey);
    const orders = (window.allOrdersMaster || []).filter(o => {
        if (!o || (o.status || '').toLowerCase() === 'cancelled') return false;
        if ((o.orderType || '').toLowerCase() === 'takeaway') return false;
        const st = (o.status || '').toLowerCase();
        const isClosed = (st === 'served' || st === 'completed') && o.isPaid === true;
        return !isClosed && normalizeAdminTableKey(o.tableNumber) === tKey;
    });
    if (orders.length === 0) return;

    const hotelName = (window.getLoggedInRestaurantName ? window.getLoggedInRestaurantName() : '') || 'Restaurant';
    let grandTotal = 0;
    let rawPhone = '';
    let custName = '';
    const lines = [];

    orders.forEach(o => {
        grandTotal += Number(o.totalAmount) || 0;
        if (!rawPhone) rawPhone = String(o.customerPhone || o.phone || o.mobile || '').replace(/\D/g, '');
        const c = String(o.customerName || '').trim();
        if (c && !/^(n\/?a|null|undefined|-)$/i.test(c)) custName = c;
        (o.items || []).forEach(it => {
            lines.push(`• ${it.qty}× ${it.name}${it.variant ? ` (${it.variant})` : ''} — ₹${(Number(it.price) || 0) * (Number(it.qty) || 1)}`);
        });
    });

    const msg = [
        `🧾 *${hotelName} — Table #${tKey} Bill*`,
        custName ? `Customer: *${custName}*` : '',
        `━━━━━━━━━━━━━━━━━━`,
        ...lines,
        `━━━━━━━━━━━━━━━━━━`,
        `*Total Payable: ₹${grandTotal}*`,
        `Thank you for dining with us! 🙏`
    ].filter(Boolean).join('\n');

    const waPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const waUrl = waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
};

function mountDetailModalShell() {
    const existing = document.getElementById('qrioTableDetailModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'qrioTableDetailModal';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.58); backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); z-index:999997; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box; font-family:"Poppins",sans-serif;';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    document.body.appendChild(modal);
}

window.openTableDetailCardModal = (rawTableKey) => {
    const tKey = normalizeAdminTableKey(rawTableKey);
    if (!tKey) return;
    window.activeDetailModalTarget = { type: 'table', tableKey: tKey, orderId: '' };
    mountDetailModalShell();
    window.renderTableDetailCardModal();
};

window.openSingleOrderDetailModal = (orderId) => {
    if (!orderId) return;
    window.activeDetailModalTarget = { type: 'takeaway', tableKey: '', orderId };
    mountDetailModalShell();
    window.renderTableDetailCardModal();
};

window.renderTableDetailCardModal = () => {
    const modal = document.getElementById('qrioTableDetailModal');
    if (!modal) return;

    const { type, tableKey, orderId } = window.activeDetailModalTarget;
    let orders = [];

    if (type === 'takeaway') {
        const single = (window.allOrdersMaster || []).find(o => o && o.docId === orderId && (o.status || '').toLowerCase() !== 'cancelled');
        if (single) orders = [single];
    } else {
        orders = (window.allOrdersMaster || []).filter(o => {
            if (!o || (o.status || '').toLowerCase() === 'cancelled') return false;
            if ((o.orderType || '').toLowerCase() === 'takeaway') return false;
            const st = (o.status || '').toLowerCase();
            const isClosed = (st === 'served' || st === 'completed') && o.isPaid === true;
            return !isClosed && normalizeAdminTableKey(o.tableNumber) === tableKey;
        });
    }

    if (orders.length === 0) {
        modal.remove();
        return;
    }

    // Sort: NEW orders always on top, then newest timestamp first
    const sortedOrders = [...orders].sort((a, b) => {
        const aNew = (a.status || '').toLowerCase() === 'new' ? 1 : 0;
        const bNew = (b.status || '').toLowerCase() === 'new' ? 1 : 0;
        if (bNew !== aNew) return bNew - aNew;
        const tA = parseOrderDateSafe(a.timestamp)?.getTime() || 0;
        const tB = parseOrderDateSafe(b.timestamp)?.getTime() || 0;
        return tB - tA;
    });

    let runningTotal = 0;
    let unpaidTotal = 0;
    let newCount = 0;
    let custName = '';
    let hasVeg = false;
    let hasNonVeg = false;

    sortedOrders.forEach(o => {
        const amt = Number(o.totalAmount) || 0;
        runningTotal += amt;
        if (o.isPaid !== true) unpaidTotal += amt;
        if ((o.status || '').toLowerCase() === 'new') newCount += 1;
        const c = String(o.customerName || '').trim();
        if (c && !/^(n\/?a|null|undefined|-)$/i.test(c)) custName = c;
        (o.items || []).forEach(it => {
            if ((it.foodType || '').toLowerCase().includes('non')) hasNonVeg = true;
            else hasVeg = true;
        });
    });

    const dietBadge = (hasVeg && hasNonVeg)
        ? `<span style="background:#f3e8ff; color:#7e22ce; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">MIXED</span>`
        : (hasNonVeg
            ? `<span style="background:#fee2e2; color:#dc2626; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">NON-VEG</span>`
            : `<span style="background:#dcfce7; color:#15803d; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">PURE VEG</span>`);

    const orderBlocksHtml = sortedOrders.map((ord) => {
        const shortId = (ord.docId || '').slice(-4).toUpperCase();
        const st = (ord.status || 'New').toLowerCase();
        const isNew = st === 'new';
        const timeStr = window.formatSmartOrderTime
            ? window.formatSmartOrderTime(ord.timestamp, false)
            : formatShortDateTime(parseOrderDateSafe(ord.timestamp));

        let badgeBg = '#e2e8f0', badgeCol = '#334155', badgeText = st.toUpperCase();
        let cardBg = '#f8fafc', cardBorder = '#e2e8f0';
        let roundStepBtn = '';

        if (isNew) {
            badgeBg = '#FF6B00'; badgeCol = '#ffffff'; badgeText = '🔔 NEW ORDER';
            cardBg = '#fff7ed'; cardBorder = '#fdba74';
            roundStepBtn = `<button type="button" onclick="updateSingleRoundStatus('${ord.docId}', 'Accepted')" style="background:#16a34a; color:#fff; border:none; padding:4px 10px; border-radius:7px; font-family:'Poppins',sans-serif; font-size:11px; font-weight:800; cursor:pointer;">✓ Accept</button>`;
        } else if (st === 'accepted') {
            badgeBg = '#dbeafe'; badgeCol = '#1d4ed8'; badgeText = '🍳 ACCEPTED';
            roundStepBtn = `<button type="button" onclick="updateSingleRoundStatus('${ord.docId}', 'Preparing')" style="background:#2563eb; color:#fff; border:none; padding:4px 10px; border-radius:7px; font-family:'Poppins',sans-serif; font-size:11px; font-weight:800; cursor:pointer;">🍳 Cook</button>`;
        } else if (st === 'preparing') {
            badgeBg = '#dbeafe'; badgeCol = '#1d4ed8'; badgeText = '🍳 COOKING';
            roundStepBtn = `<button type="button" onclick="updateSingleRoundStatus('${ord.docId}', 'Ready')" style="background:#16a34a; color:#fff; border:none; padding:4px 10px; border-radius:7px; font-family:'Poppins',sans-serif; font-size:11px; font-weight:800; cursor:pointer;">✅ Ready</button>`;
        } else if (st === 'ready') {
            badgeBg = '#dcfce7'; badgeCol = '#15803d'; badgeText = '✅ READY';
            roundStepBtn = `<button type="button" onclick="updateSingleRoundStatus('${ord.docId}', 'Served')" style="background:#0f172a; color:#fff; border:none; padding:4px 10px; border-radius:7px; font-family:'Poppins',sans-serif; font-size:11px; font-weight:800; cursor:pointer;">🍽️ Served</button>`;
        } else if (st === 'served') {
            badgeBg = '#f1f5f9'; badgeCol = '#475569'; badgeText = '🍽️ SERVED';
        }

        const itemRows = (ord.items || []).map((it, itemIdx) => `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 0; font-size:13px; color:#1e293b; border-bottom:1px dashed rgba(203,213,225,0.45);">
                <span style="font-weight:700; min-width:0;">
                    <b>${it.qty} ×</b> ${it.name}${it.variant ? ` <span style="color:#64748b; font-weight:600;">(${it.variant})</span>` : ''}
                </span>
                <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
                    <strong style="font-size:13px; color:#0f172a;">₹${(Number(it.price) || 0) * (Number(it.qty) || 1)}</strong>
                    ${ord.isPaid !== true ? `
                        <button type="button" onclick="openCancelSingleItemModal('${ord.docId}', ${itemIdx})" title="Cancel this dish" style="background:#ffffff; color:#dc2626; border:1px solid #e2e8f0; border-radius:8px; padding:3px 9px; font-family:'Poppins',sans-serif; font-size:11px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:3px; box-shadow:0 1px 3px rgba(15,23,42,0.06);">✕ Cancel</button>
                    ` : ''}
                </div>
            </div>
        `).join('');

        const cancelledRows = Array.isArray(ord.cancelledItems) && ord.cancelledItems.length > 0
            ? ord.cancelledItems.map(c => `
                <div style="display:flex; justify-content:space-between; font-size:11.5px; color:#dc2626; text-decoration:line-through; padding:4px 0;">
                    <span>❌ ${c.qty}× ${c.name} (${c.reason || 'Cancelled'})</span>
                    <span>Deducted</span>
                </div>
            `).join('')
            : '';

        return `
            <div style="background:${cardBg}; border:1.5px solid ${cardBorder}; border-radius:16px; padding:12px 14px; margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding-bottom:7px; margin-bottom:5px; border-bottom:1px dashed #cbd5e1;">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span style="background:${badgeBg}; color:${badgeCol}; font-size:10px; font-weight:800; padding:2px 8px; border-radius:6px;">${badgeText}</span>
                        <strong style="font-size:12px; color:#0f172a;">#${shortId}</strong>
                        <span style="font-size:11px; color:#64748b; font-weight:600;">• ${timeStr}</span>
                    </div>
                    <div style="display:flex; align-items:center; gap:7px;">
                        <strong style="font-size:13.5px; color:#0f172a;">₹${ord.totalAmount}</strong>
                        ${roundStepBtn}
                    </div>
                </div>
                ${itemRows}
                ${cancelledRows}
            </div>
        `;
    }).join('');

    const titleText = type === 'takeaway'
        ? `Takeaway #${(sortedOrders[0].docId || '').slice(-4).toUpperCase()}`
        : `T-${tableKey.padStart(2, '0')}`;

    const printAction = type === 'takeaway'
        ? `window.printBill('${sortedOrders[0].docId}')`
        : `printCombinedTableBill('${tableKey}')`;

    const waAction = type === 'takeaway'
        ? `sendCashbookReceiptWhatsApp('${sortedOrders[0].docId}')`
        : `sendTableWhatsAppSummary('${tableKey}')`;

    const settleAction = type === 'takeaway'
        ? `document.getElementById('qrioTableDetailModal').remove(); openSingleOrderSettleModal('${sortedOrders[0].docId}');`
        : `document.getElementById('qrioTableDetailModal').remove(); openTableCombinedSettleModal('${tableKey}');`;

    modal.innerHTML = `
        <div style="background:#ffffff; width:100%; max-width:460px; max-height:88dvh; border-radius:24px; padding:20px; box-sizing:border-box; display:flex; flex-direction:column; box-shadow:0 24px 60px rgba(15,23,42,0.3);">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; border-bottom:1px solid #f1f5f9; padding-bottom:12px; margin-bottom:12px;">
                <div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <h3 style="margin:0; font-size:22px; font-weight:900; color:#0f172a;">${titleText}</h3>
                        ${dietBadge}
                        ${unpaidTotal > 0
                            ? `<span style="background:#ef4444; color:#fff; font-size:10px; font-weight:800; padding:3px 8px; border-radius:6px;">UNPAID</span>`
                            : `<span style="background:#16a34a; color:#fff; font-size:10px; font-weight:800; padding:3px 8px; border-radius:6px;">PAID</span>`
                        }
                    </div>
                    <div style="font-size:12px; font-weight:700; color:#64748b; margin-top:3px;">
                        ${sortedOrders.length} ${sortedOrders.length === 1 ? 'Order' : 'Orders'}${custName ? ` • 👤 ${custName}` : ''} • Total: <strong style="color:#FF6B00;">₹${runningTotal}</strong>
                    </div>
                </div>

                <div style="display:flex; align-items:center; gap:6px;">
                    <button type="button" onclick="${printAction}" title="Print Bill" style="width:34px; height:34px; border-radius:10px; border:1px solid #e2e8f0; background:#f8fafc; color:#0f172a; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;">
                        <i class="ph-bold ph-printer" style="font-size:16px;"></i>
                    </button>
                    <button type="button" onclick="${waAction}" title="Send on WhatsApp" style="width:34px; height:34px; border-radius:10px; border:1px solid #bbf7d0; background:#f0fdf4; color:#16a34a; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;">
                        <i class="ph-fill ph-whatsapp-logo" style="font-size:17px;"></i>
                    </button>
                    <button type="button" onclick="document.getElementById('qrioTableDetailModal').remove()" style="width:34px; height:34px; border-radius:10px; border:1px solid #e2e8f0; background:#ffffff; color:#64748b; font-weight:800; cursor:pointer;">✕</button>
                </div>
            </div>

            <div style="overflow-y:auto; flex:1; padding-right:2px;">
                ${orderBlocksHtml}
            </div>

            <div style="display:flex; gap:8px; margin-top:12px; padding-top:12px; border-top:1px solid #f1f5f9;">
                ${newCount > 0 ? `
                    <button type="button" onclick="${type === 'takeaway' ? `updateSingleRoundStatus('${sortedOrders[0].docId}', 'Accepted')` : `acceptAllNewRoundsForTable('${tableKey}')`}" style="flex:1; height:42px; border-radius:12px; border:none; background:#16a34a; color:#ffffff; font-family:'Poppins',sans-serif; font-size:13px; font-weight:800; cursor:pointer;">
                        ✓ Accept ${newCount > 1 ? `All (${newCount} New)` : 'New Order'}
                    </button>
                ` : ''}
                ${unpaidTotal > 0 ? `
                    <button type="button" onclick="${settleAction}" style="flex:1; height:42px; border-radius:12px; border:none; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; font-family:'Poppins',sans-serif; font-size:13px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                        <i class="ph-bold ph-receipt"></i> Settle ₹${unpaidTotal}
                    </button>
                ` : ''}
            </div>
        </div>
    `;
};

function getLiveOrdersActiveTabKey() {
    const pills = Array.from(document.querySelectorAll('button, .filter-tab, .tab-pill')).filter(b =>
        /new incoming|active in kitchen|unpaid bills|waiter calls/i.test(b.innerText || '')
    );
    const current = pills.find(b => {
        const bg = (b.style.background || b.style.backgroundColor || '').toLowerCase();
        const cls = (b.className || '').toLowerCase();
        return cls.includes('active') || bg.includes('255, 107, 0') || bg.includes('#ff6b00');
    });
    const txt = (current?.innerText || '').toLowerCase();
    if (txt.includes('waiter')) return 'waiter';
    if (txt.includes('kitchen')) return 'kitchen';
    if (txt.includes('unpaid')) return 'unpaid';
    return 'new';
}

function getLiveOrdersGridContainer() {
    const byId = document.getElementById('orders-grid')
        || document.getElementById('live-orders-grid')
        || document.getElementById('live-orders-container');
    if (byId && byId.offsetParent !== null) return byId;

    const sampleCard = Array.from(document.querySelectorAll('div, article')).find(el => {
        if (el.offsetParent === null) return false;
        const txt = el.innerText || '';
        return /Order\s*#[A-Z0-9]{3,}/i.test(txt) && el.children.length >= 2 && el.offsetWidth < 520;
    });
    if (sampleCard && sampleCard.parentElement) return sampleCard.parentElement;

    const headingEl = Array.from(document.querySelectorAll('h1, h2, h3, h4, div')).find(el =>
        el.offsetParent !== null && /^New Incoming Orders$/i.test((el.innerText || '').trim())
    );
    const sectionWrap = headingEl?.parentElement?.parentElement;
    if (sectionWrap) {
        const candidateGrid = Array.from(sectionWrap.querySelectorAll('div')).find(d =>
            d !== headingEl.parentElement && getComputedStyle(d).display.includes('grid')
        );
        if (candidateGrid) return candidateGrid;
    }
    return null;
}

window.renderMasterTableLiveOrders = () => {
    const tabKey = getLiveOrdersActiveTabKey();
    if (tabKey === 'waiter') return;

    const grid = getLiveOrdersGridContainer();
    if (!grid || grid.offsetParent === null) return;

    grid.style.alignItems = 'start';

    const searchInput = document.querySelector('input[placeholder*="Filter Table"], input[placeholder*="Search Table"]');
    const q = (searchInput?.value || '').trim().toLowerCase();

    const activeDineIn = (window.allOrdersMaster || []).filter(o => {
        if (!o) return false;
        const st = (o.status || '').toLowerCase();
        if (st === 'cancelled') return false;
        if ((o.orderType || '').toLowerCase() === 'takeaway') return false;
        const isClosed = (st === 'served' || st === 'completed') && o.isPaid === true;
        return !isClosed;
    });

    const stateFingerprint = `${tabKey}|${q}|` + activeDineIn.map(o =>
        `${o.docId}:${o.status}:${o.isPaid}:${o.totalAmount}:${(o.items || []).length}:${(o.cancelledItems || []).length}`
    ).join(',');

    const hasNativeDineInCards = Array.from(grid.children).some(el =>
        !el.classList.contains('qrio-master-table-card') && !/takeaway/i.test(el.innerText || '')
    );
    if (window._lastMasterLiveOrdersHash === stateFingerprint && !hasNativeDineInCards) {
        return;
    }
    window._lastMasterLiveOrdersHash = stateFingerprint;

    Array.from(grid.children).forEach(el => {
        if (el.classList.contains('qrio-master-table-card') || el.classList.contains('qrio-master-empty')) {
            el.remove();
            return;
        }
        const txt = (el.innerText || '');
        if (!/takeaway/i.test(txt)) {
            el.remove();
        } else if (!el.dataset.takeawayClickBound) {
            el.dataset.takeawayClickBound = 'true';
            el.style.cursor = 'pointer';
            el.addEventListener('click', (e) => {
                if (e.target && typeof e.target.closest === 'function' && e.target.closest('button')) return;
                const idMatch = (el.innerText || '').match(/#([A-Z0-9]{4})/i);
                if (idMatch) {
                    const found = (window.allOrdersMaster || []).find(o =>
                        (o.orderType || '').toLowerCase() === 'takeaway' &&
                        (o.docId || '').slice(-4).toUpperCase() === idMatch[1].toUpperCase()
                    );
                    if (found) window.openSingleOrderDetailModal(found.docId);
                }
            });
        }
    });

    const tableGroups = {};
    activeDineIn.forEach(o => {
        const tKey = normalizeAdminTableKey(o.tableNumber);
        if (!tKey) return;
        if (!tableGroups[tKey]) {
            tableGroups[tKey] = {
                tableKey: tKey,
                orders: [],
                runningTotal: 0,
                unpaidTotal: 0,
                newCount: 0,
                acceptedCount: 0,
                preparingCount: 0,
                readyCount: 0,
                latestMs: 0,
                latestNewMs: 0,
                customerName: '',
                hasVeg: false,
                hasNonVeg: false
            };
        }
        const g = tableGroups[tKey];
        g.orders.push(o);
        const amt = Number(o.totalAmount) || 0;
        g.runningTotal += amt;
        if (o.isPaid !== true) g.unpaidTotal += amt;

        const st = (o.status || '').toLowerCase();
        const ms = parseOrderDateSafe(o.timestamp)?.getTime() || 0;
        if (ms > g.latestMs) g.latestMs = ms;

        if (st === 'new') {
            g.newCount += 1;
            if (ms > g.latestNewMs) g.latestNewMs = ms;
        } else if (st === 'accepted') {
            g.acceptedCount += 1;
        } else if (st === 'preparing') {
            g.preparingCount += 1;
        } else if (st === 'ready') {
            g.readyCount += 1;
        }

        const cName = String(o.customerName || '').trim();
        if (cName && !/^(n\/?a|null|undefined|-)$/i.test(cName)) g.customerName = cName;
        (o.items || []).forEach(it => {
            const ft = (it.foodType || '').toLowerCase();
            if (ft.includes('non')) g.hasNonVeg = true;
            else g.hasVeg = true;
        });
    });

    let masterList = Object.values(tableGroups).filter(g => {
        const kitchenTotal = g.acceptedCount + g.preparingCount + g.readyCount;
        if (tabKey === 'new' && g.newCount === 0) return false;
        if (tabKey === 'kitchen' && kitchenTotal === 0) return false;
        if (tabKey === 'unpaid' && g.unpaidTotal <= 0) return false;

        if (q) {
            const matchTbl = `t-${g.tableKey}`.includes(q) || `table ${g.tableKey}`.includes(q) || g.tableKey.includes(q);
            const matchCust = (g.customerName || '').toLowerCase().includes(q);
            const matchId = g.orders.some(o => (o.docId || '').slice(-4).toLowerCase().includes(q));
            if (!matchTbl && !matchCust && !matchId) return false;
        }
        return true;
    });

    masterList.sort((a, b) => {
        if (tabKey === 'new') return b.latestNewMs - a.latestNewMs;
        return b.latestMs - a.latestMs;
    });

    const frag = document.createDocumentFragment();
    masterList.forEach(g => {
        const roundsSorted = [...g.orders].sort((a, b) => {
            const aNew = (a.status || '').toLowerCase() === 'new' ? 1 : 0;
            const bNew = (b.status || '').toLowerCase() === 'new' ? 1 : 0;
            if (bNew !== aNew) return bNew - aNew;
            const tA = parseOrderDateSafe(a.timestamp)?.getTime() || 0;
            const tB = parseOrderDateSafe(b.timestamp)?.getTime() || 0;
            return tB - tA;
        });

        const isMultiOrder = roundsSorted.length > 1;
        const topOrd = roundsSorted[0];
        const latestTime = window.formatSmartOrderTime
            ? window.formatSmartOrderTime(topOrd.timestamp, false)
            : formatShortDateTime(parseOrderDateSafe(topOrd.timestamp));

        const dietBadge = (g.hasVeg && g.hasNonVeg)
            ? `<span style="background:#f3e8ff; color:#7e22ce; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">MIXED</span>`
            : (g.hasNonVeg
                ? `<span style="background:#fee2e2; color:#dc2626; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">NON-VEG</span>`
                : `<span style="background:#dcfce7; color:#15803d; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">PURE VEG</span>`);

        let topPillHtml = `<span style="background:#FF6B00; color:#fff; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">🔔 ${g.newCount > 1 ? `${g.newCount} NEW ORDERS` : 'NEW ORDER'}</span>`;
        if (g.newCount === 0) {
            if (g.readyCount > 0) topPillHtml = `<span style="background:#16a34a; color:#fff; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">✅ READY TO SERVE</span>`;
            else if (g.acceptedCount + g.preparingCount > 0) topPillHtml = `<span style="background:#2563eb; color:#fff; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">🍳 IN KITCHEN</span>`;
            else topPillHtml = `<span style="background:#64748b; color:#fff; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">🍽️ SERVED</span>`;
        }

        const allItemsFlat = [];
        roundsSorted.forEach(ord => {
            const isOrdNew = (ord.status || '').toLowerCase() === 'new';
            (ord.items || []).forEach(it => {
                allItemsFlat.push({ ...it, isNewOrderItem: isOrdNew });
            });
        });

        const totalQty = allItemsFlat.reduce((s, it) => s + (Number(it.qty) || 1), 0);
        const previewSlice = allItemsFlat.slice(0, 3);
        const hiddenItemsCount = Math.max(0, allItemsFlat.length - 3);
        const showReadMore = isMultiOrder || hiddenItemsCount > 0;

        const previewRowsHtml = previewSlice.map(it => `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:3px 0; font-size:12px; color:#1e293b;">
                <span style="font-weight:700; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; display:inline-flex; align-items:center; gap:5px;">
                    <b>${it.qty} ×</b> ${it.name}${it.variant ? ` (${it.variant})` : ''}
                    ${isMultiOrder && it.isNewOrderItem ? `<span style="background:#fff7ed; color:#FF6B00; border:1px solid #fed7aa; font-size:9px; font-weight:800; padding:0 5px; border-radius:4px;">NEW</span>` : ''}
                </span>
                <strong style="font-size:12px; color:#0f172a; flex-shrink:0;">₹${(Number(it.price) || 0) * (Number(it.qty) || 1)}</strong>
            </div>
        `).join('');

        const readMoreBadgeHtml = showReadMore
            ? `<div style="margin-top:6px; padding-top:6px; border-top:1px dashed #e2e8f0; display:flex; justify-content:space-between; align-items:center; font-size:11px; font-weight:800; color:#FF6B00;">
                   <span>${hiddenItemsCount > 0 ? `+${hiddenItemsCount} more item${hiddenItemsCount > 1 ? 's' : ''}` : `${roundsSorted.length} orders combined`}</span>
                   <span style="background:#fff7ed; border:1px solid #fed7aa; padding:2px 8px; border-radius:999px;">Read More ›</span>
               </div>`
            : '';

        let bottomActionHtml = '';
        if (tabKey === 'unpaid' && g.unpaidTotal > 0) {
            bottomActionHtml = `
                <button type="button" onclick="openTableCombinedSettleModal('${g.tableKey}')" style="width:100%; height:38px; margin-top:12px; border-radius:11px; border:none; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                    <i class="ph-bold ph-receipt"></i> Settle Bill (₹${g.unpaidTotal})
                </button>`;
        } else if (g.newCount > 0) {
            const acceptLabel = isMultiOrder && g.newCount > 1
                ? `✓ Accept All (${g.newCount} New)`
                : `✓ Accept Order`;
            const rejectBtn = !isMultiOrder
                ? `<button type="button" onclick="updateSingleRoundStatus('${topOrd.docId}', 'Cancelled')" style="width:38px; height:38px; border-radius:11px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; font-weight:800; cursor:pointer; flex-shrink:0;" title="Reject Order">✕</button>`
                : '';
            bottomActionHtml = `
                <div style="display:flex; gap:8px; margin-top:12px;">
                    ${rejectBtn}
                    <button type="button" onclick="acceptAllNewRoundsForTable('${g.tableKey}')" style="flex:1; height:38px; border-radius:11px; border:none; background:#16a34a; color:#ffffff; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                        ${acceptLabel}
                    </button>
                </div>`;
        } else if (g.acceptedCount > 0) {
            bottomActionHtml = `
                <button type="button" onclick="advanceKitchenRoundsForTable('${g.tableKey}', ['accepted'], 'Preparing')" style="width:100%; height:38px; margin-top:12px; border-radius:11px; border:none; background:#2563eb; color:#ffffff; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer;">
                    🍳 Start Cooking
                </button>`;
        } else if (g.preparingCount > 0) {
            bottomActionHtml = `
                <button type="button" onclick="advanceKitchenRoundsForTable('${g.tableKey}', ['preparing'], 'Ready')" style="width:100%; height:38px; margin-top:12px; border-radius:11px; border:none; background:#16a34a; color:#ffffff; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer;">
                    ✅ Mark Ready
                </button>`;
        } else if (g.readyCount > 0) {
            bottomActionHtml = `
                <button type="button" onclick="advanceKitchenRoundsForTable('${g.tableKey}', ['ready'], 'Served')" style="width:100%; height:38px; margin-top:12px; border-radius:11px; border:none; background:#0f172a; color:#ffffff; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer;">
                    🍽️ Mark Served
                </button>`;
        } else if (g.unpaidTotal > 0) {
            bottomActionHtml = `
                <button type="button" onclick="openTableCombinedSettleModal('${g.tableKey}')" style="width:100%; height:38px; margin-top:12px; border-radius:11px; border:none; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                    <i class="ph-bold ph-receipt"></i> Settle Bill (₹${g.unpaidTotal})
                </button>`;
        }

        const subOrderLine = isMultiOrder
            ? `${roundsSorted.length} Orders${g.customerName ? ` • 👤 ${g.customerName}` : ''}`
            : `Order #${(topOrd.docId || '').slice(-4).toUpperCase()}${g.customerName ? ` • 👤 ${g.customerName}` : ''}`;

        const card = document.createElement('div');
        card.className = 'qrio-master-table-card';
        card.style.cssText = `background:#ffffff; border:${g.newCount > 0 ? '1.5px solid #fdba74' : '1.5px solid #e2e8f0'}; border-radius:20px; padding:15px; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 4px 14px rgba(15,23,42,0.04); font-family:'Poppins',sans-serif; box-sizing:border-box; cursor:pointer; transition:transform 0.16s ease, box-shadow 0.16s ease;`;

        card.onclick = (e) => {
            if (e.target && typeof e.target.closest === 'function' && e.target.closest('button')) return;
            window.openTableDetailCardModal(g.tableKey);
        };

        card.innerHTML = `
            <div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px;">
                    ${topPillHtml}
                    <span style="font-size:11px; font-weight:700; color:#64748b;">🕒 ${latestTime}</span>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <h3 style="margin:0; font-size:21px; font-weight:900; color:#0f172a; letter-spacing:-0.3px;">T-${g.tableKey.padStart(2, '0')}</h3>
                    ${dietBadge}
                </div>

                <div style="font-size:11.5px; font-weight:700; color:#64748b; margin-top:2px; margin-bottom:8px;">
                    ${subOrderLine}
                </div>

                <div style="margin-bottom:10px;">
                    ${g.unpaidTotal > 0
                        ? `<span style="background:#ef4444; color:#fff; font-size:10px; font-weight:800; padding:3px 9px; border-radius:6px;">💳 UNPAID</span>`
                        : `<span style="background:#16a34a; color:#fff; font-size:10px; font-weight:800; padding:3px 9px; border-radius:6px;">✅ PAID</span>`
                    }
                </div>

                <div style="background:#f8fafc; border:1px solid #f1f5f9; border-radius:14px; padding:10px 12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:6px; margin-bottom:6px; border-bottom:1px solid #e2e8f0;">
                        <span style="font-size:11.5px; font-weight:800; color:#334155;">🛍️ Items (${totalQty})</span>
                        <strong style="font-size:15px; font-weight:900; color:#FF6B00;">₹${g.runningTotal}</strong>
                    </div>
                    ${previewRowsHtml}
                    ${readMoreBadgeHtml}
                </div>
            </div>

            ${bottomActionHtml}
        `;
        frag.appendChild(card);
    });

    grid.prepend(frag);
};

// =======================================================
// 🧾 TABLE-WISE COMBINED BILL & CASH/UPI SPLIT SETTLEMENT
// =======================================================
window.getUnpaidOrdersGroupedByTable = () => {
    const map = {};
    (window.allOrdersMaster || []).forEach(o => {
        if (!o || o.isPaid === true) return;
        const st = (o.status || '').toLowerCase();
        if (st === 'cancelled') return;
        if ((o.orderType || '').toLowerCase() === 'takeaway') return;

        const tKey = normalizeAdminTableKey(o.tableNumber);
        if (!tKey) return;

        if (!map[tKey]) {
            map[tKey] = {
                tableKey: tKey,
                orders: [],
                totalDue: 0,
                subTotal: 0,
                discountTotal: 0,
                gstTotal: 0,
                hasUpiPendingAlert: false
            };
        }
        map[tKey].orders.push(o);
        map[tKey].totalDue += Number(o.totalAmount) || 0;
        map[tKey].subTotal += Number(o.subTotal) || Number(o.totalAmount) || 0;
        map[tKey].discountTotal += Number(o.discountAmount) || 0;
        map[tKey].gstTotal += Number(o.gstAmount) || 0;
        if (o.paymentPending === true) map[tKey].hasUpiPendingAlert = true;
    });

    Object.values(map).forEach(group => {
        group.orders.sort((a, b) => {
            const tA = parseOrderDateSafe(a.timestamp)?.getTime() || 0;
            const tB = parseOrderDateSafe(b.timestamp)?.getTime() || 0;
            return tA - tB;
        });
    });

    return map;
};

window.activeTableSettleState = {
    tableKey: '',
    mode: 'cash',
    cashAmt: 0,
    upiAmt: 0
};

window.openTableCombinedSettleModal = (rawTableKey) => {
    const tKey = normalizeAdminTableKey(rawTableKey);
    const grouped = window.getUnpaidOrdersGroupedByTable();
    const tblData = grouped[tKey];

    if (!tblData || tblData.orders.length === 0) {
        alert(`Table #${tKey || rawTableKey} par abhi koi unpaid bill pending nahi hai.`);
        return;
    }

    window.activeTableSettleState = {
        tableKey: tKey,
        mode: tblData.hasUpiPendingAlert ? 'upi' : 'cash',
        cashAmt: Math.floor(tblData.totalDue / 2),
        upiAmt: tblData.totalDue - Math.floor(tblData.totalDue / 2)
    };

    const existing = document.getElementById('qrioTableSettleModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'qrioTableSettleModal';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.58); backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); z-index:999998; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box; font-family:"Poppins",sans-serif;';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    document.body.appendChild(modal);
    window.renderTableSettleModalContent();
};

window.setTableSettleMode = (mode) => {
    window.activeTableSettleState.mode = mode;
    window.renderTableSettleModalContent();
};

window.onTableSplitInputChange = (changedField, rawVal) => {
    const tKey = window.activeTableSettleState.tableKey;
    const tblData = window.getUnpaidOrdersGroupedByTable()[tKey];
    if (!tblData) return;

    const total = tblData.totalDue;
    let val = Math.max(0, Math.min(total, Math.round(Number(rawVal) || 0)));

    if (changedField === 'cash') {
        window.activeTableSettleState.cashAmt = val;
        window.activeTableSettleState.upiAmt = Math.max(0, total - val);
        const upiInp = document.getElementById('qrioSplitUpiInput');
        if (upiInp) upiInp.value = window.activeTableSettleState.upiAmt;
    } else {
        window.activeTableSettleState.upiAmt = val;
        window.activeTableSettleState.cashAmt = Math.max(0, total - val);
        const cashInp = document.getElementById('qrioSplitCashInput');
        if (cashInp) cashInp.value = window.activeTableSettleState.cashAmt;
    }

    const summaryEl = document.getElementById('qrioSplitLiveCheck');
    if (summaryEl) {
        summaryEl.innerHTML = `Cash: <strong>₹${window.activeTableSettleState.cashAmt}</strong> + UPI: <strong>₹${window.activeTableSettleState.upiAmt}</strong> = <strong>₹${total}</strong>`;
    }
};

window.renderTableSettleModalContent = () => {
    const modal = document.getElementById('qrioTableSettleModal');
    if (!modal) return;

    const { tableKey, mode, cashAmt, upiAmt } = window.activeTableSettleState;
    const tblData = window.getUnpaidOrdersGroupedByTable()[tableKey];
    if (!tblData) {
        modal.remove();
        return;
    }

    const ordersHtml = tblData.orders.map((ord, idx) => {
        const shortId = (ord.docId || '').slice(-4).toUpperCase();
        const timeStr = formatShortDateTime(parseOrderDateSafe(ord.timestamp));
        const pendingBadge = ord.paymentPending === true
            ? `<span style="background:#fef3c7; color:#b45309; font-size:10px; font-weight:800; padding:2px 7px; border-radius:6px;">UPI Verification Sent</span>`
            : '';
        const itemsLines = (ord.items || []).map((it, itemIdx) =>
            `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:12px; color:#334155; padding:5px 0;">
                <span><b>${it.qty}×</b> ${it.name} ${it.variant || ''}</span>
                <div style="display:flex; align-items:center; gap:7px;">
                    <span style="font-weight:700;">₹${(Number(it.price) || 0) * (Number(it.qty) || 1)}</span>
                    <button type="button" onclick="openCancelSingleItemModal('${ord.docId}', ${itemIdx})" title="Cancel dish from bill" style="background:#ffffff; color:#dc2626; border:1px solid #e2e8f0; border-radius:8px; padding:3px 9px; font-family:'Poppins',sans-serif; font-size:10.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:3px; box-shadow:0 1px 3px rgba(15,23,42,0.06);">✕ Cancel</button>
                </div>
            </div>`
        ).join('');

        return `
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; padding:11px 13px; margin-bottom:9px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; border-bottom:1px dashed #cbd5e1; padding-bottom:6px; margin-bottom:6px;">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span style="background:#0f172a; color:#fff; font-size:10px; font-weight:800; padding:2px 7px; border-radius:6px;">${tblData.orders.length > 1 ? `Round ${idx + 1} • ` : ''}#${shortId}</span>
                        <span style="font-size:11px; color:#64748b; font-weight:600;">${timeStr}</span>
                        ${pendingBadge}
                    </div>
                    <strong style="font-size:13px; color:#0f172a;">₹${ord.totalAmount}</strong>
                </div>
                ${itemsLines}
            </div>`;
    }).join('');

    const tabBtn = (id, icon, label) => {
        const active = mode === id;
        return `<button type="button" onclick="setTableSettleMode('${id}')" style="flex:1; padding:10px 8px; border-radius:12px; border:${active ? '1.5px solid #FF6B00' : '1px solid #e2e8f0'}; background:${active ? '#fff7ed' : '#ffffff'}; color:${active ? '#FF6B00' : '#475569'}; font-family:'Poppins',sans-serif; font-size:12px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:5px;">
            <i class="ph-fill ${icon}" style="font-size:15px;"></i> ${label}
        </button>`;
    };

    let paymentBodyHtml = '';
    if (mode === 'cash') {
        paymentBodyHtml = `
            <button type="button" id="btnConfirmTableSettle" onclick="confirmSettleCombinedTable()" style="width:100%; background:linear-gradient(135deg, #16a34a, #15803d); color:#ffffff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 8px 20px rgba(22,163,74,0.28);">
                <i class="ph-bold ph-money" style="font-size:19px;"></i> Settle Full ₹${tblData.totalDue} via Cash
            </button>`;
    } else if (mode === 'upi') {
        paymentBodyHtml = `
            <button type="button" id="btnConfirmTableSettle" onclick="confirmSettleCombinedTable()" style="width:100%; background:linear-gradient(135deg, #2563eb, #1d4ed8); color:#ffffff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 8px 20px rgba(37,99,235,0.28);">
                <i class="ph-bold ph-qr-code" style="font-size:19px;"></i> Settle Full ₹${tblData.totalDue} via UPI
            </button>`;
    } else {
        paymentBodyHtml = `
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; padding:12px; margin-bottom:10px;">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:8px;">
                    <div>
                        <label style="display:block; font-size:11px; font-weight:800; color:#15803d; margin-bottom:4px;">💵 Cash Received (₹)</label>
                        <input type="number" id="qrioSplitCashInput" value="${cashAmt}" min="0" max="${tblData.totalDue}" oninput="onTableSplitInputChange('cash', this.value)" style="width:100%; box-sizing:border-box; padding:10px; border-radius:10px; border:1.5px solid #bbf7d0; background:#ffffff; font-family:'Poppins',sans-serif; font-size:15px; font-weight:800; color:#0f172a; outline:none;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11px; font-weight:800; color:#1d4ed8; margin-bottom:4px;">📲 UPI Received (₹)</label>
                        <input type="number" id="qrioSplitUpiInput" value="${upiAmt}" min="0" max="${tblData.totalDue}" oninput="onTableSplitInputChange('upi', this.value)" style="width:100%; box-sizing:border-box; padding:10px; border-radius:10px; border:1.5px solid #bfdbfe; background:#ffffff; font-family:'Poppins',sans-serif; font-size:15px; font-weight:800; color:#0f172a; outline:none;">
                    </div>
                </div>
                <div id="qrioSplitLiveCheck" style="text-align:center; font-size:11.5px; color:#475569; font-weight:600;">
                    Cash: <strong>₹${cashAmt}</strong> + UPI: <strong>₹${upiAmt}</strong> = <strong>₹${tblData.totalDue}</strong>
                </div>
            </div>
            <button type="button" id="btnConfirmTableSettle" onclick="confirmSettleCombinedTable()" style="width:100%; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 8px 20px rgba(255,107,0,0.28);">
                <i class="ph-bold ph-arrows-split" style="font-size:19px;"></i> Confirm Split Settlement (₹${tblData.totalDue})
            </button>`;
    }

    modal.innerHTML = `
        <div style="background:#ffffff; width:100%; max-width:440px; max-height:90dvh; border-radius:24px; padding:20px; box-sizing:border-box; display:flex; flex-direction:column; box-shadow:0 24px 60px rgba(15,23,42,0.28);">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; padding-bottom:12px; margin-bottom:12px;">
                <div>
                    <span style="background:#fff7ed; color:#FF6B00; font-size:10.5px; font-weight:800; padding:3px 9px; border-radius:20px;">${tblData.orders.length > 1 ? 'COMBINED TABLE BILL' : 'TABLE BILL'}</span>
                    <h3 style="margin:5px 0 0 0; font-size:18px; font-weight:800; color:#0f172a;">Table #${tableKey} • ${tblData.orders.length} ${tblData.orders.length === 1 ? 'Order' : 'Orders'}</h3>
                </div>
                <div style="display:flex; align-items:center; gap:7px;">
                    <button type="button" onclick="printCombinedTableBill('${tableKey}')" title="Print Bill" style="background:#f8fafc; color:#0f172a; border:1px solid #e2e8f0; padding:8px 11px; border-radius:10px; font-family:'Poppins',sans-serif; font-size:11.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
                        <i class="ph-bold ph-printer" style="font-size:15px;"></i> Bill
                    </button>
                    <button type="button" onclick="document.getElementById('qrioTableSettleModal').remove()" style="width:34px; height:34px; border-radius:10px; border:1px solid #e2e8f0; background:#ffffff; color:#64748b; font-size:16px; font-weight:800; cursor:pointer;">✕</button>
                </div>
            </div>

            <div style="overflow-y:auto; flex:1; padding-right:2px; margin-bottom:12px;">
                ${ordersHtml}
            </div>

            <div style="background:#fff7ed; border:1px solid #fed7aa; border-radius:14px; padding:11px 14px; margin-bottom:12px;">
                ${tblData.discountTotal > 0 ? `<div style="display:flex; justify-content:space-between; font-size:11.5px; color:#15803d; font-weight:700; margin-bottom:3px;"><span>Discount Applied</span><span>− ₹${tblData.discountTotal}</span></div>` : ''}
                ${tblData.gstTotal > 0 ? `<div style="display:flex; justify-content:space-between; font-size:11.5px; color:#7c2d12; font-weight:600; margin-bottom:4px;"><span>Included GST</span><span>₹${tblData.gstTotal}</span></div>` : ''}
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-size:13px; font-weight:800; color:#1e293b;">Grand Payable Total</span>
                    <strong style="font-size:22px; font-weight:900; color:#FF6B00;">₹${tblData.totalDue}</strong>
                </div>
            </div>

            <div style="display:flex; gap:7px; margin-bottom:11px;">
                ${tabBtn('cash', 'ph-money', 'Full Cash')}
                ${tabBtn('upi', 'ph-qr-code', 'Full UPI')}
                ${tabBtn('split', 'ph-arrows-split', 'Split Cash+UPI')}
            </div>

            ${paymentBodyHtml}
        </div>
    `;
};

// =======================================================
// 🔔 1. STRICT NEW-ORDER-ONLY BELL & MUSIC ENGINE
// =======================================================
(function initStrictNewOrderBell() {
    if (window._qrioStrictBellReady) return;
    window._qrioStrictBellReady = true;

    const seenOrderIds = new Set();
    let initialSnapshotDone = false;
    let audioCtx = null;

    function getBellAudioEl() {
        return document.getElementById('bellSound')
            || document.getElementById('orderSound')
            || document.getElementById('notifSound')
            || document.querySelector('audio');
    }

    function playChimeTone() {
        const audioEl = getBellAudioEl();
        if (audioEl && audioEl.src) {
            try {
                audioEl.currentTime = 0;
                const p = audioEl.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
                return;
            } catch (e) {}
        }
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            if (!audioCtx) audioCtx = new Ctx();
            if (audioCtx.state === 'suspended') audioCtx.resume();

            const now = audioCtx.currentTime;
            [880, 1174.66, 1318.51].forEach((freq, idx) => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + idx * 0.14);
                gain.gain.setValueAtTime(0.001, now + idx * 0.14);
                gain.gain.exponentialRampToValueAtTime(0.32, now + idx * 0.14 + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.55);
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(now + idx * 0.14);
                osc.stop(now + idx * 0.14 + 0.58);
            });
        } catch (e) {}
    }

    function unlockAudioContext() {
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) {
                if (!audioCtx) audioCtx = new Ctx();
                if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
            }
        } catch (e) {}
    }

    ['click', 'touchstart', 'keydown'].forEach(ev => {
        document.addEventListener(ev, unlockAudioContext, { passive: true });
    });

    document.addEventListener('click', (e) => {
        const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('button') : null;
        if (btn && /test\s*bell/i.test(btn.innerText || '')) {
            unlockAudioContext();
            playChimeTone();
        }
    });

    setInterval(() => {
        const list = Array.isArray(window.allOrdersMaster) ? window.allOrdersMaster : [];
        if (!initialSnapshotDone) {
            if (list.length === 0) return;
            list.forEach(o => { if (o && o.docId) seenOrderIds.add(o.docId); });
            initialSnapshotDone = true;
            return;
        }

        let hasBrandNewOrder = false;
        list.forEach(o => {
            if (o && o.docId && !seenOrderIds.has(o.docId)) {
                seenOrderIds.add(o.docId);
                if ((o.status || '').toLowerCase() === 'new') {
                    hasBrandNewOrder = true;
                }
            }
        });

        if (hasBrandNewOrder) {
            playChimeTone();
            if (typeof window.showToast === 'function') {
                window.showToast('🔔 New Order Received!');
            }
        }
    }, 1000);
})();

// =======================================================
// 💰 2. NATIVE DAILY CASHBOOK & PAYMENT HISTORY (ALL-IN-ONE)
// =======================================================
window.cashbookState = {
    datePreset: 'today',
    customDate: '',
    modeFilter: 'paid',
    searchQuery: ''
};

function normalizeAdminTableKey(val) {
    const cleaned = String(val || '').trim().replace(/^(?:table|tbl|t)\s*#?-?\s*/i, '').trim();
    if (!cleaned || cleaned.toLowerCase() === 'n/a') return '';
    if (/^\d+$/.test(cleaned)) return String(parseInt(cleaned, 10));
    return cleaned.toLowerCase();
}

function parseOrderDateSafe(ts) {
    if (!ts) return null;
    if (window.parseAnyTimestamp) {
        const parsed = window.parseAnyTimestamp(ts);
        if (parsed instanceof Date && !isNaN(parsed.getTime())) return parsed;
    }
    if (typeof ts.toDate === 'function') return ts.toDate();
    if (typeof ts === 'object' && typeof ts.seconds === 'number') return new Date(ts.seconds * 1000);
    const d = new Date(ts);
    return isNaN(d.getTime()) ? null : d;
}

function formatShortDateTime(dateObj) {
    if (!dateObj) return '';
    const datePart = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const timePart = dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `${datePart}, ${timePart}`;
}

function isDifferentCalendarDay(d1, d2) {
    if (!d1 || !d2) return false;
    return d1.getFullYear() !== d2.getFullYear() ||
           d1.getMonth() !== d2.getMonth() ||
           d1.getDate() !== d2.getDate();
}

function getOrderPaymentSplit(o) {
    const amt = Number(o.totalAmount) || 0;
    const pm = (o.paymentMethod || 'Cash').toLowerCase();
    const isSplit = pm.includes('split') && (Number(o.cashPaidAmount) > 0 || Number(o.upiPaidAmount) > 0);
    if (isSplit) {
        return {
            mode: 'split',
            cashAmt: Number(o.cashPaidAmount) || 0,
            upiAmt: Number(o.upiPaidAmount) || 0
        };
    }
    const isUpi = pm.includes('upi') || pm.includes('online') || pm.includes('card');
    return {
        mode: isUpi ? 'upi' : 'cash',
        cashAmt: isUpi ? 0 : amt,
        upiAmt: isUpi ? amt : 0
    };
}

function getCashbookDateRange() {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 86400000 - 1;
    const preset = window.cashbookState.datePreset;

    if (preset === 'today') return { startMs: startOfToday, endMs: endOfToday, label: 'Today' };
    if (preset === 'yesterday') return { startMs: startOfToday - 86400000, endMs: startOfToday - 1, label: 'Yesterday' };
    if (preset === 'week') return { startMs: startOfToday - (6 * 86400000), endMs: endOfToday, label: 'Last 7 Days' };
    if (preset === 'month') {
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        return { startMs: startOfMonth, endMs: endOfToday, label: 'This Month' };
    }
    if (preset === 'custom' && window.cashbookState.customDate) {
        const [y, m, d] = window.cashbookState.customDate.split('-').map(Number);
        if (y && m && d) {
            const cStart = new Date(y, m - 1, d).getTime();
            return { startMs: cStart, endMs: cStart + 86400000 - 1, label: window.cashbookState.customDate };
        }
    }
    return { startMs: 0, endMs: Infinity, label: 'All Time' };
}

function getFilteredCashbookData() {
    const { startMs, endMs } = getCashbookDateRange();
    const q = (window.cashbookState.searchQuery || '').trim().toLowerCase();
    const mode = window.cashbookState.modeFilter;

    let paidTotal = 0, paidCount = 0;
    let upiTotal = 0, upiCount = 0;
    let cashTotal = 0, cashCount = 0;
    let gstTotal = 0;
    let unpaidTotal = 0, unpaidCount = 0;
    let allTimeUnpaidTotal = 0, allTimeUnpaidCount = 0;

    const validOrders = (window.allOrdersMaster || []).filter(o => {
        if (!o) return false;
        return (o.status || '').toLowerCase() !== 'cancelled';
    });

    validOrders.forEach(o => {
        const amt = Number(o.totalAmount) || 0;
        const gst = Number(o.gstAmount) || 0;
        const createdDate = parseOrderDateSafe(o.timestamp);
        const createdMs = createdDate ? createdDate.getTime() : 0;

        if (o.isPaid === true) {
            const settledDate = parseOrderDateSafe(o.paidAt || o.settledAt || o.timestamp);
            const settledMs = settledDate ? settledDate.getTime() : createdMs;

            if (settledMs >= startMs && settledMs <= endMs) {
                const splitInfo = getOrderPaymentSplit(o);
                paidTotal += amt;
                paidCount += 1;
                gstTotal += gst;
                if (splitInfo.upiAmt > 0) {
                    upiTotal += splitInfo.upiAmt;
                    upiCount += 1;
                }
                if (splitInfo.cashAmt > 0) {
                    cashTotal += splitInfo.cashAmt;
                    cashCount += 1;
                }
            }
        } else {
            allTimeUnpaidTotal += amt;
            allTimeUnpaidCount += 1;
            if (createdMs >= startMs && createdMs <= endMs) {
                unpaidTotal += amt;
                unpaidCount += 1;
            }
        }
    });

    const rows = validOrders.filter(o => {
        const isPaid = o.isPaid === true;
        const splitInfo = getOrderPaymentSplit(o);
        const createdDate = parseOrderDateSafe(o.timestamp);
        const createdMs = createdDate ? createdDate.getTime() : 0;
        const settledDate = parseOrderDateSafe(o.paidAt || o.settledAt || o.timestamp);
        const settledMs = settledDate ? settledDate.getTime() : createdMs;

        const effectiveMs = isPaid ? settledMs : createdMs;
        if (effectiveMs < startMs || effectiveMs > endMs) return false;

        if (mode === 'paid' && !isPaid) return false;
        if (mode === 'upi' && (!isPaid || splitInfo.upiAmt <= 0)) return false;
        if (mode === 'cash' && (!isPaid || splitInfo.cashAmt <= 0)) return false;
        if (mode === 'unpaid' && isPaid) return false;

        if (q) {
            const shortId = (o.docId || '').slice(-4).toLowerCase();
            const tbl = String(o.tableNumber || '').toLowerCase();
            const cust = String(o.customerName || '').toLowerCase();
            const phone = String(o.customerPhone || o.phone || '').toLowerCase();
            const dishNames = (o.items || []).map(i => i.name || '').join(' ').toLowerCase();
            if (!shortId.includes(q) && !tbl.includes(q) && !cust.includes(q) && !phone.includes(q) && !dishNames.includes(q)) {
                return false;
            }
        }
        return true;
    }).sort((a, b) => {
        const msA = (a.isPaid === true ? parseOrderDateSafe(a.paidAt || a.settledAt || a.timestamp) : parseOrderDateSafe(a.timestamp))?.getTime() || 0;
        const msB = (b.isPaid === true ? parseOrderDateSafe(b.paidAt || b.settledAt || b.timestamp) : parseOrderDateSafe(b.timestamp))?.getTime() || 0;
        return msB - msA;
    });

    return {
        rows,
        summary: {
            paidTotal, paidCount,
            upiTotal, upiCount,
            cashTotal, cashCount,
            gstTotal,
            unpaidTotal, unpaidCount,
            allTimeUnpaidTotal, allTimeUnpaidCount
        }
    };
}

window.setCashbookDatePreset = (preset) => {
    window.cashbookState.datePreset = preset;
    if (preset !== 'custom') window.cashbookState.customDate = '';
    window.renderDailyCashbook();
};

window.setCashbookCustomDate = (dateVal) => {
    if (!dateVal) return;
    window.cashbookState.datePreset = 'custom';
    window.cashbookState.customDate = dateVal;
    window.renderDailyCashbook();
};

window.setCashbookModeFilter = (mode) => {
    window.cashbookState.modeFilter = mode;
    window.renderDailyCashbook();
};

window.setCashbookSearch = (val) => {
    window.cashbookState.searchQuery = val || '';
    window.renderDailyCashbook();
};

window.viewAllPendingUnpaid = () => {
    window.cashbookState.datePreset = 'all';
    window.cashbookState.customDate = '';
    window.cashbookState.modeFilter = 'unpaid';
    window.renderDailyCashbook();
};

window.sendCashbookReceiptWhatsApp = (docId) => {
    const o = (window.allOrdersMaster || []).find(item => item.docId === docId);
    if (!o) return;

    const hotelName = (window.getLoggedInRestaurantName ? window.getLoggedInRestaurantName() : '') || 'Restaurant';
    const shortId = `#${(o.docId || '').slice(-4).toUpperCase()}`;
    const placeTag = (o.orderType || '').toLowerCase() === 'takeaway' ? 'Takeaway' : `Table #${o.tableNumber || '-'}`;
    const itemLines = (o.items || []).map(it => `• ${it.qty}× ${it.name}${it.variant ? ` (${it.variant})` : ''} — ₹${(Number(it.price) || 0) * (Number(it.qty) || 1)}`);
    const splitInfo = getOrderPaymentSplit(o);
    const payLine = o.isPaid === true
        ? (splitInfo.mode === 'split' ? `Paid (Cash ₹${splitInfo.cashAmt} + UPI ₹${splitInfo.upiAmt})` : `Paid via ${splitInfo.mode.toUpperCase()}`)
        : 'Payment Pending';

    const msg = [
        `🧾 *${hotelName} — Digital Bill*`,
        `Order: *${shortId}* • ${placeTag}`,
        o.customerName && !/^(n\/?a|null|undefined)$/i.test(o.customerName.trim()) ? `Customer: *${o.customerName.trim()}*` : '',
        `━━━━━━━━━━━━━━━━━━`,
        ...itemLines,
        `━━━━━━━━━━━━━━━━━━`,
        Number(o.discountAmount) > 0 ? `Discount: -₹${o.discountAmount}` : '',
        Number(o.gstAmount) > 0 ? `GST: ₹${o.gstAmount}` : '',
        `*Grand Total: ₹${Number(o.totalAmount) || 0}*`,
        `Status: *${payLine}*`,
        `Thank you for dining with us! 🙏`
    ].filter(Boolean).join('\n');

    const rawPhone = String(o.customerPhone || o.phone || o.mobile || '').replace(/\D/g, '');
    const waPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const waUrl = waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
};

window.exportCashbookCsv = () => {
    const { rows } = getFilteredCashbookData();
    const { label } = getCashbookDateRange();
    if (!rows || rows.length === 0) {
        alert("Is filter mein export karne ke liye koi transaction nahi hai.");
        return;
    }

    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
        'Order Date & Time', 'Settled / Paid Date & Time', 'Order ID', 'Type / Table',
        'Customer Name', 'Customer Phone', 'Dishes', 'Subtotal (INR)', 'Discount (INR)',
        'GST (INR)', 'Grand Total (INR)', 'Cash Paid (INR)', 'UPI Paid (INR)', 'Payment Mode', 'Status'
    ];

    const csvLines = [headers.map(esc).join(',')];
    rows.forEach(o => {
        const orderD = parseOrderDateSafe(o.timestamp);
        const paidD = o.isPaid === true ? parseOrderDateSafe(o.paidAt || o.settledAt || o.timestamp) : null;
        const orderStr = orderD ? `${orderD.toLocaleDateString('en-IN')} ${orderD.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}` : '';
        const paidStr = paidD ? `${paidD.toLocaleDateString('en-IN')} ${paidD.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}` : 'Unpaid';
        const shortId = `#${(o.docId || '').slice(-4).toUpperCase()}`;
        const typeTbl = (o.orderType || '').toLowerCase() === 'takeaway' ? 'Takeaway' : `Table #${o.tableNumber || '-'}`;
        const dishesText = (o.items || []).map(i => `${i.qty}x ${i.name}`).join('; ');
        const splitInfo = getOrderPaymentSplit(o);
        const pmLabel = splitInfo.mode === 'split' ? 'Split (Cash + UPI)' : (splitInfo.mode === 'upi' ? 'UPI' : 'Cash');
        const statusStr = o.isPaid === true ? 'Paid' : 'Unpaid';
        const rawP = String(o.customerPhone || o.phone || '').trim();
        const cleanP = /^(n\/?a|null|undefined|-|0+)$/i.test(rawP) ? '-' : rawP;

        csvLines.push([
            orderStr,
            paidStr,
            shortId,
            typeTbl,
            o.customerName || 'Walk-in',
            cleanP,
            dishesText,
            Number(o.subTotal) || Number(o.totalAmount) || 0,
            Number(o.discountAmount) || 0,
            Number(o.gstAmount) || 0,
            Number(o.totalAmount) || 0,
            o.isPaid === true ? splitInfo.cashAmt : 0,
            o.isPaid === true ? splitInfo.upiAmt : 0,
            pmLabel,
            statusStr
        ].map(esc).join(','));
    });

    const hotelName = ((window.getLoggedInRestaurantName ? window.getLoggedInRestaurantName() : '') || 'Qrio_Restaurant').replace(/[^a-zA-Z0-9_-]/g, '_');
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${hotelName}_Cashbook_${label.replace(/\s+/g, '_')}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
};

function buildDailyCashbookHtml() {
    const { rows, summary } = getFilteredCashbookData();
    const { datePreset, customDate, modeFilter, searchQuery } = window.cashbookState;
    const upiPct = summary.paidTotal > 0 ? Math.round((summary.upiTotal / summary.paidTotal) * 100) : 0;
    const cashPct = summary.paidTotal > 0 ? Math.max(0, 100 - upiPct) : 0;

    const presetBtn = (id, text) => {
        const active = datePreset === id;
        return `<button type="button" onclick="setCashbookDatePreset('${id}')" style="padding:8px 14px; border-radius:11px; border:${active ? 'none' : '1px solid #e2e8f0'}; background:${active ? 'linear-gradient(135deg, #FF6B00, #FF3B30)' : '#ffffff'}; color:${active ? '#ffffff' : '#475569'}; font-family:'Poppins',sans-serif; font-size:12px; font-weight:700; cursor:pointer; white-space:nowrap; box-shadow:${active ? '0 4px 12px rgba(255,107,0,0.25)' : 'none'};">${text}</button>`;
    };

    const modeBtn = (id, text) => {
        const active = modeFilter === id;
        return `<button type="button" onclick="setCashbookModeFilter('${id}')" style="padding:7px 14px; border-radius:10px; border:none; background:${active ? '#ffffff' : 'transparent'}; color:${active ? '#FF6B00' : '#64748b'}; box-shadow:${active ? '0 2px 8px rgba(0,0,0,0.06)' : 'none'}; font-family:'Poppins',sans-serif; font-size:12px; font-weight:800; cursor:pointer; white-space:nowrap;">${text}</button>`;
    };

    const cardsHtml = rows.length === 0
        ? `<div style="grid-column: 1 / -1; text-align:center; padding:54px 20px; background:#ffffff; border:1.5px dashed #e2e8f0; border-radius:20px; color:#64748b;">
               <div style="width:56px; height:56px; border-radius:16px; background:#fff7ed; color:#FF6B00; display:flex; align-items:center; justify-content:center; font-size:28px; margin:0 auto 12px auto;">
                   <i class="ph-duotone ph-wallet"></i>
               </div>
               <strong style="font-size:15px; color:#1e293b; display:block; margin-bottom:4px;">No Transactions Found</strong>
               <span style="font-size:12.5px;">Try switching the date filter or payment mode above.</span>
           </div>`
        : rows.map(o => {
            const isPaid = o.isPaid === true;
            const splitInfo = getOrderPaymentSplit(o);
            const totalAmt = Number(o.totalAmount) || 0;
            const shortId = (o.docId || '').slice(-4).toUpperCase();
            const isTakeaway = (o.orderType || '').toLowerCase() === 'takeaway';
            const placeTag = isTakeaway ? 'Takeaway' : `Table #${o.tableNumber || '-'}`;

            const orderDateObj = parseOrderDateSafe(o.timestamp);
            const paidDateObj = isPaid ? parseOrderDateSafe(o.paidAt || o.settledAt || o.timestamp) : null;
            const orderedStr = formatShortDateTime(orderDateObj);
            const paidStr = formatShortDateTime(paidDateObj);
            const delayedSettlement = isPaid && orderDateObj && paidDateObj && isDifferentCalendarDay(orderDateObj, paidDateObj);

            const rawName = String(o.customerName || '').trim();
            const custName = (!rawName || /^(n\/?a|null|undefined|-)$/i.test(rawName)) ? 'Walk-in Guest' : rawName;
            const rawPhoneClean = String(o.customerPhone || o.phone || o.mobile || '').trim();
            const custPhone = /^(n\/?a|null|undefined|-|0+)$/i.test(rawPhoneClean) ? '' : rawPhoneClean;

            const itemsList = Array.isArray(o.items) ? o.items : [];
            const totalQty = itemsList.reduce((s, i) => s + (Number(i.qty) || 1), 0);
            const previewItems = itemsList.slice(0, 3).map(i => `${i.qty}× ${i.name}`).join(', ');
            const extraCount = itemsList.length > 3 ? ` +${itemsList.length - 3} more` : '';
            const dishesSummary = previewItems ? `${previewItems}${extraCount}` : `${totalQty} items`;

            const gstVal = Number(o.gstAmount) || 0;
            const discVal = Number(o.discountAmount) || 0;
            const subVal = Number(o.subTotal) || totalAmt;

            let iconBg = '#dcfce7', iconColor = '#16a34a', iconClass = 'ph-money';
            let badgeBg = '#dcfce7', badgeColor = '#15803d', badgeText = 'CASH PAID';
            let borderCol = '#e2e8f0';

            if (!isPaid) {
                iconBg = '#fee2e2'; iconColor = '#dc2626'; iconClass = 'ph-clock-countdown';
                badgeBg = '#fee2e2'; badgeColor = '#dc2626'; badgeText = 'UNPAID DUE';
                borderCol = '#fecaca';
            } else if (splitInfo.mode === 'split') {
                iconBg = '#f3e8ff'; iconColor = '#7e22ce'; iconClass = 'ph-arrows-split';
                badgeBg = '#f3e8ff'; badgeColor = '#7e22ce'; badgeText = 'SPLIT PAID';
            } else if (splitInfo.mode === 'upi') {
                iconBg = '#dbeafe'; iconColor = '#2563eb'; iconClass = 'ph-qr-code';
                badgeBg = '#dbeafe'; badgeColor = '#1d4ed8'; badgeText = 'UPI PAID';
            }

            let shareSubNote = '';
            if (isPaid && splitInfo.mode === 'split') {
                if (modeFilter === 'upi') shareSubNote = `<div style="font-size:10.5px; font-weight:800; color:#2563eb;">UPI Share: ₹${splitInfo.upiAmt}</div>`;
                else if (modeFilter === 'cash') shareSubNote = `<div style="font-size:10.5px; font-weight:800; color:#16a34a;">Cash Share: ₹${splitInfo.cashAmt}</div>`;
            }

            return `
                <div style="background:#ffffff; border:1px solid ${borderCol}; border-radius:20px; padding:16px; display:flex; flex-direction:column; justify-content:space-between; gap:12px; box-shadow:0 6px 18px rgba(15,23,42,0.035);">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                        <div style="display:flex; align-items:center; gap:11px; min-width:0;">
                            <div style="width:42px; height:42px; border-radius:13px; background:${iconBg}; color:${iconColor}; display:flex; align-items:center; justify-content:center; font-size:21px; flex-shrink:0;">
                                <i class="ph-fill ${iconClass}"></i>
                            </div>
                            <div style="min-width:0;">
                                <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                                    <strong style="font-size:15px; font-weight:800; color:#0f172a;">${placeTag}</strong>
                                    <span style="background:#f1f5f9; color:#475569; font-size:11px; font-weight:800; padding:2px 8px; border-radius:6px;">#${shortId}</span>
                                </div>
                                <div style="font-size:12.5px; font-weight:700; color:#334155; margin-top:3px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                    <span><i class="ph-fill ph-user" style="color:#94a3b8; font-size:12px;"></i> ${custName}</span>
                                    ${custPhone ? `<a href="tel:${custPhone}" style="color:#2563eb; text-decoration:none; font-size:11.5px; font-weight:700;">• ${custPhone}</a>` : ''}
                                </div>
                            </div>
                        </div>

                        <div style="text-align:right; flex-shrink:0;">
                            <div style="font-size:19px; font-weight:900; color:#0f172a; line-height:1.1;">₹${totalAmt}</div>
                            ${shareSubNote}
                            <span style="display:inline-block; margin-top:4px; background:${badgeBg}; color:${badgeColor}; font-size:10px; font-weight:800; padding:3px 9px; border-radius:7px; letter-spacing:0.3px;">${badgeText}</span>
                        </div>
                    </div>

                    <div style="background:#f8fafc; border:1px solid #f1f5f9; border-radius:12px; padding:10px 12px;">
                        <div style="font-size:12px; font-weight:700; color:#1e293b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${dishesSummary}">
                            🍽️ ${dishesSummary}
                        </div>
                        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:6px; margin-top:6px; padding-top:6px; border-top:1px dashed #e2e8f0; font-size:11px; color:#64748b; font-weight:600;">
                            <span>Sub: ₹${subVal}${discVal > 0 ? ` • Disc: -₹${discVal}` : ''}${gstVal > 0 ? ` • GST: ₹${gstVal}` : ''}</span>
                            ${splitInfo.mode === 'split' ? `<span style="color:#7e22ce; font-weight:800;">💵 ₹${splitInfo.cashAmt} + 📲 ₹${splitInfo.upiAmt}</span>` : ''}
                        </div>
                    </div>

                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; padding-top:2px;">
                        <div style="font-size:11px; font-weight:600; color:#64748b; line-height:1.45;">
                            <div>🕒 Ordered: <strong style="color:#334155;">${orderedStr}</strong></div>
                            ${isPaid
                                ? `<div style="color:${delayedSettlement ? '#b45309' : '#15803d'};">✅ Paid: <strong>${paidStr}</strong>${delayedSettlement ? ' (Late Settle)' : ''}</div>`
                                : `<div style="color:#dc2626;">⏳ Awaiting Counter / UPI Settlement</div>`
                            }
                        </div>

                        <div class="qrio-cb-actions" style="display:flex; align-items:center; gap:7px; margin-left:auto; flex-shrink:0;">
                            ${!isPaid ? `
                                <button type="button" class="qrio-cb-keep" onclick="openSingleOrderSettleModal('${o.docId}')" style="height:34px; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; border:none; padding:0 12px; border-radius:10px; font-family:'Poppins',sans-serif; font-size:11.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; box-shadow:0 4px 10px rgba(255,107,0,0.22); flex-shrink:0;">
                                    <i class="ph-bold ph-check-circle"></i> Settle
                                </button>` : ''}
                            <button type="button" class="qrio-cb-keep qrio-cb-icon-btn" data-bill-id="${o.docId}" onclick="window.printBill(this.dataset.billId)" title="Print / View Bill" style="width:34px; height:34px; min-width:34px; max-width:34px; padding:0; border-radius:10px; border:1px solid #e2e8f0; background:#ffffff; color:#1e293b; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">
                                <i class="ph-bold ph-receipt" style="font-size:16px;"></i>
                            </button>
                            <button type="button" class="qrio-cb-keep qrio-cb-icon-btn qrio-cb-wa-btn" onclick="sendCashbookReceiptWhatsApp('${o.docId}')" title="Send Bill on WhatsApp" style="width:34px; height:34px; min-width:34px; max-width:34px; padding:0; border-radius:10px; border:1px solid #bbf7d0; background:#f0fdf4; color:#16a34a; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">
                                <i class="ph-fill ph-whatsapp-logo" style="font-size:17px;"></i>
                            </button>
                        </div>
                    </div>
                </div>`;
        }).join('');

    const olderUnpaidNote = (summary.allTimeUnpaidCount > summary.unpaidCount)
        ? ` • <button type="button" onclick="viewAllPendingUnpaid()" style="background:none; border:none; color:#FF6B00; font-weight:800; text-decoration:underline; cursor:pointer; padding:0; font-family:'Poppins',sans-serif; font-size:12px;">Total Pending: ₹${summary.allTimeUnpaidTotal.toLocaleString('en-IN')} (${summary.allTimeUnpaidCount})</button>`
        : '';

    return `
        <div style="font-family:'Poppins',sans-serif; width:100%; box-sizing:border-box;">
            <style>
                #qrio-payments-view .qrio-cb-actions > button:not(.qrio-cb-keep) { display: none !important; }
                #qrio-payments-view .qrio-cb-icon-btn { width: 34px !important; height: 34px !important; min-width: 34px !important; max-width: 34px !important; padding: 0 !important; flex: 0 0 34px !important; }
            </style>

            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; margin-bottom:18px;">
                <div>
                    <h2 style="margin:0; font-size:21px; font-weight:800; color:#1e293b; display:flex; align-items:center; gap:9px;">
                        <span style="width:36px; height:36px; border-radius:11px; background:#fff7ed; color:#FF6B00; display:inline-flex; align-items:center; justify-content:center; font-size:20px;">
                            <i class="ph-fill ph-wallet"></i>
                        </span>
                        Payment History & Daily Cashbook
                    </h2>
                    <span style="font-size:12.5px; color:#64748b; font-weight:600; display:block; margin-top:3px;">Grouped by actual payment settlement date (paidAt) for 100% galla accuracy</span>
                </div>
                <button type="button" onclick="exportCashbookCsv()" style="background:linear-gradient(135deg, #16a34a, #15803d); color:#ffffff; border:none; padding:11px 18px; border-radius:12px; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:7px; box-shadow:0 6px 16px rgba(22,163,74,0.24);">
                    <i class="ph-bold ph-file-csv" style="font-size:18px;"></i> Export CA CSV
                </button>
            </div>

            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:16px; margin-bottom:14px; width:100%;">
                <div style="background:linear-gradient(135deg, #FF6B00, #FF8A00); color:#ffffff; border-radius:20px; padding:20px; box-shadow:0 10px 24px rgba(255,107,0,0.22);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <span style="font-size:12.5px; font-weight:700; color:rgba(255,255,255,0.9);">Total Collection (Settled)</span>
                        <span style="background:rgba(255,255,255,0.22); color:#ffffff; padding:4px 10px; border-radius:9px; font-size:11px; font-weight:800;">${summary.paidCount} Bills</span>
                    </div>
                    <div style="font-size:30px; font-weight:900; letter-spacing:-0.5px;">₹${summary.paidTotal.toLocaleString('en-IN')}</div>
                </div>

                <div style="background:#ffffff; border:1.5px solid #dbeafe; border-radius:20px; padding:20px; box-shadow:0 6px 20px rgba(15,23,42,0.03);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <span style="font-size:12.5px; font-weight:700; color:#2563eb; display:flex; align-items:center; gap:6px;">
                            <i class="ph-fill ph-qr-code" style="font-size:16px;"></i> Online / UPI Received
                        </span>
                        <span style="background:#eff6ff; color:#1d4ed8; padding:4px 10px; border-radius:9px; font-size:11px; font-weight:800;">${summary.upiCount} UPI • ${upiPct}%</span>
                    </div>
                    <div style="font-size:30px; font-weight:900; color:#1e293b; letter-spacing:-0.5px;">₹${summary.upiTotal.toLocaleString('en-IN')}</div>
                </div>

                <div style="background:#ffffff; border:1.5px solid #dcfce7; border-radius:20px; padding:20px; box-shadow:0 6px 20px rgba(15,23,42,0.03);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <span style="font-size:12.5px; font-weight:700; color:#16a34a; display:flex; align-items:center; gap:6px;">
                            <i class="ph-fill ph-money" style="font-size:16px;"></i> Cash in Drawer (Galla)
                        </span>
                        <span style="background:#f0fdf4; color:#15803d; padding:4px 10px; border-radius:9px; font-size:11px; font-weight:800;">${summary.cashCount} Cash • ${cashPct}%</span>
                    </div>
                    <div style="font-size:30px; font-weight:900; color:#1e293b; letter-spacing:-0.5px;">₹${summary.cashTotal.toLocaleString('en-IN')}</div>
                </div>
            </div>

            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; background:#fff7ed; border:1px solid #fed7aa; border-radius:14px; padding:10px 16px; margin-bottom:16px; font-size:12.5px; font-weight:700; color:#7c2d12;">
                <span>🧾 GST Collected (Settled Bills): <strong style="color:#1e293b;">₹${summary.gstTotal.toLocaleString('en-IN')}</strong></span>
                <span>⏳ Unpaid Bills (Selected Range): <strong style="color:${summary.unpaidTotal > 0 ? '#dc2626' : '#16a34a'};">₹${summary.unpaidTotal.toLocaleString('en-IN')} (${summary.unpaidCount})</strong>${olderUnpaidNote}</span>
            </div>

            <div style="background:#ffffff; border:1px solid #f1f5f9; border-radius:18px; padding:14px 16px; margin-bottom:16px; display:flex; flex-direction:column; gap:12px; box-shadow:0 4px 14px rgba(15,23,42,0.02);">
                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
                    ${presetBtn('today', 'Today')}
                    ${presetBtn('yesterday', 'Yesterday')}
                    ${presetBtn('week', '7 Days')}
                    ${presetBtn('month', 'This Month')}
                    ${presetBtn('all', 'All Time')}
                    <input type="date" value="${customDate}" onchange="setCashbookCustomDate(this.value)" title="Select Specific Settlement Date" style="padding:7px 11px; border-radius:11px; border:1px solid #e2e8f0; font-family:'Poppins',sans-serif; font-size:12px; font-weight:700; color:#1e293b; background:#f8fafc; cursor:pointer;">
                </div>

                <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px;">
                    <div style="display:inline-flex; gap:4px; background:#f1f5f9; padding:4px; border-radius:12px; overflow-x:auto;">
                        ${modeBtn('paid', 'All Paid')}
                        ${modeBtn('upi', 'UPI Only')}
                        ${modeBtn('cash', 'Cash Only')}
                        ${modeBtn('unpaid', 'Unpaid Due')}
                    </div>

                    <input type="text" value="${searchQuery.replace(/"/g, '&quot;')}" oninput="setCashbookSearch(this.value)" placeholder="Search Order #, Table, Customer, Dish..." style="padding:9px 14px; border-radius:11px; border:1px solid #e2e8f0; background:#f8fafc; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:600; min-width:250px; outline:none;">
                </div>
            </div>

            <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(350px, 1fr)); gap:14px; width:100%;">
                ${cardsHtml}
            </div>
        </div>
    `;
}

// =======================================================
// 💳 3. SINGLE ORDER SETTLEMENT MODAL (RECORDS EXACT paidAt)
// =======================================================
window.activeSingleSettleState = { orderId: '', mode: 'cash', cashAmt: 0, upiAmt: 0 };

window.openSingleOrderSettleModal = (orderId) => {
    const ord = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    if (!ord) return;
    if (ord.isPaid === true) {
        if (typeof window.showToast === 'function') window.showToast("This order is already settled!");
        return;
    }

    const total = Number(ord.totalAmount) || 0;
    const isUpiHint = ord.paymentPending === true || (ord.paymentMethod || '').toLowerCase().includes('upi');

    window.activeSingleSettleState = {
        orderId,
        mode: isUpiHint ? 'upi' : 'cash',
        cashAmt: Math.floor(total / 2),
        upiAmt: total - Math.floor(total / 2)
    };

    const existing = document.getElementById('qrioSingleSettleModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'qrioSingleSettleModal';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.58); backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); z-index:999999; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box; font-family:"Poppins",sans-serif;';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    document.body.appendChild(modal);
    window.renderSingleSettleModalContent();
};

window.setSingleSettleMode = (mode) => {
    window.activeSingleSettleState.mode = mode;
    window.renderSingleSettleModalContent();
};

window.onSingleSplitInputChange = (field, rawVal) => {
    const ord = (window.allOrdersMaster || []).find(o => o.docId === window.activeSingleSettleState.orderId);
    if (!ord) return;
    const total = Number(ord.totalAmount) || 0;
    const val = Math.max(0, Math.min(total, Math.round(Number(rawVal) || 0)));

    if (field === 'cash') {
        window.activeSingleSettleState.cashAmt = val;
        window.activeSingleSettleState.upiAmt = Math.max(0, total - val);
        const upiInp = document.getElementById('qrioSingleSplitUpi');
        if (upiInp) upiInp.value = window.activeSingleSettleState.upiAmt;
    } else {
        window.activeSingleSettleState.upiAmt = val;
        window.activeSingleSettleState.cashAmt = Math.max(0, total - val);
        const cashInp = document.getElementById('qrioSingleSplitCash');
        if (cashInp) cashInp.value = window.activeSingleSettleState.cashAmt;
    }

    const checkEl = document.getElementById('qrioSingleSplitCheck');
    if (checkEl) {
        checkEl.innerHTML = `Cash: <strong>₹${window.activeSingleSettleState.cashAmt}</strong> + UPI: <strong>₹${window.activeSingleSettleState.upiAmt}</strong> = <strong>₹${total}</strong>`;
    }
};

window.renderSingleSettleModalContent = () => {
    const modal = document.getElementById('qrioSingleSettleModal');
    if (!modal) return;
    const { orderId, mode, cashAmt, upiAmt } = window.activeSingleSettleState;
    const ord = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    if (!ord) { modal.remove(); return; }

    const total = Number(ord.totalAmount) || 0;
    const shortId = `#${(ord.docId || '').slice(-4).toUpperCase()}`;
    const placeTag = (ord.orderType || '').toLowerCase() === 'takeaway' ? 'Takeaway' : `Table #${ord.tableNumber || '-'}`;
    const orderDateStr = formatShortDateTime(parseOrderDateSafe(ord.timestamp));

    const tabBtn = (id, icon, label) => {
        const active = mode === id;
        return `<button type="button" onclick="setSingleSettleMode('${id}')" style="flex:1; padding:10px 8px; border-radius:12px; border:${active ? '1.5px solid #FF6B00' : '1px solid #e2e8f0'}; background:${active ? '#fff7ed' : '#ffffff'}; color:${active ? '#FF6B00' : '#475569'}; font-family:'Poppins',sans-serif; font-size:12px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:5px;">
            <i class="ph-fill ${icon}" style="font-size:15px;"></i> ${label}
        </button>`;
    };

    let actionHtml = '';
    if (mode === 'cash') {
        actionHtml = `<button type="button" id="btnConfirmSingleSettle" onclick="confirmSingleOrderSettlement()" style="width:100%; background:linear-gradient(135deg, #16a34a, #15803d); color:#fff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:7px;"><i class="ph-bold ph-money" style="font-size:18px;"></i> Receive ₹${total} via Cash</button>`;
    } else if (mode === 'upi') {
        actionHtml = `<button type="button" id="btnConfirmSingleSettle" onclick="confirmSingleOrderSettlement()" style="width:100%; background:linear-gradient(135deg, #2563eb, #1d4ed8); color:#fff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:7px;"><i class="ph-bold ph-qr-code" style="font-size:18px;"></i> Receive ₹${total} via UPI</button>`;
    } else {
        actionHtml = `
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; padding:12px; margin-bottom:10px;">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:8px;">
                    <div>
                        <label style="display:block; font-size:11px; font-weight:800; color:#15803d; margin-bottom:4px;">💵 Cash (₹)</label>
                        <input type="number" id="qrioSingleSplitCash" value="${cashAmt}" min="0" max="${total}" oninput="onSingleSplitInputChange('cash', this.value)" style="width:100%; box-sizing:border-box; padding:10px; border-radius:10px; border:1.5px solid #bbf7d0; font-family:'Poppins',sans-serif; font-size:15px; font-weight:800;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11px; font-weight:800; color:#1d4ed8; margin-bottom:4px;">📲 UPI (₹)</label>
                        <input type="number" id="qrioSingleSplitUpi" value="${upiAmt}" min="0" max="${total}" oninput="onSingleSplitInputChange('upi', this.value)" style="width:100%; box-sizing:border-box; padding:10px; border-radius:10px; border:1.5px solid #bfdbfe; font-family:'Poppins',sans-serif; font-size:15px; font-weight:800;">
                    </div>
                </div>
                <div id="qrioSingleSplitCheck" style="text-align:center; font-size:11.5px; color:#475569; font-weight:600;">
                    Cash: <strong>₹${cashAmt}</strong> + UPI: <strong>₹${upiAmt}</strong> = <strong>₹${total}</strong>
                </div>
            </div>
            <button type="button" id="btnConfirmSingleSettle" onclick="confirmSingleOrderSettlement()" style="width:100%; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#fff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:7px;"><i class="ph-bold ph-arrows-split" style="font-size:18px;"></i> Confirm Split (₹${total})</button>`;
    }

    modal.innerHTML = `
        <div style="background:#ffffff; width:100%; max-width:390px; border-radius:24px; padding:20px; box-sizing:border-box; box-shadow:0 24px 60px rgba(15,23,42,0.28);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <div>
                    <span style="background:#fff7ed; color:#FF6B00; font-size:10.5px; font-weight:800; padding:3px 9px; border-radius:20px;">SETTLE ORDER ${shortId}</span>
                    <h3 style="margin:5px 0 0 0; font-size:18px; font-weight:800; color:#0f172a;">${placeTag} • ₹${total}</h3>
                    <span style="font-size:11px; color:#64748b; font-weight:600;">Ordered: ${orderDateStr} • Will record in Today's Cashbook</span>
                </div>
                <button type="button" onclick="document.getElementById('qrioSingleSettleModal').remove()" style="width:34px; height:34px; border-radius:10px; border:1px solid #e2e8f0; background:#fff; color:#64748b; font-weight:800; cursor:pointer;">✕</button>
            </div>
            <div style="display:flex; gap:7px; margin-bottom:12px;">
                ${tabBtn('cash', 'ph-money', 'Cash')}
                ${tabBtn('upi', 'ph-qr-code', 'UPI')}
                ${tabBtn('split', 'ph-arrows-split', 'Split')}
            </div>
            ${actionHtml}
        </div>
    `;
};

window.confirmSingleOrderSettlement = async () => {
    const { orderId, mode, cashAmt, upiAmt } = window.activeSingleSettleState;
    const ord = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    if (!ord) return;

    const total = Number(ord.totalAmount) || 0;
    if (mode === 'split' && (Number(cashAmt) + Number(upiAmt)) !== total) {
        alert(`Cash (₹${cashAmt}) + UPI (₹${upiAmt}) ka total ₹${total} hona chahiye!`);
        return;
    }

    const btn = document.getElementById('btnConfirmSingleSettle');
    if (btn) { btn.disabled = true; btn.innerText = 'Saving Payment...'; }

    const allocCash = mode === 'cash' ? total : (mode === 'split' ? Number(cashAmt) : 0);
    const allocUpi = mode === 'upi' ? total : (mode === 'split' ? Number(upiAmt) : 0);
    const pmLabel = mode === 'split' ? `Split (Cash ₹${allocCash} + UPI ₹${allocUpi})` : (mode === 'upi' ? 'UPI' : 'Cash');

    try {
        await updateDoc(doc(db, "orders", orderId), {
            isPaid: true,
            paymentPending: false,
            paymentMethod: pmLabel,
            cashPaidAmount: allocCash,
            upiPaidAmount: allocUpi,
            paidAt: new Date()
        });
        const modal = document.getElementById('qrioSingleSettleModal');
        if (modal) modal.remove();
        if (typeof window.showToast === 'function') window.showToast(`₹${total} settled in Today's Cashbook! ✅`);
        window.renderDailyCashbook();
        window.enhanceTablesViewWithCombinedBilling();
    } catch (err) {
        console.error("Single order settle error:", err);
        alert("Payment update failed! Check internet and retry.");
        if (btn) { btn.disabled = false; btn.innerText = 'Retry'; }
    }
};

(function bindLegacyMarkPaidInterceptor() {
    if (window._qrioLegacyPaidHooked) return;
    window._qrioLegacyPaidHooked = true;

    document.addEventListener('click', (e) => {
        const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('button') : null;
        if (!btn) return;
        if (btn.id === 'btnConfirmTableSettle' || btn.id === 'btnConfirmSingleSettle') return;

        const onClickAttr = btn.getAttribute('onclick') || '';
        const btnText = (btn.innerText || '').trim().toLowerCase();
        const isMarkPaidCall = /mark.*paid|settle.*order|toggle.*paid|confirm.*payment/i.test(onClickAttr) ||
            (btnText === 'mark paid' || btnText === 'mark as paid' || btnText === 'confirm upi paid');

        if (!isMarkPaidCall) return;

        const idMatch = onClickAttr.match(/['"]([a-zA-Z0-9_-]{8,})['"]/);
        const targetOrderId = idMatch ? idMatch[1] : '';
        const targetOrd = targetOrderId ? (window.allOrdersMaster || []).find(o => o.docId === targetOrderId) : null;

        if (targetOrd && targetOrd.isPaid !== true) {
            e.preventDefault();
            e.stopImmediatePropagation();
            window.openSingleOrderSettleModal(targetOrderId);
        }
    }, true);
})();

// =======================================================
// 🧭 4. SIDEBAR PAYMENTS TAB & NAVIGATION BRIDGE
// =======================================================
function getNativePaymentsContainer() {
    let container = document.getElementById('qrio-payments-view') || document.getElementById('view-payments') || document.getElementById('payments-view');
    if (container) return container;

    const refView = document.getElementById('tables-grid')?.closest('[id*="view"], section, .view-section, .tab-pane')
        || document.querySelector('[id$="-view"], [id^="view-"], .view-section');

    if (refView && refView.parentElement) {
        container = document.createElement('div');
        container.id = 'qrio-payments-view';
        container.className = refView.className || '';
        container.style.cssText = 'display:none; width:100%; box-sizing:border-box;';
        refView.parentElement.appendChild(container);
        return container;
    }
    return null;
}

function injectSidebarPaymentsTab() {
    if (document.getElementById('nav-payments-btn')) return;

    const historyNav = document.querySelector('[onclick*="switchView(\'history\')"], [onclick*="switchView(\\"history\\")"]')
        || document.querySelector('i.ph-clock-counter-clockwise')?.closest('button, a, div');

    if (!historyNav || !historyNav.parentElement) return;

    const payNav = historyNav.cloneNode(true);
    payNav.id = 'nav-payments-btn';
    payNav.classList.remove('active');
    payNav.removeAttribute('style');
    payNav.setAttribute('title', 'Payment History & Cashbook');
    payNav.setAttribute('onclick', "switchView('payments')");

    const iconEl = payNav.querySelector('i');
    if (iconEl) iconEl.className = 'ph-bold ph-wallet';
    const labelEl = payNav.querySelector('span');
    if (labelEl) labelEl.innerText = 'Payments';

    historyNav.after(payNav);
}

function bindDashboardRevenueCardShortcut() {
    document.querySelectorAll('div, section, article').forEach(card => {
        if (card.dataset.revenueCardBound === 'true') return;
        const txt = (card.innerText || '').trim();
        if (txt.length > 140 || !txt.includes('₹')) return;
        if (!/today'?s\s*revenue|total\s*revenue|daily\s*sales/i.test(txt)) return;
        if (card.offsetHeight < 60 || card.offsetHeight > 220) return;

        card.dataset.revenueCardBound = 'true';
        card.style.cursor = 'pointer';
        card.title = 'Click to open Payment History & Daily Cashbook';
        card.addEventListener('click', (e) => {
            if (e.target && e.target.closest('button, a, input')) return;
            if (typeof window.switchView === 'function') window.switchView('payments');
        });
    });
}

window.renderDailyCashbook = () => {
    const container = getNativePaymentsContainer();
    if (container) container.innerHTML = buildDailyCashbookHtml();
};

window.openDailyCashbookView = () => {
    if (typeof window.switchView === 'function') {
        window.switchView('payments');
    } else {
        const container = getNativePaymentsContainer();
        if (container) {
            container.style.display = 'block';
            window.renderDailyCashbook();
        }
    }
};

function setupPaymentsNavigationBridge() {
    injectSidebarPaymentsTab();
    getNativePaymentsContainer();
    bindDashboardRevenueCardShortcut();

    if (typeof window.switchView === 'function' && !window.switchView._paymentsIntegrated) {
        const origSwitchView = window.switchView;
        window.switchView = function(viewName, ...rest) {
            const isPayments = String(viewName || '').toLowerCase() === 'payments';
            const payContainer = getNativePaymentsContainer();
            const payNav = document.getElementById('nav-payments-btn');

            if (isPayments) {
                origSwitchView.apply(this, [viewName, ...rest]);
                if (payContainer && payContainer.parentElement) {
                    Array.from(payContainer.parentElement.children).forEach(child => {
                        if (child !== payContainer && (child.id?.includes('view') || child.classList?.contains('view-section') || child.tagName === 'SECTION')) {
                            child.style.display = 'none';
                        }
                    });
                    payContainer.style.display = 'block';
                }
                if (payNav && payNav.parentElement) {
                    Array.from(payNav.parentElement.children).forEach(el => el.classList.remove('active'));
                    payNav.classList.add('active');
                }
                window.renderDailyCashbook();
                return;
            }

            if (payContainer) payContainer.style.display = 'none';
            if (payNav) payNav.classList.remove('active');
            origSwitchView.apply(this, [viewName, ...rest]);
        };
        window.switchView._paymentsIntegrated = true;
    }
}

// =======================================================
// ❌ 5. CLICK-TO-OPEN FULL CARD POPUP + WHITE CANCEL DISH BUTTON
// =======================================================
window.openSingleDishCancelConfirm = (orderId, itemIndex) => {
    const ord = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    const item = ord?.items?.[itemIndex];
    if (!ord || !item) return;

    const maxQty = Number(item.qty) || 1;
    let cancelQty = maxQty;
    let reason = 'Out of Stock';

    const oldModal = document.getElementById('qrioDishCancelModal');
    if (oldModal) oldModal.remove();

    const box = document.createElement('div');
    box.id = 'qrioDishCancelModal';
    box.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.62); backdrop-filter:blur(5px); -webkit-backdrop-filter:blur(5px); z-index:9999999; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box; font-family:"Poppins",sans-serif;';
    box.onclick = (e) => { if (e.target === box) box.remove(); };

    const draw = () => {
        const minusAmt = (Number(item.price) || 0) * cancelQty;
        box.innerHTML = `
            <div style="background:#fff; width:100%; max-width:370px; border-radius:22px; padding:20px; box-sizing:border-box; box-shadow:0 20px 50px rgba(0,0,0,0.28);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                    <span style="background:#fee2e2; color:#dc2626; font-size:10.5px; font-weight:800; padding:3px 9px; border-radius:20px;">CANCEL DISH</span>
                    <button type="button" id="qrioCloseDishCancel" style="width:30px; height:30px; border-radius:8px; border:1px solid #e2e8f0; background:#fff; font-weight:800; cursor:pointer;">✕</button>
                </div>
                <h3 style="margin:0 0 4px 0; font-size:17px; font-weight:800; color:#0f172a;">${item.name} ${item.variant || ''}</h3>
                <div style="font-size:12px; color:#64748b; margin-bottom:12px;">Order #${orderId.slice(-4).toUpperCase()} • Minus: <strong style="color:#dc2626;">₹${minusAmt}</strong></div>

                ${maxQty > 1 ? `
                    <div style="display:flex; justify-content:space-between; align-items:center; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:8px 12px; margin-bottom:12px;">
                        <span style="font-size:12px; font-weight:700;">Cancel Qty (of ${maxQty})</span>
                        <div style="display:flex; align-items:center; gap:10px;">
                            <button type="button" id="qrioQtyMinus" style="width:28px; height:28px; border-radius:7px; border:1px solid #cbd5e1; background:#fff; font-weight:900; cursor:pointer;">−</button>
                            <strong>${cancelQty}</strong>
                            <button type="button" id="qrioQtyPlus" style="width:28px; height:28px; border-radius:7px; border:1px solid #cbd5e1; background:#fff; font-weight:900; cursor:pointer;">+</button>
                        </div>
                    </div>` : ''}

                <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:14px;">
                    ${['Out of Stock', 'Kitchen Busy', 'Customer Request'].map(r => `
                        <button type="button" data-rsn="${r}" class="qrio-rsn-btn" style="padding:6px 10px; border-radius:9px; border:${reason === r ? '1.5px solid #dc2626' : '1px solid #e2e8f0'}; background:${reason === r ? '#fef2f2' : '#fff'}; color:${reason === r ? '#dc2626' : '#475569'}; font-size:11px; font-weight:700; cursor:pointer;">${r}</button>
                    `).join('')}
                </div>

                <button type="button" id="qrioDoDishCancel" style="width:100%; background:#dc2626; color:#fff; border:none; padding:12px; border-radius:12px; font-size:13px; font-weight:800; cursor:pointer;">
                    Confirm Cancel (${cancelQty}× ${item.name})
                </button>
            </div>`;

        box.querySelector('#qrioCloseDishCancel').onclick = () => box.remove();
        if (box.querySelector('#qrioQtyMinus')) box.querySelector('#qrioQtyMinus').onclick = () => { cancelQty = Math.max(1, cancelQty - 1); draw(); };
        if (box.querySelector('#qrioQtyPlus')) box.querySelector('#qrioQtyPlus').onclick = () => { cancelQty = Math.min(maxQty, cancelQty + 1); draw(); };
        box.querySelectorAll('.qrio-rsn-btn').forEach(b => { b.onclick = () => { reason = b.dataset.rsn; draw(); }; });

        box.querySelector('#qrioDoDishCancel').onclick = async (e) => {
            e.target.disabled = true;
            e.target.innerText = 'Updating Bill...';
            try {
                const updatedItems = ord.items.map(x => ({ ...x }));
                const log = Array.isArray(ord.cancelledItems) ? [...ord.cancelledItems] : [];
                log.push({ name: item.name, variant: item.variant || '', qty: cancelQty, price: Number(item.price) || 0, reason, cancelledAt: new Date().toISOString() });

                if (maxQty - cancelQty <= 0) updatedItems.splice(itemIndex, 1);
                else updatedItems[itemIndex].qty = maxQty - cancelQty;

                const oldSub = Number(ord.subTotal) || ord.items.reduce((s, it) => s + ((Number(it.price) || 0) * (Number(it.qty) || 1)), 0);
                const oldDisc = Number(ord.discountAmount) || 0;
                const oldGst = Number(ord.gstAmount) || 0;
                const gstRate = (oldSub - oldDisc) > 0 ? (oldGst / (oldSub - oldDisc)) : 0;
                const newSub = updatedItems.reduce((s, it) => s + ((Number(it.price) || 0) * (Number(it.qty) || 1)), 0);

                const payload = updatedItems.length === 0
                    ? { items: [], cancelledItems: log, subTotal: 0, discountAmount: 0, gstAmount: 0, totalAmount: 0, status: 'Cancelled' }
                    : (() => {
                        const newDisc = oldSub > 0 ? Math.min(newSub, Math.round((oldDisc / oldSub) * newSub)) : 0;
                        const newGst = Math.round(Math.max(0, newSub - newDisc) * gstRate);
                        return { items: updatedItems, cancelledItems: log, subTotal: newSub, discountAmount: newDisc, gstAmount: newGst, totalAmount: Math.max(0, newSub - newDisc) + newGst };
                    })();

                await updateDoc(doc(db, "orders", orderId), payload);
                box.remove();
                if (typeof window.showToast === 'function') window.showToast(`${cancelQty}× ${item.name} cancelled! ✅`);
                setTimeout(() => {
                    if (document.getElementById('qrioOrderFullPopup') && window._activePopupOrderId) {
                        window.openOrderFullCardPopup(window._activePopupOrderId);
                    }
                    if (document.getElementById('qrioTableSettleModal')) {
                        window.renderTableSettleModalContent();
                    }
                }, 150);
            } catch (err) {
                alert('Cancel failed! Internet check karein.');
                e.target.disabled = false;
            }
        };
    };

    document.body.appendChild(box);
    draw();
};

window.openOrderFullCardPopup = (orderId) => {
    const clickedOrd = (window.allOrdersMaster || []).find(o => o.docId === orderId);
    if (!clickedOrd) return;
    window._activePopupOrderId = orderId;

    const tblKey = normalizeAdminTableKey(clickedOrd.tableNumber);
    const isDineIn = Boolean(tblKey) && (clickedOrd.orderType || '').toLowerCase() !== 'takeaway';

    const relatedOrders = isDineIn
        ? (window.allOrdersMaster || []).filter(o =>
            normalizeAdminTableKey(o.tableNumber) === tblKey &&
            (o.status || '').toLowerCase() !== 'cancelled' &&
            !((['served', 'completed'].includes((o.status || '').toLowerCase())) && o.isPaid === true)
          )
        : [clickedOrd];

    if (relatedOrders.length === 0) {
        const old = document.getElementById('qrioOrderFullPopup');
        if (old) old.remove();
        return;
    }

    // Put NEW ORDER always at the top
    relatedOrders.sort((a, b) => {
        const aNew = (a.status || '').toLowerCase() === 'new' ? 1 : 0;
        const bNew = (b.status || '').toLowerCase() === 'new' ? 1 : 0;
        if (bNew !== aNew) return bNew - aNew;
        const tA = parseOrderDateSafe(a.timestamp)?.getTime() || 0;
        const tB = parseOrderDateSafe(b.timestamp)?.getTime() || 0;
        return tB - tA;
    });

    const existing = document.getElementById('qrioOrderFullPopup');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'qrioOrderFullPopup';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.58); backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); z-index:999998; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box; font-family:"Poppins",sans-serif;';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    const totalAll = relatedOrders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
    const unpaidAll = relatedOrders.filter(o => o.isPaid !== true).reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);

    const blocksHtml = relatedOrders.map(ord => {
        const st = (ord.status || 'New').toLowerCase();
        const isNew = st === 'new';
        const timeStr = formatShortDateTime(parseOrderDateSafe(ord.timestamp));
        const itemsHtml = (ord.items || []).map((it, idx) => `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:7px 0; border-bottom:1px dashed #e2e8f0; font-size:13px;">
                <span style="font-weight:700; color:#1e293b;"><b>${it.qty}×</b> ${it.name} ${it.variant ? `(${it.variant})` : ''}</span>
                <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
                    <strong style="color:#0f172a;">₹${(Number(it.price) || 0) * (Number(it.qty) || 1)}</strong>
                    ${ord.isPaid !== true ? `
                        <button type="button" onclick="openSingleDishCancelConfirm('${ord.docId}', ${idx})" style="background:#ffffff; color:#dc2626; border:1.5px solid #fca5a5; border-radius:8px; padding:3px 10px; font-family:'Poppins',sans-serif; font-size:11px; font-weight:800; cursor:pointer; box-shadow:0 1px 4px rgba(0,0,0,0.06);">✕ Cancel</button>
                    ` : ''}
                </div>
            </div>`).join('');

        const cancelledHtml = Array.isArray(ord.cancelledItems) && ord.cancelledItems.length > 0
            ? ord.cancelledItems.map(c => `
                <div style="font-size:11px; color:#dc2626; text-decoration:line-through; padding:3px 0;">
                    ❌ ${c.qty}× ${c.name} (${c.reason || 'Cancelled'})
                </div>`).join('')
            : '';

        return `
            <div style="background:${isNew ? '#fff7ed' : '#f8fafc'}; border:1.5px solid ${isNew ? '#fdba74' : '#e2e8f0'}; border-radius:16px; padding:12px 14px; margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:6px;">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span style="background:${isNew ? '#FF6B00' : '#334155'}; color:#fff; font-size:10px; font-weight:800; padding:2px 8px; border-radius:6px;">${isNew ? '🔔 NEW ORDER' : st.toUpperCase()} • #${ord.docId.slice(-4).toUpperCase()}</span>
                        <span style="font-size:11px; color:#64748b; font-weight:600;">${timeStr}</span>
                    </div>
                    <strong style="font-size:13.5px; color:#0f172a;">₹${ord.totalAmount}</strong>
                </div>
                ${itemsHtml}
                ${cancelledHtml}
            </div>`;
    }).join('');

    const settleBtnHtml = unpaidAll > 0
        ? `<button type="button" onclick="document.getElementById('qrioOrderFullPopup').remove(); ${isDineIn ? `openTableCombinedSettleModal('${tblKey}')` : `openSingleOrderSettleModal('${clickedOrd.docId}')`};" style="width:100%; height:42px; margin-top:10px; border-radius:12px; border:none; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; font-family:'Poppins',sans-serif; font-size:13px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
               <i class="ph-bold ph-receipt"></i> Settle Bill (₹${unpaidAll})
           </button>`
        : '';

    modal.innerHTML = `
        <div style="background:#ffffff; width:100%; max-width:440px; max-height:86dvh; border-radius:24px; padding:20px; box-sizing:border-box; display:flex; flex-direction:column; box-shadow:0 24px 60px rgba(15,23,42,0.28);">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; padding-bottom:12px; margin-bottom:12px;">
                <div>
                    <h3 style="margin:0; font-size:20px; font-weight:900; color:#0f172a;">${isDineIn ? `Table #${tblKey}` : `Takeaway #${clickedOrd.docId.slice(-4).toUpperCase()}`}</h3>
                    <span style="font-size:12px; font-weight:700; color:#64748b;">${relatedOrders.length} ${relatedOrders.length === 1 ? 'Order' : 'Orders'} • Total: <strong style="color:#FF6B00;">₹${totalAll}</strong></span>
                </div>
                <button type="button" onclick="document.getElementById('qrioOrderFullPopup').remove()" style="width:34px; height:34px; border-radius:10px; border:1px solid #e2e8f0; background:#fff; color:#64748b; font-weight:800; cursor:pointer;">✕</button>
            </div>
            <div style="overflow-y:auto; flex:1;">${blocksHtml}</div>
            ${settleBtnHtml}
        </div>`;
    document.body.appendChild(modal);
};

// Non-destructive tap listener on order cards (keeps native cards 100% untouched)
document.addEventListener('click', (e) => {
    if (e.target && typeof e.target.closest === 'function' && e.target.closest('button, a, input, #qrioOrderFullPopup, #qrioDishCancelModal, #qrioTableSettleModal, #qrioSingleSettleModal, #qrio-payments-view')) return;
    let el = e.target;
    for (let depth = 0; depth < 7 && el && el !== document.body; depth++) {
        const txt = el.innerText || '';
        const match = txt.match(/Order\s*#([A-Z0-9]{4})/i);
        if (match && el.offsetWidth > 180 && el.offsetWidth < 600) {
            const suffix = match[1].toUpperCase();
            const found = (window.allOrdersMaster || []).find(o => (o.docId || '').slice(-4).toUpperCase() === suffix);
            if (found) {
                e.stopPropagation();
                window.openOrderFullCardPopup(found.docId);
                return;
            }
        }
        el = el.parentElement;
    }
}, true);

// =======================================================
// 🧾 6. TABLE-WISE COMBINED BILL & CASH/UPI SPLIT SETTLEMENT
// =======================================================
window.getUnpaidOrdersGroupedByTable = () => {
    const map = {};
    (window.allOrdersMaster || []).forEach(o => {
        if (!o || o.isPaid === true) return;
        const st = (o.status || '').toLowerCase();
        if (st === 'cancelled') return;
        if ((o.orderType || '').toLowerCase() === 'takeaway') return;

        const tKey = normalizeAdminTableKey(o.tableNumber);
        if (!tKey) return;

        if (!map[tKey]) {
            map[tKey] = {
                tableKey: tKey,
                orders: [],
                totalDue: 0,
                subTotal: 0,
                discountTotal: 0,
                gstTotal: 0,
                hasUpiPendingAlert: false
            };
        }
        map[tKey].orders.push(o);
        map[tKey].totalDue += Number(o.totalAmount) || 0;
        map[tKey].subTotal += Number(o.subTotal) || Number(o.totalAmount) || 0;
        map[tKey].discountTotal += Number(o.discountAmount) || 0;
        map[tKey].gstTotal += Number(o.gstAmount) || 0;
        if (o.paymentPending === true) map[tKey].hasUpiPendingAlert = true;
    });

    Object.values(map).forEach(group => {
        group.orders.sort((a, b) => {
            const tA = parseOrderDateSafe(a.timestamp)?.getTime() || 0;
            const tB = parseOrderDateSafe(b.timestamp)?.getTime() || 0;
            return tA - tB;
        });
    });

    return map;
};

window.activeTableSettleState = { tableKey: '', mode: 'cash', cashAmt: 0, upiAmt: 0 };

window.openTableCombinedSettleModal = (rawTableKey) => {
    const tKey = normalizeAdminTableKey(rawTableKey);
    const grouped = window.getUnpaidOrdersGroupedByTable();
    const tblData = grouped[tKey];

    if (!tblData || tblData.orders.length === 0) {
        alert(`Table #${tKey || rawTableKey} par abhi koi unpaid bill pending nahi hai.`);
        return;
    }

    window.activeTableSettleState = {
        tableKey: tKey,
        mode: tblData.hasUpiPendingAlert ? 'upi' : 'cash',
        cashAmt: Math.floor(tblData.totalDue / 2),
        upiAmt: tblData.totalDue - Math.floor(tblData.totalDue / 2)
    };

    const existing = document.getElementById('qrioTableSettleModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'qrioTableSettleModal';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.58); backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); z-index:999998; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box; font-family:"Poppins",sans-serif;';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    document.body.appendChild(modal);
    window.renderTableSettleModalContent();
};

window.setTableSettleMode = (mode) => {
    window.activeTableSettleState.mode = mode;
    window.renderTableSettleModalContent();
};

window.onTableSplitInputChange = (changedField, rawVal) => {
    const tKey = window.activeTableSettleState.tableKey;
    const tblData = window.getUnpaidOrdersGroupedByTable()[tKey];
    if (!tblData) return;

    const total = tblData.totalDue;
    let val = Math.max(0, Math.min(total, Math.round(Number(rawVal) || 0)));

    if (changedField === 'cash') {
        window.activeTableSettleState.cashAmt = val;
        window.activeTableSettleState.upiAmt = Math.max(0, total - val);
        const upiInp = document.getElementById('qrioSplitUpiInput');
        if (upiInp) upiInp.value = window.activeTableSettleState.upiAmt;
    } else {
        window.activeTableSettleState.upiAmt = val;
        window.activeTableSettleState.cashAmt = Math.max(0, total - val);
        const cashInp = document.getElementById('qrioSplitCashInput');
        if (cashInp) cashInp.value = window.activeTableSettleState.cashAmt;
    }

    const summaryEl = document.getElementById('qrioSplitLiveCheck');
    if (summaryEl) {
        summaryEl.innerHTML = `Cash: <strong>₹${window.activeTableSettleState.cashAmt}</strong> + UPI: <strong>₹${window.activeTableSettleState.upiAmt}</strong> = <strong>₹${total}</strong>`;
    }
};

window.renderTableSettleModalContent = () => {
    const modal = document.getElementById('qrioTableSettleModal');
    if (!modal) return;

    const { tableKey, mode, cashAmt, upiAmt } = window.activeTableSettleState;
    const tblData = window.getUnpaidOrdersGroupedByTable()[tableKey];
    if (!tblData) {
        modal.remove();
        return;
    }

    const ordersHtml = tblData.orders.map((ord, idx) => {
        const shortId = (ord.docId || '').slice(-4).toUpperCase();
        const timeStr = formatShortDateTime(parseOrderDateSafe(ord.timestamp));
        const pendingBadge = ord.paymentPending === true
            ? `<span style="background:#fef3c7; color:#b45309; font-size:10px; font-weight:800; padding:2px 7px; border-radius:6px;">UPI Verification Sent</span>`
            : '';
        const itemsLines = (ord.items || []).map((it, itemIdx) =>
            `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:12px; color:#334155; padding:5px 0;">
                <span><b>${it.qty}×</b> ${it.name} ${it.variant || ''}</span>
                <div style="display:flex; align-items:center; gap:7px;">
                    <span style="font-weight:700;">₹${(Number(it.price) || 0) * (Number(it.qty) || 1)}</span>
                    <button type="button" onclick="openSingleDishCancelConfirm('${ord.docId}', ${itemIdx})" title="Cancel dish from bill" style="background:#ffffff; color:#dc2626; border:1.5px solid #fca5a5; border-radius:8px; padding:3px 9px; font-family:'Poppins',sans-serif; font-size:10.5px; font-weight:800; cursor:pointer;">✕ Cancel</button>
                </div>
            </div>`
        ).join('');

        return `
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; padding:11px 13px; margin-bottom:9px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; border-bottom:1px dashed #cbd5e1; padding-bottom:6px; margin-bottom:6px;">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span style="background:#0f172a; color:#fff; font-size:10px; font-weight:800; padding:2px 7px; border-radius:6px;">${tblData.orders.length > 1 ? `Round ${idx + 1} • ` : ''}#${shortId}</span>
                        <span style="font-size:11px; color:#64748b; font-weight:600;">${timeStr}</span>
                        ${pendingBadge}
                    </div>
                    <strong style="font-size:13px; color:#0f172a;">₹${ord.totalAmount}</strong>
                </div>
                ${itemsLines}
            </div>`;
    }).join('');

    const tabBtn = (id, icon, label) => {
        const active = mode === id;
        return `<button type="button" onclick="setTableSettleMode('${id}')" style="flex:1; padding:10px 8px; border-radius:12px; border:${active ? '1.5px solid #FF6B00' : '1px solid #e2e8f0'}; background:${active ? '#fff7ed' : '#ffffff'}; color:${active ? '#FF6B00' : '#475569'}; font-family:'Poppins',sans-serif; font-size:12px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:5px;">
            <i class="ph-fill ${icon}" style="font-size:15px;"></i> ${label}
        </button>`;
    };

    let paymentBodyHtml = '';
    if (mode === 'cash') {
        paymentBodyHtml = `
            <button type="button" id="btnConfirmTableSettle" onclick="confirmSettleCombinedTable()" style="width:100%; background:linear-gradient(135deg, #16a34a, #15803d); color:#ffffff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 8px 20px rgba(22,163,74,0.28);">
                <i class="ph-bold ph-money" style="font-size:19px;"></i> Settle Full ₹${tblData.totalDue} via Cash
            </button>`;
    } else if (mode === 'upi') {
        paymentBodyHtml = `
            <button type="button" id="btnConfirmTableSettle" onclick="confirmSettleCombinedTable()" style="width:100%; background:linear-gradient(135deg, #2563eb, #1d4ed8); color:#ffffff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 8px 20px rgba(37,99,235,0.28);">
                <i class="ph-bold ph-qr-code" style="font-size:19px;"></i> Settle Full ₹${tblData.totalDue} via UPI
            </button>`;
    } else {
        paymentBodyHtml = `
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; padding:12px; margin-bottom:10px;">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:8px;">
                    <div>
                        <label style="display:block; font-size:11px; font-weight:800; color:#15803d; margin-bottom:4px;">💵 Cash Received (₹)</label>
                        <input type="number" id="qrioSplitCashInput" value="${cashAmt}" min="0" max="${tblData.totalDue}" oninput="onTableSplitInputChange('cash', this.value)" style="width:100%; box-sizing:border-box; padding:10px; border-radius:10px; border:1.5px solid #bbf7d0; background:#ffffff; font-family:'Poppins',sans-serif; font-size:15px; font-weight:800; color:#0f172a; outline:none;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11px; font-weight:800; color:#1d4ed8; margin-bottom:4px;">📲 UPI Received (₹)</label>
                        <input type="number" id="qrioSplitUpiInput" value="${upiAmt}" min="0" max="${tblData.totalDue}" oninput="onTableSplitInputChange('upi', this.value)" style="width:100%; box-sizing:border-box; padding:10px; border-radius:10px; border:1.5px solid #bfdbfe; background:#ffffff; font-family:'Poppins',sans-serif; font-size:15px; font-weight:800; color:#0f172a; outline:none;">
                    </div>
                </div>
                <div id="qrioSplitLiveCheck" style="text-align:center; font-size:11.5px; color:#475569; font-weight:600;">
                    Cash: <strong>₹${cashAmt}</strong> + UPI: <strong>₹${upiAmt}</strong> = <strong>₹${tblData.totalDue}</strong>
                </div>
            </div>
            <button type="button" id="btnConfirmTableSettle" onclick="confirmSettleCombinedTable()" style="width:100%; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; border:none; padding:14px; border-radius:14px; font-family:'Poppins',sans-serif; font-size:14px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 8px 20px rgba(255,107,0,0.28);">
                <i class="ph-bold ph-arrows-split" style="font-size:19px;"></i> Confirm Split Settlement (₹${tblData.totalDue})
            </button>`;
    }

    modal.innerHTML = `
        <div style="background:#ffffff; width:100%; max-width:440px; max-height:90dvh; border-radius:24px; padding:20px; box-sizing:border-box; display:flex; flex-direction:column; box-shadow:0 24px 60px rgba(15,23,42,0.28);">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #f1f5f9; padding-bottom:12px; margin-bottom:12px;">
                <div>
                    <span style="background:#fff7ed; color:#FF6B00; font-size:10.5px; font-weight:800; padding:3px 9px; border-radius:20px;">${tblData.orders.length > 1 ? 'COMBINED TABLE BILL' : 'TABLE BILL'}</span>
                    <h3 style="margin:5px 0 0 0; font-size:18px; font-weight:800; color:#0f172a;">Table #${tableKey} • ${tblData.orders.length} ${tblData.orders.length === 1 ? 'Order' : 'Orders'}</h3>
                </div>
                <div style="display:flex; align-items:center; gap:7px;">
                    <button type="button" onclick="printCombinedTableBill('${tableKey}')" title="Print Bill" style="background:#f8fafc; color:#0f172a; border:1px solid #e2e8f0; padding:8px 11px; border-radius:10px; font-family:'Poppins',sans-serif; font-size:11.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
                        <i class="ph-bold ph-printer" style="font-size:15px;"></i> Bill
                    </button>
                    <button type="button" onclick="document.getElementById('qrioTableSettleModal').remove()" style="width:34px; height:34px; border-radius:10px; border:1px solid #e2e8f0; background:#ffffff; color:#64748b; font-size:16px; font-weight:800; cursor:pointer;">✕</button>
                </div>
            </div>

            <div style="overflow-y:auto; flex:1; padding-right:2px; margin-bottom:12px;">
                ${ordersHtml}
            </div>

            <div style="background:#fff7ed; border:1px solid #fed7aa; border-radius:14px; padding:11px 14px; margin-bottom:12px;">
                ${tblData.discountTotal > 0 ? `<div style="display:flex; justify-content:space-between; font-size:11.5px; color:#15803d; font-weight:700; margin-bottom:3px;"><span>Discount Applied</span><span>− ₹${tblData.discountTotal}</span></div>` : ''}
                ${tblData.gstTotal > 0 ? `<div style="display:flex; justify-content:space-between; font-size:11.5px; color:#7c2d12; font-weight:600; margin-bottom:4px;"><span>Included GST</span><span>₹${tblData.gstTotal}</span></div>` : ''}
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-size:13px; font-weight:800; color:#1e293b;">Grand Payable Total</span>
                    <strong style="font-size:22px; font-weight:900; color:#FF6B00;">₹${tblData.totalDue}</strong>
                </div>
            </div>

            <div style="display:flex; gap:7px; margin-bottom:11px;">
                ${tabBtn('cash', 'ph-money', 'Full Cash')}
                ${tabBtn('upi', 'ph-qr-code', 'Full UPI')}
                ${tabBtn('split', 'ph-arrows-split', 'Split Cash+UPI')}
            </div>

            ${paymentBodyHtml}
        </div>
    `;
};

window.confirmSettleCombinedTable = async () => {
    const { tableKey, mode, cashAmt, upiAmt } = window.activeTableSettleState;
    const tblData = window.getUnpaidOrdersGroupedByTable()[tableKey];
    if (!tblData || tblData.orders.length === 0) return;

    const total = tblData.totalDue;
    if (mode === 'split') {
        if ((Number(cashAmt) + Number(upiAmt)) !== total) {
            alert(`Cash (₹${cashAmt}) + UPI (₹${upiAmt}) ka total ₹${total} hona chahiye!`);
            return;
        }
    }

    const btn = document.getElementById('btnConfirmTableSettle');
    if (btn) {
        btn.disabled = true;
        btn.innerText = 'Settling Table Bill...';
    }

    try {
        let remainingCash = mode === 'cash' ? total : (mode === 'split' ? Number(cashAmt) : 0);
        let remainingUpi = mode === 'upi' ? total : (mode === 'split' ? Number(upiAmt) : 0);
        const settledAtNow = new Date();

        const updates = tblData.orders.map((ord) => {
            const ordAmt = Number(ord.totalAmount) || 0;
            const allocCash = Math.min(ordAmt, remainingCash);
            remainingCash -= allocCash;
            const allocUpi = Math.max(0, ordAmt - allocCash);
            remainingUpi = Math.max(0, remainingUpi - allocUpi);

            let pmLabel = 'Cash';
            if (allocCash > 0 && allocUpi > 0) pmLabel = `Split (Cash ₹${allocCash} + UPI ₹${allocUpi})`;
            else if (allocUpi > 0) pmLabel = 'UPI';

            const curStatus = (ord.status || '').toLowerCase();
            const nextStatus = (curStatus === 'new' || curStatus === 'accepted' || curStatus === 'preparing' || curStatus === 'ready')
                ? 'Served'
                : ord.status;

            return updateDoc(doc(db, "orders", ord.docId), {
                isPaid: true,
                paymentPending: false,
                paymentMethod: pmLabel,
                cashPaidAmount: allocCash,
                upiPaidAmount: allocUpi,
                status: nextStatus,
                paidAt: settledAtNow
            });
        });

        await Promise.all(updates);

        try {
            const restId = window.currentRestaurantId || localStorage.getItem('qrio_rest_id') || '';
            if (restId && tableKey) {
                await updateDoc(doc(db, "group_carts", `${restId}_${tableKey}`), {
                    status: 'ordered',
                    orderedAt: Date.now()
                });
            }
        } catch (e) {}

        const modal = document.getElementById('qrioTableSettleModal');
        if (modal) modal.remove();

        if (typeof window.showToast === 'function') {
            window.showToast(`Table #${tableKey} settled (₹${total}) in Today's Cashbook! ✅`);
        }
        window.renderDailyCashbook();
        window.enhanceTablesViewWithCombinedBilling();
    } catch (err) {
        console.error("Table settle error:", err);
        alert("Settle failed! Check internet connection and try again.");
        if (btn) {
            btn.disabled = false;
            btn.innerText = 'Retry Settlement';
        }
    }
};

window.printCombinedTableBill = (rawTableKey) => {
    const tKey = normalizeAdminTableKey(rawTableKey);
    const tblData = window.getUnpaidOrdersGroupedByTable()[tKey];
    if (!tblData) return;

    const hotelName = (window.getLoggedInRestaurantName ? window.getLoggedInRestaurantName() : '') || 'Restaurant Bill';
    const nowStr = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });

    const mergedItems = {};
    tblData.orders.forEach(ord => {
        (ord.items || []).forEach(it => {
            const k = `${it.name}_${it.variant || ''}_${it.price}`;
            if (!mergedItems[k]) {
                mergedItems[k] = { name: it.name, variant: it.variant || '', price: Number(it.price) || 0, qty: 0 };
            }
            mergedItems[k].qty += Number(it.qty) || 1;
        });
    });

    const itemRows = Object.values(mergedItems).map(it => `
        <tr>
            <td style="padding:5px 0; border-bottom:1px dashed #ddd;">${it.name} ${it.variant}</td>
            <td style="padding:5px 6px; text-align:center; border-bottom:1px dashed #ddd;">${it.qty}</td>
            <td style="padding:5px 0; text-align:right; border-bottom:1px dashed #ddd;">₹${it.price * it.qty}</td>
        </tr>`).join('');

    const printWin = window.open('', '_blank', 'width=380,height=620');
    if (!printWin) {
        alert("Popup blocked! Browser settings mein popups allow karein.");
        return;
    }

    printWin.document.write(`
        <html><head><title>Table #${tKey} Bill</title>
        <style>body{font-family:monospace; padding:16px; max-width:320px; margin:0 auto; color:#111;} table{width:100%; border-collapse:collapse; font-size:12px;}</style>
        </head><body>
            <div style="text-align:center; border-bottom:1px dashed #000; padding-bottom:10px; margin-bottom:10px;">
                <h2 style="margin:0 0 4px 0; font-size:16px;">${hotelName}</h2>
                <div style="font-size:12px; font-weight:bold;">TABLE #${tKey} BILL</div>
                <div style="font-size:11px; margin-top:3px;">${nowStr}</div>
            </div>
            <table>
                <thead><tr style="border-bottom:1px solid #000;"><th style="text-align:left;">Item</th><th>Qty</th><th style="text-align:right;">Amt</th></tr></thead>
                <tbody>${itemRows}</tbody>
            </table>
            <div style="margin-top:10px; border-top:1px dashed #000; padding-top:8px; font-size:12px;">
                ${tblData.discountTotal > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Discount:</span><span>-₹${tblData.discountTotal}</span></div>` : ''}
                ${tblData.gstTotal > 0 ? `<div style="display:flex; justify-content:space-between;"><span>GST:</span><span>₹${tblData.gstTotal}</span></div>` : ''}
                <div style="display:flex; justify-content:space-between; font-size:15px; font-weight:bold; margin-top:6px;">
                    <span>GRAND TOTAL:</span><span>₹${tblData.totalDue}</span>
                </div>
            </div>
            <div style="text-align:center; font-size:11px; margin-top:16px;">Thank you for dining with us!</div>
            <script>window.onload = function(){ window.print(); };<\/script>
        </body></html>
    `);
    printWin.document.close();
};

window.enhanceTablesViewWithCombinedBilling = () => {
    const tablesGrid = document.getElementById('tables-grid');
    if (!tablesGrid) return;

    const grouped = window.getUnpaidOrdersGroupedByTable();
    const activeTables = Object.values(grouped).sort((a, b) => Number(a.tableKey) - Number(b.tableKey));

    let strip = document.getElementById('qrio-unsettled-tables-bar');
    if (activeTables.length === 0) {
        if (strip) strip.remove();
    } else {
        if (!strip) {
            strip = document.createElement('div');
            strip.id = 'qrio-unsettled-tables-bar';
            strip.style.cssText = 'background:#fff7ed; border:1.5px solid #fed7aa; border-radius:16px; padding:12px 14px; margin-bottom:14px; font-family:"Poppins",sans-serif;';
            tablesGrid.parentElement.insertBefore(strip, tablesGrid);
        }

        const chipsHtml = activeTables.map(t => `
            <button type="button" onclick="openTableCombinedSettleModal('${t.tableKey}')" style="background:#ffffff; border:1.5px solid ${t.hasUpiPendingAlert ? '#f59e0b' : '#FF6B00'}; border-radius:12px; padding:8px 12px; display:inline-flex; align-items:center; gap:8px; cursor:pointer; font-family:'Poppins',sans-serif; box-shadow:0 3px 10px rgba(255,107,0,0.08);">
                <span style="font-size:12.5px; font-weight:800; color:#0f172a;">Table #${t.tableKey}</span>
                <span style="background:#fff7ed; color:#FF6B00; font-size:11px; font-weight:800; padding:2px 7px; border-radius:6px;">${t.orders.length} ${t.orders.length === 1 ? 'ord' : 'ords'}</span>
                <strong style="font-size:13px; font-weight:900; color:#16a34a;">₹${t.totalDue}</strong>
                ${t.hasUpiPendingAlert ? `<span style="width:8px; height:8px; border-radius:50%; background:#f59e0b;" title="UPI Verification Pending"></span>` : ''}
            </button>`).join('');

        strip.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <span style="font-size:12px; font-weight:800; color:#9a3412; display:flex; align-items:center; gap:6px;">
                    <i class="ph-fill ph-receipt" style="font-size:16px; color:#FF6B00;"></i> Running Table Bills (${activeTables.length} Active)
                </span>
                <span style="font-size:11px; font-weight:700; color:#7c2d12;">Tap table to combine & settle</span>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">${chipsHtml}</div>
        `;
    }

    Array.from(tablesGrid.children).forEach(card => {
        const headingEl = card.querySelector('h3, h4, strong, b') || card;
        const match = (headingEl.innerText || '').match(/(?:table|tbl|t)?\s*#?-?\s*([a-z0-9]+)/i);
        const tKey = match ? normalizeAdminTableKey(match[1]) : '';
        const tblData = tKey ? grouped[tKey] : null;

        let btn = card.querySelector('.qrio-card-settle-btn');
        if (!tblData) {
            if (btn) btn.remove();
            return;
        }

        if (!btn) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'qrio-card-settle-btn';
            btn.style.cssText = 'width:100%; margin-top:8px; background:linear-gradient(135deg, #FF6B00, #FF3B30); color:#ffffff; border:none; padding:8px 10px; border-radius:10px; font-family:"Poppins",sans-serif; font-size:11.5px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:5px; box-shadow:0 4px 12px rgba(255,107,0,0.22);';
            card.appendChild(btn);
        }

        btn.onclick = (e) => {
            e.stopPropagation();
            window.openTableCombinedSettleModal(tKey);
        };
        btn.innerHTML = `<i class="ph-bold ph-check-circle"></i> Settle ₹${tblData.totalDue} (${tblData.orders.length})`;
    });
};

setupPaymentsNavigationBridge();
window.enhanceTablesViewWithCombinedBilling();

setInterval(() => {
    setupPaymentsNavigationBridge();
    window.enhanceTablesViewWithCombinedBilling();
    const payContainer = document.getElementById('qrio-payments-view');
    if (payContainer && payContainer.style.display !== 'none' && !payContainer.querySelector('.ph-wallet')) {
        window.renderDailyCashbook();
    }
}, 900);