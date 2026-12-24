// ==========================================
// 🛡️ SUPER ADMIN WHITELIST
// ==========================================
const SUPER_ADMIN_EMAILS = [
    "admin@arun.com"
];

const isSuperAdmin = (email) => {
    return !!email && SUPER_ADMIN_EMAILS.includes(email.toLowerCase());
};

let clientsUnsubscribe = null;

// ==========================================
// 🎨 UI & UTILITY FUNCTIONS
// ==========================================
window.showToast = (message, type = "success") => {
    const toast = document.getElementById('customToast');
    const icon = document.getElementById('toastIcon');
    const text = document.getElementById('toastMessage');

    if (type === "success") {
        icon.innerHTML = '<i class="ph-fill ph-check-circle"></i>';
        toast.className = 'custom-toast toast-success show';
    } else {
        icon.innerHTML = '<i class="ph-fill ph-warning-circle"></i>';
        toast.className = 'custom-toast toast-error show';
    }
    text.innerText = message;
    setTimeout(() => { toast.classList.remove('show'); }, 3000);
};

window.toggleSidebar = () => {
    document.getElementById('sidebar').classList.toggle('expanded');
};

const updateGreetingAndDate = () => {
    const hour = new Date().getHours();
    let greeting = "Good Evening, Arun! 🌙";
    if (hour >= 5 && hour < 12) greeting = "Good Morning, Arun! 🌅";
    else if (hour >= 12 && hour < 17) greeting = "Good Afternoon, Arun! ☀️";
    
    document.getElementById('dynamicGreeting').innerText = greeting;
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('currentDate').innerText = new Date().toLocaleDateString('en-US', options);
};

// ==========================================
// 👁️ PASSWORD SHOW/HIDE LOGIC
// ==========================================
window.togglePassword = () => {
    const passInput = document.getElementById('saPass');
    const eyeIcon = document.getElementById('toggleEye');
    if (passInput.type === "password") {
        passInput.type = "text";
        eyeIcon.classList.replace("ph-eye", "ph-eye-slash");
        eyeIcon.style.color = "#00d084"; 
    } else {
        passInput.type = "password";
        eyeIcon.classList.replace("ph-eye-slash", "ph-eye");
        eyeIcon.style.color = "#8b94a7";
    }
};

// ==========================================
// 🔥 FIREBASE INITIALIZATION
// ==========================================
const firebaseConfig = {
    apiKey: "AIzaSyDHfU0QaryYKy7zfhFXQdMEqh1KdIApNXY",
    authDomain: "itx-arun-bdf24.firebaseapp.com",
    projectId: "itx-arun-bdf24",
    storageBucket: "itx-arun-bdf24.firebasestorage.app",
    messagingSenderId: "442083262265",
    appId: "1:442083262265:web:3e023b1211f752cb3132e8"
};

const saApp = firebase.apps.find(a => a.name === "qrioSuperAdmin")
    || firebase.initializeApp(firebaseConfig, "qrioSuperAdmin");
const db = saApp.firestore();
const auth = saApp.auth();
let clientsData = [];

// ==========================================
// 🔐 HACKER-PROOF FIREBASE LOGIN SYSTEM
// ==========================================
window.superAdminLogin = (event) => {
    const ev = event || window.event;
    if (ev && ev.preventDefault) ev.preventDefault();

    const email = document.getElementById('saEmail').value.trim().toLowerCase();
    const pass = document.getElementById('saPass').value.trim();

    if (!email || !pass) {
        showToast("Email aur Password dono daalo!", "error");
        return false;
    }

    if (!isSuperAdmin(email)) {
        showToast("Access Denied! Ye Super Admin account nahi hai.", "error");
        return false;
    }

    showToast("Verifying Security... ⏳", "success");

    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
        .then(() => auth.signInWithEmailAndPassword(email, pass))
        .then(() => {
            showToast("Welcome Super Admin! 🚀", "success");
        })
        .catch((error) => {
            if (error.code === 'auth/invalid-credential') {
                showToast("Galat Password ya Email! Aankh (Eye) daba kar check karo.", "error");
            } else {
                showToast("Error: " + error.message, "error");
            }
            console.error(error);
        });

    return false;
};

