import { APIService } from './core/db-adapter.js';
import { initSession, getSessionData } from './core/session.js';
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { initializeFirestore, getFirestore, collection, onSnapshot, addDoc, getDocs, getDoc, setDoc, deleteDoc, query, orderBy, limit, doc, updateDoc, where } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyDHfU0QaryYKy7zfhFXQdMEqh1KdIApNXY",
    authDomain: "itx-arun-bdf24.firebaseapp.com",
    projectId: "itx-arun-bdf24",
    storageBucket: "itx-arun-bdf24.firebasestorage.app",
    messagingSenderId: "442083262265",
    appId: "1:442083262265:web:3e023b1211f752cb3132e8"
};

const app = initializeApp(firebaseConfig);
let db;
try {
    db = initializeFirestore(app, {
        experimentalAutoDetectLongPolling: true,
        useFetchStreams: false
    });
} catch (e) {
    db = getFirestore(app);
}

// ==========================================
// 🚀 SMART SAAS URL READER (STRICT HOTEL ISOLATION)
// ==========================================
function extractUrlParam(keyList) {
    const searchParams = new URLSearchParams(window.location.search);
    for (const k of keyList) {
        const v = (searchParams.get(k) || '').trim();
        if (v && v !== 'undefined' && v !== 'null') return v;
    }
    if (window.location.hash && window.location.hash.includes('=')) {
        const hashQuery = window.location.hash.replace(/^#[^?]*\??/, '');
        const hashParams = new URLSearchParams(hashQuery);
        for (const k of keyList) {
            const v = (hashParams.get(k) || '').trim();
            if (v && v !== 'undefined' && v !== 'null') return v;
        }
    }
    return '';
}

const rawRestParam = extractUrlParam(['rest', 'restaurantId', 'clientId', 'hotelId']);
if (rawRestParam) {
    try { sessionStorage.setItem('qrio_active_rest_id', rawRestParam); } catch (e) {}
}
const sessionRestParam = (() => {
    try { return (sessionStorage.getItem('qrio_active_rest_id') || '').trim(); } catch (e) { return ''; }
})();
window.currentRestaurantId = rawRestParam || sessionRestParam || null;

// 🔐 RESTAURANT-SCOPED STORAGE KEYS
const REST_KEY = `qrio_${window.currentRestaurantId || 'unassigned'}`;
const STORAGE_KEYS = {
    hotelName: `${REST_KEY}_hotel_name`,
    lockedTable: `${REST_KEY}_locked_table`,
    dinerProfile: `${REST_KEY}_diner_profile`,
    groupMember: `${REST_KEY}_group_member`,
    favs: `${REST_KEY}_favs`,
    cart: `${REST_KEY}_cart`,
    orders: `${REST_KEY}_active_orders`,
    menuCache: `${REST_KEY}_menu_cache`,
    sessionStart: `${REST_KEY}_session_start`
};

window.restoreSavedDinerProfile = () => {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.dinerProfile);
        if (!raw) return;
        const prof = JSON.parse(raw);
        // Expire saved diner profile after 2 hours
        if (prof.savedAt && (Date.now() - prof.savedAt) > 2 * 60 * 60 * 1000) {
            localStorage.removeItem(STORAGE_KEYS.dinerProfile);
            return;
        }
        const nameEl = document.getElementById('customerName');
        const phoneEl = document.getElementById('customerPhone');
        if (nameEl && !nameEl.value.trim() && prof.name && prof.name !== 'N/A') {
            nameEl.value = prof.name;
        }
        if (phoneEl && !phoneEl.value.trim() && prof.phone && prof.phone !== 'N/A') {
            phoneEl.value = prof.phone;
        }
    } catch (e) {}
};

window.applyRestaurantBranding = (name) => {
    const cleanName = (name || '').trim();
    if (!cleanName) return;

    document.title = `${cleanName} - Smart Menu`;

    const loaderBrand = document.getElementById('loader-brand-name');
    if (loaderBrand) loaderBrand.innerText = cleanName;

    const titleSpan = document.getElementById('header-brand-title');
    if (titleSpan) titleSpan.innerText = cleanName;
};

const cachedHotelName = localStorage.getItem(STORAGE_KEYS.hotelName);
if (cachedHotelName) {
    window.applyRestaurantBranding(cachedHotelName);
}

// ==========================================
// ✨ 10-IN-1 RANDOM LUXURY SAAS TAGLINE ENGINE
// ==========================================
window.updateSmartGreeting = () => {
    const greetingEl = document.getElementById('greeting-display');
    if (!greetingEl) return;

    const taglines = [
        { text: "Love At First Bite", icon: "ph-heart", color: "var(--danger)" },
        { text: "Smart • Fast • Delicious", icon: "ph-lightning", color: "var(--warning)" },
        { text: "Good Food • Great Mood", icon: "ph-smiley-wink", color: "var(--green)" },
        { text: "Fresh • Fast • Flavorful", icon: "ph-leaf", color: "var(--green)" },
        { text: "Scan • Order • Enjoy", icon: "ph-qr-code", color: "var(--primary)" },
        { text: "Savor The Flavor", icon: "ph-cooking-pot", color: "var(--warning)" },
        { text: "Crafted With Passion", icon: "ph-star-four", color: "var(--danger)" },
        { text: "Taste • Elegance • Joy", icon: "ph-sparkle", color: "var(--warning)" },
        { text: "Freshly Cooked For You", icon: "ph-chef-hat", color: "var(--primary)" },
        { text: "Feast • Flavor • Fun", icon: "ph-confetti", color: "var(--danger)" }
    ];

    const randomPick = taglines[Math.floor(Math.random() * taglines.length)];
    greetingEl.innerHTML = `${randomPick.text} <i class="ph-fill ${randomPick.icon}" style="color: ${randomPick.color}; margin-left: 2px;"></i>`;
};

window.allDishes = [];
window.dishRatingsMap = {};
window.cardSelectedVariant = {};
window.currentDish = null;
window.currentVariant = 'full';
window.activeCategory = 'All';
window.trendingIds = [];
window.currentOrderType = 'Dine-in';
window.favorites = JSON.parse(localStorage.getItem(STORAGE_KEYS.favs)) || [];
window.cart = JSON.parse(localStorage.getItem(STORAGE_KEYS.cart)) || {};

window.saveCart = () => { localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(window.cart)); };

setTimeout(() => { window.updateGlobalCartUI(); }, 300);

window.closeCoinModal = () => document.getElementById('coinModal').classList.remove('show');
window.toggleTracker = () => document.getElementById('tracker-modal').classList.toggle('show');
window.activeOrderTab = 'live';
window.switchOrderTab = (tab) => {
    window.activeOrderTab = tab;
    const tabLive = document.getElementById('tab-live-orders');
    const tabPast = document.getElementById('tab-past-orders');
    const liveBox = document.getElementById('live-orders-container');
    const pastBox = document.getElementById('past-orders-container');

    if (tabLive) tabLive.classList.toggle('active', tab === 'live');
    if (tabPast) tabPast.classList.toggle('active', tab === 'past');
    if (liveBox) liveBox.style.display = tab === 'live' ? 'grid' : 'none';
    if (pastBox) pastBox.style.display = tab === 'past' ? 'grid' : 'none';
};

window.toggleFavList = () => {
    const modal = document.getElementById('fav-modal');
    if (!modal.classList.contains('show')) window.renderFavList();
    modal.classList.toggle('show');
};

window.closeAlert = () => document.getElementById('customAlert').classList.remove('show');

window.openWaiterPrompt = () => {
    const tableInput = document.getElementById('waiterTableInput');
    if (tableInput && !tableInput.hasAttribute('readonly')) {
        tableInput.value = '';
    }
    document.getElementById('waiterRemarkInput').value = '';
    document.getElementById('waiterPromptModal').classList.add('show');
    window.triggerHapticPop();
};
window.closeWaiterPrompt = () => document.getElementById('waiterPromptModal').classList.remove('show');

window.validRestaurantTables = new Set();
window.restaurantTablesLoaded = false;

function normalizeTableKey(val) {
    const cleaned = String(val || '').trim().replace(/^(?:table|tbl|t)\s*#?-?\s*/i, '').trim();
    if (!cleaned) return '';
    if (/^\d+$/.test(cleaned)) return String(parseInt(cleaned, 10));
    return cleaned.toLowerCase();
}

window.isValidRestaurantTable = (rawVal) => {
    const key = normalizeTableKey(rawVal);
    if (!key) return false;
    if (!window.restaurantTablesLoaded) return true;
    return window.validRestaurantTables.has(key);
};



window.confirmCallWaiter = async () => {
    const rawTable = document.getElementById('waiterTableInput').value;
    const tableNo = normalizeTableKey(rawTable) || String(rawTable || '').trim();
    const remark = document.getElementById('waiterRemarkInput').value || "No remark";
    if (!tableNo) { window.showToast("Please enter a table number!"); return; }
    if (!window.isValidRestaurantTable(tableNo)) {
        window.showToast(`Table #${tableNo} does not exist in this restaurant!`);
        return;
    }
    try {
        await addDoc(collection(db, "waiter_calls"), {
            tableNumber: String(tableNo),
            remark: remark,
            status: "New",
            timestamp: new Date(),
            restaurantId: window.currentRestaurantId
        });
        window.closeWaiterPrompt();
        window.showToast("Waiter is on the way! 🔔");
        window.triggerHapticPop();
    } catch (e) {
        window.showToast("Failed to call waiter.");
    }
};

window.triggerHapticPop = () => {
    try {
        if (navigator.vibrate) navigator.vibrate(22);
    } catch (err) {}
};

window._loadedImageUrls = window._loadedImageUrls || new Set();

// ==========================================
// ✨ 60FPS GPU MOTION, SCROLL-LOCK & BACKDROP-CLOSE ENGINE
// ==========================================
(function injectQrioMotionStyles() {
    if (document.getElementById('qrio-motion-system-css')) return;
    const style = document.createElement('style');
    style.id = 'qrio-motion-system-css';
    style.textContent = `
        @keyframes qrioCardCascade {
            0% { opacity: 0; transform: translateY(14px) scale(0.98); }
            100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes qrioImgShimmer {
            0% { background-position: -200% 0; }
            100% { background-position: 200% 0; }
        }
        @keyframes qrioBadgeShine {
            0%, 72% { transform: translateX(-140%) skewX(-22deg); }
            100% { transform: translateX(240%) skewX(-22deg); }
        }
        @keyframes qrioStepperPop {
            0% { transform: scale(0.86); opacity: 0.7; }
            65% { transform: scale(1.05); opacity: 1; }
            100% { transform: scale(1); opacity: 1; }
        }
        @keyframes qrioCartBounce {
            0% { transform: scale(1); }
            35% { transform: scale(1.2) translateY(-3px); }
            68% { transform: scale(0.94); }
            100% { transform: scale(1); }
        }
        @keyframes qrioPricePop {
            0% { transform: translateY(5px) scale(0.92); opacity: 0.6; }
            60% { transform: translateY(-2px) scale(1.06); opacity: 1; }
            100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        @keyframes qrioRadarPulse {
            0% { box-shadow: 0 0 0 0 rgba(255, 107, 0, 0.45); }
            70% { box-shadow: 0 0 0 11px rgba(255, 107, 0, 0); }
            100% { box-shadow: 0 0 0 0 rgba(255, 107, 0, 0); }
        }
        @keyframes qrioGreenPulse {
            0%, 100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.25); }
            50% { box-shadow: 0 0 0 5px rgba(22, 163, 74, 0.08); }
        }
        @keyframes qrioCheckDraw {
            to { stroke-dashoffset: 0; }
        }
        @keyframes qrioSonarRing {
            0% { transform: scale(0.85); opacity: 0.75; }
            100% { transform: scale(1.85); opacity: 0; }
        }
        @keyframes qrioSuccessCardIn {
            0% { opacity: 0; transform: translateY(24px) scale(0.94); }
            100% { opacity: 1; transform: translateY(0) scale(1); }
        }

        /* 1. Anti-Scroll-Bleed & Modal Scroll Containment */
        html.qrio-modal-open,
        body.qrio-modal-open {
            overflow: hidden !important;
            overscroll-behavior: none !important;
        }
        #tracker-modal,
        #cart-modal,
        #fav-modal,
        #dish-detail-sheet,
        .custom-alert,
        .tracker-content,
        .cart-content,
        .detail-sheet-card,
        #detail-body-scroll,
        #live-orders-container,
        #past-orders-container,
        #cart-items-list,
        #fav-items-list {
            overscroll-behavior: contain !important;
            -webkit-overflow-scrolling: touch;
        }

        /* 2. Staggered Cascade & Tactile Spring Press */
        .dish-card {
            transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease;
        }
        .dish-card.qrio-card-enter {
            animation: qrioCardCascade 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
            animation-delay: calc(var(--stagger-i, 0) * 22ms);
        }
        .dish-card:active {
            transform: scale(0.97) !important;
        }

        /* 3. Zero-Flicker Image Shimmer (Only while loading) */
        .dish-card-img-wrap {
            background: #f1f5f9;
            overflow: hidden;
        }
        .dish-card-img-wrap.is-loading {
            background: linear-gradient(110deg, #f1f5f9 25%, #e2e8f0 37%, #f1f5f9 63%);
            background-size: 200% 100%;
            animation: qrioImgShimmer 1.3s linear infinite;
        }
        .dish-card-img-wrap img {
            opacity: 0;
            transition: opacity 0.25s ease, transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .dish-card-img-wrap img.img-loaded {
            opacity: 1 !important;
        }
        .dish-card:active .dish-card-img-wrap img.img-loaded {
            transform: scale(1.03);
        }

        /* 4. Periodic Glass Shine on 3D AR & Top Badges */
        .card-3d-pill, .card-rating-pill {
            overflow: hidden;
        }
        .card-3d-pill::after, .card-rating-pill::after {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 45%;
            height: 100%;
            background: linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent);
            animation: qrioBadgeShine 3.8s ease-in-out infinite;
            pointer-events: none;
        }

        /* 5. Stepper Morph & Sliding Pills + Search Glow */
        .mini-card-stepper {
            animation: qrioStepperPop 0.22s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .quick-add-btn {
            transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background 0.2s ease;
        }
        .quick-add-btn:active {
            transform: scale(0.86);
        }
        .filter-pill, .card-vpill, .var-btn {
            transition: all 0.22s cubic-bezier(0.22, 1, 0.36, 1) !important;
        }
        #searchInput:focus {
            box-shadow: 0 0 0 3px rgba(255, 107, 0, 0.18) !important;
            border-color: var(--primary) !important;
        }

        /* 6. Compact Frosted-Glass "View in AR / AR Table" Pill */
        #media-toggle,
        #btn-3d-fullsize,
        model-viewer button[slot="ar-button"],
        model-viewer [slot="ar-button"],
        .ar-button,
        #ar-button {
            height: 32px !important;
            min-height: 32px !important;
            max-height: 32px !important;
            padding: 0 12px !important;
            border-radius: 999px !important;
            font-size: 11.5px !important;
            font-weight: 800 !important;
            letter-spacing: 0.2px !important;
            line-height: 1 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 5px !important;
            background: rgba(18, 18, 22, 0.68) !important;
            backdrop-filter: blur(12px) !important;
            -webkit-backdrop-filter: blur(12px) !important;
            color: #ffffff !important;
            border: 1px solid rgba(255, 255, 255, 0.28) !important;
            box-shadow: 0 6px 18px rgba(0, 0, 0, 0.24) !important;
            width: auto !important;
            min-width: 0 !important;
            white-space: nowrap !important;
            overflow: hidden !important;
        }
        #media-toggle.hide,
        #btn-3d-fullsize.hide {
            display: none !important;
        }

        /* 7. Spring Bottom Sheet & Cart Bounce */
        #dish-detail-sheet .detail-sheet-card {
            transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), height 0.3s cubic-bezier(0.22, 1, 0.36, 1) !important;
        }
        .qrio-cart-bounce {
            animation: qrioCartBounce 0.42s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .qrio-price-pop {
            display: inline-block;
            animation: qrioPricePop 0.3s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .tracker-step.active .step-icon {
            animation: qrioRadarPulse 1.7s infinite;
        }
        .qrio-member-ready-glow {
            animation: qrioGreenPulse 2s infinite;
        }
    `;
    document.head.appendChild(style);
})();

// ==========================================
// 🔒 UNIVERSAL BODY SCROLL LOCK & BACKDROP CLICK-TO-CLOSE
// ==========================================
(function initUniversalModalGuard() {
    if (window._qrioModalGuardBound) return;
    window._qrioModalGuardBound = true;

    const MODAL_SELECTOR = '#tracker-modal, #cart-modal, #fav-modal, #dish-detail-sheet, #qrScannerModal, .custom-alert';

    function syncBodyScrollLock() {
        const openModals = Array.from(document.querySelectorAll(MODAL_SELECTOR)).filter(el => el.classList.contains('show'));
        const hasOpen = openModals.length > 0;
        document.documentElement.classList.toggle('qrio-modal-open', hasOpen);
        document.body.classList.toggle('qrio-modal-open', hasOpen);
    }

    const observer = new MutationObserver(() => syncBodyScrollLock());
    if (document.body) {
        observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
    } else {
        window.addEventListener('DOMContentLoaded', () => {
            observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
        });
    }

    function closeSpecificOverlay(overlayEl) {
        if (!overlayEl || !overlayEl.classList.contains('show')) return;
        const id = overlayEl.id || '';

        // Do not close expired session blocker without scanning QR
        if (id === 'customAlert' && (overlayEl.innerText || '').includes('Session Expired')) return;

        if (id === 'dish-detail-sheet' && typeof window.closeDishDetail === 'function') {
            window.closeDishDetail();
        } else if (id === 'qrScannerModal' && typeof window.closeScanner === 'function') {
            window.closeScanner();
        } else if (id === 'ratingModal' && typeof window.closeRatingModal === 'function') {
            window.closeRatingModal();
        } else if (id === 'waiterPromptModal' && typeof window.closeWaiterPrompt === 'function') {
            window.closeWaiterPrompt();
        } else if (id === 'cancelConfirmModal' && typeof window.closeCancelModal === 'function') {
            window.closeCancelModal();
        } else if (id === 'splitPromptModal' && typeof window.closeSplitPrompt === 'function') {
            window.closeSplitPrompt();
        } else if (id === 'chefNoteModal' && typeof window.closeChefNotePrompt === 'function') {
            window.closeChefNotePrompt();
        } else if (id.startsWith('qrio') || id === 'digitalBillModal') {
            overlayEl.remove();
        } else {
            overlayEl.classList.remove('show');
        }
        syncBodyScrollLock();
    }

    document.addEventListener('click', (e) => {
        const overlay = e.target && typeof e.target.closest === 'function' ? e.target.closest(MODAL_SELECTOR) : null;
        if (overlay && e.target === overlay) {
            closeSpecificOverlay(overlay);
        }
    });
})();

window.triggerCartPillBounce = () => {
    const target = document.getElementById('cart-icon-target');
    const navTotal = document.getElementById('nav-cart-total');
    const badgeEl = document.getElementById('cart-count');

    [target, target?.closest('button, a, .nav-item, .floating-cart')].forEach(el => {
        if (!el) return;
        el.classList.remove('qrio-cart-bounce');
        void el.offsetWidth;
        el.classList.add('qrio-cart-bounce');
    });

    [navTotal, badgeEl].forEach(el => {
        if (!el) return;
        el.classList.remove('qrio-price-pop');
        void el.offsetWidth;
        el.classList.add('qrio-price-pop');
    });
};

window.createFlyingDot = (e, dishOrImg = null) => {
    const target = document.getElementById('cart-icon-target');
    if (!target) return;

    if (!e || !e.clientX) {
        window.triggerCartPillBounce();
        return;
    }

    let imgUrl = '';
    if (typeof dishOrImg === 'string') {
        imgUrl = dishOrImg;
    } else if (dishOrImg && typeof dishOrImg === 'object') {
        imgUrl = getDishPrimaryImage(dishOrImg);
    } else if (e.target && typeof e.target.closest === 'function') {
        const cardImg = e.target.closest('.dish-card')?.querySelector('img');
        if (cardImg && cardImg.src) imgUrl = cardImg.src;
    }
    if (!imgUrl && window.currentDish) {
        imgUrl = getDishPrimaryImage(window.currentDish);
    }

    const targetRect = target.getBoundingClientRect();
    const startX = e.clientX - 20;
    const startY = e.clientY - 20;
    const endX = targetRect.left + (targetRect.width / 2) - 20;
    const endY = targetRect.top + (targetRect.height / 2) - 20;

    const flyer = document.createElement('div');
    flyer.style.cssText = `
        position: fixed;
        left: ${startX}px;
        top: ${startY}px;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        z-index: 9999999;
        pointer-events: none;
        border: 2px solid #ffffff;
        box-shadow: 0 8px 20px rgba(255, 107, 0, 0.38);
        background: ${imgUrl ? `url('${imgUrl}') center/cover no-repeat` : 'var(--primary-gradient)'};
        will-change: transform, opacity;
    `;
    document.body.appendChild(flyer);

    const dx = endX - startX;
    const dy = endY - startY;
    const arcLiftY = Math.min(-55, dy * 0.35 - 45);
    const midX = dx * 0.45;

    if (typeof flyer.animate === 'function') {
        const anim = flyer.animate([
            { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
            { transform: `translate3d(${midX}px, ${arcLiftY}px, 0) scale(0.88)`, opacity: 0.96, offset: 0.45 },
            { transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.32)`, opacity: 0.2 }
        ], {
            duration: 560,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards'
        });
        anim.onfinish = () => {
            flyer.remove();
            window.triggerCartPillBounce();
        };
    } else {
        flyer.style.transition = 'transform 0.54s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.54s ease';
        requestAnimationFrame(() => {
            flyer.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.35)`;
            flyer.style.opacity = '0.2';
        });
        setTimeout(() => {
            flyer.remove();
            window.triggerCartPillBounce();
        }, 550);
    }
};

window._toastTimer = null;
window.showToast = (msg) => {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.querySelector('span').innerText = msg;
    toast.classList.add('show');
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => toast.classList.remove('show'), 2100);
};

window.scrollToMenuTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

// ==========================================
// 🥗 VARIANT PRICE & SMART NUTRITION HELPERS
// ==========================================
function getDishVariantPrices(dish) {
    const fullPrice = Number(dish.price) || 0;
    const halfPrice = Number(dish.priceHalf || dish.halfPrice) || 0;
    const piecePrice = Number(dish.pricePiece || dish.piecePrice) || 0;
    return { fullPrice, halfPrice, piecePrice };
}

function getPriceForVariant(dish, variant) {
    const { fullPrice, halfPrice, piecePrice } = getDishVariantPrices(dish);
    if (variant === 'half' && halfPrice > 0) return halfPrice;
    if (variant === 'piece' && piecePrice > 0) return piecePrice;
    return fullPrice;
}

function getVariantLabel(variant) {
    if (variant === 'half') return '(Half)';
    if (variant === 'piece') return '(Per Piece)';
    return '';
}

function getDishNutrition(dish) {
    const name = (dish.name || '').toLowerCase();
    const cat = (dish.category || '').toLowerCase();
    const isNonVeg = dish.foodType === 'Non-Veg' || cat.includes('non') || (dish.emoji && dish.emoji.includes('🔴'));

    let prepTime = dish.prepTime ? String(dish.prepTime).trim() : '';
    let calories = dish.calories ? String(dish.calories).trim() : '';
    let protein = dish.protein ? String(dish.protein).trim() : '';
    let serving = dish.serving ? String(dish.serving).trim() : '';
    let ingredients = [];

    if (Array.isArray(dish.ingredients) && dish.ingredients.length > 0) {
        ingredients = dish.ingredients;
    } else if (typeof dish.ingredients === 'string' && dish.ingredients.trim()) {
        ingredients = dish.ingredients.split(',').map(s => s.trim()).filter(Boolean);
    }

    const isCustom = Boolean(dish.calories || dish.protein || dish.prepTime || ingredients.length > 0);

    if (!prepTime) {
        if (cat.includes('drink')) prepTime = '5 mins';
        else if (cat.includes('dessert')) prepTime = '8 mins';
        else if (cat.includes('bread')) prepTime = '10 mins';
        else if (cat.includes('starter')) prepTime = '15 mins';
        else prepTime = '20 mins';
    }

    if (!calories || !protein) {
        if (name.includes('paneer')) {
            calories = calories || '380 kcal';
            protein = protein || '21g';
        } else if (name.includes('chicken') || name.includes('tandoori')) {
            calories = calories || '410 kcal';
            protein = protein || '32g';
        } else if (name.includes('mutton') || name.includes('keema')) {
            calories = calories || '490 kcal';
            protein = protein || '29g';
        } else if (name.includes('biryani') || cat.includes('rice')) {
            calories = calories || '440 kcal';
            protein = protein || (isNonVeg ? '24g' : '12g');
        } else if (name.includes('dal')) {
            calories = calories || '290 kcal';
            protein = protein || '14g';
        } else if (cat.includes('bread') || name.includes('naan') || name.includes('roti')) {
            calories = calories || '180 kcal';
            protein = protein || '5g';
        } else if (cat.includes('drink') || name.includes('shake') || name.includes('lassi')) {
            calories = calories || '190 kcal';
            protein = protein || '6g';
        } else if (cat.includes('dessert') || name.includes('gulab') || name.includes('ice')) {
            calories = calories || '260 kcal';
            protein = protein || '4g';
        } else {
            calories = calories || (isNonVeg ? '390 kcal' : '310 kcal');
            protein = protein || (isNonVeg ? '26g' : '11g');
        }
    }

    if (!serving) {
        serving = (cat.includes('bread') || cat.includes('drink')) ? '1 Pax' : '1-2 Pax';
    }

    if (ingredients.length === 0) {
        if (name.includes('paneer')) ingredients = ['Fresh Cottage Cheese', 'Rich Tomato Gravy', 'Cashew Paste', 'Aromatic Spices', 'Fresh Cream'];
        else if (name.includes('chicken')) ingredients = ['Tender Chicken', 'Yogurt Marinade', 'Garam Masala', 'Ginger & Garlic', 'Fresh Coriander'];
        else if (name.includes('biryani')) ingredients = ['Aged Basmati Rice', 'Saffron & Mint', 'Caramelized Onions', 'Whole Spices', 'Pure Ghee'];
        else if (name.includes('dal')) ingredients = ['Slow-Cooked Lentils', 'Desi Ghee Tadka', 'Cumin & Garlic', 'Tomato Puree'];
        else if (cat.includes('drink')) ingredients = ['Chilled Base', 'Natural Extracts', 'Crushed Ice', 'Fresh Garnish'];
        else if (cat.includes('dessert')) ingredients = ['Pure Milk Solids', 'Cardamom', 'Saffron Strands', 'Roasted Nuts'];
        else ingredients = ['Farm-Fresh Produce', 'Chef Signature Spices', 'Cold-Pressed Oil', 'Fresh Herbs'];
    }

    return { prepTime, calories, protein, serving, ingredients, isCustom };
}

function getDishPrimaryImage(dish) {
    if (Array.isArray(dish.images) && dish.images.length > 0 && dish.images[0]) return dish.images[0];
    if (dish.photo1 && dish.photo1.trim()) return dish.photo1;
    if (dish.image && dish.image.trim()) return dish.image;
    if (dish.imageUrl && dish.imageUrl.trim()) return dish.imageUrl;
    return "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=700&q=80";
}

function getDishAllImages(dish) {
    let list = [];
    if (Array.isArray(dish.images) && dish.images.length > 0) {
        list = dish.images.filter(u => u && typeof u === 'string' && u.trim() !== '');
    } else {
        list = [dish.photo1, dish.photo2, dish.photo3, dish.photo4, dish.image, dish.imageUrl]
            .filter(u => u && typeof u === 'string' && u.trim() !== '');
    }
    const unique = [...new Set(list.map(u => u.trim()))];
    if (unique.length === 0) return [getDishPrimaryImage(dish)];
    return unique.slice(0, 4);
}

// ==========================================
// 🎞️ SMART VIEWPORT LEFT-TO-RIGHT CARD PHOTO SLIDER
// ==========================================
(function initSmartCardPhotoSlider() {
    if (window._qrioCardSliderReady) return;
    window._qrioCardSliderReady = true;

    if (!document.getElementById('qrio-card-slider-css')) {
        const st = document.createElement('style');
        st.id = 'qrio-card-slider-css';
        st.textContent = `
            .qrio-slide-stage {
                position: relative;
                width: 100%;
                height: 100%;
                overflow: hidden;
            }
            .qrio-slide-stage img.qrio-slide-img {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                object-fit: cover;
                will-change: transform;
                transition: transform 0.46s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease;
            }
            .qrio-slide-dots {
                position: absolute;
                bottom: 8px;
                left: 50%;
                transform: translateX(-50%);
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 3px 7px;
                border-radius: 999px;
                background: rgba(15, 23, 42, 0.42);
                backdrop-filter: blur(6px);
                -webkit-backdrop-filter: blur(6px);
                z-index: 4;
                pointer-events: none;
            }
            .qrio-slide-dot {
                width: 4px;
                height: 4px;
                border-radius: 999px;
                background: rgba(255, 255, 255, 0.55);
                transition: width 0.28s cubic-bezier(0.22, 1, 0.36, 1), background 0.28s ease;
            }
            .qrio-slide-dot.active {
                width: 12px;
                background: #ffffff;
            }
        `;
        document.head.appendChild(st);
    }

    window._visibleSliderCards = new Set();
    window._failedImageUrls = window._failedImageUrls || new Set();
    window._sliderBusy = false;

    const io = ('IntersectionObserver' in window)
        ? new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    window._visibleSliderCards.add(entry.target);
                } else {
                    window._visibleSliderCards.delete(entry.target);
                }
            });
        }, { threshold: 0.45 })
        : null;

    window.slideCardPhotoTo = function(card, step = 1) {
        if (!card || !card.isConnected || card.dataset.sliding === '1') return;
        const imgs = card._sliderImages;
        if (!Array.isArray(imgs) || imgs.length <= 1) return;

        const total = imgs.length;
        const curIdx = Number(card.dataset.slideIdx || 0);
        let nextIdx = (curIdx + step + total) % total;

        // Skip any broken image URL
        let attempts = 0;
        while (window._failedImageUrls.has(imgs[nextIdx]) && attempts < total) {
            nextIdx = (nextIdx + (step >= 0 ? 1 : -1) + total) % total;
            attempts++;
        }
        if (nextIdx === curIdx || window._failedImageUrls.has(imgs[nextIdx])) return;

        const nextUrl = imgs[nextIdx];
        const stage = card.querySelector('.qrio-slide-stage');
        const currentImg = stage ? stage.querySelector('img.qrio-slide-img') : null;
        if (!stage || !currentImg) return;

        card.dataset.sliding = '1';

        const runTransition = () => {
            if (!card.isConnected) return;
            window._loadedImageUrls.add(nextUrl);

            const incoming = document.createElement('img');
            incoming.src = nextUrl;
            incoming.alt = currentImg.alt || '';
            incoming.className = 'qrio-slide-img img-loaded';
            incoming.style.transition = 'none';
            incoming.style.transform = step >= 0 ? 'translate3d(100%, 0, 0)' : 'translate3d(-100%, 0, 0)';
            stage.appendChild(incoming);

            // Force reflow before starting GPU slide
            void incoming.offsetWidth;

            incoming.style.transition = 'transform 0.46s cubic-bezier(0.22, 1, 0.36, 1)';
            currentImg.style.transition = 'transform 0.46s cubic-bezier(0.22, 1, 0.36, 1)';

            incoming.style.transform = 'translate3d(0, 0, 0)';
            currentImg.style.transform = step >= 0 ? 'translate3d(-100%, 0, 0)' : 'translate3d(100%, 0, 0)';

            card.dataset.slideIdx = String(nextIdx);
            card.dataset.lastSlideAt = String(Date.now());

            card.querySelectorAll('.qrio-slide-dot').forEach((d, i) => {
                d.classList.toggle('active', i === nextIdx);
            });

            setTimeout(() => {
                if (currentImg && currentImg.parentNode === stage) currentImg.remove();
                if (card.isConnected) delete card.dataset.sliding;
            }, 490);
        };

        if (window._loadedImageUrls.has(nextUrl)) {
            runTransition();
        } else {
            const preloader = new Image();
            preloader.onload = () => runTransition();
            preloader.onerror = () => {
                window._failedImageUrls.add(nextUrl);
                if (card.isConnected) delete card.dataset.sliding;
            };
            preloader.src = nextUrl;
        }
    };

    window.registerCardPhotoSlider = function(card, imagesList) {
        if (!card || !Array.isArray(imagesList) || imagesList.length <= 1) return;
        card._sliderImages = imagesList;
        card.dataset.slideIdx = '0';
        card.dataset.lastSlideAt = String(Date.now() - Math.floor(Math.random() * 1800));

        if (io) io.observe(card);
        else window._visibleSliderCards.add(card);

        // Optional manual touch swipe on multi-photo card
        const imgWrap = card.querySelector('.dish-card-img-wrap');
        if (imgWrap && !imgWrap.dataset.swipeBound) {
            imgWrap.dataset.swipeBound = 'true';
            let sx = 0, sy = 0;
            imgWrap.addEventListener('touchstart', (e) => {
                if (!e.touches || !e.touches[0]) return;
                sx = e.touches[0].clientX;
                sy = e.touches[0].clientY;
            }, { passive: true });

            imgWrap.addEventListener('touchend', (e) => {
                if (!e.changedTouches || !e.changedTouches[0]) return;
                const dx = e.changedTouches[0].clientX - sx;
                const dy = e.changedTouches[0].clientY - sy;
                if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) {
                    card.dataset.justSwiped = '1';
                    setTimeout(() => { delete card.dataset.justSwiped; }, 260);
                    window.slideCardPhotoTo(card, dx < 0 ? 1 : -1);
                }
            }, { passive: true });
        }
    };

    // Gentle round-robin scheduler: slides ONLY 1 visible card every 1.8s
    setInterval(() => {
        if (document.hidden) return;
        if (document.body && document.body.classList.contains('qrio-modal-open')) return;

        const now = Date.now();
        const candidates = [];
        window._visibleSliderCards.forEach(card => {
            if (!card || !card.isConnected) {
                window._visibleSliderCards.delete(card);
                return;
            }
            if (card.dataset.sliding === '1') return;
            const lastAt = Number(card.dataset.lastSlideAt || 0);
            if (now - lastAt >= 3600) {
                candidates.push(card);
            }
        });

        if (candidates.length === 0) return;
        // Pick the card that has waited longest so cards rotate one-by-one calmly
        candidates.sort((a, b) => Number(a.dataset.lastSlideAt || 0) - Number(b.dataset.lastSlideAt || 0));
        window.slideCardPhotoTo(candidates[0], 1);
    }, 1800);
})();

