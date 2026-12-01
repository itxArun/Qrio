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

    auth.onAuthStateChanged((user) => {
        const loginSec = document.getElementById('loginSection');
        const dashSec = document.getElementById('dashboardSection');

        if (user && isSuperAdmin(user.email)) {
            if (loginSec) loginSec.style.setProperty('display', 'none', 'important');
            if (dashSec) dashSec.style.setProperty('display', 'flex', 'important');
            startClientsListener();
        } else {
            if (user && !isSuperAdmin(user.email)) {
                auth.signOut();
                showToast("Unauthorized Account! Sirf Super Admin allowed hai.", "error");
            }
            if (clientsUnsubscribe) {
                clientsUnsubscribe();
                clientsUnsubscribe = null;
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
// 📊 CHART & TAB NAVIGATION
// ==========================================
let myChart = null;
const loadAnalyticsChart = () => {
    const ctx = document.getElementById('mainChart');
    if(!ctx) return;
    
    if(myChart) myChart.destroy(); 

    myChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
            datasets: [{
                label: 'Total Scans',
                data: [1500, 3200, 2800, 4950],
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
                y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#8b94a7' } },
                x: { grid: { display: false }, ticks: { color: '#8b94a7' } }
            }
        }
    });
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
    document.getElementById('notifDropdown').classList.toggle('show');
};

// ==========================================
// ✏️ GOD MODE: EDIT & DELETE LOGIC
// ==========================================
window.openEditModal = (dbId) => {
    const client = clientsData.find(c => c.dbId === dbId);
    if(!client) return;

    document.getElementById('editClientId').value = client.dbId;
    document.getElementById('editName').value = client.name;
    document.getElementById('editCity').value = client.city;
    document.getElementById('editPlan').value = client.plan;
    
    const statusSelect = document.getElementById('editStatus');
    if(client.status === 'Active') statusSelect.value = 'Active';
    else if(client.status === 'Trial Phase') statusSelect.value = 'Trial Phase';
    else statusSelect.value = 'Deactivated';

    document.getElementById('editModal').style.display = 'flex';
};

window.closeEditModal = () => {
    document.getElementById('editModal').style.display = 'none';
};

window.saveEditedClient = () => {
    const dbId = document.getElementById('editClientId').value;
    const newName = document.getElementById('editName').value;
    const newCity = document.getElementById('editCity').value;
    const newPlan = document.getElementById('editPlan').value;
    const newStatus = document.getElementById('editStatus').value;
    
    let newStatusClass = 'active-badge';
    if(newStatus === 'Trial Phase') newStatusClass = 'trial-badge';
    if(newStatus === 'Deactivated') newStatusClass = ''; 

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
                phone: data.phone || '',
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

const renderTable = () => {
    const tbody = document.getElementById("clientTableBody");
    if(!tbody) return;
    tbody.innerHTML = ''; 
    
    clientsData.forEach(client => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="color:#8b94a7;">${client.id}</td>
            <td>${client.name}</td>
            <td>${client.city}</td>
            <td>${client.plan}</td>
            <td><span class="status-badge ${client.statusClass}">${client.status}</span></td>
            <td><button class="action-btn" onclick="openEditModal('${client.dbId}')"><i class="ph ph-pencil-simple"></i></button></td>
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

// ==========================================
// 🏪 ONBOARD NEW CLIENT (SAVE OWNER & PHONE)
// ==========================================
window.saveNewClient = () => {
    const name = document.getElementById('clientNameInput');
    const owner = document.getElementById('clientOwnerInput');
    const email = document.getElementById('clientEmailInput');
    const pass = document.getElementById('clientPassInput');
    const phone = document.getElementById('clientPhoneInput');
    const city = document.getElementById('clientCityInput');
    const plan = document.getElementById('clientPlanInput');

    if (!name || !email || !pass) {
        showToast("System Error: Form ke inputs HTML me nahi mil rahe!", "error");
        return;
    }

    const nameVal = name.value.trim();
    const ownerVal = owner ? owner.value.trim() : '';
    const emailVal = email.value.trim();
    const passVal = pass.value.trim();
    const phoneVal = phone ? phone.value.trim() : '';
    const cityVal = city && city.value.trim() ? city.value.trim() : 'N/A';
    const planVal = plan ? plan.value : '14-Days Trial';

    if (!nameVal || !emailVal || !passVal) {
        showToast("Restaurant Name, Email aur Password zaruri hai!", "error");
        return;
    }

    const isTrial = planVal.toLowerCase().includes('trial');
    const initialStatus = isTrial ? 'Trial Phase' : 'Active';
    const initialBadge = isTrial ? 'trial-badge' : 'active-badge';
    const randomId = 'QRIO-' + Math.floor(Math.random() * 9000 + 1000);

    showToast("Creating Secure Login & Database... ⏳", "success");

    const apiKey = "AIzaSyDHfU0QaryYKy7zfhFXQdMEqh1KdIApNXY";
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`;

    fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: emailVal,
            password: passVal,
            returnSecureToken: false
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) throw new Error(data.error.message);

        return db.collection("merchants").add({
            restaurantId: randomId,
            restaurantName: nameVal,
            ownerName: ownerVal || 'N/A',
            phone: phoneVal || 'N/A',
            email: emailVal,
            upiId: "",
            city: cityVal,
            plan: planVal,
            status: initialStatus,
            statusClass: initialBadge,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
    })
    .then(() => {
        showToast(`Hotel Created! ID: ${randomId} 🚀`, "success");
        const inputs = document.querySelectorAll('#addClientSection input');
        inputs.forEach(input => input.value = '');
        setTimeout(() => { switchTab('list'); }, 1500);
    })
    .catch((error) => {
        showToast("Error: " + error.message, "error");
        console.error(error);
    });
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