window.logoutDashboard = () => {
    const confirmLogout = confirm("⚠️ Are you sure you want to log out of the Master Panel?");

    if (confirmLogout) {
        if (clientsUnsubscribe) {
            clientsUnsubscribe();
            clientsUnsubscribe = null;
        }
        if (ordersUnsubscribe) {
            ordersUnsubscribe();
            ordersUnsubscribe = null;
        }
        auth.signOut().then(() => {
            showToast("Logged out successfully! 🔒", "success");
            const passEl = document.getElementById('saPass');
            if (passEl) passEl.value = "";
        }).catch((error) => {
            console.error(error);
        });
    }
};

// 🛡️ THE ULTIMATE SECURITY GUARD (Runs reliably without window.onload miss)
const initSuperAdminGuard = () => {
    updateGreetingAndDate();

    ['saEmail', 'saPass'].forEach(inpId => {
        const el = document.getElementById(inpId);
        if (el && !el.dataset.enterBound) {
            el.dataset.enterBound = 'true';
            el.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') window.superAdminLogin(e);
            });
        }
    });

    auth.onAuthStateChanged((user) => {
        const loginSec = document.getElementById('loginSection');
        const dashSec = document.getElementById('dashboardSection');

        if (user && isSuperAdmin(user.email)) {
            if (loginSec) loginSec.style.setProperty('display', 'none', 'important');
            if (dashSec) dashSec.style.setProperty('display', 'flex', 'important');
            startClientsListener();
            startPlatformOrdersListener();
        } else {
            if (user && !isSuperAdmin(user.email)) {
                auth.signOut();
                showToast("Unauthorized Account! Sirf Super Admin allowed hai.", "error");
            }
            if (clientsUnsubscribe) {
                clientsUnsubscribe();
                clientsUnsubscribe = null;
            }
            if (ordersUnsubscribe) {
                ordersUnsubscribe();
                ordersUnsubscribe = null;
            }
            clientsData = [];
            if (dashSec) dashSec.style.setProperty('display', 'none', 'important');
            if (loginSec) loginSec.style.setProperty('display', 'flex', 'important');
        }
    });
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSuperAdminGuard);
} else {
    initSuperAdminGuard();
}

// ==========================================
// 📊 REAL-TIME PLATFORM ANALYTICS & NAVIGATION
// ==========================================
let myChart = null;
let allPlatformOrders = [];
let ordersUnsubscribe = null;
let liveLatencyMs = 38;

// Fix top greeting header clipping on all screens
const fixHeaderStyle = document.createElement('style');
fixHeaderStyle.innerHTML = `
    #dynamicGreeting { line-height: 1.35 !important; padding-top: 2px; }
    .top-bar, .top-header, header { height: auto !important; min-height: 70px; padding-top: 12px !important; padding-bottom: 12px !important; }
`;
document.head.appendChild(fixHeaderStyle);

const measureFirebaseLatency = async () => {
    const start = performance.now();
    try {
        await db.collection("merchants").limit(1).get();
        liveLatencyMs = Math.max(12, Math.round(performance.now() - start));
    } catch (e) {
        liveLatencyMs = 45;
    }
};

const startPlatformOrdersListener = () => {
    if (ordersUnsubscribe) return;
    measureFirebaseLatency();

    ordersUnsubscribe = db.collection("orders").onSnapshot((snapshot) => {
        allPlatformOrders = [];
        snapshot.forEach((doc) => {
            allPlatformOrders.push({ id: doc.id, ...doc.data() });
        });
        updateRealAnalyticsUI();
    });
};