function isDishOutOfStock(d) {
    return d.status === 'out_of_stock' || d.isAvailable === false || d.inStock === false || d.available === false;
}

// ==========================================
// ❤️ FAVORITES ENGINE
// ==========================================
window.toggleFavIcon = (e) => {
    e.stopPropagation();
    window.triggerHapticPop();
    const btn = e.currentTarget;
    if (!window.currentDish) return;
    const dishId = window.currentDish.id;
    if (window.favorites.includes(dishId)) {
        window.favorites = window.favorites.filter(id => id !== dishId);
        btn.style.color = '#71717A';
        window.showToast("Removed from Favorites");
    } else {
        window.favorites.push(dishId);
        btn.style.color = 'var(--danger)';
        window.showToast("Added to Favorites! ❤️");
    }
    localStorage.setItem(STORAGE_KEYS.favs, JSON.stringify(window.favorites));
    if (document.getElementById('fav-modal').classList.contains('show')) window.renderFavList();
};

window.renderFavList = () => {
    const list = document.getElementById('fav-items-list');
    list.innerHTML = '';
    if (window.favorites.length === 0) {
        list.innerHTML = '<div style="text-align:center; padding:40px 0;"><i class="ph-fill ph-heart-break" style="font-size:40px; color:var(--text-sub); opacity:0.35; margin-bottom:10px;"></i><p style="color:var(--text-sub); font-weight:600; margin:0;">No favorites yet!</p></div>';
        return;
    }
    window.favorites.forEach(favId => {
        const dish = window.allDishes.find(d => d.id === favId);
        if (dish) {
            const imgBg = getDishPrimaryImage(dish);
            list.innerHTML += `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:14px; border:1px solid var(--border-light); border-radius:16px; margin-bottom:10px; background:var(--white); box-shadow:var(--shadow-soft);">
                <div style="display:flex; align-items:center; gap:12px; flex:1; cursor:pointer;" onclick="loadDishFromFav('${dish.id}')">
                    <div style="width:52px; height:52px; border-radius:12px; background:url('${imgBg}') center/cover; background-color:#eee;"></div>
                    <div><b style="font-size:14px; color:var(--text-main);">${dish.name}</b><div style="font-size:13px; color:var(--primary); font-weight:800;">₹${dish.price}</div></div>
                </div>
                <button type="button" onclick="quickAddFav('${dish.id}')" style="background:var(--primary-soft); color:var(--primary); border:none; padding:8px 15px; border-radius:12px; font-weight:800; cursor:pointer; font-size:12px; display:flex; align-items:center; gap:4px;"><i class="ph-bold ph-plus"></i> ADD</button>
            </div>`;
        }
    });
};

window.loadDishFromFav = (id) => {
    const dish = window.allDishes.find(d => d.id === id);
    if (dish) {
        window.toggleFavList();
        window.openDishDetail(dish);
    }
};

window.quickAddFav = (id) => {
    const dish = window.allDishes.find(d => d.id === id);
    if (!dish) return;
    if (window.isGroupCartActive && window.isGroupCartActive()) {
        window.groupCartAddItem(dish, 'full');
        return;
    }
    const key = `${dish.id}_full`;
    if (window.cart[key]) window.cart[key].qty++;
    else window.cart[key] = { id: dish.id, name: dish.name, price: Number(dish.price) || 0, variant: '', qty: 1 };
    window.saveCart();
    window.triggerHapticPop();
    window.showToast("Added to Cart!");
    window.updateGlobalCartUI();
    window.applyFilters();
    if (window.currentDish && window.currentDish.id === id) window.checkCartForCurrentDish();
};

// ==========================================
// 🌐 MULTI-LANGUAGE & VOICE SEARCH
// ==========================================
const i18n = {
    en: { add: "ADD", cartTitle: "Your Cart", place: "Place Order", totalPay: "Total to Pay", alertOk: "OK, Got it", search: "Search dishes, biryani, paneer...", trackTitle: "My Orders", trackBtn: "Orders", waiterTitle: "Call Waiter", waiterCancel: "Cancel", waiterCall: "Call Now", waiterInput: "Enter Table Number" },
    hi: { add: "जोड़ें", cartTitle: "आपकी कार्ट", place: "ऑर्डर दें", totalPay: "कुल भुगतान", alertOk: "ठीक है", search: "डिश खोजें...", trackTitle: "मेरे ऑर्डर", trackBtn: "ऑर्डर", waiterTitle: "वेटर बुलाएं", waiterCancel: "रद्द करें", waiterCall: "कॉल करें", waiterInput: "टेबल नंबर दर्ज करें" }
};

let currentLang = 'en';
window.setLanguage = (l) => {
    currentLang = l;
    const btnEn = document.getElementById('btn-en');
    const btnHi = document.getElementById('btn-hi');
    if (btnEn) btnEn.classList.toggle('active', l === 'en');
    if (btnHi) btnHi.classList.toggle('active', l === 'hi');

    const addBtn = document.getElementById('btn-add-new');
    if (addBtn) addBtn.innerHTML = `${i18n[l].add} <i class="ph-bold ph-plus"></i>`;
    const cartTitle = document.getElementById('cart-title-text');
    if (cartTitle) cartTitle.innerHTML = `<i class="ph-fill ph-shopping-bag"></i> ${i18n[l].cartTitle}`;
    const checkoutBtn = document.getElementById('checkoutBtn');
    if (checkoutBtn) checkoutBtn.innerHTML = `${i18n[l].place} <i class="ph-bold ph-arrow-right"></i>`;
    const billTotalText = document.getElementById('bill-total-text');
    if (billTotalText) billTotalText.innerText = i18n[l].totalPay;
    const alertOk = document.getElementById('btn-alert-ok');
    if (alertOk) alertOk.innerText = i18n[l].alertOk;
    const searchInput = document.getElementById('searchInput');
    if (searchInput) searchInput.placeholder = i18n[l].search;
    const trackTitle = document.getElementById('tracker-title-text');
    if (trackTitle) trackTitle.innerHTML = `<i class="ph-fill ph-receipt"></i> ${i18n[l].trackTitle}`;
    const trackBtnText = document.getElementById('track-btn-text');
    if (trackBtnText) trackBtnText.innerHTML = `<i class="ph-fill ph-package"></i> ${i18n[l].trackBtn}`;
    const waiterTitle = document.getElementById('waiterTitleText');
    if (waiterTitle) waiterTitle.innerText = i18n[l].waiterTitle;
    const waiterCancel = document.getElementById('waiterCancelBtn');
    if (waiterCancel) waiterCancel.innerText = i18n[l].waiterCancel;
    const waiterCall = document.getElementById('waiterCallBtn');
    if (waiterCall) waiterCall.innerText = i18n[l].waiterCall;

    window.setOrderType(window.currentOrderType);
    window.updateGlobalCartUI();
};

window.startVoiceSearch = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { window.showToast("Voice search not supported"); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = currentLang === 'hi' ? 'hi-IN' : 'en-US';
    const micBtn = document.getElementById('micBtn');
    micBtn.classList.add('listening');
    window.triggerHapticPop();
    recognition.start();
    recognition.onresult = (e) => {
        document.getElementById('searchInput').value = e.results[0][0].transcript;
        window.applyFilters();
    };
    recognition.onspeechend = () => { micBtn.classList.remove('listening'); };
    recognition.onerror = () => { micBtn.classList.remove('listening'); };
};

window.setOrderType = (type) => {
    window.currentOrderType = type;
    document.getElementById('btn-dinein').classList.toggle('active', type === 'Dine-in');
    document.getElementById('btn-takeaway').classList.toggle('active', type === 'Takeaway');
    const tableInput = document.getElementById('tableNumber');
    const nameInput = document.getElementById('customerName');
    if (type === 'Takeaway') {
        tableInput.style.display = 'none';
        tableInput.required = false;
        nameInput.placeholder = currentLang === 'hi' ? "आपका नाम (पैक करने के लिए ज़रूरी) *" : "Your Name (Required for Takeaway) *";
        nameInput.required = true;
    } else {
        tableInput.style.display = 'block';
        tableInput.required = true;
        nameInput.placeholder = currentLang === 'hi' ? "आपका नाम (वैकल्पिक)" : "Your Name (Optional)";
        nameInput.required = false;
    }
};

// ==========================================
// 🔍 FULLSCREEN PHOTO VIEWER & 3D AR TOGGLE
// ==========================================
let pzInstance = null;
let fsImages = [];
let fsCurrentIndex = 0;

window.openFullscreen = (index, imagesList) => {
    fsImages = Array.isArray(imagesList) && imagesList.length > 0
        ? imagesList
        : (window.currentDish && window.currentDish.images ? window.currentDish.images : [getDishPrimaryImage(window.currentDish)]);
    fsCurrentIndex = index || 0;
    document.getElementById('fs-viewer').classList.add('show');
    window.updateFsImage();
    history.pushState({ fsOpen: true }, "", "#photo");
};

window.updateFsImage = () => {
    const img = document.getElementById('fs-img');
    if (pzInstance) { pzInstance.dispose(); pzInstance = null; }
    img.style.transform = '';
    img.onload = () => { pzInstance = panzoom(img, { maxZoom: 5, minZoom: 1, bounds: true, boundsPadding: 0 }); };
    img.src = fsImages[fsCurrentIndex];
    const prevBtn = document.querySelector('.fs-prev');
    const nextBtn = document.querySelector('.fs-next');
    if (fsImages.length <= 1) {
        prevBtn.classList.add('hide');
        nextBtn.classList.add('hide');
    } else {
        prevBtn.classList.remove('hide');
        nextBtn.classList.remove('hide');
    }
    const dotsContainer = document.getElementById('fs-dots');
    dotsContainer.innerHTML = '';
    if (fsImages.length > 1) {
        fsImages.forEach((_, idx) => {
            const dot = document.createElement('div');
            dot.className = `fs-dot ${idx === fsCurrentIndex ? 'active' : ''}`;
            dotsContainer.appendChild(dot);
        });
    }
};

window.navigateFs = (direction) => {
    fsCurrentIndex += direction;
    if (fsCurrentIndex < 0) fsCurrentIndex = fsImages.length - 1;
    if (fsCurrentIndex >= fsImages.length) fsCurrentIndex = 0;
    window.updateFsImage();
};

window.closeFullscreen = (e) => {
    if (e) e.stopPropagation();
    document.getElementById('fs-viewer').classList.remove('show');
    if (pzInstance) { pzInstance.dispose(); pzInstance = null; }
    if (window.location.hash === "#photo") history.back();
};

window.addEventListener('popstate', () => {
    if (document.getElementById('fs-viewer').classList.contains('show')) {
        document.getElementById('fs-viewer').classList.remove('show');
        if (pzInstance) { pzInstance.dispose(); pzInstance = null; }
    } else if (document.getElementById('dish-detail-sheet').classList.contains('show')) {
        window.closeDishDetail();
    }
});

let touchStartX = 0;
let touchEndX = 0;
const fsViewer = document.getElementById('fs-viewer');
fsViewer.addEventListener('touchstart', e => { touchStartX = e.changedTouches[0].screenX; }, { passive: true });
fsViewer.addEventListener('touchend', e => {
    touchEndX = e.changedTouches[0].screenX;
    if (fsImages.length > 1) {
        let currentScale = pzInstance ? pzInstance.getTransform().scale : 1;
        if (currentScale <= 1.1) {
            const threshold = 50;
            if (touchEndX < touchStartX - threshold) window.navigateFs(1);
            if (touchEndX > touchStartX + threshold) window.navigateFs(-1);
        }
    }
}, { passive: true });

window.toggleMedia = () => {
    const slider = document.getElementById('photo-slider');
    const toggleBtn = document.getElementById('media-toggle');
    const fullBtn = document.getElementById('btn-3d-fullsize');
    const viewer = document.querySelector('#ar-viewer');
    const progressWrap = document.getElementById('ar-progress-wrap');
    const updateBar = document.getElementById('update-bar');
    const progressText = document.getElementById('ar-progress-text');

    if (slider.classList.contains('hide')) {
        slider.classList.remove('hide');
        if (viewer) viewer.style.display = 'none';
        if (fullBtn) fullBtn.classList.add('hide');
        if (typeof window.set3DFullSize === 'function') window.set3DFullSize(false);
        toggleBtn.innerHTML = '<i class="ph-fill ph-cube"></i> View 3D';
    } else {
        slider.classList.add('hide');
        if (fullBtn) fullBtn.classList.remove('hide');
        if (viewer) {
            if (updateBar) updateBar.style.width = '0%';
            if (progressText) progressText.innerText = 'Loading 3D Model... 0%';
            if (progressWrap) {
                progressWrap.style.display = 'flex';
                progressWrap.style.opacity = '1';
            }

            if (!viewer.dataset.progressBound) {
                viewer.dataset.progressBound = 'true';
                viewer.addEventListener('progress', (e) => {
                    const pct = Math.min(100, Math.round((e.detail.totalProgress || 0) * 100));
                    const bar = document.getElementById('update-bar');
                    const txt = document.getElementById('ar-progress-text');
                    const wrap = document.getElementById('ar-progress-wrap');
                    if (bar) bar.style.width = pct + '%';
                    if (txt) txt.innerText = `Loading 3D Model... ${pct}%`;
                    if (pct >= 100 && wrap) {
                        wrap.style.opacity = '0';
                        setTimeout(() => { wrap.style.display = 'none'; }, 250);
                    }
                });
                viewer.addEventListener('load', () => {
                    const bar = document.getElementById('update-bar');
                    const wrap = document.getElementById('ar-progress-wrap');
                    if (bar) bar.style.width = '100%';
                    if (wrap) {
                        wrap.style.opacity = '0';
                        setTimeout(() => { wrap.style.display = 'none'; }, 250);
                    }
                });
                viewer.addEventListener('error', () => {
                    const txt = document.getElementById('ar-progress-text');
                    if (txt) txt.innerText = 'Unable to load 3D model';
                });
            }

            viewer.style.display = 'block';
            viewer.src = viewer.getAttribute('data-src');
        }
        toggleBtn.innerHTML = '<i class="ph-fill ph-image"></i> View Photos';
    }
};

