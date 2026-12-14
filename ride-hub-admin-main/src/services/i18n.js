import { createSignal } from 'solid-js';

const initialLang = typeof window !== 'undefined'
  ? (localStorage.getItem('adminLanguage') || 'en')
  : 'en';

export const [currentLang, setCurrentLangSignal] = createSignal(initialLang);

export const toggleLanguage = () => {
  const next = currentLang() === 'en' ? 'hi' : 'en';
  setCurrentLangSignal(next);
  if (typeof window !== 'undefined') {
    localStorage.setItem('adminLanguage', next);
  }
  return next;
};

export const setLanguage = (lang) => {
  if (lang !== 'en' && lang !== 'hi') return;
  setCurrentLangSignal(lang);
  if (typeof window !== 'undefined') {
    localStorage.setItem('adminLanguage', lang);
  }
};

export const translations = {
  en: {
    // Brand & Master
    appName: 'RideHub Admin',
    masterController: 'Master Controller',
    serverOnline: 'API Server Online',
    authenticated: 'Authenticated',
    superAdmin: 'Super Administrator',
    signOut: 'Sign Out Control',
    quickSearch: 'Quick search...',

    // Nav Groups
    navOverview: 'Overview & Live',
    navDirectory: 'Online / Offline Directory',
    navOperations: 'Operations & Control',

    // Nav Items
    overviewDashboard: 'Overview Dashboard',
    screenMediaStudio: 'Screen Media Studio',
    liveGpsTracking: 'Live GPS Tracking',
    serviceCategories: 'Service Categories & Subcategories',
    splashScreenMaster: 'Splash Screen Master',
    approvalManagement: '🛡️ Approval Management',
    completeStoreManagement: '🏪 Complete Store Management',
    deliveryPartners: '🏍️ Delivery Partners (Online/Offline)',
    suppliersDirectory: '🏪 Suppliers Directory',
    customersDirectory: '👤 Customers Directory',
    supplierPhoneSearch: '🔍 Supplier Phone Search',
    orderHistory: '📦 Role-Wise Order History',
    gpsTrackingMap: '🗺️ Live GPS Tracking Map',
    withdrawalsPayouts: '💳 Withdrawals & Payouts',
    supportDesk: '🎧 Support & Complaints Desk',
    platformFinancials: 'Platform Financials',
    bannersMediaStudio: 'App Banners & Media Studio',
    pushBroadcasts: 'Push Broadcasts',
    systemSettings: '⚙️ System Configuration',

    // Headers & Subtitles
    realtimeMonitoring: 'Real-Time Platform Management & Live Monitoring',
    dashboardTitle: 'Master Overview & Analytics',

    // Hero Banner
    heroBannerTag: 'Ride Hub Master Operations Hub',
    heroBannerTitle: 'Ride Hub Platform Operations & Analytics',
    heroBannerDesc: 'Real-time live multi-role telemetry: monitor customers, store suppliers, delivery riders, live order lifecycles, and financial payouts across Bhopal & beyond.',

    // Common Actions
    save: 'Save',
    saveAndPublish: 'Save & Publish Live',
    cancel: 'Cancel',
    approve: 'Approve',
    reject: 'Reject',
    refresh: 'Refresh',
    delete: 'Delete',
    edit: 'Edit',
    view: 'View',
    search: 'Search',
    filter: 'Filter',
    exportCsv: 'Export CSV',
    active: 'Active',
    inactive: 'Inactive',
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
    loading: 'Loading...',
    online: 'Online',
    offline: 'Offline',
    duration: 'Duration',
    background: 'Background',
    seconds: 's',
    requests: 'Requests',
    store: 'Store',
    rider: 'Rider',
    gmv: 'GMV',
    signups: 'Signups',
    rhSplash: 'RH Splash',
    defaultSplash: 'Default Brand Splash (RideHub Blue #01299A)',

    // Profile Modal
    adminProfile: 'Admin Master Profile',
    profileSubtitle: 'Super administrator identity, session security & preferences',
    adminEmail: 'Admin Email',
    adminRole: 'Assigned Role',
    activeSession: 'Active Session',
    securityStatus: 'Security & Two-Factor',
    closeModal: 'Close Window',
    colorTheme: 'Accent Color Mode',
    darkMode: 'Dark Mode',
    lightMode: 'Light Mode',
    language: 'Language',
    hindi: 'हिन्दी',
    english: 'English',
    profileOverview: 'Profile Overview',
    themeAndLanguage: 'Theme & Language',
    securityAndPassword: 'Security & Password',
    currentPassword: 'Current Password',
    newPassword: 'New Password',
    confirmNewPassword: 'Confirm New Password',
    updatePassword: 'Update Password',
    minSixChars: 'At least 6 characters',
    rootPrivileges: '100% Protected (Root Privileges)',
    superAdminOwner: 'Super Administrator (Owner)',
    jwtVerifiedSession: 'JWT Verified • Multi-Vendor Admin',
    masterPermissions: 'Master Permissions Summary',
    perm1: '• Universal User & Merchant Approval Authority',
    perm2: '• Live Order Dispatch & Fleet GPS Tracking Access',
    perm3: '• Financial Payouts & Commission Configuration',
    perm4: '• Screen Media Studio & Dynamic Theme Controller',
    themeModeToggleHint: 'Switch between light and dark display mode',
    accentColorHint: 'Select your primary accent color for buttons and highlights',
    currentLanguageHint: 'Current Language',
    passwordSuccessMsg: 'Password successfully updated!',
    errCurrentPass: 'Please enter your current password.',
    errNewPassLen: 'New password must be at least 6 characters.',
    errPassMismatch: 'New password and confirmation do not match.',

    // Approval / Rejection Modal
    updating: 'Updating...',
    confirmApproval: 'Confirm Approval',
    confirmRejection: 'Confirm Rejection',
    rejectionReasonLabel: 'Rejection Reason (will be shown to applicant):',
    rejectionReasonPlaceholder: 'e.g. Incomplete documents or store address verification failed...',
    targetApplicant: 'Target Applicant',

    // Dashboard Metric Cards
    registeredCustomers: 'Registered Customers',
    storeSuppliers: 'Store Suppliers',
    deliveryPartnersCard: 'Delivery Partners',
    ordersAndGmv: 'Orders & GMV',

    // Order Operations Matrix
    orderLifecycleMatrix: 'Real-Time Order Lifecycle Operations Matrix',
    authoritativeMatrix: 'Authoritative status counts from MongoDB booking records',
    activeInPipeline: 'Active in Pipeline',
    placedSearching: '1. Placed / Searching',
    awaitingStoreRider: 'Awaiting store/rider',
    storeAccepted: '2. Store Accepted',
    confirmedByStore: 'Confirmed by store',
    preparingReady: '3. Preparing / Ready',
    readyForPickup: 'Packed & ready for pickup',
    outForDelivery: '4. Out for Delivery',
    riderOnWay: 'Rider on the way',
    delivered: '5. Delivered',
    deliveredSuccessfully: 'Delivered successfully',
    cancelled: '6. Cancelled',

    // Financial Cards
    platformRevenue: 'Platform Revenue',
    platformRevenueSub: 'Platform fees collected',
    pendingWithdrawals: 'Pending Withdrawals',
    pendingWithdrawalsSub: 'Awaiting payout authorization',
    totalSettledPayouts: 'Total Settled Payouts',
    settledPayoutsSub: 'Transferred to suppliers/riders',
    supportAndEmergencies: 'Support & Emergencies',
    activeTickets: 'Active Tickets',
    emergencyPriority: 'Emergency Priority',

    // Charts & Queue
    userGrowthTrend: 'User Growth Trend',
    daysRegistrationTrend: 'New registrations over the past 7 days',
    liveTelemetry: 'Live Telemetry',
    partnerApprovals: 'Partner & User Approvals',
    pendingApprovalsSubtitle: 'Pending Store, Rider & KYC Approvals',
    queue: 'Queue',
    allCaughtUp: 'All caught up!',
    noPendingApprovals: 'No pending face verification requests right now.',
    storePartner: 'Store Partner',
    delivery: 'Delivery',
    customer: 'Customer',
    approveVerification: 'Approve Face Verification',
    rejectVerification: 'Reject Face Verification',

    // Days of Week
    dayMon: 'Mon',
    dayTue: 'Tue',
    dayWed: 'Wed',
    dayThu: 'Thu',
    dayFri: 'Fri',
    daySat: 'Sat',
    daySun: 'Sun',

    // Active Splash Artwork Card
    activeSplashArtwork: 'Active Splash Screen Artwork',
    liveInApp: 'LIVE IN MOBILE APPS',
    manageSplash: 'Manage Splash Screen',
    viewProfile: 'Admin Profile',
  },
  hi: {
    // Brand & Master
    appName: 'राइडहब एडमिन',
    masterController: 'मास्टर कंट्रोलर',
    serverOnline: 'सर्वर ऑनलाइन',
    authenticated: 'सत्यापित प्रशासक',
    superAdmin: 'सुपर एडमिनिस्ट्रेटर',
    signOut: 'लॉगआउट करें',
    quickSearch: 'खोजें...',

    // Nav Groups
    navOverview: 'ओवरव्यू एवं लाइव',
    navDirectory: 'ऑनलाइन / ऑफलाइन डायरेक्टरी',
    navOperations: 'संचालन एवं नियंत्रण',

    // Nav Items
    overviewDashboard: 'डैशबोर्ड ओवरव्यू',
    screenMediaStudio: 'स्क्रीन मीडिया स्टूडियो',
    liveGpsTracking: 'लाइव जीपीएस ट्रैकिंग',
    serviceCategories: 'सेवा श्रेणियां एवं उप-श्रेणियां',
    splashScreenMaster: 'स्प्लैश स्क्रीन मास्टर',
    approvalManagement: '🛡️ सत्यापन एवं अनुमोदन',
    completeStoreManagement: '🏪 संपूर्ण स्टोर प्रबंधन',
    deliveryPartners: '🏍️ डिलीवरी पार्टनर्स',
    suppliersDirectory: '🏪 सप्लायर्स डायरेक्टरी',
    customersDirectory: '👤 ग्राहक डायरेक्टरी',
    supplierPhoneSearch: '🔍 सप्लायर फोन नंबर खोज',
    orderHistory: '📦 भूमिका अनुसार आर्डर इतिहास',
    gpsTrackingMap: '🗺️ लाइव जीपीएस ट्रैकिंग मैप',
    withdrawalsPayouts: '💳 निकासी एवं पेआउट्स',
    supportDesk: '🎧 सपोर्ट एवं शिकायत केंद्र',
    platformFinancials: 'प्लेटफ़ॉर्म वित्तीय स्थिति',
    bannersMediaStudio: 'ऐप बैनर्स एवं मीडिया',
    pushBroadcasts: 'पुश नोटिफिकेशन ब्रॉडकास्ट',
    systemSettings: '⚙️ सिस्टम सेटिंग्स',

    // Headers & Subtitles
    realtimeMonitoring: 'रीयल-टाइम प्लेटफ़ॉर्म प्रबंधन एवं लाइव निगरानी',
    dashboardTitle: 'मास्टर ओवरव्यू एवं एनालिटिक्स',

    // Hero Banner
    heroBannerTag: 'राइडहब मुख्य संचालन हब',
    heroBannerTitle: 'राइडहब प्लेटफ़ॉर्म संचालन एवं एनालिटिक्स',
    heroBannerDesc: 'रीयल-टाइम मल्टी-रोल टेलीमेट्री: ग्राहकों, स्टोर सप्लायर्स, डिलीवरी राइडर्स, लाइव आर्डर चक्र और वित्तीय भुगतानों की संपूर्ण निगरानी।',

    // Common Actions
    save: 'सुरक्षित करें',
    saveAndPublish: 'सुरक्षित करें और लाइव पब्लिश करें',
    cancel: 'रद्द करें',
    approve: 'स्वीकृत करें',
    reject: 'अस्वीकृत करें',
    refresh: 'रिफ्रेश करें',
    delete: 'हटाएं',
    edit: 'संशोधित करें',
    view: 'देखें',
    search: 'खोजें',
    filter: 'फ़िल्टर',
    exportCsv: 'CSV निर्यात करें',
    active: 'सक्रिय',
    inactive: 'निष्क्रिय',
    pending: 'प्रतीक्षारत',
    approved: 'स्वीकृत',
    rejected: 'अस्वीकृत',
    loading: 'लोड हो रहा है...',
    online: 'ऑनलाइन',
    offline: 'ऑफलाइन',
    duration: 'अवधि',
    background: 'पृष्ठभूमि',
    seconds: 'सेकंड',
    requests: 'अनुरोध',
    store: 'स्टोर',
    rider: 'राइडर',
    gmv: 'सकल बिक्री',
    signups: 'पंजीकरण',
    rhSplash: 'राइडहब',
    defaultSplash: 'डिफ़ॉल्ट ब्रांड स्प्लैश (राइडहब ब्लू #01299A)',

    // Profile Modal
    adminProfile: 'एडमिन मास्टर प्रोफ़ाइल',
    profileSubtitle: 'सुपर एडमिन पहचान, सत्र सुरक्षा एवं प्राथमिकताएं',
    adminEmail: 'एडमिन ईमेल',
    adminRole: 'निर्धारित भूमिका',
    activeSession: 'सक्रिय सत्र',
    securityStatus: 'सुरक्षा एवं टू-फ़ैक्टर',
    closeModal: 'विंडो बंद करें',
    colorTheme: 'थीम कलर मोड',
    darkMode: 'डार्क मोड',
    lightMode: 'लाइट मोड',
    language: 'भाषा',
    hindi: 'हिन्दी',
    english: 'English',
    profileOverview: 'प्रोफ़ाइल विवरण',
    themeAndLanguage: 'थीम एवं भाषा',
    securityAndPassword: 'सुरक्षा एवं पासवर्ड',
    currentPassword: 'वर्तमान पासवर्ड',
    newPassword: 'नया पासवर्ड',
    confirmNewPassword: 'नए पासवर्ड की पुष्टि करें',
    updatePassword: 'पासवर्ड अपडेट करें',
    minSixChars: 'न्यूनतम ६ अक्षर',
    rootPrivileges: 'पूर्णतः सुरक्षित (रूट अधिकार)',
    superAdminOwner: 'सुपर एडमिनिस्ट्रेटर (स्वामी)',
    jwtVerifiedSession: 'JWT सत्यापित • मल्टी-वेंडर एडमिन',
    masterPermissions: 'मास्टर अनुमतियों का विवरण',
    perm1: '• सार्वभौमिक उपयोगकर्ता एवं मर्चेंट अनुमोदन अधिकार',
    perm2: '• लाइव आर्डर प्रेषण एवं वाहन जीपीएस ट्रैकिंग पहुंच',
    perm3: '• वित्तीय पेआउट एवं कमीशन विन्यास',
    perm4: '• स्क्रीन मीडिया स्टूडियो एवं डायनामिक थीम नियंत्रक',
    themeModeToggleHint: 'डार्क और लाइट थीम के बीच स्विच करें',
    accentColorHint: 'एडमिन पैनल के लिए अपना पसंदीदा कलर टोन चुनें',
    currentLanguageHint: 'वर्तमान भाषा',
    passwordSuccessMsg: 'पासवर्ड सफलतापूर्वक बदल दिया गया!',
    errCurrentPass: 'कृपया वर्तमान पासवर्ड दर्ज करें।',
    errNewPassLen: 'नया पासवर्ड कम से कम ६ अक्षरों का होना चाहिए।',
    errPassMismatch: 'नया पासवर्ड और पुष्टि पासवर्ड मेल नहीं खाते।',

    // Approval / Rejection Modal
    updating: 'अपडेट हो रहा है...',
    confirmApproval: 'अनुमोदन की पुष्टि करें',
    confirmRejection: 'अस्वीकरण की पुष्टि करें',
    rejectionReasonLabel: 'अस्वीकरण का कारण (आवेदक को दिखाई देगा):',
    rejectionReasonPlaceholder: 'उदा. दस्तावेज़ स्पष्ट नहीं हैं या दुकान का पता सत्यापित नहीं हो सका...',
    targetApplicant: 'लक्षित आवेदक',

    // Dashboard Metric Cards
    registeredCustomers: 'पंजीकृत ग्राहक',
    storeSuppliers: 'स्टोर सप्लायर्स',
    deliveryPartnersCard: 'डिलीवरी पार्टनर्स',
    ordersAndGmv: 'कुल ऑर्डर्स एवं बिक्री',

    // Order Operations Matrix
    orderLifecycleMatrix: 'रीयल-टाइम आर्डर चक्र संचालन मैट्रिक्स',
    authoritativeMatrix: 'डेटाबेस रिकॉर्ड्स से प्रमाणित स्थिति',
    activeInPipeline: 'पाइपलाइन में सक्रिय',
    placedSearching: '१. आर्डर दर्ज / राइडर खोज',
    awaitingStoreRider: 'स्टोर अथवा राइडर की प्रतीक्षा',
    storeAccepted: '२. स्टोर द्वारा स्वीकृत',
    confirmedByStore: 'स्टोर द्वारा आर्डर स्वीकृत',
    preparingReady: '३. पैकिंग एवं तैयारी',
    readyForPickup: 'पैक एवं पिकअप हेतु तैयार',
    outForDelivery: '४. डिलीवरी हेतु प्रस्थान',
    riderOnWay: 'राइडर ग्राहक की ओर रवाना',
    delivered: '५. सुपुर्द एवं पूर्ण',
    deliveredSuccessfully: 'सफलतापूर्वक सुपुर्द',
    cancelled: '६. निरस्त ऑर्डर्स',

    // Financial Cards
    platformRevenue: 'प्लेटफ़ॉर्म राजस्व',
    platformRevenueSub: 'एकत्रित किया गया प्लेटफ़ॉर्म शुल्क',
    pendingWithdrawals: 'लंबित निकासी अनुरोध',
    pendingWithdrawalsSub: 'भुगतान स्वीकृति की प्रतीक्षा में',
    totalSettledPayouts: 'कुल निस्तारित पेआउट्स',
    settledPayoutsSub: 'सप्लायर्स एवं राइडर्स को अंतरित',
    supportAndEmergencies: 'सपोर्ट एवं आपातकालीन',
    activeTickets: 'सक्रिय टिकट',
    emergencyPriority: 'आपातकालीन प्राथमिकता',

    // Charts & Queue
    userGrowthTrend: 'उपयोगकर्ता वृद्धि रुझान',
    daysRegistrationTrend: 'विगत ७ दिनों के नए पंजीकरण',
    liveTelemetry: 'लाइव टेलीमेट्री',
    partnerApprovals: 'पार्टनर एवं उपयोगकर्ता अनुमोदन',
    pendingApprovalsSubtitle: 'प्रतीक्षारत स्टोर, राइडर एवं केवाईसी अनुमोदन',
    queue: 'कतार',
    allCaughtUp: 'सब पूर्ण है!',
    noPendingApprovals: 'इस समय कोई लंबित सत्यापन अनुरोध नहीं है।',
    storePartner: 'स्टोर पार्टनर',
    delivery: 'डिलीवरी राइडर',
    customer: 'ग्राहक',
    approveVerification: 'स्वीकृत करें',
    rejectVerification: 'अस्वीकृत करें',

    // Days of Week
    dayMon: 'सोम',
    dayTue: 'मंगल',
    dayWed: 'बुध',
    dayThu: 'गुरु',
    dayFri: 'शुक्र',
    daySat: 'शनि',
    daySun: 'रवि',

    // Active Splash Artwork Card
    activeSplashArtwork: 'सक्रिय स्प्लैश स्क्रीन इमेज',
    liveInApp: 'मोबाइल ऐप में सक्रिय',
    manageSplash: 'स्प्लैश स्क्रीन प्रबंधित करें',
    viewProfile: 'एडमिन प्रोफ़ाइल',
  }
};

export const t = (key) => {
  const lang = currentLang();
  return (translations[lang] && translations[lang][key]) || (translations.en && translations.en[key]) || key;
};