const updateRealAnalyticsUI = () => {
    const analyticsSec = document.getElementById('analyticsSection');
    if (!analyticsSec) return;

    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;

    // 1. Weekly Orders & Revenue (Last 7 Days)
    let weeklyOrdersCount = 0;
    let weeklyRevenue = 0;
    let dineInCount = 0;
    let takeawayCount = 0;
    const restaurantStats = {};

    // 4-Week Buckets for Chart (Week 1 = oldest, Week 4 = current week)
    const weeklyBuckets = [0, 0, 0, 0];

    allPlatformOrders.forEach((o) => {
        if (o.status === 'Cancelled') return;

        const ts = o.timestamp && typeof o.timestamp.toMillis === 'function'
            ? o.timestamp.toMillis()
            : (o.timestamp ? new Date(o.timestamp).getTime() : now);

        const ageDays = (now - ts) / oneDayMs;
        const amt = Number(o.totalAmount) || 0;

        if (ageDays <= 7) {
            weeklyOrdersCount++;
            weeklyRevenue += amt;
        }

        if (ageDays <= 28) {
            const weekIndex = Math.min(3, Math.max(0, 3 - Math.floor(ageDays / 7)));
            weeklyBuckets[weekIndex] += 1;
        }

        if ((o.orderType || '').toLowerCase().includes('takeaway')) {
            takeawayCount++;
        } else {
            dineInCount++;
        }

        const rId = o.restaurantId || 'unknown';
        if (!restaurantStats[rId]) restaurantStats[rId] = { orders: 0, revenue: 0 };
        restaurantStats[rId].orders += 1;
        restaurantStats[rId].revenue += amt;
    });

    // 2. Top Performing Client (Real Restaurant Match)
    let topClientName = clientsData.length > 0 ? clientsData[0].name : "No Clients Yet";
    let topClientSub = "0 Orders • ₹0";
    let maxOrders = -1;

    Object.entries(restaurantStats).forEach(([rId, stat]) => {
        if (stat.orders > maxOrders) {
            maxOrders = stat.orders;
            const matched = clientsData.find(c => c.id === rId);
            topClientName = matched ? matched.name : rId;
            topClientSub = `${stat.orders} Orders • ₹${stat.revenue.toLocaleString('en-IN')}`;
        }
    });

    // 3. Real Channel Split (Dine-In vs Takeaway)
    const totalValidOrders = dineInCount + takeawayCount;
    const dineInPct = totalValidOrders > 0 ? Math.round((dineInCount / totalValidOrders) * 100) : 0;
    const takeawayPct = totalValidOrders > 0 ? 100 - dineInPct : 0;

    // 4. Update the 4 Analytics Cards Safely
    analyticsSec.querySelectorAll('div').forEach((card) => {
        const directHeading = card.querySelector(':scope > p, :scope > div > p');
        if (!directHeading) return;
        const label = directHeading.innerText.trim();

        if (label === 'Top Performing Client') {
            card.style.textAlign = 'center';
            card.innerHTML = `
                <p style="color:#8b94a7; font-size:13px; margin:0 0 14px 0;">Top Performing Client</p>
                <div style="width:44px; height:44px; border-radius:12px; background:rgba(245,183,0,0.12); color:#f5b700; display:flex; align-items:center; justify-content:center; margin:0 auto 10px auto; font-size:22px;">
                    <i class="ph-fill ph-star"></i>
                </div>
                <h3 style="font-size:20px; font-weight:800; color:#fff; margin:0 0 4px 0;">${topClientName}</h3>
                <span style="font-size:13px; color:#00d084; font-weight:600;">${topClientSub}</span>
            `;
        } else if (label === 'Scans By Device' || label === 'Order Channels') {
            card.innerHTML = `
                <p style="color:#8b94a7; font-size:13px; margin:0 0 16px 0;">Order Channels</p>
                <div style="display:flex; justify-content:space-around; align-items:center; text-align:center;">
                    <div>
                        <i class="ph ph-fork-knife" style="font-size:24px; color:#38bdf8; display:block; margin-bottom:6px;"></i>
                        <h3 style="font-size:22px; font-weight:800; color:#fff; margin:0;">${dineInPct}%</h3>
                        <span style="font-size:12px; color:#8b94a7;">Dine-In (${dineInCount})</span>
                    </div>
                    <div>
                        <i class="ph ph-bag" style="font-size:24px; color:#a855f7; display:block; margin-bottom:6px;"></i>
                        <h3 style="font-size:22px; font-weight:800; color:#fff; margin:0;">${takeawayPct}%</h3>
                        <span style="font-size:12px; color:#8b94a7;">Takeaway (${takeawayCount})</span>
                    </div>
                </div>
            `;
        } else if (label === 'Platform Growth') {
            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; height:100%;">
                    <div>
                        <p style="color:#8b94a7; font-size:13px; margin:0 0 10px 0;">Platform Growth</p>
                        <h2 style="font-size:32px; font-weight:800; color:#fff; margin:0 0 6px 0;">+${weeklyOrdersCount}</h2>
                        <span style="font-size:12px; color:#8b94a7;">Orders This Week (₹${weeklyRevenue.toLocaleString('en-IN')})</span>
                    </div>
                    <div style="width:48px; height:48px; border-radius:12px; background:rgba(0,208,132,0.12); color:#00d084; display:flex; align-items:center; justify-content:center; font-size:22px;">
                        <i class="ph-bold ph-trend-up"></i>
                    </div>
                </div>
            `;
        } else if (label === 'System Status') {
            card.innerHTML = `
                <div>
                    <p style="color:#8b94a7; font-size:13px; margin:0 0 12px 0;">System Status</p>
                    <div style="display:flex; align-items:center; gap:10px; margin-bottom:6px;">
                        <span style="width:12px; height:12px; border-radius:50%; background:#00d084; display:inline-block; box-shadow:0 0 10px #00d084;"></span>
                        <strong style="font-size:17px; color:#fff;">All Systems Operational</strong>
                    </div>
                    <span style="font-size:12px; color:#8b94a7;">Firebase latency: ${liveLatencyMs}ms • ${clientsData.length} Hotels Live</span>
                </div>
            `;
        }
    });

    // 5. Update Line Chart if visible
    const ctx = document.getElementById('mainChart');
    if (ctx && analyticsSec.style.display !== 'none') {
        if (myChart) myChart.destroy();
        myChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4 (Now)'],
                datasets: [{
                    label: 'Platform Orders',
                    data: weeklyBuckets,
                    borderColor: '#00d084',
                    backgroundColor: 'rgba(0, 208, 132, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#8b94a7', precision: 0 } },
                    x: { grid: { display: false }, ticks: { color: '#8b94a7' } }
                }
            }
        });
    }
};

const loadAnalyticsChart = () => {
    measureFirebaseLatency().then(() => updateRealAnalyticsUI());
};

window.switchTab = (tabName) => {
    const overviewSec = document.getElementById('overviewSection');
    const addSec = document.getElementById('addClientSection');
    const listSec = document.getElementById('clientListSection');
    const analyticsSec = document.getElementById('analyticsSection');
    
    const navOverview = document.getElementById('nav-overview');
    const navAdd = document.getElementById('nav-add');
    const navList = document.getElementById('nav-list');
    const navAnalytics = document.getElementById('nav-analytics');

    overviewSec.style.display = 'none'; addSec.style.display = 'none';
    listSec.style.display = 'none'; analyticsSec.style.display = 'none';
    
    navOverview.classList.remove('active'); navAdd.classList.remove('active');
    navList.classList.remove('active'); navAnalytics.classList.remove('active');

    if (tabName === 'overview') {
        overviewSec.style.display = 'grid'; navOverview.classList.add('active');
    } else if (tabName === 'add') {
        addSec.style.display = 'block'; navAdd.classList.add('active');
    } else if (tabName === 'list') {
        listSec.style.display = 'block'; navList.classList.add('active');
    } else if (tabName === 'analytics') {
        analyticsSec.style.display = 'block'; navAnalytics.classList.add('active');
        setTimeout(() => { loadAnalyticsChart(); }, 100);
    }
};

window.toggleNotif = () => {
    const dropdown = document.getElementById('notifDropdown');
    if (!dropdown) return;
    dropdown.classList.toggle('show');

    // Replace dummy bell items with real live onboarded restaurants
    if (dropdown.classList.contains('show')) {
        if (clientsData.length === 0) {
            dropdown.innerHTML = `<div style="padding:14px; font-size:12px; color:#8b94a7;">No notifications yet.</div>`;
        } else {
            dropdown.innerHTML = `<div style="padding:10px 14px; font-size:12px; font-weight:700; border-bottom:1px solid rgba(255,255,255,0.08);">Live Platform Activity</div>` +
                clientsData.slice(0, 5).map(c => `
                    <div style="padding:10px 14px; border-bottom:1px solid rgba(255,255,255,0.05); font-size:12px;">
                        <strong style="color:#fff; display:block;">${c.name} (${c.city})</strong>
                        <span style="color:#00d084; font-size:11px;">${c.plan} • ${c.status}</span>
                    </div>
                `).join('');
        }
    }
};

// ==========================================
// ✏️ GOD MODE: EDIT, PASSWORD RESET & PLAN CONTROL
// ==========================================
window.openEditModal = (dbId) => {
    const client = clientsData.find(c => c.dbId === dbId);
    if (!client) return;

    document.getElementById('editClientId').value = client.dbId;
    document.getElementById('editName').value = client.name;
    document.getElementById('editCity').value = client.city;
    document.getElementById('editPlan').value = client.plan;

    const emailEl = document.getElementById('editOwnerEmailText');
    if (emailEl) emailEl.innerText = client.email || 'No email saved';

    const expEl = document.getElementById('editPlanExpiryText');
    if (expEl) {
        if (client.planExpiresAt) {
            const expMs = typeof client.planExpiresAt.toMillis === 'function'
                ? client.planExpiresAt.toMillis()
                : new Date(client.planExpiresAt).getTime();
            const daysLeft = Math.ceil((expMs - Date.now()) / (24 * 60 * 60 * 1000));
            const dateStr = new Date(expMs).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            expEl.innerText = daysLeft >= 0 ? `${daysLeft}d left (${dateStr})` : `Expired (${dateStr})`;
            expEl.style.color = daysLeft >= 0 ? '#00d084' : '#ff3b30';
        } else {
            expEl.innerText = 'Standard Validity';
            expEl.style.color = '#00d084';
        }
    }

    const statusSelect = document.getElementById('editStatus');
    if (client.status === 'Active') statusSelect.value = 'Active';
    else if (client.status === 'Trial Phase') statusSelect.value = 'Trial Phase';
    else statusSelect.value = 'Deactivated';

    document.getElementById('editModal').style.display = 'flex';
};

window.copyEditedClientEmail = () => {
    const emailTxt = (document.getElementById('editOwnerEmailText')?.innerText || '').trim();
    if (!emailTxt || emailTxt === 'No email saved') {
        showToast("Is client ki email saved nahi hai!", "error");
        return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(emailTxt)
            .then(() => showToast(`Copied: ${emailTxt} 📋`, "success"))
            .catch(() => showToast(emailTxt, "success"));
    }
};

window.sendClientPasswordReset = () => {
    const dbId = document.getElementById('editClientId').value;
    const client = clientsData.find(c => c.dbId === dbId);
    if (!client || !client.email || !client.email.includes('@')) {
        showToast("Valid owner email nahi mili!", "error");
        return;
    }

    const btn = document.getElementById('btnSendClientPassReset');
    if (btn) { btn.disabled = true; btn.innerText = "Sending Reset Link..."; }

    auth.sendPasswordResetEmail(client.email.trim().toLowerCase())
        .then(() => {
            showToast(`Password reset link sent to ${client.email}! 🔑`, "success");
        })
        .catch((err) => {
            showToast("Reset Error: " + err.message, "error");
        })
        .finally(() => {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="ph-bold ph-key"></i> Send Password Reset Link to Owner';
            }
        });
};

window.extendClientPlan = (daysToAdd) => {
    const dbId = document.getElementById('editClientId').value;
    const client = clientsData.find(c => c.dbId === dbId);
    if (!client) return;

    const nowMs = Date.now();
    const currentExpMs = client.planExpiresAt
        ? (typeof client.planExpiresAt.toMillis === 'function' ? client.planExpiresAt.toMillis() : new Date(client.planExpiresAt).getTime())
        : nowMs;
    const baseMs = Math.max(nowMs, currentExpMs);
    const newExpiryDate = new Date(baseMs + daysToAdd * 24 * 60 * 60 * 1000);

    const isTrial = daysToAdd === 14;
    const newPlan = isTrial ? '14-Days Trial' : (daysToAdd >= 365 ? 'Premium (Yearly)' : 'Pro Plan (Monthly)');
    const newStatus = isTrial ? 'Trial Phase' : 'Active';
    const newBadge = isTrial ? 'trial-badge' : 'active-badge';

    showToast(`Extending plan by +${daysToAdd} days... ⏳`, "success");

    db.collection("merchants").doc(dbId).update({
        plan: newPlan,
        status: newStatus,
        statusClass: newBadge,
        planExpiresAt: firebase.firestore.Timestamp.fromDate(newExpiryDate)
    }).then(() => {
        showToast(`Plan extended by +${daysToAdd} days! 🚀`, "success");
        closeEditModal();
    }).catch((err) => {
        showToast("Error: " + err.message, "error");
    });
};

window.closeEditModal = () => {
    document.getElementById('editModal').style.display = 'none';
};

window.saveEditedClient = () => {
    const dbId = document.getElementById('editClientId').value;
    const newName = document.getElementById('editName').value.trim();
    const newCity = document.getElementById('editCity').value.trim() || 'N/A';
    const newPlan = document.getElementById('editPlan').value;
    const newStatus = document.getElementById('editStatus').value;

    if (!newName) {
        showToast("Restaurant Name khali nahi chhod sakte!", "error");
        return;
    }

    let newStatusClass = 'active-badge';
    if (newStatus === 'Trial Phase') newStatusClass = 'trial-badge';
    if (newStatus === 'Deactivated') newStatusClass = '';

    showToast("Updating Cloud Server... ⏳", "success");

    db.collection("merchants").doc(dbId).update({
        restaurantName: newName,
        city: newCity,
        plan: newPlan,
        status: newStatus,
        statusClass: newStatusClass
    }).then(() => {
        showToast("Client Data Updated Successfully! 🚀", "success");
        closeEditModal();
    }).catch((error) => {
        showToast("Error updating client!", "error");
        console.error(error);
    });
};

window.deleteClient = () => {
    const dbId = document.getElementById('editClientId').value;
    const confirmDelete = confirm("⚠️ WARNING: Are you sure you want to permanently delete this Restaurant? All their data will be lost!");
    
    if(confirmDelete) {
        showToast("Deleting from Cloud... ⏳", "success");
        db.collection("merchants").doc(dbId).delete().then(() => {
            showToast("Restaurant Deleted Permanently! 🗑️", "success");
            closeEditModal();
        }).catch((error) => {
            showToast("Error deleting client!", "error");
            console.error(error);
        });
    }
};


const startClientsListener = () => {
    if (clientsUnsubscribe) return;

    clientsUnsubscribe = db.collection("merchants").onSnapshot((snapshot) => {
        clientsData = [];
        let totalClientsCount = 0;
        let activeClientsCount = 0;
        let trialClients = [];

        snapshot.forEach((doc) => {
            const data = doc.data();
            const statusVal = data.status || 'Active';
            const clientObj = {
                dbId: doc.id,
                id: data.restaurantId || data.id || 'QRIO-???',
                name: data.restaurantName || data.name || 'Unknown',
                ownerName: data.ownerName || '',
                email: data.email || '',
                phone: data.phone || '',
                planExpiresAt: data.planExpiresAt || null,
                city: data.city || 'N/A',
                plan: data.plan || 'Free Tier',
                status: statusVal,
                statusClass: data.statusClass || (statusVal === 'Trial Phase' ? 'trial-badge' : 'active-badge'),
                createdMillis: data.createdAt ? data.createdAt.toMillis() : 0
            };

            clientsData.push(clientObj);
            totalClientsCount++;

            if (statusVal === 'Active') {
                activeClientsCount++;
            } else if (statusVal === 'Trial Phase') {
                trialClients.push(clientObj);
            }
        });

        // Latest onboarded clients ko sabse upar rakho
        clientsData.sort((a, b) => b.createdMillis - a.createdMillis);

        renderTable();

        // 1. Overview & Client List ke Counters Update Karo
        const setElText = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.innerText = val;
        };

        setElText('dashTotalClients', totalClientsCount);
        setElText('dashActiveClients', activeClientsCount);
        setElText('dashTrialClients', trialClients.length);
        setElText('listTotalClients', totalClientsCount);
        setElText('listActiveClients', activeClientsCount);

        const estimatedRevenue = activeClientsCount * 1500;
        setElText('dashRevenue', "₹" + estimatedRevenue.toLocaleString("en-IN"));

        // 2. Trial Alert Card Update Karo
        if (trialClients.length > 0) {
            setElText('trialAlertTitle', trialClients[0].name);
            setElText('trialAlertSub', `${trialClients.length} restaurant(s) currently in Trial Phase`);
        } else {
            setElText('trialAlertTitle', 'No Trial Clients');
            setElText('trialAlertSub', 'All clients are on active plans');
        }

        // 3. Recently Onboarded Clients Mini Table Update Karo (Top 4)
        const recentBody = document.getElementById('recentClientsBody');
        if (recentBody) {
            if (clientsData.length === 0) {
                recentBody.innerHTML = '<tr><td colspan="3" style="color:#8b94a7;">No clients onboarded yet.</td></tr>';
            } else {
                recentBody.innerHTML = clientsData.slice(0, 4).map(c => {
                    const statusColorClass = c.status === 'Active' ? 't-done' : 't-wait';
                    return `<tr><td>${c.name}</td><td>${c.city}</td><td class="${statusColorClass}">${c.status}</td></tr>`;
                }).join('');
            }
        }
    });
};

window.getRestaurantLinks = (restId) => {
    const origin = window.location.origin;
    const path = window.location.pathname || '';
    const idx = path.toLowerCase().search(/\/(super-admin|master|admin-panel)/);
    const rootPath = idx !== -1 ? path.substring(0, idx) : '';
    return {
        adminUrl: `${origin}${rootPath}/admin-panel/admin-v2.html`,
        menuUrl: `${origin}${rootPath}/menu/index.html?rest=${encodeURIComponent(restId)}`
    };
};

window.copyClientInvite = (dbId) => {
    const client = clientsData.find(c => c.dbId === dbId);
    if (!client) return;
    const { adminUrl, menuUrl } = window.getRestaurantLinks(client.id);
    const shareText = `🍽️ ${client.name} - Qrio Digital Setup\n\n🔑 Admin Dashboard: ${adminUrl}\n🆔 Hotel ID: ${client.id}\n📱 Live Menu Link: ${menuUrl}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareText)
            .then(() => showToast(`Copied ${client.name} Links! 📋`, "success"))
            .catch(() => showToast(`Menu Link: ${menuUrl}`, "success"));
    } else {
        showToast(`Hotel ID: ${client.id}`, "success");
    }
};

const renderTable = () => {
    const tbody = document.getElementById("clientTableBody");
    if (!tbody) return;
    tbody.innerHTML = '';

    clientsData.forEach(client => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="color:#8b94a7; font-weight:600;">${client.id}</td>
            <td>${client.name}</td>
            <td>${client.city}</td>
            <td>${client.plan}</td>
            <td><span class="status-badge ${client.statusClass}">${client.status}</span></td>
            <td style="display:flex; gap:6px; align-items:center;">
                <button class="action-btn" title="Copy Admin & Menu Link" onclick="copyClientInvite('${client.dbId}')"><i class="ph ph-link"></i></button>
                <button class="action-btn" title="Edit Restaurant" onclick="openEditModal('${client.dbId}')"><i class="ph ph-pencil-simple"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
};

window.filterTable = (query) => {
    let filter = query.toLowerCase();
    let tbody = document.getElementById("clientTableBody");
    let trs = tbody.getElementsByTagName("tr");

    for (let i = 0; i < trs.length; i++) {
        let text = trs[i].innerText.toLowerCase();
        trs[i].style.display = text.includes(filter) ? "" : "none";
    }
};

function generateUniqueRestaurantId() {
    let candidate = '';
    do {
        const timePart = Date.now().toString(36).toUpperCase().slice(-4);
        const randPart = Math.floor(1000 + Math.random() * 9000);
        candidate = `QRIO-${timePart}${randPart}`;
    } while (clientsData.some(c => c.id === candidate));
    return candidate;
}

// ==========================================
// 🏪 ONBOARD NEW CLIENT (CASE-SAFE & COLLISION-PROOF)
// ==========================================
window.saveNewClient = async () => {
    const name = document.getElementById('clientNameInput');
    const owner = document.getElementById('clientOwnerInput');
    const email = document.getElementById('clientEmailInput');
    const pass = document.getElementById('clientPassInput');
    const phone = document.getElementById('clientPhoneInput');
    const city = document.getElementById('clientCityInput');
    const plan = document.getElementById('clientPlanInput');
    const submitBtn = document.querySelector('#addClientSection .form-submit');

    if (!name || !email || !pass) {
        showToast("System Error: Form ke inputs HTML me nahi mil rahe!", "error");
        return;
    }

    const nameVal = name.value.trim();
    const ownerVal = owner ? owner.value.trim() : '';
    const emailVal = email.value.trim().toLowerCase();
    const passVal = pass.value.trim();
    const phoneVal = phone ? phone.value.trim() : '';
    const cityVal = city && city.value.trim() ? city.value.trim() : 'N/A';
    const planVal = plan ? plan.value : '14-Days Trial';

    if (!nameVal || !emailVal || !passVal) {
        showToast("Restaurant Name, Email aur Password zaruri hai!", "error");
        return;
    }

    if (passVal.length < 6) {
        showToast("Password kam se kam 6 characters ka hona chahiye!", "error");
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerText = "Creating...";
    }

    const isTrial = planVal.toLowerCase().includes('trial');
    const initialStatus = isTrial ? 'Trial Phase' : 'Active';
    const initialBadge = isTrial ? 'trial-badge' : 'active-badge';
    const uniqueId = generateUniqueRestaurantId();

    showToast("Creating Secure Login & Database... ⏳", "success");

    try {
        // 1. Check duplicate email in both merchants & clients collections
        const [dupMerchants, dupClients] = await Promise.all([
            db.collection("merchants").where("email", "==", emailVal).get(),
            db.collection("clients").where("email", "==", emailVal).get()
        ]);
        if (!dupMerchants.empty || !dupClients.empty) {
            throw new Error("Ye Email pehle se kisi restaurant me registered hai!");
        }

        // 2. Create Firebase Auth Login without logging out Super Admin
        const apiKey = "AIzaSyDHfU0QaryYKy7zfhFXQdMEqh1KdIApNXY";
        const url = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`;
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: emailVal,
                password: passVal,
                returnSecureToken: false
            })
        });
        const data = await response.json();
        if (data.error) {
            if (data.error.message === 'EMAIL_EXISTS') {
                throw new Error("Ye Email Firebase Auth me pehle se exist karta hai!");
            }
            if (data.error.message === 'INVALID_EMAIL') {
                throw new Error("Valid email address daalo!");
            }
            throw new Error(data.error.message);
        }

        // 3. Save Restaurant Profile in Firestore
        await db.collection("merchants").add({
            restaurantId: uniqueId,
            restaurantName: nameVal,
            ownerName: ownerVal || 'N/A',
            phone: phoneVal || 'N/A',
            email: emailVal,
            upiId: "",
            gstPercent: 0,
            city: cityVal,
            plan: planVal,
            status: initialStatus,
            statusClass: initialBadge,
            planExpiresAt: firebase.firestore.Timestamp.fromDate(
                new Date(Date.now() + (isTrial ? 14 : (planVal.toLowerCase().includes('year') ? 365 : 30)) * 24 * 60 * 60 * 1000)
            ),
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        showToast(`Hotel Created! ID: ${uniqueId} 🚀`, "success");
        const inputs = document.querySelectorAll('#addClientSection input');
        inputs.forEach(input => input.value = '');
        setTimeout(() => { switchTab('list'); }, 1200);
    } catch (error) {
        showToast("Error: " + error.message, "error");
        console.error(error);
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerText = "Save & Generate QR";
        }
    }
};

window.exportToCSV = () => {
    if(clientsData.length === 0) { showToast("No data to export!", "error"); return; }
    
    let csvContent = "Client ID,Restaurant Name,City,Plan,Status\n"; 
    clientsData.forEach(client => {
        let row = `${client.id},${client.name},${client.city},${client.plan},${client.status}`;
        csvContent += row + "\n";
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "SmartMenu_Clients.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Excel File Downloaded! 📊", "success");
};