// ==========================================
// 📈 MULTI-TRACKER & DYNAMIC HEADER BUTTON
// ==========================================
let activeOrderListeners = {};
let activeOrderData = {};

window.listenToLiveOrder = function(orderId) {
    if (activeOrderListeners[orderId]) return;
    activeOrderListeners[orderId] = onSnapshot(doc(db, "orders", orderId), (d) => {
        if (!d.exists()) return;
        activeOrderData[orderId] = d.data();
        window.renderMultiTracker();
    });
};

window.renderMultiTracker = function() {
    const liveContainer = document.getElementById('live-orders-container');
    const pastContainer = document.getElementById('past-orders-container');

    if (liveContainer) {
        liveContainer.style.display = window.activeOrderTab === 'live' ? 'grid' : 'none';
        liveContainer.style.gridTemplateColumns = 'repeat(auto-fill, minmax(270px, 1fr))';
        liveContainer.style.gap = '15px';
        liveContainer.style.alignItems = 'start';
        liveContainer.innerHTML = '';
    }
    if (pastContainer) {
        pastContainer.style.display = window.activeOrderTab === 'past' ? 'grid' : 'none';
        pastContainer.style.gridTemplateColumns = 'repeat(auto-fill, minmax(270px, 1fr))';
        pastContainer.style.gap = '15px';
        pastContainer.style.alignItems = 'start';
        pastContainer.innerHTML = '';
    }

    const trackBtn = document.getElementById('btn-track-order');
    const trackBtnText = document.getElementById('track-btn-text');
    const pulse = document.getElementById('track-badge-pulse');

    let showTrackBtn = false;
    let showPulse = false;
    let activeOrdersList = [];
    try { activeOrdersList = JSON.parse(localStorage.getItem(STORAGE_KEYS.orders) || '[]'); } catch (e) { activeOrdersList = []; }
    let newActiveList = [];
    let highestStatusLevel = -1;
    let todayValidOrders = [];
    let todayUnpaidOrders = [];

    activeOrdersList.forEach(id => {
        const data = activeOrderData[id];
        if (!data) { newActiveList.push(id); return; }

        let statusRaw = data.status;
        newActiveList.push(id);

        let isNew = (statusRaw === 'New');
        let isAcc = (statusRaw === 'Accepted');
        let isPrep = (statusRaw === 'Preparing');
        let isReady = (statusRaw === 'Ready');
        let isServed = (statusRaw === 'Served');
        let isCanc = (statusRaw === 'Cancelled');
        let isDone = isServed;

        if (!isCanc) showTrackBtn = true;
        if (isNew || isPrep || isAcc || isReady) showPulse = true;

        let currentLevel = -1;
        if (isNew) currentLevel = 0;
        if (isAcc) currentLevel = 1;
        if (isPrep) currentLevel = 2;
        if (isReady) currentLevel = 3;
        if (currentLevel > highestStatusLevel) highestStatusLevel = currentLevel;

        let isToday = false;
        if (data.timestamp) {
            const d = data.timestamp.toDate();
            const t = new Date();
            isToday = d.getDate() === t.getDate() && d.getMonth() === t.getMonth() && d.getFullYear() === t.getFullYear();
        } else {
            isToday = true;
        }

        if (isToday && !isCanc) {
            todayValidOrders.push({ id, ...data });
            if (data.isPaid !== true) {
                todayUnpaidOrders.push({ id, ...data });
            }
        }

        let itemsList = (data.items || []).map(i => `<span style="display:block; padding:4px 0; border-bottom:1px solid var(--border-light);"><b>${i.qty}x</b> ${i.name} ${i.variant || ''}</span>`).join('');

        let orderTime = '';
        if (data.timestamp) {
            const d = data.timestamp.toDate();
            const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
            orderTime = `<span style="font-weight: 700;">${isToday ? 'Today' : d.toLocaleDateString()}</span>, ${timeStr}`;
        }

        let actionHtml = '';
        let upiButtonHtml = '';
        if (data.isPaid === true) {
            upiButtonHtml = `
            <div style="margin-top: 15px; background: rgba(22, 163, 74, 0.12); color: var(--green); border: 1px solid var(--green); padding: 10px; border-radius: 12px; font-weight: 800; font-size: 13px; text-align: center; display: flex; justify-content: center; align-items: center; gap: 6px;">
                <i class="ph-bold ph-check-circle" style="font-size: 16px;"></i> Payment Verified & Paid
            </div>`;
        } else if (data.paymentPending === true && !isCanc) {
            upiButtonHtml = `
            <div style="margin-top: 15px; background: rgba(245, 158, 11, 0.12); color: var(--warning); border: 1px dashed var(--warning); padding: 10px; border-radius: 12px; font-weight: 700; font-size: 12px; text-align: center; display: flex; justify-content: center; align-items: center; gap: 6px;">
                <i class="ph-bold ph-hourglass-high" style="font-size: 16px;"></i> Verification Pending... Waiting for Restaurant
            </div>`;
        } else if (!isCanc) {
            upiButtonHtml = `
            <div style="margin-top: 15px; padding-top: 15px; border-top: 1px dashed var(--border-light);">
                <button type="button" onclick="payBillViaUPI('${id}', ${data.totalAmount})" style="width: 100%; background: var(--green); color: white; border: none; padding: 12px; border-radius: 12px; font-weight: 800; font-size: 14px; cursor: pointer; box-shadow: 0 4px 15px rgba(22, 163, 74, 0.3); display: flex; justify-content: center; align-items: center; gap: 8px;">
                    <i class="ph-bold ph-wallet" style="font-size: 18px;"></i> Pay ₹${data.totalAmount} via UPI
                </button>
                <div style="text-align: center; font-size: 10px; color: var(--text-sub); margin-top: 8px; font-weight: 600;">(Or pay by Cash at the counter)</div>
            </div>`;
        }

        if (isNew) actionHtml = `<button type="button" onclick="cancelCustomerOrder('${id}')" style="background:#FFE5E5; color:var(--danger); border:1px solid var(--danger); padding:8px 16px; border-radius:50px; font-size:12px; font-weight:700; cursor:pointer; display:inline-block; margin-top:10px;">Cancel ❌</button>`;
        else if (isPrep) {
            let eta = (data.items ? data.items.length : 1) * 5;
            actionHtml = `<div style="background:rgba(245, 158, 11, 0.1); color:var(--warning); padding:10px; border-radius:12px; font-size:13px; font-weight:700; text-align:center; margin-top:15px; border:1px dashed var(--warning);">⏳ ETA: ${eta} - ${eta + 5} Mins</div>`;
        } else if (isDone) actionHtml = `<div style="background:rgba(22, 163, 74, 0.1); color:var(--green); border:1px dashed var(--green); padding:10px; border-radius:12px; font-size:12px; font-weight:700; text-align:center; margin-top:15px; margin-bottom:10px;">🎉 Enjoy your meal!</div>`;
        else if (isCanc) actionHtml = `<div style="background:var(--bg-light); color:var(--text-sub); padding:10px; border-radius:12px; font-size:13px; font-weight:700; text-align:center; margin-top:15px;">Order Cancelled</div>`;

        actionHtml += upiButtonHtml;

        let cardBg = isDone ? 'var(--light-green)' : 'var(--white)';
        let cardBorder = isDone ? '1px solid var(--green)' : '1px solid var(--border-light)';

        let cardHtml = `
        <div style="background:${cardBg}; border:${cardBorder}; border-radius: 20px; padding: 18px; text-align: left; box-shadow: var(--shadow-soft);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; border-bottom: 1px solid var(--border-light); padding-bottom:10px;">
                <div style="font-weight:800; color:var(--text-main); font-size:16px;">#${id.slice(-4).toUpperCase()}</div>
                <div style="display:flex; flex-direction:column; align-items:flex-end;">
                    <div style="font-size:16px; font-weight:800; color:var(--primary);">₹${data.totalAmount}</div>
                    <div style="font-size:11px; color:var(--text-sub); font-weight:500;">${orderTime}</div>
                </div>
            </div>
            <div style="font-size: 13px; color: var(--text-main); font-weight: 500; margin-bottom: 16px;">${itemsList}</div>

            ${(!isCanc && !isDone) ? `
            <div class="visual-tracker">
                <div class="tracker-step ${isNew ? 'active' : 'done'}">
                    <div class="step-icon"><i class="ph-bold ph-receipt"></i></div>
                    <div class="step-text">Placed</div>
                </div>
                <div class="tracker-step ${isAcc ? 'active' : (isPrep || isReady || isServed ? 'done' : '')}">
                    <div class="step-icon"><i class="ph-bold ph-thumbs-up"></i></div>
                    <div class="step-text">Accepted</div>
                </div>
                <div class="tracker-step ${isPrep ? 'active' : (isReady || isServed ? 'done' : '')}">
                    <div class="step-icon"><i class="ph-bold ph-cooking-pot"></i></div>
                    <div class="step-text">Cooking</div>
                </div>
                <div class="tracker-step ${isReady ? 'active' : (isServed ? 'done' : '')}">
                    <div class="step-icon"><i class="ph-bold ph-bell-ringing"></i></div>
                    <div class="step-text">Ready</div>
                </div>
            </div>` : ''}

            ${actionHtml}
        </div>`;

        if (liveContainer && pastContainer) {
            if (isToday) liveContainer.innerHTML = cardHtml + liveContainer.innerHTML;
            else pastContainer.innerHTML = cardHtml + pastContainer.innerHTML;
        }
    });

    // 🍽️ RUNNING TABLE TAB SUMMARY CARD (ADD MORE ITEMS + CONSOLIDATED BILL)
    window.todayUnpaidOrdersCache = todayUnpaidOrders;
    window.todayValidOrdersCount = todayValidOrders.length;

    if (liveContainer && todayValidOrders.length > 0) {
        const latestOrder = todayValidOrders[todayValidOrders.length - 1];
        const tableLabel = (latestOrder.tableNumber && latestOrder.tableNumber !== 'N/A')
            ? `Table #${latestOrder.tableNumber}`
            : 'Your Session';
        const combinedRunningTotal = todayValidOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
        const unpaidOrdersNotPending = todayUnpaidOrders.filter(o => o.paymentPending !== true);
        const combinedUnpaidTotal = unpaidOrdersNotPending.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

        const payAllBtnHtml = (unpaidOrdersNotPending.length > 1 && combinedUnpaidTotal > 0)
            ? `<button type="button" onclick="payCombinedTableBillViaUPI()" style="flex: 1; background: var(--green); color: #ffffff; border: none; padding: 11px 12px; border-radius: 12px; font-weight: 800; font-size: 12.5px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; box-shadow: 0 4px 12px rgba(22,163,74,0.28);">
                   <i class="ph-bold ph-wallet" style="font-size: 16px;"></i> Pay Full Tab (₹${combinedUnpaidTotal})
               </button>`
            : '';

        const runningTabHtml = `
            <div style="grid-column: 1 / -1; background: linear-gradient(135deg, rgba(255,107,0,0.09), rgba(245,158,11,0.07)); border: 1.5px solid rgba(255,107,0,0.3); border-radius: 20px; padding: 16px; text-align: left; box-shadow: var(--shadow-soft);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <div>
                        <span style="background: var(--primary); color: #ffffff; font-size: 10px; font-weight: 800; padding: 3px 9px; border-radius: 20px; letter-spacing: 0.3px;">RUNNING TABLE TAB</span>
                        <h4 style="margin: 6px 0 0 0; font-size: 16px; font-weight: 800; color: var(--text-main);">${tableLabel} • ${todayValidOrders.length} ${todayValidOrders.length === 1 ? 'Order' : 'Orders'}</h4>
                    </div>
                    <div style="text-align: right;">
                        <span style="font-size: 10.5px; font-weight: 700; color: var(--text-sub); display: block;">Total Tab</span>
                        <strong style="font-size: 20px; font-weight: 900; color: var(--primary);">₹${combinedRunningTotal}</strong>
                    </div>
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px;">
                    <button type="button" onclick="startAddMoreItems()" style="flex: 1; background: var(--white); color: var(--primary); border: 1.5px solid var(--primary); padding: 11px 12px; border-radius: 12px; font-weight: 800; font-size: 12.5px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px;">
                        <i class="ph-bold ph-plus-circle" style="font-size: 16px;"></i> Add More Items
                    </button>
                    ${payAllBtnHtml}
                </div>
            </div>
        `;

        liveContainer.innerHTML = runningTabHtml + liveContainer.innerHTML;
    }

    localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(newActiveList));

    if (trackBtn && pulse) {
        if (showTrackBtn && activeOrdersList.length > 0) {
            trackBtn.style.display = 'inline-flex';
            pulse.style.display = showPulse ? 'block' : 'none';

            if (highestStatusLevel !== -1 && trackBtnText) {
                const previousStatus = trackBtn.getAttribute('data-status') || '-1';
                const currentStatusStr = highestStatusLevel.toString();

                let statusText = "Orders";
                let statusIcon = "ph-package";
                let expandClass = "expand";

                if (highestStatusLevel === 0) { statusText = "Placed!"; statusIcon = "ph-receipt"; expandClass = "expand"; }
                else if (highestStatusLevel === 1) { statusText = "Accepted"; statusIcon = "ph-thumbs-up"; expandClass = "expand-blue"; }
                else if (highestStatusLevel === 2) { statusText = "Cooking..."; statusIcon = "ph-cooking-pot"; expandClass = "expand"; }
                else if (highestStatusLevel === 3) { statusText = "Ready!"; statusIcon = "ph-bell-ringing"; expandClass = "expand-green"; }

                if (previousStatus !== currentStatusStr) {
                    trackBtn.setAttribute('data-status', currentStatusStr);
                    trackBtnText.innerHTML = `<i class="ph-fill ${statusIcon}"></i> ${statusText}`;
                    trackBtn.classList.remove('expand', 'expand-blue', 'expand-green');
                    trackBtn.classList.add(expandClass);

                    setTimeout(() => {
                        trackBtn.classList.remove('expand', 'expand-blue', 'expand-green');
                        setTimeout(() => { trackBtnText.innerHTML = `<i class="ph-fill ph-package"></i> Orders`; }, 300);
                    }, 3000);
                }
            }
        } else {
            trackBtn.style.display = 'none';
            if (trackBtnText) trackBtnText.innerHTML = `<i class="ph-fill ph-package"></i> Orders`;
            trackBtn.setAttribute('data-status', '-1');
        }
    }

    if (liveContainer && liveContainer.innerHTML === '') liveContainer.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; padding: 40px 0; color:var(--text-sub);"><i class="ph-fill ph-receipt" style="font-size:40px; opacity:0.3; margin-bottom:10px;"></i><p style="font-size:13px; font-weight:600; margin:0;">No orders placed today.</p></div>`;
    if (pastContainer && pastContainer.innerHTML === '') pastContainer.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; padding: 40px 0; color:var(--text-sub);"><i class="ph-fill ph-clock-counter-clockwise" style="font-size:40px; opacity:0.3; margin-bottom:10px;"></i><p style="font-size:13px; font-weight:600; margin:0;">No past orders found.</p></div>`;
};

window.startAddMoreItems = () => {
    const tracker = document.getElementById('tracker-modal');
    if (tracker) tracker.classList.remove('show');
    window.restoreSavedDinerProfile();
    window.triggerHapticPop();
    window.showToast("Tap + on any dish to add to your Table Tab! 🍽️");
    window.scrollTo({ top: 0, behavior: 'smooth' });
};
   

window.orderToCancelId = null;

window.cancelCustomerOrder = (orderId) => {
    window.orderToCancelId = orderId;
    document.getElementById('cancelConfirmModal').classList.add('show');
    window.triggerHapticPop();
};
window.closeCancelModal = () => {
    window.orderToCancelId = null;
    document.getElementById('cancelConfirmModal').classList.remove('show');
};
window.confirmCancelOrder = async () => {
    const orderId = window.orderToCancelId;
    if (!orderId) return;
    window.showToast("Cancelling...");
    try {
        await updateDoc(doc(db, "orders", orderId), { status: 'Cancelled' });
        window.closeCancelModal();
        window.showToast("Order Cancelled! ❌");
        window.triggerHapticPop();
    } catch (e) {
        window.showToast("Failed to cancel order.");
        window.closeCancelModal();
    }
};

// ==========================================
// 📸 PINTEREST-STYLE LARGE PHOTO GRID & CARD VARIANT PILLS
// ==========================================
window.filterCategory = function(cat, element) {
    window.activeCategory = cat;
    document.querySelectorAll('.filter-pill').forEach(el => {
        el.classList.toggle('active', el.getAttribute('data-cat') === cat);
    });
    const titleEl = document.getElementById('grid-section-title');
    if (titleEl) {
        titleEl.innerText = cat === 'All' ? 'All Dishes' : cat;
    }
    window.applyFilters();
};

window.cycleQuickFilter = function() {
    const order = ['All', 'Veg Only', 'Non-Veg Only', 'Trending'];
    const next = order[(order.indexOf(window.activeCategory) + 1) % order.length];
    window.filterCategory(next, null);
    window.showToast(`Filter: ${next}`);
};

window.buildCardActionHtml = function(dish, selectedVar) {
    if (isDishOutOfStock(dish)) {
        return `<span style="font-size: 10.5px; font-weight: 800; color: var(--danger);">Unavailable</span>`;
    }
    const cartKey = `${dish.id}_${selectedVar}`;
    const cartQty = window.cart[cartKey] ? window.cart[cartKey].qty : 0;
    if (cartQty > 0) {
        return `
            <div class="mini-card-stepper" onclick="event.stopPropagation();">
                <button type="button" onclick="changeCartQty('${cartKey}', -1)">−</button>
                <span>${cartQty}</span>
                <button type="button" onclick="changeCartQty('${cartKey}', 1)">+</button>
            </div>`;
    }
    return `
        <button type="button" class="quick-add-btn" onclick="event.stopPropagation(); quickAddFromCard('${dish.id}', event);" title="Add to Cart">
            <i class="ph-bold ph-plus"></i>
        </button>`;
};

// Update ONLY buttons/prices on existing cards without rebuilding images (Zero Flicker!)
window.syncDishCardControlsOnly = function() {
    const cards = document.querySelectorAll('#dish-grid .dish-card[data-dish-id]');
    if (cards.length === 0) {
        window.applyFilters();
        return;
    }
    cards.forEach(card => {
        const dishId = card.getAttribute('data-dish-id');
        const dish = (window.allDishes || []).find(d => d.id === dishId);
        if (!dish) return;

        const { halfPrice, piecePrice } = getDishVariantPrices(dish);
        let selectedVar = window.cardSelectedVariant[dishId] || 'full';
        if (selectedVar === 'half' && halfPrice <= 0) selectedVar = 'full';
        if (selectedVar === 'piece' && piecePrice <= 0) selectedVar = 'full';
        window.cardSelectedVariant[dishId] = selectedVar;

        const priceEl = card.querySelector('.dish-card-price');
        if (priceEl) priceEl.innerText = `₹${getPriceForVariant(dish, selectedVar)}`;

        card.querySelectorAll('.card-vpill').forEach(btn => {
            const v = btn.getAttribute('data-var');
            btn.classList.toggle('active', v === selectedVar);
        });

        const footer = card.querySelector('.dish-card-footer');
        if (footer && priceEl) {
            footer.innerHTML = `<div class="dish-card-price">₹${getPriceForVariant(dish, selectedVar)}</div>${window.buildCardActionHtml(dish, selectedVar)}`;
        }
    });
};

window.selectCardVariant = function(dishId, variant) {
    window.cardSelectedVariant[dishId] = variant;
    window.triggerHapticPop();
    window.syncDishCardControlsOnly();
};

window.applyFilters = function() {
    const queryText = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
    let filtered = window.allDishes;

    if (window.activeCategory === 'Veg Only') {
        filtered = filtered.filter(d => d.foodType === 'Veg' || (!d.foodType && ((d.emoji && d.emoji.includes('🟢')) || d.category === 'Veg' || d.category === 'Desserts' || d.category === 'Drinks')));
    } else if (window.activeCategory === 'Non-Veg Only') {
        filtered = filtered.filter(d => d.foodType === 'Non-Veg' || (d.emoji && d.emoji.includes('🔴')) || d.category === 'Non-Veg');
    } else if (window.activeCategory === 'Trending') {
        filtered = filtered.filter(d => window.trendingIds.includes(d.id));
    } else if (window.activeCategory !== 'All') {
        filtered = filtered.filter(dish => (dish.category || '').toLowerCase() === window.activeCategory.toLowerCase());
    }

    if (queryText) {
        filtered = filtered.filter(dish =>
            (dish.name || '').toLowerCase().includes(queryText) ||
            (dish.category || '').toLowerCase().includes(queryText)
        );
    }

    const countEl = document.getElementById('grid-result-count');
    if (countEl) countEl.innerText = `${filtered.length} ${filtered.length === 1 ? 'Item' : 'Items'}`;

    window.renderDishGrid(filtered);
};

window.renderDishGrid = function(dishesToRender) {
    const grid = document.getElementById('dish-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (dishesToRender.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 55px 20px; color: var(--text-sub);">
                <i class="ph-duotone ph-magnifying-glass" style="font-size: 46px; opacity: 0.45; display: block; margin-bottom: 10px;"></i>
                <strong style="font-size: 15px; color: var(--text-main); display: block;">No Dishes Found</strong>
                <span style="font-size: 12.5px;">Try switching category or searching another dish.</span>
            </div>`;
        return;
    }

    const useCascade = !window._skipCardCascade;
    window._skipCardCascade = false;

    dishesToRender.forEach((data, idx) => {
        const outOfStock = isDishOutOfStock(data);
        const allImgs = getDishAllImages(data);
        const imgUrl = allImgs[0];
        const hasMultiImgs = allImgs.length > 1 && !outOfStock;
        const isImgCached = window._loadedImageUrls && window._loadedImageUrls.has(imgUrl);

        const isNonVeg = data.foodType === 'Non-Veg' || data.category === 'Non-Veg' || (data.emoji && data.emoji.includes('🔴'));
        const dotIcon = isNonVeg
            ? `<i class="ph-fill ph-triangle" style="color: var(--danger); font-size: 11px;"></i>`
            : `<i class="ph-fill ph-circle" style="color: var(--green); font-size: 11px;"></i>`;

        const ratingInfo = window.dishRatingsMap[(data.name || '').trim().toLowerCase()];
        const ratingBadge = ratingInfo
            ? `<span class="card-rating-pill"><i class="ph-fill ph-star"></i> ${ratingInfo.avg}</span>`
            : (window.trendingIds.includes(data.id) ? `<span class="card-rating-pill">🔥 Top</span>` : '');

        const has3D = data.modelUrl && data.modelUrl.trim() !== '';
        const { halfPrice, piecePrice } = getDishVariantPrices(data);
        const hasVariants = halfPrice > 0 || piecePrice > 0;

        let selectedVar = window.cardSelectedVariant[data.id] || 'full';
        if (selectedVar === 'half' && halfPrice <= 0) selectedVar = 'full';
        if (selectedVar === 'piece' && piecePrice <= 0) selectedVar = 'full';
        window.cardSelectedVariant[data.id] = selectedVar;

        const displayPrice = getPriceForVariant(data, selectedVar);

        let variantPillsHtml = '';
        if (hasVariants && !outOfStock) {
            variantPillsHtml = `
                <div class="card-variant-pills" onclick="event.stopPropagation();">
                    <button type="button" data-var="full" class="card-vpill ${selectedVar === 'full' ? 'active' : ''}" onclick="selectCardVariant('${data.id}', 'full')">Full</button>
                    ${halfPrice > 0 ? `<button type="button" data-var="half" class="card-vpill ${selectedVar === 'half' ? 'active' : ''}" onclick="selectCardVariant('${data.id}', 'half')">Half</button>` : ''}
                    ${piecePrice > 0 ? `<button type="button" data-var="piece" class="card-vpill ${selectedVar === 'piece' ? 'active' : ''}" onclick="selectCardVariant('${data.id}', 'piece')">Pc</button>` : ''}
                </div>`;
        }

        const dotsHtml = hasMultiImgs
            ? `<div class="qrio-slide-dots">${allImgs.map((_, i) => `<span class="qrio-slide-dot ${i === 0 ? 'active' : ''}"></span>`).join('')}</div>`
            : '';

        const actionHtml = window.buildCardActionHtml(data, selectedVar);

        const card = document.createElement('div');
        card.setAttribute('data-dish-id', data.id);
        card.className = `dish-card ${useCascade ? 'qrio-card-enter' : ''} ${outOfStock ? 'out-of-stock' : ''}`;
        if (useCascade) card.style.setProperty('--stagger-i', Math.min(idx, 12));
        card.onclick = () => {
            if (card.dataset.justSwiped === '1') return;
            if (outOfStock) {
                window.showToast("This item is currently Out of Stock");
                return;
            }
            window.openDishDetail(data, window.cardSelectedVariant[data.id] || selectedVar);
        };

        card.innerHTML = `
            <div class="dish-card-img-wrap ${isImgCached ? '' : 'is-loading'}">
                <div class="qrio-slide-stage">
                    <img src="${imgUrl}" alt="${data.name}" loading="lazy" class="qrio-slide-img ${isImgCached ? 'img-loaded' : ''}" onload="window._loadedImageUrls.add(this.src); this.classList.add('img-loaded'); this.closest('.dish-card-img-wrap')?.classList.remove('is-loading');" onerror="this.classList.add('img-loaded'); this.closest('.dish-card-img-wrap')?.classList.remove('is-loading');">
                </div>
                ${dotsHtml}
                ${has3D ? `<span class="card-3d-pill">3D AR</span>` : ''}
                ${ratingBadge}
                ${outOfStock ? `<div class="sold-out-ribbon">Sold Out</div>` : ''}
            </div>
            <div class="dish-card-body">
                <div class="dish-card-title-row">
                    ${dotIcon}
                    <div class="dish-card-title">${data.name}</div>
                </div>
                ${variantPillsHtml}
                <div class="dish-card-footer">
                    <div class="dish-card-price">₹${displayPrice}</div>
                    ${actionHtml}
                </div>
            </div>
        `;
        grid.appendChild(card);

        if (hasMultiImgs && typeof window.registerCardPhotoSlider === 'function') {
            window.registerCardPhotoSlider(card, allImgs);
        }
    });
};

window.quickAddFromCard = (dishId, e) => {
    const dish = window.allDishes.find(d => d.id === dishId);
    if (!dish) return;
    const selectedVar = window.cardSelectedVariant[dishId] || 'full';
    if (window.isGroupCartActive && window.isGroupCartActive()) {
        window.groupCartAddItem(dish, selectedVar, e);
        return;
    }
    const price = getPriceForVariant(dish, selectedVar);
    const variantText = getVariantLabel(selectedVar);
    const key = `${dish.id}_${selectedVar}`;

    if (window.cart[key]) window.cart[key].qty++;
    else window.cart[key] = { id: dish.id, name: dish.name, price: price, variant: variantText, qty: 1 };

    window.saveCart();
    window.triggerHapticPop();
    window.createFlyingDot(e, dish);
    window.showToast(`${dish.name} ${variantText} added!`);
    window.updateGlobalCartUI();
    window.syncDishCardControlsOnly();
};

// ==========================================
// 🍲 FULL-BLEED DISH DETAIL SHEET (HALF/FULL TOP + NUTRITION + 3D AR)
// ==========================================
window.loadDish = window.openDishDetail = function(data, initialVariant) {
    if (!data) return;
    window.currentDish = data;

    const { fullPrice, halfPrice, piecePrice } = getDishVariantPrices(data);
    let chosenVar = initialVariant || window.cardSelectedVariant[data.id] || 'full';
    if (chosenVar === 'half' && halfPrice <= 0) chosenVar = 'full';
    if (chosenVar === 'piece' && piecePrice <= 0) chosenVar = 'full';
    window.currentVariant = chosenVar;

    let iconClass = 'ph-circle';
    let iconColor = 'var(--green)';
    if (data.foodType === 'Non-Veg' || data.category === 'Non-Veg' || (data.emoji && data.emoji.includes('🔴'))) {
        iconClass = 'ph-triangle';
        iconColor = 'var(--danger)';
    } else if (data.category === 'Drinks') {
        iconClass = 'ph-brandy';
        iconColor = '#2563EB';
    } else if (data.category === 'Desserts') {
        iconClass = 'ph-ice-cream';
        iconColor = 'var(--warning)';
    }

    document.getElementById('display-type-icon').innerHTML = `<i class="ph-fill ${iconClass}" style="color:${iconColor}; font-size:16px;"></i>`;
    const catBadge = document.getElementById('detail-cat-badge');
    if (catBadge) catBadge.innerText = data.category || 'Chef Special';

    document.getElementById('display-name').innerText = data.name;
    document.getElementById('display-price').innerHTML = `₹${getPriceForVariant(data, chosenVar)}`;

    // Live Rating Badge
    const ratingInfo = window.dishRatingsMap[(data.name || '').trim().toLowerCase()];
    const ratingTextEl = document.getElementById('display-rating-text');
    const ratingSubEl = document.getElementById('display-rating-sub');
    if (ratingTextEl) ratingTextEl.innerText = ratingInfo ? `${ratingInfo.avg}` : 'Rate';
    if (ratingSubEl) ratingSubEl.innerText = ratingInfo ? `(${ratingInfo.count})` : '(Review)';

    // Variant Selector right at the top (Half / Full / Per Piece)
    const variantBox = document.getElementById('variant-box');
    const btnHalf = document.getElementById('btn-half');
    const btnFull = document.getElementById('btn-full');
    const btnPiece = document.getElementById('btn-piece');

    btnHalf.style.display = halfPrice > 0 ? 'block' : 'none';
    btnPiece.style.display = piecePrice > 0 ? 'block' : 'none';
    if (halfPrice > 0) btnHalf.innerText = `Half • ₹${halfPrice}`;
    if (fullPrice > 0) btnFull.innerText = `Full • ₹${fullPrice}`;
    if (piecePrice > 0) btnPiece.innerText = `Piece • ₹${piecePrice}`;

    if (halfPrice > 0 || piecePrice > 0) {
        variantBox.classList.remove('hide');
        btnFull.classList.toggle('active', chosenVar === 'full');
        btnHalf.classList.toggle('active', chosenVar === 'half');
        btnPiece.classList.toggle('active', chosenVar === 'piece');
    } else {
        variantBox.classList.add('hide');
    }

    // Populate 4 Nutrition Capsules + Ingredients
    const nutri = getDishNutrition(data);
    const elTime = document.getElementById('nutri-time');
    const elCal = document.getElementById('nutri-cal');
    const elProt = document.getElementById('nutri-prot');
    const elServe = document.getElementById('nutri-serve');
    const elNote = document.getElementById('nutri-badge-note');
    if (elTime) elTime.innerText = nutri.prepTime;
    if (elCal) elCal.innerText = nutri.calories;
    if (elProt) elProt.innerText = nutri.protein;
    if (elServe) elServe.innerText = nutri.serving;
    if (elNote) {
        elNote.innerText = nutri.isCustom
            ? 'Verified kitchen nutrition & preparation info'
            : 'Approximate nutritional values per standard serving';
    }

    const ingList = document.getElementById('ingredients-list');
    if (ingList) {
        ingList.innerHTML = nutri.ingredients.map(item => `<span class="ing-chip">${item}</span>`).join('');
    }

   // Photo Slider + 3D AR Toggle
    const slider = document.getElementById('photo-slider');
    const toggleBtn = document.getElementById('media-toggle');
    const viewer = document.querySelector('#ar-viewer');
    const progressWrap = document.getElementById('ar-progress-wrap');
    slider.innerHTML = '';
    slider.classList.remove('hide');
    if (viewer) { viewer.style.display = 'none'; viewer.removeAttribute('src'); }
    if (progressWrap) { progressWrap.style.display = 'flex'; progressWrap.style.opacity = '1'; }

    let validImages = [];
    if (data.images && Array.isArray(data.images) && data.images.length > 0) {
        validImages = data.images.filter(url => url && url.trim() !== "");
    } else {
        validImages = [data.photo1, data.photo2, data.photo3, data.photo4, data.image, data.imageUrl]
            .filter(url => url && typeof url === 'string' && url.trim() !== "");
    }

    if (validImages.length === 0) validImages = [getDishPrimaryImage(data)];

    validImages.forEach((imgUrl, idx) => {
        const img = document.createElement('img');
        img.src = imgUrl;
        img.className = 'slide-img';
        img.loading = 'lazy';
        img.onclick = () => window.openFullscreen(idx, validImages);
        slider.appendChild(img);
    });

    if (data.modelUrl && data.modelUrl.trim() !== "") {
        toggleBtn.classList.remove('hide');
        toggleBtn.innerHTML = '<i class="ph-fill ph-cube"></i> View 3D';
        if (viewer) viewer.setAttribute('data-src', data.modelUrl);
    } else {
        toggleBtn.classList.add('hide');
    }

    const favBtn = document.querySelector('#dish-detail-sheet .card-fav-btn');
    if (favBtn) {
        favBtn.style.color = window.favorites.includes(data.id) ? 'var(--danger)' : '#71717A';
    }

    window.checkCartForCurrentDish();
    const sheet = document.getElementById('dish-detail-sheet');
    if (sheet) {
        sheet.classList.add('show');
        window.triggerHapticPop();
    }
};

window.set3DFullSize = (enable) => {
    const card = document.querySelector('#dish-detail-sheet .detail-sheet-card');
    const fullBtn = document.getElementById('btn-3d-fullsize');
    if (!card) return;
    card.classList.toggle('is-3d-fullsize', Boolean(enable));
    if (fullBtn) {
        fullBtn.innerHTML = enable
            ? '<i class="ph-bold ph-corners-in"></i> Exit Full'
            : '<i class="ph-bold ph-corners-out"></i> Full Size';
    }
};

window.toggle3DFullSize = () => {
    const card = document.querySelector('#dish-detail-sheet .detail-sheet-card');
    if (!card) return;
    window.set3DFullSize(!card.classList.contains('is-3d-fullsize'));
    window.triggerHapticPop();
};

(function init3DSheetSlideGesture() {
    const bodyScroll = document.getElementById('detail-body-scroll');
    if (!bodyScroll || bodyScroll.dataset.slideBound) return;
    bodyScroll.dataset.slideBound = 'true';

    let startY = 0;
    let startScrollTop = 0;

    bodyScroll.addEventListener('touchstart', (e) => {
        if (!e.touches || !e.touches[0]) return;
        startY = e.touches[0].clientY;
        startScrollTop = bodyScroll.scrollTop;
    }, { passive: true });

    bodyScroll.addEventListener('touchend', (e) => {
        if (!e.changedTouches || !e.changedTouches[0]) return;
        const deltaY = e.changedTouches[0].clientY - startY;
        const slider = document.getElementById('photo-slider');
        const is3DActive = slider && slider.classList.contains('hide');
        const card = document.querySelector('#dish-detail-sheet .detail-sheet-card');
        if (!is3DActive || !card) return;

        // Slide down -> Full-size 3D view
        if (!card.classList.contains('is-3d-fullsize') && startScrollTop <= 5 && deltaY > 45) {
            window.set3DFullSize(true);
            window.triggerHapticPop();
        }
        // Slide up -> Restore dish details
        else if (card.classList.contains('is-3d-fullsize') && deltaY < -35) {
            window.set3DFullSize(false);
            window.triggerHapticPop();
        }
    }, { passive: true });
})();

window.closeDishDetail = () => {
    if (typeof window.set3DFullSize === 'function') window.set3DFullSize(false);
    const fullBtn = document.getElementById('btn-3d-fullsize');
    if (fullBtn) fullBtn.classList.add('hide');
    const sheet = document.getElementById('dish-detail-sheet');
    if (sheet) sheet.classList.remove('show');
};

window.selectVariant = (type) => {
    window.currentVariant = type;
    if (window.currentDish) {
        window.cardSelectedVariant[window.currentDish.id] = type;
    }
    document.querySelectorAll('.var-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('btn-' + type).classList.add('active');
    const selPrice = getPriceForVariant(window.currentDish, type);
    document.getElementById('display-price').innerHTML = `₹${selPrice}`;
    window.checkCartForCurrentDish();
    window.applyFilters();
};

window.getCartKey = function() { return `${window.currentDish.id}_${window.currentVariant}`; };

window.checkCartForCurrentDish = () => {
    if (!window.currentDish) return;
    const key = window.getCartKey();
    const wrapper = document.getElementById('add-action-wrapper');
    if (window.cart[key] && window.cart[key].qty > 0) {
        wrapper.classList.add('show-stepper');
        document.getElementById('current-qty-display').innerText = window.cart[key].qty;
    } else {
        wrapper.classList.remove('show-stepper');
    }
};

window.addCurrentToCart = (e) => {
    if (window.isGroupCartActive && window.isGroupCartActive()) {
        window.groupCartAddItem(window.currentDish, window.currentVariant, e);
        return;
    }
    const key = window.getCartKey();
    const price = getPriceForVariant(window.currentDish, window.currentVariant);
    const variantText = getVariantLabel(window.currentVariant);
    window.cart[key] = { id: window.currentDish.id, name: window.currentDish.name, price: price, variant: variantText, qty: 1 };
    window.saveCart();
    window.triggerHapticPop();
    window.createFlyingDot(e, window.currentDish);
    window.showToast("Added to Cart!");
    window.updateGlobalCartUI();
    window.checkCartForCurrentDish();
    window.syncDishCardControlsOnly();
};

window.changeCurrentQty = (delta) => {
    const key = window.getCartKey();
    window.changeCartQty(key, delta);
};

window.changeCartQty = (key, delta) => {
    if (window.isGroupCartActive && window.isGroupCartActive()) {
        window.groupCartChangeQtyByKey(key, delta);
        return;
    }
    if (window.cart[key]) {
        window.cart[key].qty += delta;
        if (window.cart[key].qty <= 0) delete window.cart[key];
    }
    window.saveCart();
    window.triggerHapticPop();
    window.updateGlobalCartUI();
    window.checkCartForCurrentDish();
    window.renderCartModal();
    window.syncDishCardControlsOnly();
};

window.updateGlobalCartUI = () => {
    let totalItems = 0;
    let totalPrice = 0;
    for (let key in window.cart) {
        totalItems += window.cart[key].qty;
        totalPrice += (window.cart[key].price * window.cart[key].qty);
    }
    const badgeEl = document.getElementById('cart-count');
    const navLabelEl = document.getElementById('nav-cart-total');
    if (badgeEl) badgeEl.innerText = totalItems;
    if (navLabelEl) navLabelEl.innerText = totalItems > 0 ? `₹${totalPrice}` : 'Cart';
};

window.toggleCart = () => {
    const modal = document.getElementById('cart-modal');
    if (!modal.classList.contains('show')) window.renderCartModal();
    modal.classList.toggle('show');
};

window.restaurantOffers = [];
window.appliedOffer = null;

window.calculateCartTotals = () => {
    let subTotal = 0;
    for (let key in window.cart) {
        subTotal += (window.cart[key].price * window.cart[key].qty);
    }

    if (subTotal <= 0) {
        window.appliedOffer = null;
        return { subTotal: 0, discountAmount: 0, discountedSubTotal: 0, gstPercent: 0, gstAmount: 0, grandTotal: 0, appliedOffer: null };
    }

    let discountAmount = 0;
    if (window.appliedOffer) {
        const minReq = Number(window.appliedOffer.minOrder) || 0;
        if (subTotal < minReq) {
            window.showToast(`Min order ₹${minReq} required for ${window.appliedOffer.code}`);
            window.appliedOffer = null;
        } else {
            const val = Number(window.appliedOffer.discountValue) || 0;
            if (window.appliedOffer.discountType === 'flat') {
                discountAmount = Math.min(subTotal, Math.round(val));
            } else {
                discountAmount = Math.min(subTotal, Math.round((subTotal * val) / 100));
            }
        }
    }

    const discountedSubTotal = Math.max(0, subTotal - discountAmount);
    const gstPercent = Number(window.restaurantGstPercent) || 0;
    const gstAmount = (discountedSubTotal > 0 && gstPercent > 0) ? Math.round((discountedSubTotal * gstPercent) / 100) : 0;
    const grandTotal = discountedSubTotal + gstAmount;

    return { subTotal, discountAmount, discountedSubTotal, gstPercent, gstAmount, grandTotal, appliedOffer: window.appliedOffer };
};

window.renderCartOffersStrip = () => {
    const chipsBox = document.getElementById('available-offers-chips');
    const inputRow = document.getElementById('promo-input-row');
    const appliedBanner = document.getElementById('applied-promo-banner');
    const appliedText = document.getElementById('applied-promo-text');

    if (chipsBox) {
        if (window.restaurantOffers.length > 0) {
            chipsBox.style.display = 'flex';
            chipsBox.innerHTML = window.restaurantOffers.map(o => {
                const disc = o.discountType === 'flat' ? `₹${o.discountValue} OFF` : `${o.discountValue}% OFF`;
                const minTxt = Number(o.minOrder) > 0 ? ` • Min ₹${o.minOrder}` : '';
                const isSelected = window.appliedOffer && window.appliedOffer.code === o.code;
                return `<button type="button" onclick="applyPromoCode('${o.code}')" style="flex-shrink:0; background:${isSelected ? 'rgba(22,163,74,0.14)' : 'var(--white)'}; color:${isSelected ? 'var(--green)' : 'var(--primary)'}; border:1px solid ${isSelected ? 'var(--green)' : 'rgba(255,107,0,0.35)'}; padding:6px 11px; border-radius:10px; font-size:11px; font-weight:800; cursor:pointer; white-space:nowrap;">
                    🎟️ ${o.code} (${disc}${minTxt})
                </button>`;
            }).join('');
        } else {
            chipsBox.style.display = 'none';
            chipsBox.innerHTML = '';
        }
    }

    if (window.appliedOffer) {
        const totals = window.calculateCartTotals();
        if (window.appliedOffer && inputRow && appliedBanner && appliedText) {
            inputRow.style.display = 'none';
            appliedBanner.style.display = 'flex';
            appliedText.innerText = `✅ ${window.appliedOffer.code} applied (Saved ₹${totals.discountAmount})`;
            return;
        }
    }

    if (inputRow) inputRow.style.display = 'flex';
    if (appliedBanner) appliedBanner.style.display = 'none';
};

window.applyPromoCode = (directCode = null) => {
    const inputEl = document.getElementById('promoCodeInput');
    const code = (directCode || (inputEl ? inputEl.value : '')).trim().toUpperCase();
    if (!code) {
        window.showToast("Please enter a promo code!");
        return;
    }

    let subTotal = 0;
    for (let key in window.cart) subTotal += (window.cart[key].price * window.cart[key].qty);
    if (subTotal <= 0) {
        window.showToast("Add items to cart first!");
        return;
    }

    const matched = window.restaurantOffers.find(o => (o.code || '').trim().toUpperCase() === code);
    if (!matched) {
        window.showToast("Invalid or expired coupon code!");
        return;
    }

    const minReq = Number(matched.minOrder) || 0;
    if (subTotal < minReq) {
        window.showToast(`Add ₹${minReq - subTotal} more to use ${matched.code}!`);
        return;
    }

    window.appliedOffer = matched;
    if (inputEl) inputEl.value = '';
    window.triggerHapticPop();
    window.showToast(`Coupon ${matched.code} Applied! 🎉`);
    window.renderCartModal();
};

window.removePromoCode = () => {
    window.appliedOffer = null;
    window.triggerHapticPop();
    window.showToast("Coupon removed");
    window.renderCartModal();
};

window.renderCartModal = () => {
    if (typeof window.restoreSavedDinerProfile === 'function') window.restoreSavedDinerProfile();
    const list = document.getElementById('cart-items-list');
    if (!list) return;
    list.innerHTML = '';

    const isGroupActive = Boolean(window.isGroupCartActive && window.isGroupCartActive());
    if (typeof window.renderGroupCartBannerHtml === 'function') {
        list.innerHTML += window.renderGroupCartBannerHtml();
    }

    const roundCount = Number(window.todayValidOrdersCount) || 0;
    const lockedTbl = document.getElementById('tableNumber')?.value?.trim();
    if (roundCount > 0 && window.currentOrderType === 'Dine-in') {
        const tblTxt = lockedTbl ? `Table #${lockedTbl}` : 'Your Table';
        list.innerHTML += `
            <div style="background: rgba(22, 163, 74, 0.1); border: 1px dashed var(--green); color: var(--green); padding: 9px 12px; border-radius: 12px; font-size: 12px; font-weight: 800; margin-bottom: 10px; display: flex; align-items: center; gap: 7px;">
                <i class="ph-fill ph-check-circle" style="font-size: 16px;"></i>
                <span>Adding to ${tblTxt} Running Tab (Order #${roundCount + 1})</span>
            </div>`;
    }

    let isEmpty = true;

    if (isGroupActive) {
        const gItems = (window.groupCartDoc && Array.isArray(window.groupCartDoc.items)) ? window.groupCartDoc.items : [];
        const me = window.getGroupMemberProfile();
        const isHost = window.groupCartDoc && window.groupCartDoc.hostId === me.id;

        gItems.forEach(item => {
            isEmpty = false;
            const isMine = item.addedById === me.id;
            const canRemove = isMine || isHost;
            const badgeBg = isMine ? 'rgba(22, 163, 74, 0.12)' : 'rgba(37, 99, 235, 0.12)';
            const badgeColor = isMine ? 'var(--green)' : '#2563EB';
            const whoTag = isMine ? `${item.addedByName} (You)` : item.addedByName;

            list.innerHTML += `
            <div class="swipe-wrap">
                <div class="swipe-content">
                    <div class="cart-item-info">
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px;">
                            <b style="color:var(--text-main); font-size:14px; font-weight:700; letter-spacing:-0.3px;">${item.name}</b>
                            <span style="font-size:11px; color:var(--primary); font-weight:700;">${item.variant || ''}</span>
                        </div>
                        <span style="display:inline-flex; align-items:center; gap:4px; background:${badgeBg}; color:${badgeColor}; padding:2px 8px; border-radius:20px; font-size:10.5px; font-weight:800;">
                            <i class="ph-fill ph-user"></i> ${whoTag}
                        </span>
                        <div style="font-weight:600; color:var(--text-sub); margin-top:5px;">₹${item.price} x ${item.qty} = <strong style="color:var(--text-main);">₹${item.price * item.qty}</strong></div>
                    </div>
                    <div class="cart-item-qty">
                        <button type="button" onclick="groupCartChangeItemUid('${item.uid}', -1)" style="opacity:${canRemove ? '1' : '0.4'};"><i class="ph-bold ph-minus"></i></button>
                        <span style="min-width:15px; text-align:center;">${item.qty}</span>
                        <button type="button" onclick="groupCartChangeItemUid('${item.uid}', 1)"><i class="ph-bold ph-plus"></i></button>
                    </div>
                </div>
                <div class="swipe-action" onclick="groupCartDeleteItemUid('${item.uid}')"><i class="ph-bold ph-trash"></i></div>
            </div>`;
        });

        if (isEmpty) {
            list.innerHTML += '<div style="text-align:center; padding:24px 0;"><i class="ph-fill ph-users-three" style="font-size:40px; color:var(--primary); opacity:0.45; margin-bottom:8px;"></i><p style="color:var(--text-sub); font-weight:600; margin:0; font-size:13px;">Group Cart is ready! Anyone on this table can tap + on dishes.</p></div>';
        }
    } else {
        for (let key in window.cart) {
            isEmpty = false;
            const item = window.cart[key];
            list.innerHTML += `
            <div class="swipe-wrap">
                <div class="swipe-content">
                    <div class="cart-item-info">
                        <b style="color:var(--text-main); font-size:14px; font-weight:700; letter-spacing:-0.3px;">${item.name}</b>
                        <span style="font-size:12px; color:var(--primary); font-weight:700;">${item.variant}</span>
                        <div style="font-weight:600; color:var(--text-sub); margin-top:5px;">₹${item.price} x ${item.qty} = <strong style="color:var(--text-main);">₹${item.price * item.qty}</strong></div>
                    </div>
                    <div class="cart-item-qty">
                        <button type="button" onclick="changeCartQty('${key}', -1)"><i class="ph-bold ph-minus"></i></button>
                        <span style="min-width:15px; text-align:center;">${item.qty}</span>
                        <button type="button" onclick="changeCartQty('${key}', 1)"><i class="ph-bold ph-plus"></i></button>
                    </div>
                </div>
                <div class="swipe-action" onclick="deleteCartItem('${key}')"><i class="ph-bold ph-trash"></i></div>
            </div>`;
        }
        if (isEmpty) list.innerHTML += '<div style="text-align:center; padding:30px 0;"><i class="ph-fill ph-shopping-cart" style="font-size:40px; color:var(--text-sub); opacity:0.3; margin-bottom:10px;"></i><p style="color:var(--text-sub); font-weight:600; margin:0;">Your cart is empty!</p></div>';
    }

    const { subTotal, discountAmount, gstPercent, gstAmount, grandTotal, appliedOffer } = window.calculateCartTotals();
    if (typeof window.renderCartUpsellSection === 'function') window.renderCartUpsellSection();
    window.renderCartOffersStrip();

    const billDetailsBox = document.querySelector('.bill-details');
    if (billDetailsBox) {
        let gstBox = document.getElementById('gst-breakdown-box');
        if (!isEmpty && (discountAmount > 0 || gstAmount > 0)) {
            if (!gstBox) {
                gstBox = document.createElement('div');
                gstBox.id = 'gst-breakdown-box';
                billDetailsBox.prepend(gstBox);
            }
            const discountRow = discountAmount > 0
                ? `<div style="display:flex; justify-content:space-between; font-size:13px; color:var(--green); margin-bottom:6px; font-weight:700;">
                       <span>Discount (${appliedOffer.code})</span><span>− ₹${discountAmount}</span>
                   </div>`
                : '';
            const gstRow = gstAmount > 0
                ? `<div style="display:flex; justify-content:space-between; font-size:13px; color:var(--text-sub); margin-bottom:6px; font-weight:600;">
                       <span>GST (${gstPercent}%)</span><span>+ ₹${gstAmount}</span>
                   </div>`
                : '';
            gstBox.innerHTML = `
                <div style="display:flex; justify-content:space-between; font-size:13px; color:var(--text-sub); margin-bottom:6px; font-weight:600;">
                    <span>Item Subtotal</span><span>₹${subTotal}</span>
                </div>
                ${discountRow}
                ${gstRow}
                <div style="border-bottom:1px dashed var(--border-light); margin-bottom:10px; padding-bottom:4px;"></div>
            `;
        } else if (gstBox) {
            gstBox.remove();
        }
    }

    document.getElementById('bill-final').innerText = '₹' + grandTotal;
    if (typeof window.syncGroupCartFooterUI === 'function') window.syncGroupCartFooterUI(grandTotal);
};

window.getSmartUpsellDishes = () => {
    const cartKeys = Object.keys(window.cart || {});
    if (cartKeys.length === 0) return [];

    const inCartDishIds = new Set();
    const cartCategories = new Set();
    let hasNonVegInCart = false;

    cartKeys.forEach(k => {
        const item = window.cart[k];
        if (!item) return;
        inCartDishIds.add(item.id);
        const dishObj = (window.allDishes || []).find(d => d.id === item.id);
        if (dishObj) {
            cartCategories.add((dishObj.category || '').toLowerCase());
            const isNV = dishObj.foodType === 'Non-Veg' || dishObj.category === 'Non-Veg' || (dishObj.emoji && dishObj.emoji.includes('🔴'));
            if (isNV) hasNonVegInCart = true;
        }
    });

    // Determine complementary categories based on current cart items
    let preferredCats = ['drinks', 'desserts', 'breads', 'starters'];
    if (cartCategories.has('main course') || cartCategories.has('rice')) {
        preferredCats = ['breads', 'drinks', 'desserts', 'starters'];
    } else if (cartCategories.has('starters')) {
        preferredCats = ['drinks', 'main course', 'breads', 'desserts'];
    } else if (cartCategories.has('breads')) {
        preferredCats = ['main course', 'drinks', 'desserts'];
    }

    const candidates = (window.allDishes || []).filter(d => {
        if (!d || !d.id || inCartDishIds.has(d.id)) return false;
        if (isDishOutOfStock(d)) return false;
        if ((Number(d.price) || 0) <= 0) return false;

        // Strict Pure-Veg protection: never suggest Non-Veg if cart has only Veg items
        if (!hasNonVegInCart) {
            const isDishNV = d.foodType === 'Non-Veg' || d.category === 'Non-Veg' || (d.emoji && d.emoji.includes('🔴'));
            if (isDishNV) return false;
        }
        return true;
    });

    candidates.sort((a, b) => {
        const catA = (a.category || '').toLowerCase();
        const catB = (b.category || '').toLowerCase();
        const rankA = preferredCats.indexOf(catA);
        const rankB = preferredCats.indexOf(catB);
        const scoreA = rankA === -1 ? 99 : rankA;
        const scoreB = rankB === -1 ? 99 : rankB;
        if (scoreA !== scoreB) return scoreA - scoreB;

        const trendA = window.trendingIds.includes(a.id) ? 0 : 1;
        const trendB = window.trendingIds.includes(b.id) ? 0 : 1;
        if (trendA !== trendB) return trendA - trendB;

        return (Number(a.price) || 0) - (Number(b.price) || 0);
    });

    return candidates.slice(0, 5);
};

window.renderCartUpsellSection = () => {
    const section = document.getElementById('cart-upsell-section');
    const list = document.getElementById('cart-upsell-list');
    if (!section || !list) return;

    const suggestions = window.getSmartUpsellDishes();
    if (suggestions.length === 0) {
        section.style.display = 'none';
        list.innerHTML = '';
        return;
    }

    section.style.display = 'block';
    list.innerHTML = suggestions.map(dish => {
        const imgUrl = getDishPrimaryImage(dish);
        const isNV = dish.foodType === 'Non-Veg' || dish.category === 'Non-Veg' || (dish.emoji && dish.emoji.includes('🔴'));
        const dotHtml = isNV
            ? `<i class="ph-fill ph-triangle" style="color: var(--danger); font-size: 10px;"></i>`
            : `<i class="ph-fill ph-circle" style="color: var(--green); font-size: 10px;"></i>`;

        return `
            <div style="min-width: 158px; max-width: 158px; background: var(--white); border: 1px solid var(--border-light); border-radius: 13px; padding: 8px; display: flex; flex-direction: column; justify-content: space-between; flex-shrink: 0; box-shadow: 0 3px 10px rgba(0,0,0,0.03);">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 7px;">
                    <img src="${imgUrl}" alt="${dish.name}" style="width: 38px; height: 38px; border-radius: 9px; object-fit: cover; flex-shrink: 0; background: #f1f5f9;">
                    <div style="min-width: 0; flex: 1;">
                        <div style="display: flex; align-items: center; gap: 3px;">
                            ${dotHtml}
                            <span style="font-size: 11.5px; font-weight: 800; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${dish.name}</span>
                        </div>
                        <div style="font-size: 10px; font-weight: 600; color: var(--text-sub);">${dish.category || 'Side'}</div>
                    </div>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px dashed var(--border-light); padding-top: 6px;">
                    <span style="font-size: 12.5px; font-weight: 900; color: var(--text-main);">₹${dish.price}</span>
                    <button type="button" onclick="addUpsellItem('${dish.id}')" style="background: var(--primary-soft); color: var(--primary); border: 1px solid rgba(255,107,0,0.28); padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 800; cursor: pointer;">+ Add</button>
                </div>
            </div>`;
    }).join('');
};

window.addUpsellItem = (dishId) => {
    const dish = (window.allDishes || []).find(d => d.id === dishId);
    if (!dish || isDishOutOfStock(dish)) return;
    if (window.isGroupCartActive && window.isGroupCartActive()) {
        window.groupCartAddItem(dish, 'full');
        return;
    }

    const key = `${dish.id}_full`;
    if (window.cart[key]) window.cart[key].qty += 1;
    else window.cart[key] = { id: dish.id, name: dish.name, price: Number(dish.price) || 0, variant: '', qty: 1 };

    window.saveCart();
    window.triggerHapticPop();
    window.showToast(`Added ${dish.name} to your meal! ✨`);
    window.updateGlobalCartUI();
    window.renderCartModal();
    window.syncDishCardControlsOnly();
};

window.deleteCartItem = (key) => {
    if (window.isGroupCartActive && window.isGroupCartActive()) {
        window.groupCartDeleteByKey(key);
        return;
    }
    delete window.cart[key];
    window.saveCart();
    window.triggerHapticPop();
    window.updateGlobalCartUI();
    window.checkCartForCurrentDish();
    window.renderCartModal();
    window.syncDishCardControlsOnly();
};

window.showOrderSuccessCard = function(meta = {}) {
    const existing = document.getElementById('qrioOrderSuccessModal');
    if (existing) existing.remove();

    const shortId = meta.orderId ? `#${String(meta.orderId).slice(-4).toUpperCase()}` : '#NEW';
    const isTakeaway = (meta.orderType || window.currentOrderType) === 'Takeaway';
    const placeLabel = isTakeaway ? 'Takeaway' : `Table #${meta.tableNumber || '-'}`;
    const amountTxt = Number(meta.totalAmount) > 0 ? ` • ₹${meta.totalAmount}` : '';

    const modal = document.createElement('div');
    modal.className = 'custom-alert show';
    modal.id = 'qrioOrderSuccessModal';
    modal.style.cssText = 'z-index: 9999999; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);';
    modal.innerHTML = `
        <div class="alert-box" style="padding: 28px 24px 22px 24px; text-align: center; max-width: 355px; background: var(--white); border: 1px solid var(--border-light); border-radius: 28px; box-shadow: 0 24px 54px rgba(15,23,42,0.22); animation: qrioSuccessCardIn 0.38s cubic-bezier(0.22, 1, 0.36, 1) both;">
            <!-- Animated Green Checkmark + Sonar Ring -->
            <div style="position: relative; width: 76px; height: 76px; margin: 0 auto 16px auto; display: flex; align-items: center; justify-content: center;">
                <div style="position: absolute; inset: 0; border-radius: 50%; border: 2px solid var(--green); animation: qrioSonarRing 1.5s cubic-bezier(0.22, 1, 0.36, 1) infinite;"></div>
                <div style="width: 68px; height: 68px; border-radius: 50%; background: linear-gradient(135deg, #22c55e, #16a34a); display: flex; align-items: center; justify-content: center; box-shadow: 0 10px 24px rgba(22, 163, 74, 0.35);">
                    <svg width="34" height="34" viewBox="0 0 36 36" fill="none">
                        <path d="M8 18.5L15 25.5L28.5 11.5" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" style="stroke-dasharray: 36; stroke-dashoffset: 36; animation: qrioCheckDraw 0.45s 0.14s cubic-bezier(0.22, 1, 0.36, 1) forwards;" />
                    </svg>
                </div>
            </div>

            <span style="display: inline-flex; align-items: center; gap: 6px; background: rgba(22, 163, 74, 0.12); color: var(--green); font-size: 11px; font-weight: 800; padding: 4px 12px; border-radius: 999px; margin-bottom: 10px;">
                <span style="width: 7px; height: 7px; border-radius: 50%; background: var(--green); animation: qrioRadarPulse 1.4s infinite;"></span>
                ORDER ${shortId} • ${placeLabel}${amountTxt}
            </span>

            <h3 style="margin: 0 0 6px 0; font-size: 20px; font-weight: 800; color: var(--text-main); letter-spacing: -0.3px;">Order Sent to Kitchen!</h3>
            <p style="margin: 0 0 18px 0; font-size: 12.5px; color: var(--text-sub); line-height: 1.5; font-weight: 500;">
                Chef has received your order. Sit back and track live cooking status anytime.
            </p>

            <button type="button" id="btnTrackOrderFromSuccess" style="width: 100%; background: var(--primary-gradient); color: #ffffff; border: none; padding: 14px; border-radius: 15px; font-weight: 800; font-size: 14px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 8px 20px rgba(255,107,0,0.28); margin-bottom: 8px;">
                <i class="ph-bold ph-cooking-pot" style="font-size: 18px;"></i> Track Live Order
            </button>

            <button type="button" onclick="document.getElementById('qrioOrderSuccessModal').remove()" style="width: 100%; background: var(--bg-light); color: var(--text-sub); border: none; padding: 10px; border-radius: 12px; font-weight: 700; font-size: 12.5px; cursor: pointer;">
                Back to Menu
            </button>
        </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('btnTrackOrderFromSuccess').onclick = () => {
        modal.remove();
        if (typeof window.switchOrderTab === 'function') window.switchOrderTab('live');
        const tracker = document.getElementById('tracker-modal');
        if (tracker && !tracker.classList.contains('show')) tracker.classList.add('show');
    };

    try {
        if (navigator.vibrate) navigator.vibrate([45, 65, 90]);
        const audio = document.getElementById('popSound');
        if (audio) { audio.currentTime = 0; audio.play().catch(() => {}); }
    } catch (e) {}
};

window.launchConfetti = (meta) => window.showOrderSuccessCard(meta || {});

// =========================================================
// 🚀 2-HOUR SESSION SECURITY & IN-APP SCANNER LOGIC
// =========================================================
const SESSION_LIMIT_HOURS = 2;
let html5QrCode;
let isQRProcessing = false;

window.initDiningSession = () => {
    const urlParams = new URLSearchParams(window.location.search);
    const nowTime = new Date().getTime();

    if (urlParams.get('scan') === 'true' || urlParams.get('rest') || urlParams.get('table')) {
        localStorage.setItem(STORAGE_KEYS.sessionStart, nowTime);
        if (urlParams.get('scan') === 'true') {
            urlParams.delete('scan');
            let newUrl = window.location.pathname;
            if (urlParams.toString().length > 0) newUrl += '?' + urlParams.toString();
            window.history.replaceState({}, document.title, newUrl);
        }
    } else if (!localStorage.getItem(STORAGE_KEYS.sessionStart)) {
        localStorage.setItem(STORAGE_KEYS.sessionStart, nowTime);
    }
};

function lockTableNumberUI(tableId) {
    const cleanTable = normalizeTableKey(tableId) || String(tableId || '').trim();
    if (!cleanTable) return;
    try { sessionStorage.setItem(STORAGE_KEYS.lockedTable, cleanTable); } catch (e) {}

    const tableInput = document.getElementById('tableNumber');
    if (tableInput) {
        tableInput.value = cleanTable;
        tableInput.setAttribute('readonly', 'true');
        tableInput.style.background = 'rgba(22, 163, 74, 0.1)';
        tableInput.style.border = '1px solid rgba(22, 163, 74, 0.35)';
        tableInput.style.color = 'var(--green)';
        tableInput.style.fontWeight = '800';
        tableInput.style.cursor = 'not-allowed';
        tableInput.placeholder = `Table #${cleanTable} Verified`;
    }

    const waiterTableInput = document.getElementById('waiterTableInput');
    if (waiterTableInput) {
        waiterTableInput.value = cleanTable;
        waiterTableInput.setAttribute('readonly', 'true');
        waiterTableInput.style.background = 'rgba(22, 163, 74, 0.1)';
        waiterTableInput.style.color = 'var(--green)';
        waiterTableInput.style.fontWeight = '800';
    }

    if (typeof window.syncTableGroupCartListener === 'function') {
        window.syncTableGroupCartListener(cleanTable);
    }
}

function unlockTableNumberUI() {
    try { sessionStorage.removeItem(STORAGE_KEYS.lockedTable); } catch (e) {}
    const headerPill = document.getElementById('table-header-pill');
    if (headerPill) headerPill.style.display = 'none';

    [document.getElementById('tableNumber'), document.getElementById('waiterTableInput')].forEach(inp => {
        if (!inp) return;
        inp.value = '';
        inp.removeAttribute('readonly');
        inp.style.background = '';
        inp.style.border = '';
        inp.style.color = '';
        inp.style.fontWeight = '';
        inp.style.cursor = '';
    });
}

window.openInAppScanner = () => {
    const modal = document.getElementById('qrScannerModal');
    if (modal) modal.classList.add('show');
    window.triggerHapticPop();
    html5QrCode = new Html5Qrcode("reader");
    isQRProcessing = false;
    const config = { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1.0 };

    html5QrCode.start({ facingMode: "environment" }, config, (decodedText) => {
        if (isQRProcessing) return;
        isQRProcessing = true;
        window.triggerHapticPop();

        if (decodedText.includes('rest=') || decodedText.includes('scan=') || decodedText.includes('table=')) {
            localStorage.setItem(STORAGE_KEYS.sessionStart, new Date().getTime());

            if (html5QrCode) {
                html5QrCode.stop().then(() => { setTimeout(() => { html5QrCode.clear(); window.closeScanner(); }, 100); }).catch(() => { window.closeScanner(); });
            } else {
                window.closeScanner();
            }

            let scannedRestId = null;
            let scannedTableId = null;

            try {
                const urlObj = new URL(decodedText);
                scannedRestId = urlObj.searchParams.get('rest');
                scannedTableId = urlObj.searchParams.get('table');
            } catch (e) {
                if (decodedText.includes('rest=')) scannedRestId = decodedText.split('rest=')[1].split('&')[0];
                if (decodedText.includes('table=')) scannedTableId = decodedText.split('table=')[1].split('&')[0];
            }

            if (scannedTableId) lockTableNumberUI(scannedTableId);

            const currentRestId = new URLSearchParams(window.location.search).get('rest');
            const customAlert = document.getElementById('customAlert');
            if (customAlert) customAlert.classList.remove('show');

            if (scannedRestId && scannedRestId !== currentRestId) {
                let newUrl = window.location.pathname + '?rest=' + scannedRestId;
                if (scannedTableId) newUrl += '&table=' + scannedTableId;
                window.location.href = newUrl;
            } else {
                window.showToast("Table Unlocked & Verified! 🎉");
            }
        } else {
            isQRProcessing = false;
            window.showToast("Invalid QR Code!");
        }
    }, () => {}).catch(() => {
        window.showToast("Camera permission is required to scan the QR.");
        window.closeScanner();
    });
};

window.closeScanner = () => {
    const modal = document.getElementById('qrScannerModal');
    if (modal) modal.classList.remove('show');
    if (html5QrCode) {
        html5QrCode.stop().then(() => { setTimeout(() => { html5QrCode.clear(); }, 100); }).catch(() => {});
    }
    isQRProcessing = false;
};

window.checkSessionValid = () => {
    const startTime = localStorage.getItem(STORAGE_KEYS.sessionStart);
    if (!startTime) return true;
    const diffHours = (new Date().getTime() - parseInt(startTime)) / (1000 * 60 * 60);

    if (diffHours >= SESSION_LIMIT_HOURS) {
        document.getElementById('alertIcon').innerHTML = '<i class="ph-fill ph-clock" style="color: var(--danger); font-size: 55px;"></i>';
        document.getElementById('alertMessage').innerText = 'Session Expired!';
        let alertBox = document.querySelector('#customAlert .alert-box');
        let existingP = alertBox.querySelector('.split-desc');
        if (!existingP) {
            existingP = document.createElement('p');
            existingP.className = 'split-desc';
            existingP.style.color = 'var(--text-sub)';
            existingP.style.marginBottom = '20px';
            existingP.style.fontSize = '14px';
            document.getElementById('alertMessage').after(existingP);
        }
        existingP.innerHTML = `Your dining session of ${SESSION_LIMIT_HOURS} hours has ended.<br><br><button type="button" onclick="openInAppScanner()" style="background:var(--primary-gradient); color:white; border:none; padding:15px; border-radius:50px; font-weight:800; cursor:pointer; margin-top:10px; width: 100%; box-shadow: 0 4px 15px rgba(255,107,0,0.3); display: flex; justify-content: center; align-items: center; gap: 8px; font-size: 15px;"><i class="ph-bold ph-camera" style="font-size: 22px;"></i> Scan QR to Unlock</button>`;
        document.getElementById('customAlert').classList.add('show');
        if (navigator.vibrate) navigator.vibrate([50, 100, 50]);
        return false;
    }
    return true;
};
window.initDiningSession();

window.placeOrder = async () => {
    if (!window.checkSessionValid()) { window.toggleCart(); return; }
    if (Object.keys(window.cart).length === 0) { window.showToast("Please add items to your cart first!"); return; }

    const rawTableNo = document.getElementById('tableNumber').value;
    const tableNo = normalizeTableKey(rawTableNo) || String(rawTableNo || '').trim();
    const custName = document.getElementById('customerName').value;
    const custPhone = document.getElementById('customerPhone').value;
    const notes = document.getElementById('cookingNotes').value;
    if (window.currentOrderType === 'Dine-in') {
        if (!tableNo) { window.showToast("Please enter your Table Number!"); return; }
        if (!window.isValidRestaurantTable(tableNo)) {
            window.showToast(`Table #${tableNo} does not exist! Please check your table number.`);
            return;
        }
    }
    if (window.currentOrderType === 'Takeaway' && !custName) { window.showToast("Please enter your name for takeaway!"); return; }

    const btn = document.getElementById('checkoutBtn');
    btn.innerHTML = 'Processing...';
    btn.style.background = "#F59E0B";
    btn.disabled = true;
    const modalContent = document.querySelector('#cart-modal .cart-content');
    if (modalContent) modalContent.style.opacity = "0.55";

    const isGroupOrder = Boolean(window.isGroupCartActive && window.isGroupCartActive());
    let orderItems = [];
    let subTotal = 0;

    if (isGroupOrder && window.groupCartDoc && Array.isArray(window.groupCartDoc.items)) {
        window.groupCartDoc.items.forEach(it => {
            orderItems.push({
                id: it.dishId || "",
                name: it.name || "",
                price: Number(it.price) || 0,
                variant: it.variant || "",
                qty: Number(it.qty) || 1,
                addedBy: it.addedByName || "Guest"
            });
            subTotal += (Number(it.price) || 0) * (Number(it.qty) || 1);
        });
    } else {
        for (let k in window.cart) {
            orderItems.push({
                id: window.cart[k].id || "",
                name: window.cart[k].name || "",
                price: window.cart[k].price || 0,
                variant: window.cart[k].variant || "",
                qty: window.cart[k].qty || 1
            });
            subTotal += (window.cart[k].price * window.cart[k].qty);
        }
    }

    const totals = window.calculateCartTotals();
    const discountAmount = totals.discountAmount;
    const promoCodeUsed = totals.appliedOffer ? totals.appliedOffer.code : "";
    const gstPercent = totals.gstPercent;
    const gstAmount = totals.gstAmount;
    const grandTotal = totals.grandTotal;

    const groupMemberNames = isGroupOrder && window.groupCartDoc && window.groupCartDoc.members
        ? Object.values(window.groupCartDoc.members).map(m => m.name).filter(Boolean)
        : [];
    const finalCustName = (custName && custName.trim())
        ? custName.trim()
        : (isGroupOrder && groupMemberNames.length > 0 ? `${groupMemberNames[0]} (+${Math.max(0, groupMemberNames.length - 1)} Group)` : "N/A");

    try {
        const docRef = await addDoc(collection(db, "orders"), {
            restaurantId: window.currentRestaurantId,
            orderType: window.currentOrderType || "Dine-in",
            tableNumber: String(tableNo || "N/A"),
            customerName: String(finalCustName),
            customerPhone: String(custPhone || "N/A"),
            chefNotes: String(notes || "None"),
            items: orderItems,
            subTotal: Number(subTotal),
            promoCode: String(promoCodeUsed),
            discountAmount: Number(discountAmount),
            gstPercent: Number(gstPercent),
            gstAmount: Number(gstAmount),
            totalAmount: Number(grandTotal),
            isGroupOrder: isGroupOrder,
            groupMembers: groupMemberNames,
            status: 'New',
            paymentMethod: 'Cash',
            timestamp: new Date()
        });
        let activeOrdersList = [];
        try { activeOrdersList = JSON.parse(localStorage.getItem(STORAGE_KEYS.orders) || '[]'); } catch (e) {}
        activeOrdersList.push(docRef.id);
        localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(activeOrdersList));
        if (window.currentOrderType === 'Dine-in') {
            try {
                localStorage.setItem(STORAGE_KEYS.dinerProfile, JSON.stringify({
                    name: String(finalCustName === 'N/A' ? '' : finalCustName).trim(),
                    phone: String(custPhone || '').trim(),
                    table: String(tableNo || '').trim(),
                    savedAt: Date.now()
                }));
            } catch (e) {}
        }
        window.listenToLiveOrder(docRef.id);

        if (isGroupOrder && typeof window.finalizeGroupCartAfterOrder === 'function') {
            await window.finalizeGroupCartAfterOrder(docRef.id);
        }

        window.cart = {};
        window.appliedOffer = null;
        localStorage.removeItem(STORAGE_KEYS.cart);
        document.getElementById('cookingNotes').value = '';
        window.updateGlobalCartUI();
        window.checkCartForCurrentDish();
        window.applyFilters();
        window.toggleCart();
        window.closeDishDetail();
        if (modalContent) modalContent.style.opacity = "1";
        window.showOrderSuccessCard({
            orderId: docRef.id,
            tableNumber: tableNo,
            orderType: window.currentOrderType,
            totalAmount: grandTotal
        });
    } catch (e) {
        console.error("FIREBASE ERROR: ", e);
        if (modalContent) modalContent.style.opacity = "1";
        window.showToast("Order Failed. Check connection.");
    } finally {
        btn.innerHTML = `${currentLang === 'hi' ? i18n.hi.place : i18n.en.place} <i class="ph-bold ph-arrow-right"></i>`;
        btn.style.background = "var(--primary-gradient)";
        btn.disabled = false;
    }
};

// 🔥 SAAS TRENDING FILTER (NO COMPOSITE INDEX REQUIRED)
async function fetchTrendingDishes() {
    if (!window.currentRestaurantId) return;
    try {
        const q = query(
            collection(db, "orders"),
            where("restaurantId", "==", window.currentRestaurantId)
        );
        const snap = await getDocs(q);
        const recentOrders = [];
        snap.forEach(d => recentOrders.push(d.data()));

        recentOrders.sort((a, b) => {
            const tA = a.timestamp && typeof a.timestamp.toMillis === 'function' ? a.timestamp.toMillis() : 0;
            const tB = b.timestamp && typeof b.timestamp.toMillis === 'function' ? b.timestamp.toMillis() : 0;
            return tB - tA;
        });

        const counts = {};
        recentOrders.slice(0, 50).forEach(ord => {
            if ((ord.status || '').toLowerCase() === 'cancelled') return;
            (ord.items || []).forEach(i => {
                if (i.id) counts[i.id] = (counts[i.id] || 0) + (Number(i.qty) || 1);
            });
        });

        window.trendingIds = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 5);
        window.applyFilters();
    } catch (e) {
        console.error("Trending Error:", e);
    }
}

let savedOrdersList = [];
try { savedOrdersList = JSON.parse(localStorage.getItem(STORAGE_KEYS.orders) || '[]'); } catch (e) {}
savedOrdersList.forEach(id => window.listenToLiveOrder(id));
setTimeout(() => fetchTrendingDishes(), 1800);

// 🔥 SUPER FAST MENU LOADING (CACHE LOGIC)
try {
    const cachedMenu = localStorage.getItem(STORAGE_KEYS.menuCache);
    if (cachedMenu) {
        window.allDishes = JSON.parse(cachedMenu);
        if (window.allDishes.length > 0) window.applyFilters();
    }
} catch (e) {}

window.toggleDarkMode = () => {
    const body = document.body;
    body.classList.toggle('dark-mode');
    const isDark = body.classList.contains('dark-mode');
    ['theme-icon', 'header-theme-icon'].forEach(iconId => {
        const el = document.getElementById(iconId);
        if (!el) return;
        if (isDark) el.classList.replace('ph-moon', 'ph-sun');
        else el.classList.replace('ph-sun', 'ph-moon');
    });
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
};

window.addEventListener('load', () => {
    if (localStorage.getItem('theme') === 'dark') {
        document.body.classList.add('dark-mode');
        ['theme-icon', 'header-theme-icon'].forEach(iconId => {
            const el = document.getElementById(iconId);
            if (el) el.classList.replace('ph-moon', 'ph-sun');
        });
    }
});

// 🚀 SPLIT BILL LOGIC (SMART ITEM-WISE GROUP SPLIT + EQUAL SPLIT)
window.calculateSplitBill = window.openSplitPrompt = function(e) {
    if (e) e.preventDefault();
    if (window.isGroupCartActive && window.isGroupCartActive()) {
        window.openGroupSplitModal();
        return;
    }
    let subTotal = 0;
    for (let key in window.cart) { subTotal += (window.cart[key].price * window.cart[key].qty); }
    if (subTotal === 0) { window.showToast("Your cart is empty!"); return; }
    let splitModal = document.getElementById('splitPromptModal');
    if (splitModal) {
        document.getElementById('splitPeopleInput').value = '2';
        splitModal.classList.add('show');
        window.triggerHapticPop();
    }
};

window.closeSplitPrompt = function() {
    let m = document.getElementById('splitPromptModal');
    if (m) m.classList.remove('show');
};

window.confirmSplitBill = function() {
    const { subTotal, gstPercent, gstAmount, grandTotal } = window.calculateCartTotals();

    let people = document.getElementById('splitPeopleInput').value;
    if (people && !isNaN(people) && parseInt(people) > 1) {
        let perPerson = (grandTotal / parseInt(people)).toFixed(2);
        window.closeSplitPrompt();
        document.getElementById('alertIcon').innerHTML = '<i class="ph-fill ph-users" style="color: var(--green); font-size: 50px;"></i>';
        document.getElementById('alertMessage').innerText = 'Bill Split Done!';
        let alertBox = document.querySelector('#customAlert .alert-box');
        let existingP = alertBox.querySelector('.split-desc');
        if (!existingP) {
            existingP = document.createElement('p');
            existingP.className = 'split-desc';
            existingP.style.color = 'var(--text-sub)';
            existingP.style.marginBottom = '20px';
            existingP.style.fontSize = '14px';
            document.getElementById('alertMessage').after(existingP);
        }
        const taxNote = gstAmount > 0
            ? `<span style="font-size: 12px; display: block; margin-top: 4px;">(Subtotal ₹${subTotal} + ${gstPercent}% GST ₹${gstAmount})</span>`
            : '';
        existingP.innerHTML = `Total Bill: <b>₹${grandTotal}</b>${taxNote}<br><br> Har dost ko dene honge:<br> <strong style="font-size: 28px; color: var(--green);">₹${perPerson}</strong>`;
        setTimeout(() => {
            document.getElementById('customAlert').classList.add('show');
            if (navigator.vibrate) navigator.vibrate(50);
        }, 250);
    } else {
        window.showToast("At least 2 persons are required");
    }
};

// =========================================================
// 🗣️ VOICE TO TEXT FOR CHEF NOTES
// =========================================================
window.startChefVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { window.showToast("Voice typing not supported on this browser."); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = currentLang === 'hi' ? 'hi-IN' : 'en-US';
    const micBtn = document.getElementById('chefMicBtn');
    micBtn.style.color = 'white';
    micBtn.style.background = 'var(--danger)';
    window.triggerHapticPop();
    recognition.start();
    recognition.onresult = (e) => {
        const noteInput = document.getElementById('cookingNotes');
        noteInput.value += (noteInput.value ? ' ' : '') + e.results[0][0].transcript;
    };
    recognition.onspeechend = () => { micBtn.style.color = 'var(--primary)'; micBtn.style.background = 'var(--bg-light)'; };
    recognition.onerror = () => { micBtn.style.color = 'var(--primary)'; micBtn.style.background = 'var(--bg-light)'; };
};

// =========================================================
// ⭐ DISH RATING & REVIEW SYSTEM (WITH LIVE AVERAGE SYNC)
// =========================================================
window.currentRatingVal = 0;
window.dishToRateId = null;

window.openRatingModal = () => {
    if (!window.currentDish) return;
    window.dishToRateId = window.currentDish.id;
    document.getElementById('ratingDishName').innerText = window.currentDish.name;
    window.setRating(0);
    document.getElementById('reviewText').value = '';
    document.getElementById('ratingModal').classList.add('show');
};

window.closeRatingModal = () => {
    document.getElementById('ratingModal').classList.remove('show');
    window.dishToRateId = null;
};

window.setRating = (val) => {
    window.currentRatingVal = val;
    const stars = document.getElementById('starContainer').querySelectorAll('i');
    stars.forEach((star, index) => {
        if (index < val) star.classList.add('active');
        else star.classList.remove('active');
    });
    if (val > 0) window.triggerHapticPop();
};

window.submitRating = async () => {
    if (window.currentRatingVal === 0) {
        window.showToast("Please select a star rating! ⭐");
        return;
    }

    const reviewInput = document.getElementById('reviewText');
    const commentText = reviewInput ? reviewInput.value.trim() : "Great dish!";
    const dishName = window.currentDish ? window.currentDish.name : "Foodie";

    try {
        await addDoc(collection(db, "reviews"), {
            restaurantId: window.currentRestaurantId,
            dishId: window.currentDish ? window.currentDish.id : "",
            dishName: dishName,
            customerName: "Diner - " + dishName,
            rating: Number(window.currentRatingVal),
            comment: commentText || "Loved the food! ⭐",
            timestamp: new Date()
        });

        window.closeRatingModal();
        window.showToast("Thank you for your review! ⭐");
    } catch (e) {
        console.error("Review error:", e);
        window.showToast("Failed to submit review");
    }
};

// ==========================================
// 👨‍🍳 CHEF NOTE LOGIC
// ==========================================
window.openChefNotePrompt = () => {
    if (!window.currentDish) return;
    document.getElementById('tempChefNote').value = '';
    document.getElementById('chefNoteModal').classList.add('show');
    window.triggerHapticPop();
};

window.closeChefNotePrompt = () => {
    document.getElementById('chefNoteModal').classList.remove('show');
};

window.saveChefNote = () => {
    const note = document.getElementById('tempChefNote').value.trim();
    if (note) {
        const mainNoteInput = document.getElementById('cookingNotes');
        mainNoteInput.value += (mainNoteInput.value ? ' | ' : '') + window.currentDish.name + ': ' + note;
        window.showToast("Note Added! 👨‍🍳");
    }
    window.closeChefNotePrompt();
};

function renderMenuLoadingSkeletons() {
    const grid = document.getElementById('dish-grid');
    if (!grid || (window.allDishes && window.allDishes.length > 0)) return;
    grid.innerHTML = Array.from({ length: 6 }).map(() => `
        <div class="dish-card" style="pointer-events:none; opacity:0.78;">
            <div class="dish-card-img-wrap" style="background:linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);"></div>
            <div class="dish-card-body">
                <div style="height:14px; width:76%; background:#e2e8f0; border-radius:6px; margin-bottom:8px;"></div>
                <div style="height:12px; width:44%; background:#f1f5f9; border-radius:6px;"></div>
            </div>
        </div>
    `).join('');
}

async function loadDynamicMenu() {
    const hideFullLoader = () => {
        const fullScreenLoader = document.getElementById('premium-loader');
        if (fullScreenLoader) {
            fullScreenLoader.style.opacity = '0';
            setTimeout(() => fullScreenLoader.style.display = 'none', 200);
        }
    };

    try {
        if (typeof window.updateSmartGreeting === 'function') window.updateSmartGreeting();

        if (!window.currentRestaurantId) {
            hideFullLoader();
            const grid = document.getElementById('dish-grid');
            if (grid) {
                grid.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 50px 20px;">
                        <div style="width: 68px; height: 68px; border-radius: 50%; background: rgba(255,107,0,0.12); color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 34px; margin: 0 auto 14px auto;">
                            <i class="ph-fill ph-qr-code"></i>
                        </div>
                        <h3 style="margin: 0 0 8px 0; font-size: 18px; font-weight: 800; color: var(--text-main);">Scan Your Table QR</h3>
                        <p style="margin: 0 0 18px 0; font-size: 13px; color: var(--text-sub);">Please scan the QR code placed on your restaurant table to open the live menu.</p>
                        <button type="button" onclick="openInAppScanner()" style="background: var(--primary-gradient); color: white; border: none; padding: 14px 24px; border-radius: 50px; font-weight: 800; font-size: 14px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 8px 20px rgba(255,107,0,0.3);">
                            <i class="ph-bold ph-camera" style="font-size: 18px;"></i> Scan Table QR
                        </button>
                    </div>`;
            }
            return;
        }

        const restId = window.currentRestaurantId;

        // 1. Show instant skeleton cards & start fetching dishes IMMEDIATELY (0ms wait)
        if (!window.allDishes || window.allDishes.length === 0) {
            renderMenuLoadingSkeletons();
        }
        hideFullLoader();

        const qDishes = query(collection(db, "menu_items"), where("restaurantId", "==", restId));
        onSnapshot(qDishes, (snapDishes) => {
            const dishes = [];
            snapDishes.forEach(docSnap => {
                let d = docSnap.data();
                d.id = docSnap.id;
                dishes.push(d);
            });

            window.allDishes = dishes;
            try {
                localStorage.setItem(STORAGE_KEYS.menuCache, JSON.stringify(dishes));
            } catch (err) {}

            let cartChanged = false;
            const removedOutItems = [];
            for (const cartKey of Object.keys(window.cart)) {
                const cItem = window.cart[cartKey];
                const liveDish = dishes.find(d => d.id === cItem.id);
                if (!liveDish || isDishOutOfStock(liveDish)) {
                    removedOutItems.push(cItem.name);
                    delete window.cart[cartKey];
                    cartChanged = true;
                } else {
                    const varType = cartKey.endsWith('_half') ? 'half' : (cartKey.endsWith('_piece') ? 'piece' : 'full');
                    const latestPrice = getPriceForVariant(liveDish, varType);
                    if (latestPrice > 0 && cItem.price !== latestPrice) {
                        cItem.price = latestPrice;
                        cartChanged = true;
                    }
                }
            }
            if (cartChanged) {
                window.saveCart();
                window.updateGlobalCartUI();
                if (typeof window.renderCartModal === 'function') window.renderCartModal();
                if (removedOutItems.length > 0) {
                    window.showToast(`${removedOutItems[0]} is out of stock & removed from cart`);
                }
            }

            window.applyFilters();

            if (window.currentDish) {
                const updatedCurrent = window.allDishes.find(d => d.id === window.currentDish.id);
                if (updatedCurrent && !isDishOutOfStock(updatedCurrent)) {
                    window.currentDish = updatedCurrent;
                } else {
                    window.closeDishDetail();
                }
            }
        }, (err) => {
            console.error("❌ Live dish fetch error:", err);
        });

        // 2. Fetch Restaurant Branding & GST in PARALLEL (non-blocking)
        (async () => {
            let restaurant = null;
            try {
                const lookups = [
                    getDoc(doc(db, "merchants", restId)),
                    getDocs(query(collection(db, "merchants"), where("restaurantId", "==", restId))),
                    getDocs(query(collection(db, "merchants"), where("clientId", "==", restId))),
                    getDoc(doc(db, "clients", restId)),
                    getDocs(query(collection(db, "clients"), where("clientId", "==", restId))),
                    getDocs(query(collection(db, "clients"), where("restaurantId", "==", restId)))
                ];
                const results = await Promise.allSettled(lookups);
                for (const res of results) {
                    if (res.status !== 'fulfilled' || !res.value) continue;
                    if (typeof res.value.exists === 'function' && res.value.exists()) {
                        restaurant = res.value.data();
                        break;
                    }
                    if (res.value.docs && res.value.docs.length > 0) {
                        restaurant = res.value.docs[0].data();
                        break;
                    }
                }
                if (restaurant) {
                    restaurant.name = (restaurant.clientName || restaurant.hotelName || restaurant.restaurantName || restaurant.name || "").trim();
                }
            } catch (e) {
                console.log("Bridge Error:", e);
            }

            if (!restaurant) {
                restaurant = { name: localStorage.getItem(STORAGE_KEYS.hotelName) || "Restaurant Menu" };
            }

            if (restaurant.status && restaurant.status.toLowerCase() === 'deactivated') {
                document.title = `${restaurant.name || 'Menu'} - Service Unavailable`;
                document.body.innerHTML = `
                    <div style="min-height: 100dvh; width: 100%; display: flex; align-items: center; justify-content: center; background: #F8F9FA; padding: 24px; box-sizing: border-box; font-family: 'Poppins', sans-serif;">
                        <div style="background: #FFFFFF; max-width: 380px; width: 100%; padding: 36px 26px; border-radius: 28px; text-align: center; box-shadow: 0 15px 40px rgba(0,0,0,0.08); border: 1px solid rgba(0,0,0,0.06);">
                            <div style="width: 72px; height: 72px; border-radius: 50%; background: rgba(255, 107, 0, 0.12); color: #FF6B00; display: flex; align-items: center; justify-content: center; font-size: 36px; margin: 0 auto 18px auto;">
                                <i class="ph-fill ph-storefront"></i>
                            </div>
                            <h2 style="margin: 0 0 10px 0; font-size: 20px; font-weight: 800; color: #18181B;">Menu Temporarily Unavailable</h2>
                            <p style="margin: 0 0 18px 0; font-size: 13px; color: #71717A; line-height: 1.6;">
                                Digital ordering for <strong>${restaurant.name || 'this restaurant'}</strong> is currently paused. Please contact the restaurant staff to place your order.
                            </p>
                            <div style="font-size: 11px; font-weight: 700; color: #A1A1AA; border-top: 1px dashed rgba(0,0,0,0.08); padding-top: 14px;">
                                Powered by Qrio 
                            </div>
                        </div>
                    </div>
                `;
                return;
            }

            window.restaurantGstPercent = Number(restaurant.gstPercent) || 0;
            if (typeof window.renderCartModal === 'function') window.renderCartModal();

            if (restaurant.name) {
                window.applyRestaurantBranding(restaurant.name);
                localStorage.setItem(STORAGE_KEYS.hotelName, restaurant.name);
            }
        })();

        // 3. Real-time Tables, Offers & Reviews Listeners
        const qValidTables = query(collection(db, "tables"), where("restaurantId", "==", restId));
        onSnapshot(qValidTables, (tSnap) => {
            const tableSet = new Set();
            tSnap.forEach(tDoc => {
                const td = tDoc.data();
                const rawNum = td.tableNumber ?? td.tableNo ?? td.number ?? td.name;
                const norm = normalizeTableKey(rawNum);
                if (norm) tableSet.add(norm);
            });
            window.validRestaurantTables = tableSet;
            window.restaurantTablesLoaded = true;

            const lockedVal = document.getElementById('tableNumber')?.value;
            if (lockedVal && !tableSet.has(normalizeTableKey(lockedVal))) {
                unlockTableNumberUI();
                window.showToast(`Table #${lockedVal} is no longer active. Please enter a valid table.`);
            }
        });

        const qOffers = query(collection(db, "offers"), where("restaurantId", "==", restId));
        onSnapshot(qOffers, (offSnap) => {
            const activeList = [];
            offSnap.forEach(oDoc => {
                const od = oDoc.data();
                od.docId = oDoc.id;
                if (od.active !== false) activeList.push(od);
            });
            window.restaurantOffers = activeList;
            if (window.appliedOffer) {
                const stillValid = activeList.find(o => o.code === window.appliedOffer.code);
                if (!stillValid) window.appliedOffer = null;
            }
            if (typeof window.renderCartModal === 'function') window.renderCartModal();
        });

        const qReviews = query(collection(db, "reviews"), where("restaurantId", "==", restId));
        onSnapshot(qReviews, (revSnap) => {
            const agg = {};
            revSnap.forEach(rDoc => {
                const r = rDoc.data();
                const rawDish = (r.dishName || (r.customerName || '').replace(/^Diner\s*-\s*/i, '')).trim().toLowerCase();
                if (!rawDish || !r.rating) return;
                if (!agg[rawDish]) agg[rawDish] = { sum: 0, count: 0 };
                agg[rawDish].sum += Number(r.rating);
                agg[rawDish].count += 1;
            });

            const map = {};
            for (const k in agg) {
                map[k] = {
                    avg: (agg[k].sum / agg[k].count).toFixed(1),
                    count: agg[k].count
                };
            }
            window.dishRatingsMap = map;
            window.applyFilters();
        });
    } catch (e) {
        console.error("❌ Data load error:", e);
        hideFullLoader();
    }
}

function bootCustomerMenuApp() {
    if (typeof initSession === 'function') initSession();

    const tableFromUrl = extractUrlParam(['table', 'tableNo', 't']) || sessionStorage.getItem(STORAGE_KEYS.lockedTable);
    if (tableFromUrl) lockTableNumberUI(tableFromUrl);
    if (typeof window.restoreSavedDinerProfile === 'function') window.restoreSavedDinerProfile();
    if (typeof window.initTableGroupCartBridge === 'function') window.initTableGroupCartBridge(tableFromUrl);

    loadDynamicMenu();
}

const initialScannedTable = extractUrlParam(['table', 'tableNo', 't']) || sessionStorage.getItem(STORAGE_KEYS.lockedTable);
if (initialScannedTable) lockTableNumberUI(initialScannedTable);

if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', bootCustomerMenuApp);
} else {
    bootCustomerMenuApp();
}

// =======================================================
// 💸 VIP DIGITAL BILL & UNIVERSAL UPI TRIGGER
// =======================================================
window.payBillViaUPI = async (orderId, amount) => {
    let merchantUpi = "";
    let merchantName = "Restaurant_Order";

    try {
        let mData = null;
        for (const colName of ["clients", "merchants"]) {
            for (const field of ["clientId", "hotelId", "restaurantId", "id"]) {
                const snap = await getDocs(query(collection(db, colName), where(field, "==", window.currentRestaurantId)));
                if (!snap.empty) { mData = snap.docs[0].data(); break; }
            }
            if (!mData) {
                const dSnap = await getDoc(doc(db, colName, window.currentRestaurantId));
                if (dSnap.exists()) mData = dSnap.data();
            }
            if (mData) break;
        }

        if (mData) {
            merchantUpi = (mData.upiId || "").trim();
            const foundName = mData.clientName || mData.hotelName || mData.restaurantName || mData.name;
            if (foundName) merchantName = foundName.trim();
        }
    } catch (e) {
        console.error("UPI fetch error:", e);
    }

    if (!merchantUpi || merchantUpi.toLowerCase() === "not provided" || !merchantUpi.includes("@")) {
        window.showToast("Online UPI setup nahi hai — please counter par Cash pay karein.");
        return;
    }

    const numericAmt = Number(amount) || 0;
    if (numericAmt <= 0) {
        window.showToast("Invalid bill amount for UPI payment.");
        return;
    }

    const formattedAmt = numericAmt.toFixed(2);
    const shortOrderRef = String(orderId || '').slice(-4).toUpperCase();
    const txnNote = `Order #${shortOrderRef} - ${merchantName}`;
    const anyUpiLink = `upi://pay?pa=${encodeURIComponent(merchantUpi)}&pn=${encodeURIComponent(merchantName)}&am=${formattedAmt}&cu=INR&tn=${encodeURIComponent(txnNote)}`;
    const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(anyUpiLink)}&margin=10`;

    const existingModal = document.getElementById('digitalBillModal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.className = 'custom-alert show';
    modal.id = 'digitalBillModal';
    modal.style.zIndex = '999999';
    modal.innerHTML = `
        <div class="alert-box" style="padding: 25px; text-align: center; max-width: 350px; background: var(--white); border: 1px solid var(--border-light);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 10px; border-bottom: 1px dashed var(--border-light); padding-bottom: 10px;">
                <h3 style="margin:0; font-size: 18px; color: var(--text-main); font-family: 'Okra', sans-serif;">Digital Bill</h3>
                <button type="button" onclick="document.getElementById('digitalBillModal').remove()" style="background:transparent; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;"><i class="ph-bold ph-x"></i></button>
            </div>

            <div style="font-size: 38px; font-weight: 900; color: var(--text-main); margin-bottom: 15px;">₹${amount}</div>

            <div style="background: #FFFFFF; padding: 15px; border-radius: 16px; display: inline-block; margin-bottom: 20px; border: 1px solid var(--border-light);">
                <img src="${qrApiUrl}" style="width: 150px; height: 150px; border-radius: 10px; display: block;" alt="UPI QR Code">
            </div>

            <div style="display: flex; gap: 10px; flex-direction: column;">
                <a href="${anyUpiLink}" style="text-decoration: none; width: 100%; background: var(--primary-gradient); color: white; padding: 16px; border-radius: 16px; font-weight: 800; font-size: 15px; display: flex; justify-content: center; align-items: center; gap: 8px; box-shadow: 0 8px 20px rgba(255, 107, 0, 0.3); box-sizing: border-box;">
                    <i class="ph-bold ph-device-mobile" style="font-size: 20px;"></i> Open UPI App on Phone
                </a>

                <button type="button" id="btnConfirmPaid" onclick="markOrderAsPaid('${orderId}')" style="width: 100%; background: var(--bg-light); color: var(--text-main); border: 1px solid var(--border-light); padding: 12px; border-radius: 12px; font-weight: 700; font-size: 13px; cursor: pointer; margin-top: 4px;">
                    ✓ I Have Paid Successfully
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    window.triggerHapticPop();
};

window.markOrderAsPaid = async (orderId) => {
    const btn = document.getElementById('btnConfirmPaid');
    if (btn) {
        btn.disabled = true;
        btn.innerText = "Sending confirmation...";
    }

    try {
        const orderIds = String(orderId || '').split(',').map(s => s.trim()).filter(Boolean);
        await Promise.all(orderIds.map(oid =>
            updateDoc(doc(db, "orders", oid), {
                paymentPending: true,
                paymentMethod: "UPI"
            })
        ));

        const modal = document.getElementById('digitalBillModal');
        if (modal) modal.remove();

        window.showToast("Payment sent for verification! ⏳");
        window.triggerHapticPop();
    } catch (e) {
        console.error("Mark paid error:", e);
        window.showToast("Confirmation failed! Please try again.");
        if (btn) {
            btn.disabled = false;
            btn.innerText = "✓ I Have Paid Successfully";
        }
    }
};

window.payCombinedTableBillViaUPI = () => {
    const unpaidList = (window.todayUnpaidOrdersCache || []).filter(o => o.paymentPending !== true);
    if (unpaidList.length === 0) {
        window.showToast("All table orders are already paid or pending verification!");
        return;
    }
    const combinedAmt = unpaidList.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
    const idsCsv = unpaidList.map(o => o.id).join(',');
    window.payBillViaUPI(idsCsv, combinedAmt);
};

// =======================================================
// 👥 SWIGGY / ZOMATO STYLE SHARED GROUP CART ENGINE (V3)
// =======================================================
window.groupCartDoc = null;
window.groupCartUnsub = null;
window.groupCartTableKey = '';
window.groupCartJoined = false;
window.groupCartDismissedId = '';
window.lastGroupStateSignature = '';

const GROUP_CART_TTL_MS = 2 * 60 * 60 * 1000;

const IS_PAGE_RELOAD = (() => {
    try {
        const nav = performance.getEntriesByType && performance.getEntriesByType('navigation');
        return Boolean(nav && nav[0] && nav[0].type === 'reload');
    } catch (e) {
        return false;
    }
})();
let runtimeTabMemberProfile = null;

window.getGroupMemberProfile = () => {
    if (runtimeTabMemberProfile) return runtimeTabMemberProfile;

    if (IS_PAGE_RELOAD) {
        try {
            const raw = sessionStorage.getItem(STORAGE_KEYS.groupMember);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.id && parsed.name) {
                    runtimeTabMemberProfile = parsed;
                    return parsed;
                }
            }
        } catch (e) {}
    }

    const typedName = (document.getElementById('customerName')?.value || '').trim();
    const fallbackName = typedName || `Guest-${Math.floor(100 + Math.random() * 900)}`;
    const prof = {
        id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        name: fallbackName
    };
    runtimeTabMemberProfile = prof;
    try { sessionStorage.setItem(STORAGE_KEYS.groupMember, JSON.stringify(prof)); } catch (e) {}
    return prof;
};

window.saveGroupMemberName = (rawName) => {
    const clean = String(rawName || '').trim();
    if (!clean) return window.getGroupMemberProfile();
    const cur = window.getGroupMemberProfile();
    const updated = { id: cur.id, name: clean };
    runtimeTabMemberProfile = updated;
    try { sessionStorage.setItem(STORAGE_KEYS.groupMember, JSON.stringify(updated)); } catch (e) {}
    const nameInp = document.getElementById('customerName');
    if (nameInp && !nameInp.value.trim()) nameInp.value = clean;
    return updated;
};

window.getActiveTableForGroup = () => {
    const inpVal = document.getElementById('tableNumber')?.value || '';
    const storedVal = sessionStorage.getItem(STORAGE_KEYS.lockedTable) || '';
    const urlVal = extractUrlParam(['table', 'tableNo', 't']) || '';
    return normalizeTableKey(inpVal || storedVal || urlVal);
};

window.isGroupCartActive = () => {
    if (!window.groupCartJoined || !window.groupCartDoc) return false;
    if (window.groupCartDoc.status !== 'active') return false;
    const createdAt = Number(window.groupCartDoc.createdAt) || 0;
    if (createdAt && (Date.now() - createdAt) > GROUP_CART_TTL_MS) return false;
    return true;
};

function getGroupDocRef(tableKey) {
    const restId = window.currentRestaurantId || 'unassigned';
    return doc(db, "group_carts", `${restId}_${tableKey}`);
}

function projectGroupItemsToLocalCart(itemsArr) {
    const projected = {};
    (itemsArr || []).forEach(it => {
        let vSuffix = 'full';
        if ((it.variant || '').toLowerCase().includes('half')) vSuffix = 'half';
        else if ((it.variant || '').toLowerCase().includes('piece')) vSuffix = 'piece';

        const key = `${it.dishId}_${vSuffix}`;
        if (projected[key]) {
            projected[key].qty += Number(it.qty) || 1;
        } else {
            projected[key] = {
                id: it.dishId,
                name: it.name,
                price: Number(it.price) || 0,
                variant: it.variant || '',
                qty: Number(it.qty) || 1
            };
        }
    });
    window.cart = projected;
}

window.renderLiveGroupMenuBar = () => {
    const grid = document.getElementById('dish-grid');
    if (!grid || !grid.parentElement) return;

    let bar = document.getElementById('qrioLiveGroupTopBar');
    const data = window.groupCartDoc;
    const isExpired = data && data.createdAt && (Date.now() - Number(data.createdAt)) > GROUP_CART_TTL_MS;

    if (!data || data.status !== 'active' || isExpired) {
        if (bar) bar.remove();
        return;
    }

    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'qrioLiveGroupTopBar';
        bar.style.cssText = 'margin: 0 16px 14px 16px; border-radius: 16px; padding: 11px 14px; display: flex; justify-content: space-between; align-items: center; gap: 10px; box-shadow: 0 6px 18px rgba(0,0,0,0.06);';
        grid.parentElement.insertBefore(bar, grid);
    }

    const totalItems = (data.items || []).reduce((s, i) => s + (Number(i.qty) || 1), 0);
    const membersCount = Object.keys(data.members || {}).length;

    if (window.isGroupCartActive()) {
        bar.style.background = 'linear-gradient(135deg, rgba(255,107,0,0.12), rgba(22,163,74,0.1))';
        bar.style.border = '1.5px solid rgba(255,107,0,0.35)';
        bar.innerHTML = `
            <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                <div style="width:34px; height:34px; border-radius:10px; background:var(--primary); color:#fff; display:flex; align-items:center; justify-content:center; font-size:18px; flex-shrink:0;">
                    <i class="ph-fill ph-users-three"></i>
                </div>
                <div style="min-width:0;">
                    <strong style="font-size:12.5px; font-weight:800; color:var(--text-main); display:block;">Table #${data.tableNumber} Group Cart Active</strong>
                    <span style="font-size:11px; color:var(--text-sub); font-weight:700;">${membersCount} Joined • ${totalItems} ${totalItems === 1 ? 'Item' : 'Items'} in shared cart</span>
                </div>
            </div>
            <button type="button" onclick="toggleCart()" style="background:var(--primary); color:#fff; border:none; padding:8px 13px; border-radius:10px; font-size:11.5px; font-weight:800; cursor:pointer; flex-shrink:0;">Open Cart</button>
        `;
    } else {
        bar.style.background = 'linear-gradient(135deg, rgba(22,163,74,0.14), rgba(255,107,0,0.08))';
        bar.style.border = '1.5px solid var(--green)';
        bar.innerHTML = `
            <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                <div style="width:34px; height:34px; border-radius:10px; background:var(--green); color:#fff; display:flex; align-items:center; justify-content:center; font-size:18px; flex-shrink:0;">
                    <i class="ph-fill ph-users-three"></i>
                </div>
                <div style="min-width:0;">
                    <strong style="font-size:12.5px; font-weight:800; color:var(--text-main); display:block;">${data.hostName} started a Group Cart!</strong>
                    <span style="font-size:11px; color:var(--text-sub); font-weight:700;">Table #${data.tableNumber} • ${totalItems} items • Tap to join</span>
                </div>
            </div>
            <button type="button" onclick="openJoinGroupCartModal(window.groupCartDoc, '${data.tableNumber}_${data.createdAt || ''}')" style="background:var(--green); color:#fff; border:none; padding:8px 14px; border-radius:10px; font-size:12px; font-weight:800; cursor:pointer; flex-shrink:0;">Join Cart</button>
        `;
    }
};

function refreshGroupCartUIEverywhere(forceCartModal = false) {
    const itemsArr = (window.groupCartDoc && Array.isArray(window.groupCartDoc.items))
        ? window.groupCartDoc.items
        : [];
    projectGroupItemsToLocalCart(itemsArr);
    window.updateGlobalCartUI();
    window.checkCartForCurrentDish();
    window.syncDishCardControlsOnly();
    window.renderLiveGroupMenuBar();
    const cartModal = document.getElementById('cart-modal');
    if (forceCartModal || (cartModal && cartModal.classList.contains('show'))) {
        window.renderCartModal();
    }
}

window.syncTableGroupCartListener = (rawTable) => {
    const tKey = normalizeTableKey(rawTable);
    if (!tKey || !window.currentRestaurantId) return;
    if (window.groupCartTableKey === tKey && window.groupCartUnsub) return;

    if (window.groupCartUnsub) {
        try { window.groupCartUnsub(); } catch (e) {}
        window.groupCartUnsub = null;
    }

    window.groupCartTableKey = tKey;
    window.lastGroupStateSignature = '';
    const gRef = getGroupDocRef(tKey);

    window.groupCartUnsub = onSnapshot(gRef, (snap) => {
        const me = window.getGroupMemberProfile();

        if (!snap.exists()) {
            const wasJoined = window.groupCartJoined;
            window.groupCartDoc = null;
            window.groupCartJoined = false;
            window.lastGroupStateSignature = '';
            window.renderLiveGroupMenuBar();
            if (wasJoined) {
                window.cart = {};
                window.saveCart();
                window.updateGlobalCartUI();
                window.applyFilters();
                const cartModal = document.getElementById('cart-modal');
                if (cartModal && cartModal.classList.contains('show')) window.renderCartModal();
            }
            return;
        }

        const data = snap.data();
        const isExpired = data.createdAt && (Date.now() - Number(data.createdAt)) > GROUP_CART_TTL_MS;

        if (data.status === 'ordered' && window.groupCartJoined) {
            window.groupCartJoined = false;
            window.groupCartDoc = null;
            window.lastGroupStateSignature = '';
            window.cart = {};
            window.appliedOffer = null;
            localStorage.removeItem(STORAGE_KEYS.cart);
            window.updateGlobalCartUI();
            window.applyFilters();
            window.renderLiveGroupMenuBar();

            if (data.lastOrderId) {
                let activeOrdersList = [];
                try { activeOrdersList = JSON.parse(localStorage.getItem(STORAGE_KEYS.orders) || '[]'); } catch (e) {}
                if (!activeOrdersList.includes(data.lastOrderId)) {
                    activeOrdersList.push(data.lastOrderId);
                    localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(activeOrdersList));
                }
                window.listenToLiveOrder(data.lastOrderId);
            }

            const cartModal = document.getElementById('cart-modal');
            if (cartModal) cartModal.classList.remove('show');
            window.launchConfetti();
            window.showToast("Group Order sent to kitchen! 🎉");
            return;
        }

        if (data.status !== 'active' || isExpired) {
            window.groupCartDoc = null;
            window.groupCartJoined = false;
            window.lastGroupStateSignature = '';
            window.renderLiveGroupMenuBar();
            return;
        }

        const prevItems = (window.groupCartDoc && Array.isArray(window.groupCartDoc.items)) ? window.groupCartDoc.items : [];
        window.groupCartDoc = data;

        const isAlreadyMember = Boolean(data.members && data.members[me.id]);
        if (isAlreadyMember) {
            window.groupCartJoined = true;
            const newItems = Array.isArray(data.items) ? data.items : [];

            const sig = JSON.stringify({ m: data.members, i: newItems });
            if (sig === window.lastGroupStateSignature) return;
            window.lastGroupStateSignature = sig;

            if (newItems.length > prevItems.length) {
                const newest = newItems[newItems.length - 1];
                if (newest && newest.addedById !== me.id) {
                    window.showToast(`${newest.addedByName} added ${newest.name} 🍽️`);
                }
            }

            refreshGroupCartUIEverywhere(false);
        } else {
            window.groupCartJoined = false;
            window.renderLiveGroupMenuBar();
            const sessionKey = `${tKey}_${data.createdAt || ''}`;
            const wantsDirectJoin = extractUrlParam(['group']) === 'join';
            if (wantsDirectJoin || window.groupCartDismissedId !== sessionKey) {
                window.openJoinGroupCartModal(data, sessionKey);
            }
        }
    }, (err) => {
        console.error("Group Cart sync error:", err);
        if (err && err.code === 'permission-denied') {
            window.groupCartJoined = false;
            window.groupCartDoc = null;
            window.showToast("Firebase Rules me 'group_carts' allow karein!");
        }
    });
};

window.initTableGroupCartBridge = (initialTable) => {
    if (initialTable) {
        window.syncTableGroupCartListener(initialTable);
    }
    const tableInp = document.getElementById('tableNumber');
    if (tableInp && !tableInp.dataset.groupBound) {
        tableInp.dataset.groupBound = 'true';
        let debounceTimer = null;
        const handleTableSync = () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                const val = normalizeTableKey(tableInp.value);
                if (val) window.syncTableGroupCartListener(val);
            }, 250);
        };
        tableInp.addEventListener('input', handleTableSync);
        tableInp.addEventListener('change', handleTableSync);
    }
};

window.openStartGroupCartPrompt = () => {
    const tKey = window.getActiveTableForGroup();
    if (!tKey) {
        window.showToast("Please enter or scan your Table Number first!");
        const tInp = document.getElementById('tableNumber');
        if (tInp) tInp.focus();
        return;
    }
    if (!window.isValidRestaurantTable(tKey)) {
        window.showToast(`Table #${tKey} does not exist in this restaurant!`);
        return;
    }

    const existing = document.getElementById('qrioGroupPromptModal');
    if (existing) existing.remove();

    const curProf = window.getGroupMemberProfile();
    const defaultName = curProf.name.startsWith('Guest-') ? '' : curProf.name;

    const modal = document.createElement('div');
    modal.className = 'custom-alert show';
    modal.id = 'qrioGroupPromptModal';
    modal.style.zIndex = '9999999';
    modal.innerHTML = `
        <div class="alert-box" style="padding: 24px; text-align: center; max-width: 350px; background: var(--white); border: 1px solid var(--border-light);">
            <div style="width: 58px; height: 58px; border-radius: 50%; background: var(--primary-soft); color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 30px; margin: 0 auto 12px auto;">
                <i class="ph-fill ph-users-three"></i>
            </div>
            <h3 style="margin: 0 0 6px 0; font-size: 18px; font-weight: 800; color: var(--text-main);">Start Group Cart</h3>
            <p style="margin: 0 0 14px 0; font-size: 12.5px; color: var(--text-sub); line-height: 1.5;">
                Everyone on <b>Table #${tKey}</b> can scan the table QR or use your invite link to add dishes together!
            </p>
            <input type="text" id="qrioGroupHostNameInput" value="${defaultName}" placeholder="Enter Your Name (e.g. Arun) *" style="width: 100%; box-sizing: border-box; padding: 12px; border-radius: 12px; border: 1.5px solid var(--border-light); background: var(--bg-light); color: var(--text-main); font-size: 14px; font-weight: 700; text-align: center; margin-bottom: 12px; outline: none;">
            <button type="button" id="btnConfirmStartGroup" style="width: 100%; background: var(--primary-gradient); color: #ffffff; border: none; padding: 13px; border-radius: 14px; font-weight: 800; font-size: 14px; cursor: pointer; margin-bottom: 8px; box-shadow: 0 6px 18px rgba(255,107,0,0.28);">
                Create Group Cart 🚀
            </button>
            <button type="button" onclick="document.getElementById('qrioGroupPromptModal').remove()" style="width: 100%; background: var(--bg-light); color: var(--text-sub); border: none; padding: 10px; border-radius: 12px; font-weight: 700; font-size: 12.5px; cursor: pointer;">
                Cancel
            </button>
        </div>
    `;
    document.body.appendChild(modal);

    const inp = document.getElementById('qrioGroupHostNameInput');
    if (inp) inp.focus();

    document.getElementById('btnConfirmStartGroup').onclick = async () => {
        const enteredName = (inp?.value || '').trim();
        if (!enteredName) {
            window.showToast("Please enter your name!");
            return;
        }
        const hostProf = window.saveGroupMemberName(enteredName);
        modal.remove();
        await window.createSharedGroupCart(tKey, hostProf);
    };
};

window.createSharedGroupCart = async (tKey, hostProf) => {
    try {
        window.syncTableGroupCartListener(tKey);
        const gRef = getGroupDocRef(tKey);

        const migratedItems = [];
        for (const k in (window.cart || {})) {
            const cIt = window.cart[k];
            if (!cIt || cIt.qty <= 0) continue;
            migratedItems.push({
                uid: `it_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                dishId: cIt.id,
                name: cIt.name,
                price: Number(cIt.price) || 0,
                variant: cIt.variant || '',
                qty: Number(cIt.qty) || 1,
                addedById: hostProf.id,
                addedByName: hostProf.name
            });
        }

        const payload = {
            restaurantId: window.currentRestaurantId,
            tableNumber: String(tKey),
            status: 'active',
            hostId: hostProf.id,
            hostName: hostProf.name,
            createdAt: Date.now(),
            members: {
                [hostProf.id]: {
                    id: hostProf.id,
                    name: hostProf.name,
                    isHost: true,
                    ready: false,
                    joinedAt: Date.now()
                }
            },
            items: migratedItems
        };

        window.groupCartDoc = payload;
        window.groupCartJoined = true;
        window.lastGroupStateSignature = JSON.stringify({ m: payload.members, i: payload.items });
        refreshGroupCartUIEverywhere(true);

        await setDoc(gRef, payload);
        window.triggerHapticPop();
        window.showToast(`Group Cart live on Table #${tKey}! 👥`);
    } catch (e) {
        console.error("Group Cart create error:", e);
        window.groupCartJoined = false;
        window.groupCartDoc = null;
        window.renderLiveGroupMenuBar();
        window.showToast("Sync error: Check Firebase 'group_carts' rule.");
    }
};

window.openJoinGroupCartModal = (groupData, sessionKey) => {
    if (document.getElementById('qrioJoinGroupModal')) return;

    const curProf = window.getGroupMemberProfile();
    const defaultName = curProf.name.startsWith('Guest-') ? '' : curProf.name;
    const itemCount = (groupData.items || []).reduce((s, i) => s + (Number(i.qty) || 1), 0);

    const modal = document.createElement('div');
    modal.className = 'custom-alert show';
    modal.id = 'qrioJoinGroupModal';
    modal.style.zIndex = '9999999';
    modal.innerHTML = `
        <div class="alert-box" style="padding: 24px; text-align: center; max-width: 350px; background: var(--white); border: 1px solid var(--border-light);">
            <div style="width: 58px; height: 58px; border-radius: 50%; background: rgba(22, 163, 74, 0.12); color: var(--green); display: flex; align-items: center; justify-content: center; font-size: 30px; margin: 0 auto 12px auto;">
                <i class="ph-fill ph-users-three"></i>
            </div>
            <span style="background: var(--primary-soft); color: var(--primary); font-size: 10.5px; font-weight: 800; padding: 3px 10px; border-radius: 20px;">TABLE #${groupData.tableNumber} GROUP CART</span>
            <h3 style="margin: 8px 0 6px 0; font-size: 18px; font-weight: 800; color: var(--text-main);">Join ${groupData.hostName}'s Cart?</h3>
            <p style="margin: 0 0 14px 0; font-size: 12.5px; color: var(--text-sub); line-height: 1.5;">
                <b>${itemCount} ${itemCount === 1 ? 'item' : 'items'}</b> currently in cart. Add your dishes together and split the bill easily!
            </p>
            <input type="text" id="qrioJoinMemberNameInput" value="${defaultName}" placeholder="Enter Your Name (e.g. Rahul) *" style="width: 100%; box-sizing: border-box; padding: 12px; border-radius: 12px; border: 1.5px solid var(--border-light); background: var(--bg-light); color: var(--text-main); font-size: 14px; font-weight: 700; text-align: center; margin-bottom: 12px; outline: none;">
            <button type="button" id="btnConfirmJoinGroup" style="width: 100%; background: var(--green); color: #ffffff; border: none; padding: 13px; border-radius: 14px; font-weight: 800; font-size: 14px; cursor: pointer; margin-bottom: 8px; box-shadow: 0 6px 18px rgba(22,163,74,0.28);">
                Join Group Cart ✅
            </button>
            <button type="button" id="btnSkipJoinGroup" style="width: 100%; background: var(--bg-light); color: var(--text-sub); border: none; padding: 10px; border-radius: 12px; font-weight: 700; font-size: 12.5px; cursor: pointer;">
                Order Solo Instead
            </button>
        </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('btnConfirmJoinGroup').onclick = async () => {
        const enteredName = (document.getElementById('qrioJoinMemberNameInput')?.value || '').trim();
        if (!enteredName) {
            window.showToast("Please enter your name to join!");
            return;
        }
        const memberProf = window.saveGroupMemberName(enteredName);
        modal.remove();
        await window.joinActiveGroupCart(groupData.tableNumber, memberProf);
    };

    document.getElementById('btnSkipJoinGroup').onclick = () => {
        window.groupCartDismissedId = sessionKey;
        modal.remove();
        window.renderLiveGroupMenuBar();
    };
};

window.joinActiveGroupCart = async (tKey, memberProf) => {
    try {
        const gRef = getGroupDocRef(tKey);
        const snap = await getDoc(gRef);
        if (!snap.exists() || snap.data().status !== 'active') {
            window.showToast("Group Cart is no longer active.");
            return;
        }
        const data = snap.data();
        const updatedMembers = { ...(data.members || {}) };
        updatedMembers[memberProf.id] = {
            id: memberProf.id,
            name: memberProf.name,
            isHost: data.hostId === memberProf.id,
            ready: false,
            joinedAt: Date.now()
        };

        const updatedItems = [...(data.items || [])];
        for (const k in (window.cart || {})) {
            const cIt = window.cart[k];
            if (!cIt || cIt.qty <= 0) continue;
            updatedItems.push({
                uid: `it_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                dishId: cIt.id,
                name: cIt.name,
                price: Number(cIt.price) || 0,
                variant: cIt.variant || '',
                qty: Number(cIt.qty) || 1,
                addedById: memberProf.id,
                addedByName: memberProf.name
            });
        }

        window.groupCartDoc = { ...data, members: updatedMembers, items: updatedItems };
        window.groupCartJoined = true;
        window.lastGroupStateSignature = JSON.stringify({ m: updatedMembers, i: updatedItems });
        refreshGroupCartUIEverywhere(true);

        await setDoc(gRef, {
            members: updatedMembers,
            items: updatedItems
        }, { merge: true });

        window.triggerHapticPop();
        window.showToast(`Joined ${data.hostName}'s Group Cart! 🎉`);
    } catch (e) {
        console.error("Join Group Cart error:", e);
        window.showToast("Failed to join Group Cart.");
    }
};

window.shareGroupCartWhatsApp = () => {
    const tKey = window.groupCartTableKey || window.getActiveTableForGroup();
    const restId = window.currentRestaurantId || '';
    const hotelName = localStorage.getItem(STORAGE_KEYS.hotelName) || 'Restaurant';
    const me = window.getGroupMemberProfile();

    const shareUrl = `${window.location.origin}${window.location.pathname}?rest=${encodeURIComponent(restId)}&table=${encodeURIComponent(tKey)}&group=join&scan=true`;
    const msg = [
        `🍽️ *Join my Group Cart at ${hotelName}!*`,
        `📍 Table #${tKey} • Host: ${me.name}`,
        `Tap the link below to add your dishes to our shared table cart:`,
        shareUrl
    ].join('\n');

    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
};

window.toggleGroupMemberReady = async () => {
    if (!window.isGroupCartActive()) return;
    const me = window.getGroupMemberProfile();
    const gRef = getGroupDocRef(window.groupCartTableKey);
    const members = { ...(window.groupCartDoc.members || {}) };
    const curState = Boolean(members[me.id] && members[me.id].ready);

    members[me.id] = {
        ...(members[me.id] || { id: me.id, name: me.name, isHost: false }),
        ready: !curState
    };

    window.groupCartDoc = { ...window.groupCartDoc, members };
    window.lastGroupStateSignature = JSON.stringify({ m: members, i: window.groupCartDoc.items || [] });
    refreshGroupCartUIEverywhere(true);

    try {
        await setDoc(gRef, { members }, { merge: true });
        window.triggerHapticPop();
        window.showToast(!curState ? "Marked as Ready! ✅" : "Changed back to Ordering");
    } catch (e) {
        window.showToast("Could not update status");
    }
};

window.leaveOrEndGroupCart = async () => {
    if (!window.isGroupCartActive()) return;
    const me = window.getGroupMemberProfile();
    const isHost = window.groupCartDoc.hostId === me.id;
    const gRef = getGroupDocRef(window.groupCartTableKey);

    try {
        if (isHost) {
            await deleteDoc(gRef);
            window.showToast("Group Cart closed");
        } else {
            const members = { ...(window.groupCartDoc.members || {}) };
            delete members[me.id];
            const remainingItems = (window.groupCartDoc.items || []).filter(it => it.addedById !== me.id);
            await setDoc(gRef, { members, items: remainingItems }, { merge: true });
            window.showToast("Left Group Cart");
        }
        window.groupCartJoined = false;
        window.groupCartDoc = null;
        window.lastGroupStateSignature = '';
        window.cart = {};
        window.saveCart();
        window.updateGlobalCartUI();
        window.renderCartModal();
        window.applyFilters();
        window.renderLiveGroupMenuBar();
    } catch (e) {
        window.showToast("Action failed");
    }
};

window.groupCartAddItem = async (dish, variantType = 'full', eventObj = null) => {
    if (!dish || !window.isGroupCartActive()) return;
    const me = window.getGroupMemberProfile();
    const tKey = window.groupCartTableKey || window.getActiveTableForGroup();
    if (!tKey) return;

    const gRef = getGroupDocRef(tKey);
    const price = getPriceForVariant(dish, variantType);
    const variantText = getVariantLabel(variantType);

    const items = [...(window.groupCartDoc.items || [])];
    const existingIdx = items.findIndex(it =>
        it.dishId === dish.id &&
        (it.variant || '') === variantText &&
        it.addedById === me.id
    );

    if (existingIdx !== -1) {
        items[existingIdx] = { ...items[existingIdx], qty: (Number(items[existingIdx].qty) || 1) + 1 };
    } else {
        items.push({
            uid: `it_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            dishId: dish.id,
            name: dish.name,
            price: Number(price) || 0,
            variant: variantText,
            qty: 1,
            addedById: me.id,
            addedByName: me.name
        });
    }

    window.groupCartDoc = { ...window.groupCartDoc, items };
    window.lastGroupStateSignature = JSON.stringify({ m: window.groupCartDoc.members, i: items });
    refreshGroupCartUIEverywhere(false);
    window.triggerHapticPop();
    if (eventObj) window.createFlyingDot(eventObj);
    window.showToast(`Added ${dish.name} to Group Cart! 👥`);

    try {
        await setDoc(gRef, { items }, { merge: true });
    } catch (e) {
        console.error("Group add sync error:", e);
        window.showToast("Sync failed! Check network or Firestore rules.");
    }
};

window.groupCartChangeItemUid = async (uid, delta) => {
    if (!window.isGroupCartActive()) return;
    const me = window.getGroupMemberProfile();
    const isHost = window.groupCartDoc.hostId === me.id;
    const gRef = getGroupDocRef(window.groupCartTableKey);

    const items = [...(window.groupCartDoc.items || [])];
    const idx = items.findIndex(it => it.uid === uid);
    if (idx === -1) return;

    const target = items[idx];
    if (delta < 0 && target.addedById !== me.id && !isHost) {
        window.showToast(`Only ${target.addedByName} or Host can remove this item`);
        return;
    }

    if (delta > 0 && target.addedById !== me.id) {
        const dishObj = (window.allDishes || []).find(d => d.id === target.dishId);
        if (dishObj) {
            const vType = (target.variant || '').toLowerCase().includes('half') ? 'half' : ((target.variant || '').toLowerCase().includes('piece') ? 'piece' : 'full');
            await window.groupCartAddItem(dishObj, vType);
        }
        return;
    }

    const nextQty = (Number(target.qty) || 1) + delta;
    if (nextQty <= 0) items.splice(idx, 1);
    else items[idx] = { ...target, qty: nextQty };

    window.groupCartDoc = { ...window.groupCartDoc, items };
    window.lastGroupStateSignature = JSON.stringify({ m: window.groupCartDoc.members, i: items });
    refreshGroupCartUIEverywhere(true);
    window.triggerHapticPop();

    try {
        await setDoc(gRef, { items }, { merge: true });
    } catch (e) {
        window.showToast("Sync failed");
    }
};

window.groupCartDeleteItemUid = async (uid) => {
    if (!window.isGroupCartActive()) return;
    const me = window.getGroupMemberProfile();
    const isHost = window.groupCartDoc.hostId === me.id;
    const gRef = getGroupDocRef(window.groupCartTableKey);

    const items = [...(window.groupCartDoc.items || [])];
    const target = items.find(it => it.uid === uid);
    if (!target) return;

    if (target.addedById !== me.id && !isHost) {
        window.showToast(`Only ${target.addedByName} or Host can remove this item`);
        return;
    }

    const filtered = items.filter(it => it.uid !== uid);
    window.groupCartDoc = { ...window.groupCartDoc, items: filtered };
    window.lastGroupStateSignature = JSON.stringify({ m: window.groupCartDoc.members, i: filtered });
    refreshGroupCartUIEverywhere(true);
    window.triggerHapticPop();

    try {
        await setDoc(gRef, { items: filtered }, { merge: true });
    } catch (e) {
        window.showToast("Delete sync failed");
    }
};

window.groupCartChangeQtyByKey = async (key, delta) => {
    if (!window.isGroupCartActive()) return;
    const [dishId, varSuffix] = String(key || '').split('_');
    const variantText = getVariantLabel(varSuffix || 'full');
    const me = window.getGroupMemberProfile();
    const isHost = window.groupCartDoc.hostId === me.id;
    const items = window.groupCartDoc.items || [];

    if (delta > 0) {
        const dishObj = (window.allDishes || []).find(d => d.id === dishId);
        if (dishObj) await window.groupCartAddItem(dishObj, varSuffix || 'full');
        return;
    }

    const mine = items.find(it => it.dishId === dishId && (it.variant || '') === variantText && it.addedById === me.id);
    if (mine) {
        await window.groupCartChangeItemUid(mine.uid, -1);
        return;
    }
    if (isHost) {
        const anyItem = items.find(it => it.dishId === dishId && (it.variant || '') === variantText);
        if (anyItem) await window.groupCartChangeItemUid(anyItem.uid, -1);
        return;
    }
    window.showToast("You can only reduce items added by you");
};

window.groupCartDeleteByKey = async (key) => {
    if (!window.isGroupCartActive()) return;
    const [dishId, varSuffix] = String(key || '').split('_');
    const variantText = getVariantLabel(varSuffix || 'full');
    const me = window.getGroupMemberProfile();
    const isHost = window.groupCartDoc.hostId === me.id;
    const items = window.groupCartDoc.items || [];

    const mine = items.find(it => it.dishId === dishId && (it.variant || '') === variantText && it.addedById === me.id);
    if (mine) {
        await window.groupCartDeleteItemUid(mine.uid);
        return;
    }
    if (isHost) {
        const anyItem = items.find(it => it.dishId === dishId && (it.variant || '') === variantText);
        if (anyItem) await window.groupCartDeleteItemUid(anyItem.uid);
    }
};

window.finalizeGroupCartAfterOrder = async (orderId) => {
    if (!window.groupCartTableKey) return;
    try {
        const gRef = getGroupDocRef(window.groupCartTableKey);
        await setDoc(gRef, {
            status: 'ordered',
            lastOrderId: orderId,
            orderedAt: Date.now()
        }, { merge: true });
    } catch (e) {}
    window.groupCartJoined = false;
    window.groupCartDoc = null;
    window.lastGroupStateSignature = '';
    window.renderLiveGroupMenuBar();
};

window.renderGroupCartBannerHtml = () => {
    if (window.currentOrderType !== 'Dine-in') return '';

    if (!window.isGroupCartActive()) {
        const hasPendingTableGroup = window.groupCartDoc && window.groupCartDoc.status === 'active';
        if (hasPendingTableGroup) {
            return `
                <div style="background: linear-gradient(135deg, rgba(22,163,74,0.12), rgba(255,107,0,0.08)); border: 1.5px solid var(--green); border-radius: 15px; padding: 12px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                    <div style="min-width: 0;">
                        <strong style="font-size: 13px; font-weight: 800; color: var(--text-main); display: block;">👥 ${window.groupCartDoc.hostName}'s Group Cart is Active</strong>
                        <span style="font-size: 11px; color: var(--text-sub); font-weight: 600;">Table #${window.groupCartDoc.tableNumber} • Tap to add items together</span>
                    </div>
                    <button type="button" onclick="openJoinGroupCartModal(window.groupCartDoc, '${window.groupCartDoc.tableNumber}_${window.groupCartDoc.createdAt}')" style="background: var(--green); color: #fff; border: none; padding: 8px 13px; border-radius: 10px; font-size: 12px; font-weight: 800; cursor: pointer; flex-shrink: 0;">Join Cart</button>
                </div>`;
        }

        return `
            <div style="background: linear-gradient(135deg, rgba(255,107,0,0.08), rgba(245,158,11,0.06)); border: 1px dashed rgba(255,107,0,0.35); border-radius: 14px; padding: 10px 12px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                <div style="display: flex; align-items: center; gap: 9px; min-width: 0;">
                    <div style="width: 34px; height: 34px; border-radius: 10px; background: var(--primary-soft); color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0;">
                        <i class="ph-fill ph-users-three"></i>
                    </div>
                    <div style="min-width: 0;">
                        <strong style="font-size: 12.5px; font-weight: 800; color: var(--text-main); display: block;">Ordering with friends?</strong>
                        <span style="font-size: 10.5px; color: var(--text-sub); font-weight: 600;">Share 1 table cart & split bill item-wise</span>
                    </div>
                </div>
                <button type="button" onclick="openStartGroupCartPrompt()" style="background: var(--primary); color: #fff; border: none; padding: 7px 12px; border-radius: 10px; font-size: 11.5px; font-weight: 800; cursor: pointer; flex-shrink: 0;">+ Group Cart</button>
            </div>`;
    }

    const me = window.getGroupMemberProfile();
    const isHost = window.groupCartDoc.hostId === me.id;
    const membersArr = Object.values(window.groupCartDoc.members || {});
    const readyCount = membersArr.filter(m => m.ready).length;

    const memberChipsHtml = membersArr.map(m => {
        const badgeText = m.isHost ? '👑 Host' : (m.ready ? '✅ Ready' : '🍽️ Ordering');
        const chipBorder = m.ready ? 'var(--green)' : 'var(--border-light)';
        return `
            <div class="${m.ready ? 'qrio-member-ready-glow' : ''}" style="background: var(--white); border: 1px solid ${chipBorder}; border-radius: 10px; padding: 5px 9px; font-size: 11px; font-weight: 700; color: var(--text-main); display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0;">
                <span>${m.name}${m.id === me.id ? ' (You)' : ''}</span>
                <span style="font-size: 10px; color: ${m.ready ? 'var(--green)' : 'var(--text-sub)'}; font-weight: 800;">• ${badgeText}</span>
            </div>`;
    }).join('');

    return `
        <div style="background: linear-gradient(135deg, rgba(255,107,0,0.09), rgba(22,163,74,0.07)); border: 1.5px solid rgba(255,107,0,0.32); border-radius: 16px; padding: 12px; margin-bottom: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px;">
                <div>
                    <span style="background: var(--primary); color: #fff; font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 20px;">TABLE #${window.groupCartDoc.tableNumber} GROUP CART</span>
                    <div style="font-size: 12px; font-weight: 800; color: var(--text-main); margin-top: 4px;">${membersArr.length} Joined • ${readyCount}/${membersArr.length} Ready</div>
                </div>
                <div style="display: flex; gap: 6px;">
                    <button type="button" onclick="shareGroupCartWhatsApp()" title="Invite via WhatsApp" style="background: #25D366; color: #fff; border: none; padding: 6px 10px; border-radius: 9px; font-size: 11px; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;">
                        <i class="ph-fill ph-whatsapp-logo"></i> Invite
                    </button>
                    <button type="button" onclick="leaveOrEndGroupCart()" title="${isHost ? 'End Group Cart' : 'Leave Group'}" style="background: rgba(239,68,68,0.12); color: var(--danger); border: none; padding: 6px 9px; border-radius: 9px; font-size: 11px; font-weight: 800; cursor: pointer;">
                        ${isHost ? 'End' : 'Leave'}
                    </button>
                </div>
            </div>
            <div style="display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; scrollbar-width: none;">
                ${memberChipsHtml}
            </div>
        </div>`;
};

window.syncGroupCartFooterUI = (grandTotal) => {
    const checkoutBtn = document.getElementById('checkoutBtn');
    const existingMemberBar = document.getElementById('qrioGroupMemberReadyWrap');
    if (existingMemberBar) existingMemberBar.remove();
    if (!checkoutBtn) return;

    if (!window.isGroupCartActive()) {
        checkoutBtn.style.display = 'flex';
        checkoutBtn.style.background = 'var(--primary-gradient)';
        checkoutBtn.innerHTML = `${currentLang === 'hi' ? i18n.hi.place : i18n.en.place} <i class="ph-bold ph-arrow-right"></i>`;
        return;
    }

    const me = window.getGroupMemberProfile();
    const isHost = window.groupCartDoc.hostId === me.id;
    const membersArr = Object.values(window.groupCartDoc.members || {});
    const nonHostMembers = membersArr.filter(m => !m.isHost);
    const allGuestsReady = nonHostMembers.length > 0 && nonHostMembers.every(m => m.ready);

    if (isHost) {
        checkoutBtn.style.display = 'flex';
        checkoutBtn.style.background = allGuestsReady ? 'var(--green)' : 'var(--primary-gradient)';
        const label = allGuestsReady
            ? `All Ready! Place Group Order (₹${grandTotal})`
            : `Place Group Order (₹${grandTotal})`;
        checkoutBtn.innerHTML = `${label} <i class="ph-bold ph-arrow-right"></i>`;
    } else {
        const amIReady = Boolean(window.groupCartDoc.members?.[me.id]?.ready);
        checkoutBtn.style.display = 'none';

        const wrap = document.createElement('div');
        wrap.id = 'qrioGroupMemberReadyWrap';
        wrap.style.cssText = 'width:100%; margin-top:8px;';
        wrap.innerHTML = `
            <button type="button" onclick="toggleGroupMemberReady()" style="width:100%; background:${amIReady ? 'var(--green)' : 'var(--primary-gradient)'}; color:#fff; border:none; padding:15px; border-radius:16px; font-weight:800; font-size:15px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 8px 20px rgba(255,107,0,0.25);">
                <i class="ph-bold ${amIReady ? 'ph-check-circle' : 'ph-hand-waving'}" style="font-size:19px;"></i>
                ${amIReady ? "You're Ready! (Tap to Edit)" : "I'm Ready to Order ✅"}
            </button>
            <div style="text-align:center; font-size:11px; color:var(--text-sub); margin-top:7px; font-weight:600;">
                Host (<b>${window.groupCartDoc.hostName}</b>) will send the combined order • <button type="button" onclick="placeOrder()" style="background:none; border:none; color:var(--primary); font-weight:800; text-decoration:underline; cursor:pointer; padding:0; font-size:11px;">Send Now</button>
            </div>
        `;
        checkoutBtn.after(wrap);
    }
};

window.openGroupSplitModal = () => {
    if (!window.isGroupCartActive()) return;
    const { subTotal, discountAmount, gstPercent, gstAmount, grandTotal } = window.calculateCartTotals();
    if (subTotal <= 0) {
        window.showToast("Group Cart is empty!");
        return;
    }

    const items = window.groupCartDoc.items || [];
    const membersMap = window.groupCartDoc.members || {};
    const perMember = {};

    Object.values(membersMap).forEach(m => {
        perMember[m.id] = { name: m.name, rawSub: 0, dishes: [] };
    });

    items.forEach(it => {
        const mid = it.addedById || 'unknown';
        if (!perMember[mid]) perMember[mid] = { name: it.addedByName || 'Guest', rawSub: 0, dishes: [] };
        const lineAmt = (Number(it.price) || 0) * (Number(it.qty) || 1);
        perMember[mid].rawSub += lineAmt;
        perMember[mid].dishes.push(`${it.qty}× ${it.name}`);
    });

    const memberEntries = Object.values(perMember);
    const ratio = subTotal > 0 ? (grandTotal / subTotal) : 1;
    const equalCount = Math.max(1, Object.keys(membersMap).length);
    const equalShare = Math.round(grandTotal / equalCount);

    const rowsHtml = memberEntries.map(m => {
        const finalShare = Math.round(m.rawSub * ratio);
        const dishSummary = m.dishes.length > 0 ? m.dishes.join(', ') : 'No personal items';
        return `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px; background:var(--bg-light); border-radius:12px; margin-bottom:8px; text-align:left; gap:10px;">
                <div style="min-width:0;">
                    <strong style="font-size:13.5px; font-weight:800; color:var(--text-main); display:block;">${m.name}</strong>
                    <span style="font-size:11px; color:var(--text-sub); display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${dishSummary}</span>
                </div>
                <strong style="font-size:16px; font-weight:900; color:var(--green); flex-shrink:0;">₹${finalShare}</strong>
            </div>`;
    }).join('');

    const existing = document.getElementById('qrioGroupSplitModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.className = 'custom-alert show';
    modal.id = 'qrioGroupSplitModal';
    modal.style.zIndex = '9999999';
    modal.innerHTML = `
        <div class="alert-box" style="padding: 22px; text-align: center; max-width: 370px; background: var(--white); border: 1px solid var(--border-light);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; border-bottom:1px dashed var(--border-light); padding-bottom:10px;">
                <h3 style="margin:0; font-size:17px; font-weight:800; color:var(--text-main);">Smart Group Bill Split</h3>
                <button type="button" onclick="document.getElementById('qrioGroupSplitModal').remove()" style="background:transparent; border:none; font-size:20px; color:var(--text-sub); cursor:pointer;"><i class="ph-bold ph-x"></i></button>
            </div>

            <div style="font-size:12.5px; color:var(--text-sub); font-weight:700; margin-bottom:12px;">
                Total Bill: <strong style="color:var(--text-main);">₹${grandTotal}</strong> ${gstAmount > 0 ? `(incl. ${gstPercent}% GST)` : ''} • Equal Split: <strong style="color:var(--primary);">₹${equalShare}/person</strong>
            </div>

            <div style="max-height:220px; overflow-y:auto; margin-bottom:12px;">
                ${rowsHtml}
            </div>

            <button type="button" id="btnShareGroupSplitWa" style="width:100%; background:#25D366; color:#fff; border:none; padding:12px; border-radius:12px; font-weight:800; font-size:13.5px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                <i class="ph-fill ph-whatsapp-logo" style="font-size:18px;"></i> Share Split Hisab on WhatsApp
            </button>
        </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('btnShareGroupSplitWa').onclick = () => {
        const hotelName = localStorage.getItem(STORAGE_KEYS.hotelName) || 'Restaurant';
        const splitLines = memberEntries.map(m => `• ${m.name}: *₹${Math.round(m.rawSub * ratio)}* (${m.dishes.join(', ') || 'No items'})`);
        const msg = [
            `🧾 *${hotelName} — Table #${window.groupCartTableKey} Bill Split*`,
            `💰 Grand Total: *₹${grandTotal}*`,
            `━━━━━━━━━━━━━━━━━━`,
            ...splitLines,
            `━━━━━━━━━━━━━━━━━━`,
            `Equal Split (${equalCount} people): *₹${equalShare} each*`
        ].join('\n');
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    };
};

// ==========================================
// ❌ LIVE CANCELLED-ITEM SYNC IN CUSTOMER TRACKER
// ==========================================
(function initCustomerCancelledItemSync() {
    if (window._qrioCancelledItemSyncBound) return;
    window._qrioCancelledItemSyncBound = true;

    const watchedOrderUnsubs = {};

    function syncTrackerCardsWithCancelledItems() {
        const container = document.getElementById('live-orders-container');
        if (!container) return;

        container.querySelectorAll('[data-order-id], .tracker-card, .order-card').forEach(card => {
            let orderId = card.getAttribute('data-order-id') || '';
            if (!orderId) {
                const btnWithId = card.querySelector('[onclick*="openDigitalBill"], [onclick*="openCancelModal"], [onclick*="openRatingModal"]');
                const m = (btnWithId?.getAttribute('onclick') || '').match(/['"]([a-zA-Z0-9_-]{10,})['"]/);
                if (m) orderId = m[1];
            }
            if (!orderId || watchedOrderUnsubs[orderId]) return;

            watchedOrderUnsubs[orderId] = onSnapshot(doc(db, "orders", orderId), (snap) => {
                if (!snap.exists()) return;
                const data = snap.data();
                const cancelledList = Array.isArray(data.cancelledItems) ? data.cancelledItems : [];
                if (cancelledList.length === 0) return;

                const targetCard = document.querySelector(`[data-order-id="${orderId}"]`) || card;
                if (!targetCard) return;

                let noticeBox = targetCard.querySelector('.qrio-customer-cancelled-box');
                if (!noticeBox) {
                    noticeBox = document.createElement('div');
                    noticeBox.className = 'qrio-customer-cancelled-box';
                    noticeBox.style.cssText = 'margin-top:8px; background:#fef2f2; border:1px solid #fecaca; border-radius:11px; padding:8px 11px; font-size:11.5px; color:#b91c1c;';
                    targetCard.appendChild(noticeBox);
                }

                const lines = cancelledList.map(c =>
                    `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:2px 0;">
                        <span style="text-decoration:line-through; font-weight:700;">❌ ${c.qty}× ${c.name} (${c.reason || 'Unavailable'})</span>
                        <span style="font-weight:800; color:#15803d;">Deducted</span>
                    </div>`
                ).join('');

                noticeBox.innerHTML = `
                    <div style="font-weight:800; font-size:10.5px; text-transform:uppercase; letter-spacing:0.3px; margin-bottom:3px;">Updated by Kitchen</div>
                    ${lines}
                    <div style="margin-top:4px; padding-top:4px; border-top:1px dashed #fca5a5; font-weight:800; color:#0f172a; display:flex; justify-content:space-between;">
                        <span>Updated Payable Bill:</span>
                        <span>₹${Number(data.totalAmount) || 0}</span>
                    </div>
                `;
            });
        });
    }

    const obs = new MutationObserver(() => syncTrackerCardsWithCancelledItems());
    if (document.body) {
        obs.observe(document.body, { childList: true, subtree: true });
    }
    setInterval(syncTrackerCardsWithCancelledItems, 1500);
})();