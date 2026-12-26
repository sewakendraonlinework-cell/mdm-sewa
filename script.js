const loginSection = document.getElementById('loginSection');
const loginForm = document.getElementById('loginForm');
const loginStatus = document.getElementById('loginStatus');
const appShell = document.getElementById('appShell');
const logoutButton = document.getElementById('logoutButton');
const headerSignInButton = document.getElementById('headerSignInButton');
const welcomeDialog = document.getElementById('welcomeDialog');
const welcomeTitle = document.getElementById('welcomeTitle');
const welcomeRole = document.getElementById('welcomeRole');
const logoutDialog = document.getElementById('logoutDialog');
const loginRole = document.getElementById('loginRole');
const firstLoginPasswordDialog = document.getElementById('firstLoginPasswordDialog');
const firstLoginPasswordForm = document.getElementById('firstLoginPasswordForm');
let signedInSchoolUser = null;
let cachedSchoolRegistration = null;
let cachedMonthlyDetails = null;
let cachedMonthlyUnlockRequest = null;
let currentRole = 'incharge';
try {
  const savedRole = sessionStorage.getItem('schoolMealRole');
  currentRole = savedRole === 'head' || savedRole === 'incharge' ? savedRole : 'incharge';
} catch (error) {
  currentRole = 'incharge';
}

function schoolNameFromRecord(...records) {
  const nameKeys = new Set([
    'schoolname', 'nameofschool', 'school', 'schooltitle', 'institutionname',
    'nameofinstitution', 'institutiontitle'
  ]);
  const visited = new Set();
  for (const root of records) {
    if (!root || typeof root !== 'object') continue;
    const pending = [root];
    while (pending.length) {
      const record = pending.shift();
      if (!record || typeof record !== 'object' || visited.has(record)) continue;
      visited.add(record);
      const entries = Object.entries(record);
      const schoolName = entries.find(([key, value]) => {
        const normalizedKey = key.replace(/[^a-z0-9]/gi, '').toLowerCase();
        const looksLikeSchoolName = nameKeys.has(normalizedKey)
          || /^(school|institution).*(name|title)$/.test(normalizedKey)
          || /^name(of)?(school|institution)$/.test(normalizedKey);
        return looksLikeSchoolName && typeof value === 'string' && value.trim();
      });
      if (schoolName) return schoolName[1].trim();
      entries.forEach(([, value]) => {
        if (value && typeof value === 'object') pending.push(value);
        else if (typeof value === 'string' && (value.trim().startsWith('{') || value.trim().startsWith('['))) {
          try {
            const parsed = JSON.parse(value);
            if (parsed && typeof parsed === 'object') pending.push(parsed);
          } catch (error) { /* Ignore ordinary text values. */ }
        }
      });
    }
  }
  return '';
}

function currentSchoolDisplayName() {
  return schoolNameFromRecord(cachedSchoolRegistration, cachedMonthlyDetails, signedInSchoolUser)
    || 'School name will appear after school portal sync';
}

function schoolRegistrationTimestamp(registration) {
  if (!registration || typeof registration !== 'object') return '';
  const timestampKeys = new Set(['submittedat', 'submitteddate', 'submittedon', 'registrationdate', 'registrationtimestamp', 'registeredat', 'createdat', 'createdon', 'timestamp', 'enteredat']);
  const timestamp = Object.entries(registration).find(([key, value]) =>
    timestampKeys.has(key.replace(/[^a-z0-9]/gi, '').toLowerCase()) && value
  )?.[1];
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? String(timestamp) : date.toLocaleString();
}

function updateHeaderRegistrationIdentity(registration) {
  cachedSchoolRegistration = registration && typeof registration === 'object' ? registration : null;
  updateHeaderStaffIdentity();
}

function updateHeaderStaffIdentity() {
  const schoolName = currentSchoolDisplayName();
  const identityName = document.getElementById('headerSchoolName');
  if (identityName) identityName.textContent = schoolName;
  const registrationTime = document.getElementById('headerRegistrationTime');
  if (registrationTime) {
    const timestamp = schoolRegistrationTimestamp(cachedSchoolRegistration) || schoolRegistrationTimestamp(signedInSchoolUser);
    registrationTime.textContent = timestamp ? `Registered: ${timestamp}` : '';
    registrationTime.hidden = !timestamp;
  }
  const dashboardName = document.getElementById('dashboardSchoolName');
  if (dashboardName) dashboardName.textContent = schoolName;
  const sidebarSchoolName = document.getElementById('sidebarSchoolName');
  if (sidebarSchoolName) sidebarSchoolName.textContent = schoolName;
  const pageTitle = document.querySelector('title');
     if (pageTitle) pageTitle.textContent = `Private MDM Management Portal | ${schoolName}`;

  const isIncharge = currentRole === 'incharge';
  const candidateName = document.getElementById('sidebarLoginName');
  const candidateRole = document.getElementById('sidebarLoginRole');
  if (candidateName) {
    const headName = signedInSchoolUser?.name || signedInSchoolUser?.displayName || signedInSchoolUser?.contactName;
    candidateName.textContent = isIncharge
      ? document.getElementById('inchargeName')?.textContent.trim() || headName || 'Not provided'
      : headName || 'School Head';
  }
  if (candidateRole) candidateRole.textContent = isIncharge ? 'Mid-Day-Meal Incharge' : 'School Head';
}

function renderOpeningManagerForm() {
  const selectedId = document.getElementById('openingManagerSelect')?.value;
  document.querySelectorAll('.opening-manager-form').forEach(form => {
    form.hidden = currentRole !== 'head' || form.id !== selectedId;
  });
}

function setLoginState(isLoggedIn) {
  document.body.classList.toggle('login-locked', !isLoggedIn);
  if (!isLoggedIn) {
    document.body.classList.remove('mobile-preview');
    const mobileToggle = document.getElementById('mobileViewToggle');
    if (mobileToggle) {
      mobileToggle.setAttribute('aria-pressed', 'false');
      mobileToggle.textContent = 'Mobile view';
    }
  }
  const sidebarIdentity = document.getElementById('sidebarLoginIdentity');
  if (sidebarIdentity) sidebarIdentity.hidden = !isLoggedIn;
  updateHeaderStaffIdentity();
  document.body.dataset.role = currentRole;
  window.schoolMealModuleControls?.applyToSchoolMenu();
  if (loginSection) loginSection.hidden = isLoggedIn;
  if (appShell) appShell.hidden = !isLoggedIn;
  if (logoutButton) logoutButton.hidden = !isLoggedIn;
  if (headerSignInButton) headerSignInButton.hidden = isLoggedIn;
  const profileButton = document.getElementById('updateProfileButton');
  const passwordButton = document.getElementById('changePasswordButton');
  if (profileButton) profileButton.hidden = !isLoggedIn;
  if (passwordButton) passwordButton.hidden = !isLoggedIn;
  const mobileViewButton = document.getElementById('mobileViewToggle');
  if (mobileViewButton) mobileViewButton.hidden = !isLoggedIn;
  document.querySelectorAll('[data-role]').forEach(item => {
    const allowedRoles = item.dataset.role.split(',');
    if (item.classList.contains('opening-manager-form')) return;
    item.hidden = !allowedRoles.includes(currentRole);
  });
  renderOpeningManagerForm();
}

headerSignInButton?.addEventListener('click', () => {
  document.getElementById('loginRole')?.focus();
  loginSection?.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

let loginActive = false;
let serverSessionToken = '';
let pendingLoginPassword = '';
try {
  serverSessionToken = sessionStorage.getItem('schoolMealServerToken') || '';
} catch (error) {
  serverSessionToken = '';
}
setLoginState(false);

const googleSheetsWaitDialog = document.getElementById('googleSheetsWaitDialog');
let activeGoogleSheetsRequests = 0;
function beginGoogleSheetsWait(action) {
  activeGoogleSheetsRequests += 1;
  const message = document.getElementById('googleSheetsWaitMessage');
  if (message) {
    message.textContent = action === 'listRecords'
      ? 'Fetching the latest school data. Please keep this window open.'
      : 'Your data is being processed. Please keep this window open.';
  }
  if (activeGoogleSheetsRequests === 1 && googleSheetsWaitDialog && !googleSheetsWaitDialog.open) {
    googleSheetsWaitDialog.showModal();
  }
}
function endGoogleSheetsWait() {
  activeGoogleSheetsRequests = Math.max(0, activeGoogleSheetsRequests - 1);
  if (activeGoogleSheetsRequests === 0 && googleSheetsWaitDialog?.open) googleSheetsWaitDialog.close();
}
googleSheetsWaitDialog?.addEventListener('cancel', event => event.preventDefault());

const SCHOOL_MODULE_REQUEST_MAP = {
  dailymeal: 'dailyMealEntry',
  stock: 'stockRegister',
  funds: 'fundRegister',
  bananafund: 'bananaFund',
  students: 'studentDetails',
  mealmenu: 'mealMenu',
  monthlydetails: 'monthlyDetails'
};
const SCHOOL_MODULE_MENU_SELECTORS = {
  dailyMealEntry: 'a[href="#daily-report"]',
  attendanceReports: 'a[href="#submittedReport"]',
  stockRegister: 'a[href="#stockSection"]',
  fundRegister: 'a[href="#fundSection"]',
  monthlyReports: '#downloadMonthReport, #sidebarReportsButton',
  monthlyClosing: 'a[href="#monthlyClosingSection"]',
  monthlyDetails: '#monthlyReportSection',
  studentDetails: 'a[href="#studentDetailsSection"]',
  mealMenu: 'a[href="#weekly-menu"]',
  vendorDetails: 'a[href="#vendorSection"]',
  sanctionLetter: 'a[href="#prepaidSanctionLetterSection"]',
  inchargeDetails: 'a[href="#inchargeDetailsSection"]'
};
const SCHOOL_MODULE_CONTROL_ALIASES = {
  dailymealentry: 'dailyMealEntry', dailymeal: 'dailyMealEntry',
  attendancereports: 'attendanceReports', attendance: 'attendanceReports',
  stockregister: 'stockRegister', stock: 'stockRegister',
  fundregister: 'fundRegister', funds: 'fundRegister', bananafund: 'bananaFund',
  monthlyreports: 'monthlyReports', monthlyclosing: 'monthlyClosing',
  monthlydetails: 'monthlyDetails', studentdetails: 'studentDetails', students: 'studentDetails',
  mealmenu: 'mealMenu', vendordetails: 'vendorDetails', vendors: 'vendorDetails',
  sanctionletter: 'sanctionLetter', 'prepaid sanction': 'sanctionLetter',
  inchargedetails: 'inchargeDetails'
};

const SCHOOL_MODULE_CONTROL_CACHE_KEY = 'schoolMealModuleControlStates';
let savedSchoolModuleStates = {};
try {
  const cachedStates = JSON.parse(localStorage.getItem(SCHOOL_MODULE_CONTROL_CACHE_KEY) || '{}');
  if (cachedStates && typeof cachedStates === 'object' && !Array.isArray(cachedStates)) {
    savedSchoolModuleStates = cachedStates;
  }
} catch (error) {
  savedSchoolModuleStates = {};
}

window.schoolMealModuleControls = {
  states: Object.assign(Object.create(null), savedSchoolModuleStates),
  isDisabled(key) { return this.states[key] === false; },
  saveStates() {
    try { localStorage.setItem(SCHOOL_MODULE_CONTROL_CACHE_KEY, JSON.stringify(this.states)); } catch (error) { /* Keep module controls available for this page session. */ }
  },
  setControls(controls) {
    const entries = Array.isArray(controls)
      ? controls.map(item => [
          item.moduleKey || item.key || item.module ||
          item.SettingKey || item.settingKey || '',
          item.enabled ?? item.isEnabled ??
          item.SettingValue ?? item.settingValue ?? item.value
        ])
      : Object.entries(controls || {});

    entries.forEach(([rawKey, rawValue]) => {
      const normalized = String(rawKey)
        .replace(/^MODULE_/i, '')
        .replace(/[^a-z0-9]/gi, '')
        .toLowerCase();

      const key = SCHOOL_MODULE_CONTROL_ALIASES[normalized]
        || Object.keys(SCHOOL_MODULE_MENU_SELECTORS)
          .find(name => name.toLowerCase() === normalized);

      if (!key) return;

      const value = rawValue && typeof rawValue === 'object'
        ? rawValue.enabled ?? rawValue.isEnabled ??
          rawValue.SettingValue ?? rawValue.settingValue ??
          rawValue.value
        : rawValue;

      if (value === undefined || value === null) return;

      const enabled = value === true ||
        ['true', '1', 'yes', 'enabled', 'on']
          .includes(String(value).trim().toLowerCase());

      this.states[key] = enabled;
    });

    this.saveStates();
    this.applyToSchoolMenu();
  },
  setControl(key, enabled) {
    if (!Object.hasOwn(SCHOOL_MODULE_MENU_SELECTORS, key) && key !== 'bananaFund') return;
    this.states[key] = Boolean(enabled);
    this.saveStates();
    this.applyToSchoolMenu();
  },
  applyToSchoolMenu() {
    Object.entries(SCHOOL_MODULE_MENU_SELECTORS).forEach(([key, selector]) => {
      document.querySelectorAll(`.sidebar-nav ${selector}`).forEach(item => {
        const allowedRoles = item.dataset.role?.split(',') || [];
        const hiddenByRole = allowedRoles.length > 0 && !allowedRoles.includes(document.body.dataset.role || 'incharge');
        item.hidden = hiddenByRole || this.isDisabled(key);
      });
    });
  },
  requestModuleKey(payload) {
    const normalizedModule = String(payload?.module || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
    const action = String(payload?.action || '').toLowerCase();

    if (normalizedModule === 'attendance') {
      return action === 'deleterecord' ? 'attendanceReports' : 'dailyMealEntry';
    }
    if (SCHOOL_MODULE_REQUEST_MAP[normalizedModule]) return SCHOOL_MODULE_REQUEST_MAP[normalizedModule];
    if (action.startsWith('prepaidsanction')) return 'sanctionLetter';
    if (action.startsWith('vendor')) return 'vendorDetails';
    if (action.includes('attendancereport')) return 'attendanceReports';
    if (action.includes('attendance') || action.includes('dailymeal')) return 'dailyMealEntry';
    return '';
  }
};

async function googleSheetsRequest(payload) {
  const silentRequest = payload?.silent === true;
  if (!silentRequest) beginGoogleSheetsWait(payload?.action);
  try {
    const requestPayload = { ...payload };
    delete requestPayload.silent;
    let activeSchoolToken = '';
    try { activeSchoolToken = sessionStorage.getItem('schoolMealServerToken') || ''; } catch (error) { /* Use the request as supplied if session storage is unavailable. */ }
    const actionName = String(payload?.action || '').toLowerCase();
    const isModuleMutation = ['saverecord', 'deleterecord', 'vendorsave', 'prepaidsanctionsave']
      .includes(actionName) || /^(submit|save|delete|update|change)/.test(actionName);
    if (activeSchoolToken && payload.token === activeSchoolToken && isModuleMutation) {
      const moduleKey = window.schoolMealModuleControls.requestModuleKey(payload);
      if (moduleKey && window.schoolMealModuleControls.isDisabled(moduleKey)) {
        throw new Error(`The ${moduleKey.replace(/([A-Z])/g, ' $1').toLowerCase()} module is currently disabled by the Department.`);
      }
    }
    const schoolScopedActions = ['listRecords', 'saveRecord', 'deleteRecord'];
    if (activeSchoolToken && payload.token === activeSchoolToken && schoolScopedActions.includes(payload.action)) {
      const schoolCode = schoolCodeFromUser(signedInSchoolUser) || currentSheetsCredentials().schoolCode;
      if (!schoolCode) throw new Error('The signed-in school account has no UDISE code. Contact the department to correct the account mapping.');
      const requestedCodes = [payload.schoolCode, payload.schoolId]
        .filter(value => value !== undefined && value !== null && String(value).trim())
        .map(value => String(value).trim());
      const conflictingCode = requestedCodes.find(code => code !== schoolCode);
      if (conflictingCode) {
        throw new Error(`This request targets UDISE ${conflictingCode}, but the signed-in account is linked to UDISE ${schoolCode}. Reload the school account records or contact the department to correct the mapping.`);
      }
      // Some backend routes use schoolCode and others use schoolId. Keep both aliases
      // aligned with the authenticated profile for every school-scoped operation.
      requestPayload.schoolCode = schoolCode;
      requestPayload.schoolId = schoolCode;
      if (payload.action === 'saveRecord') {
        const data = { ...(payload.data || {}) };
        const recordCodes = [data.SchoolCode, data.schoolCode, data.schoolId, data.UDISECode, data.udiseCode]
          .filter(value => value !== undefined && value !== null && String(value).trim())
          .map(value => String(value).trim());
        const conflictingRecordCode = recordCodes.find(code => code !== schoolCode);
        if (conflictingRecordCode) {
          throw new Error(`This record is linked to UDISE ${conflictingRecordCode}, but the signed-in account is linked to UDISE ${schoolCode}. Reload the records or contact the department to correct the mapping.`);
        }
        data.SchoolCode = schoolCode;
        data.schoolCode = schoolCode;
        data.schoolId = schoolCode;
        data.UDISECode = schoolCode;
        requestPayload.data = data;
      }
    }
    let response;
    try {
      response = await fetch(GOOGLE_SHEETS_WEB_APP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(requestPayload)
      });
    } catch (error) {
      if (error instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(error?.message || '')) {
        throw new Error('Could not connect to the school portal sign-in service. Check your internet connection and confirm the Apps Script web app is deployed and accessible to this browser (including cross-origin/CORS access).');
      }
      throw error;
    }
    if (!response.ok) throw new Error(`The school portal service returned HTTP ${response.status}. Check the Apps Script deployment.`);
    let result;
    try {
      result = await response.json();
    } catch (error) {
      throw new Error('The school portal service returned an unreadable response. Check the Apps Script web app deployment and its JSON response.');
    }
    if (!result || result.success !== true) throw new Error(result?.message || 'The school portal service rejected the request.');
    return result;
  } finally {
    if (!silentRequest) endGoogleSheetsWait();
  }
}

function roleFromBackend(role) {
  const value = String(role || '').trim().toLowerCase();
  if (value === 'head') return 'head';
  if (value === 'incharge') return 'incharge';
  return '';
}

function schoolCodeFromUser(user) {
  return String(user?.schoolCode || user?.schoolId || user?.SchoolCode || user?.udiseCode || user?.UDISECode || '').trim();
}

async function restoreServerSession() {
  if (!serverSessionToken) return;
  try {
    const result = await googleSheetsRequest({ action: 'getProfile', token: serverSessionToken });
    const user = result.profile || {};
    const role = roleFromBackend(user.role);
    if (!role) throw new Error('This account does not have a school staff role.');
    currentRole = role;
    const schoolCode = schoolCodeFromUser(user);
    signedInSchoolUser = { ...user, userId: user.userId, displayName: user.name, role: user.role, schoolCode };
    sessionStorage.setItem('schoolMealRole', role);
    sessionStorage.setItem('schoolMealCurrentUserId', user.userId || '');
    sessionStorage.setItem('schoolMealCurrentSchoolId', schoolCode);
    loginActive = true;
    setLoginState(true);
    try {
      await syncAllLocalOperationalData();
    } catch (error) {
      const status = document.getElementById('sheetsSyncStatus');
      if (status) status.textContent = `Signed in, but could not load school portal records: ${error.message || 'Please check the backend.'}`;
    }
  } catch (error) {
    serverSessionToken = '';
    try { sessionStorage.removeItem('schoolMealServerToken'); } catch (storageError) { /* Session remains locked. */ }
    loginActive = false;
    setLoginState(false);
  }
}
window.setTimeout(restoreServerSession, 0);

const mealSlides = [...document.querySelectorAll('.meal-slide')];
const mealDots = [...document.querySelectorAll('.carousel-dot')];
let activeMealSlide = 0;
let mealCarouselTimer;
function showMealSlide(index) {
  if (!mealSlides.length) return;
  activeMealSlide = (index + mealSlides.length) % mealSlides.length;
  mealSlides.forEach((slide, slideIndex) => {
    slide.hidden = slideIndex !== activeMealSlide;
    slide.classList.toggle('is-active', slideIndex === activeMealSlide);
  });
  mealDots.forEach((dot, dotIndex) => {
    dot.classList.toggle('is-active', dotIndex === activeMealSlide);
    if (dotIndex === activeMealSlide) dot.setAttribute('aria-current', 'true');
    else dot.removeAttribute('aria-current');
  });
}
function startMealCarousel() {
  if (mealSlides.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  window.clearInterval(mealCarouselTimer);
  mealCarouselTimer = window.setInterval(() => showMealSlide(activeMealSlide + 1), 5000);
}
function pauseMealCarousel() { window.clearInterval(mealCarouselTimer); }
document.getElementById('mealPrevious')?.addEventListener('click', () => {
  showMealSlide(activeMealSlide - 1);
  startMealCarousel();
});
document.getElementById('mealNext')?.addEventListener('click', () => {
  showMealSlide(activeMealSlide + 1);
  startMealCarousel();
});
mealDots.forEach((dot, index) => dot.addEventListener('click', () => {
  showMealSlide(index);
  startMealCarousel();
}));
const mealCarousel = document.getElementById('mealCarousel');
mealCarousel?.addEventListener('mouseenter', pauseMealCarousel);
mealCarousel?.addEventListener('mouseleave', startMealCarousel);
mealCarousel?.addEventListener('focusin', pauseMealCarousel);
mealCarousel?.addEventListener('focusout', event => {
  if (!mealCarousel.contains(event.relatedTarget)) startMealCarousel();
});
showMealSlide(0);
startMealCarousel();

let loginOtpStep = false;
const loginOtpInput = document.getElementById('loginOtp');
const loginOtpField = document.getElementById('loginOtpField');
const loginSubmitButton = document.getElementById('loginSubmitButton');
const cancelLoginOtpButton = document.getElementById('cancelLoginOtp');
const resendLoginOtpButton = document.getElementById('resendLoginOtp');
const otpNoticeDialog = document.getElementById('otpNoticeDialog');
let loginOtpCountdownTimer;
let loginOtpResendAt = 0;
const loginUsernameInput = document.getElementById('loginUsername');
const loginPasswordInput = document.getElementById('loginPassword');
const loginUsernameLabel = loginUsernameInput?.closest('label');
const loginPasswordLabel = loginPasswordInput?.closest('label');

function showOtpNotice(kind, title, message) {
  if (!otpNoticeDialog) return;
  otpNoticeDialog.classList.toggle('is-error', kind === 'error');
  document.getElementById('otpNoticeIcon').textContent = kind === 'error' ? '!' : '✉';
  document.getElementById('otpNoticeEyebrow').textContent = kind === 'error' ? 'ACCOUNT ACCESS NEEDS ATTENTION' : 'EMAIL VERIFICATION';
  document.getElementById('otpNoticeTitle').textContent = title;
  document.getElementById('otpNoticeMessage').textContent = message;
  if (!otpNoticeDialog.open) otpNoticeDialog.showModal();
}

function startLoginOtpResendCooldown() {
  window.clearInterval(loginOtpCountdownTimer);
  loginOtpResendAt = Date.now() + 120_000;
  if (!resendLoginOtpButton) return;
  resendLoginOtpButton.hidden = false;
  resendLoginOtpButton.disabled = true;
  const updateCountdown = () => {
    const remaining = Math.max(0, loginOtpResendAt - Date.now());
    if (remaining <= 0) {
      window.clearInterval(loginOtpCountdownTimer);
      resendLoginOtpButton.disabled = false;
      resendLoginOtpButton.textContent = 'Resend verification code';
      return;
    }
    const seconds = Math.ceil(remaining / 1000);
    resendLoginOtpButton.textContent = `Resend code in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  };
  updateCountdown();
  loginOtpCountdownTimer = window.setInterval(updateCountdown, 1000);
}

document.getElementById('closeOtpNotice')?.addEventListener('click', () => otpNoticeDialog?.close());
otpNoticeDialog?.addEventListener('click', event => {
  if (event.target === otpNoticeDialog) otpNoticeDialog.close();
});

resendLoginOtpButton?.addEventListener('click', async () => {
  if (!loginOtpStep || !pendingLoginPassword || Date.now() < loginOtpResendAt) return;
  resendLoginOtpButton.disabled = true;
  resendLoginOtpButton.textContent = 'Sending code…';
  try {
    const username = loginUsernameInput.value.trim();
    const result = await googleSheetsRequest({
      action: 'loginStart', username, userId: username, UserID: username,
      role: loginRole.value, password: pendingLoginPassword
    });
    const role = roleFromBackend(result.role);
    if (!role || role !== loginRole.value) throw new Error('The selected role does not match this account.');
    startLoginOtpResendCooldown();
    showOtpNotice('success', 'A new OTP was sent', `A new 6-digit verification code was sent to ${result.emailMasked || 'your registered email'}.`);
    if (loginStatus) loginStatus.textContent = `A new verification code was sent to ${result.emailMasked || 'your registered email'}.`;
    loginStatus?.classList.remove('login-error');
  } catch (error) {
    resendLoginOtpButton.disabled = false;
    resendLoginOtpButton.textContent = 'Try resending verification code';
    showOtpNotice('error', 'Could not resend the OTP', error.message || 'Please try again or contact the school help desk.');
  }
});

loginForm?.addEventListener('submit', async event => {
  event.preventDefault();
  event.stopImmediatePropagation();
  if (loginOtpStep && !/^[0-9]{6}$/.test(loginOtpInput.value.trim())) {
    const message = 'Enter exactly the 6-digit verification code sent to your registered email.';
    loginOtpInput.setCustomValidity(message);
    if (loginStatus) loginStatus.textContent = message;
    loginStatus?.classList.add('login-error');
    showOtpNotice('error', 'Check the OTP format', message);
    loginOtpInput.focus();
    return;
  }
  if (!loginForm.reportValidity()) return;
  if (!loginOtpStep) {
    const username = loginUsernameInput.value.trim();
    pendingLoginPassword = loginPasswordInput.value;
    const submitLabel = loginSubmitButton?.textContent || 'Sign in';
    if (loginSubmitButton) { loginSubmitButton.disabled = true; loginSubmitButton.textContent = 'Checking account…'; }
    try {
      const result = await googleSheetsRequest({
        action: 'loginStart', username, userId: username, UserID: username,
        role: loginRole.value, password: pendingLoginPassword
      });
      const role = roleFromBackend(result.role);
      if (!role || role !== loginRole.value) throw new Error('The selected role does not match this account. Choose the correct role and try again.');
      loginOtpStep = true;
      loginUsernameLabel.hidden = true;
      loginPasswordLabel.hidden = true;
      loginRole.disabled = true;
      loginOtpField.hidden = false;
      loginOtpInput.disabled = false;
      loginOtpInput.required = true;
      loginOtpInput.value = '';
      if (cancelLoginOtpButton) cancelLoginOtpButton.hidden = false;
      if (loginSubmitButton) loginSubmitButton.textContent = 'Verify OTP';
      const emailMessage = `A 6-digit verification code was sent to ${result.emailMasked || 'your registered email'}. Check your inbox and spam folder.`;
      if (loginStatus) loginStatus.textContent = emailMessage;
      loginStatus?.classList.remove('login-error');
      startLoginOtpResendCooldown();
      showOtpNotice('success', 'OTP sent successfully', emailMessage);
      loginOtpInput.focus();
      return;
    } catch (error) {
      pendingLoginPassword = '';
      const message = error.message || 'The user ID or password may be incorrect. Please check your details and try again.';
      if (loginStatus) loginStatus.textContent = message;
      loginStatus?.classList.add('login-error');
      showOtpNotice('error', 'Sign-in unsuccessful', message);
    } finally {
      if (loginSubmitButton) {
        loginSubmitButton.disabled = false;
        if (!loginOtpStep) loginSubmitButton.textContent = submitLabel;
      }
    }
    return;
  }

  if (!/^[0-9]{6}$/.test(loginOtpInput.value.trim())) {
    loginOtpInput.setCustomValidity('Enter the 6-digit OTP sent to your registered email.');
    loginOtpInput.reportValidity();
    return;
  }
  loginOtpInput.setCustomValidity('');
  if (loginSubmitButton) { loginSubmitButton.disabled = true; loginSubmitButton.textContent = 'Verifying…'; }
  try {
    const username = loginUsernameInput.value.trim();
    const result = await googleSheetsRequest({ action: 'verifyLoginOtp', username, otp: loginOtpInput.value.trim() });
    if (!result.token) throw new Error('The OTP was accepted, but the backend did not return a session token. Sign in again.');
    // Fetch the authoritative school association from the authenticated profile;
    // verifyLoginOtp may return a partial user object without the school code.
    const profileResult = await googleSheetsRequest({ action: 'getProfile', token: result.token });
    const user = profileResult.profile || result.user || {};
    const role = roleFromBackend(user.role);
    if (!role || role !== loginRole.value) throw new Error('The verified account role does not match the selected role.');
    const schoolCode = schoolCodeFromUser(user);
    if (!schoolCode) throw new Error('Your account profile has no school UDISE code. Contact the department to correct the school account mapping.');
    serverSessionToken = result.token;
    currentRole = role;
    signedInSchoolUser = { ...user, userId: user.userId || username, displayName: user.name, role: user.role, schoolCode };
    loginActive = true;
    try {
      sessionStorage.setItem('schoolMealServerToken', serverSessionToken);
      sessionStorage.setItem('schoolMealRole', currentRole);
      sessionStorage.setItem('schoolMealCurrentSchoolId', schoolCode);
      sessionStorage.setItem('schoolMealCurrentUserId', user.userId || username);
    } catch (storageError) {
      throw new Error('Could not save the server session in this browser tab. Enable session storage and sign in again.');
    }
    const name = user.name || username;
    const isIncharge = currentRole === 'incharge';
    const roleLabel = isIncharge ? 'Mid-Day-Meal Incharge' : 'School Head';
    const language = document.getElementById('languageSelect')?.value;
    if (welcomeTitle) welcomeTitle.textContent = language === 'pa' ? `ਜੀ ਆਇਆਂ ਨੂੰ, ${name}!` : `Welcome, ${name}!`;
    if (welcomeRole) welcomeRole.textContent = language === 'pa'
      ? (isIncharge ? 'ਮਿਡ-ਡੇ-ਮੀਲ ਇੰਚਾਰਜ' : 'ਸਕੂਲ ਮੁਖੀ')
      : (user.schoolCode ? `${roleLabel} · ${user.schoolCode}` : roleLabel);
    const welcomeEyebrow = document.getElementById('welcomeEyebrow');
    if (welcomeEyebrow) welcomeEyebrow.textContent = 'EMAIL OTP VERIFIED · SIGN IN SUCCESSFUL';
    const welcomeOtpMessage = document.getElementById('welcomeOtpMessage');
    if (welcomeOtpMessage) welcomeOtpMessage.textContent = 'Your email verification code was accepted successfully.';
    if (resendLoginOtpButton) resendLoginOtpButton.hidden = true;
    window.clearInterval(loginOtpCountdownTimer);
    if (loginStatus) loginStatus.textContent = 'Email OTP verified. Signed in securely for this browser tab.';
    loginStatus?.classList.remove('login-error');
    setLoginState(true);
    try {
      await syncAllLocalOperationalData();
    } catch (error) {
      const status = document.getElementById('sheetsSyncStatus');
      if (status) status.textContent = `Signed in, but could not load school portal records: ${error.message || 'Please check the backend.'}`;
    }
    pageSections?.forEach(section => { section.hidden = section.id !== 'dashboardOverview'; });
    if (submittedReport) submittedReport.hidden = true;
    if (dailyReportHeading) dailyReportHeading.hidden = false;
    history.replaceState(null, '', '#home');
    if (result.mustChangePassword) {
      if (appShell) appShell.hidden = true;
      document.getElementById('firstLoginPasswordStatus').textContent = '';
      firstLoginPasswordForm?.reset();
      firstLoginPasswordDialog?.showModal();
      return;
    }
    pendingLoginPassword = '';
    welcomeDialog?.showModal?.();
  } catch (error) {
    const message = error.message || 'OTP verification failed. Please check the code and try again.';
    if (loginOtpStep) {
      if (loginStatus) loginStatus.textContent = message;
      loginStatus?.classList.add('login-error');
      showOtpNotice('error', 'OTP not verified', message);
    } else {
      pendingLoginPassword = '';
      if (loginStatus) loginStatus.textContent = message;
      loginStatus?.classList.add('login-error');
    }
  } finally {
    if (loginSubmitButton) { loginSubmitButton.disabled = false; loginSubmitButton.textContent = loginOtpStep ? 'Verify OTP' : 'Sign in'; }
  }
}, true);

cancelLoginOtpButton?.addEventListener('click', () => {
  loginOtpStep = false;
  pendingLoginPassword = '';
  window.clearInterval(loginOtpCountdownTimer);
  loginOtpResendAt = 0;
  if (resendLoginOtpButton) {
    resendLoginOtpButton.hidden = true;
    resendLoginOtpButton.disabled = true;
    resendLoginOtpButton.textContent = 'Resend code in 2:00';
  }
  if (otpNoticeDialog?.open) otpNoticeDialog.close();
  loginOtpInput.value = '';
  loginOtpInput.required = false;
  loginOtpInput.disabled = true;
  loginOtpField.hidden = true;
  loginUsernameLabel.hidden = false;
  loginPasswordLabel.hidden = false;
  loginRole.disabled = false;
  cancelLoginOtpButton.hidden = true;
  if (loginSubmitButton) loginSubmitButton.textContent = 'Sign in';
  if (loginStatus) loginStatus.textContent = '';
  loginPasswordInput.value = '';
  loginUsernameInput.focus();
});
loginOtpInput?.addEventListener('input', () => loginOtpInput.setCustomValidity(''));

loginForm?.addEventListener('submit', event => {
  event.preventDefault();
  if (!loginForm.reportValidity()) return;
  const username = document.getElementById('loginUsername')?.value.trim();
  const password = document.getElementById('loginPassword')?.value;
  const selectedRole = loginRole?.value;
  let expectedPassword = 'Major@123';
  try { expectedPassword = localStorage.getItem('schoolMealLoginPassword') || expectedPassword; } catch (error) { /* Use the default for this page session. */ }
  let activeSchoolUsers = [];
  try {
    const savedUsers = JSON.parse(localStorage.getItem('schoolMealActiveUsers') || '[]');
    if (Array.isArray(savedUsers)) activeSchoolUsers = savedUsers;
  } catch (error) {
    activeSchoolUsers = [];
  }
  const normalizeRole = role => {
    const normalized = String(role || '').trim().toLowerCase();
    if (normalized === 'school head' || normalized === 'institute head') return 'head';
    if (normalized === 'mid-day-meal incharge' || normalized === 'mid day meal incharge') return 'incharge';
    return normalized;
  };
  const normalizedUsername = String(username || '').trim().toLowerCase();
  const activeSchoolUser = activeSchoolUsers.find(user =>
    String(user.userId || '').trim().toLowerCase() === normalizedUsername
      && user.password === password
      && normalizeRole(user.role) === selectedRole
  );
  const legacyCredentialsValid = username === '120205901' && password === expectedPassword;
  const credentialsValid = (selectedRole === 'head' || selectedRole === 'incharge')
    && (legacyCredentialsValid || Boolean(activeSchoolUser));
  if (!credentialsValid) {
    if (loginStatus) {
      loginStatus.textContent = 'Incorrect ID or password. Please try again.';
      loginStatus.classList.add('login-error');
    }
    return;
  }
  if (loginStatus) {
    loginStatus.textContent = '';
    loginStatus.classList.remove('login-error');
  }
  currentRole = selectedRole;
  signedInSchoolUser = activeSchoolUser || null;
  const isIncharge = currentRole === 'incharge';
     const name = activeSchoolUser?.displayName || activeSchoolUser?.contactName || (isIncharge ? (inchargeDetails?.name || 'Mid-Day-Meal Incharge') : 'School Head');
  const roleName = isIncharge ? 'Mid-Day-Meal Incharge' : 'School Head';
  const role = activeSchoolUser?.schoolName ? `${roleName} · ${activeSchoolUser.schoolName}` : roleName;
  const language = document.getElementById('languageSelect')?.value;
  if (welcomeTitle) welcomeTitle.textContent = language === 'pa' ? `ਜੀ ਆਇਆਂ ਨੂੰ, ${name}!` : `Welcome, ${name}!`;
  if (welcomeRole) welcomeRole.textContent = language === 'pa'
    ? (isIncharge ? 'ਮਿਡ-ਡੇ-ਮੀਲ ਇੰਚਾਰਜ' : 'ਸਕੂਲ ਮੁਖੀ')
    : role;
  loginActive = true;
  try {
    sessionStorage.setItem('schoolMealLoginV2', 'true');
    sessionStorage.setItem('schoolMealRole', currentRole);
    sessionStorage.setItem('schoolMealCurrentSchoolId', activeSchoolUser?.schoolId || activeSchoolUser?.udiseCode || '');
    if (activeSchoolUser) sessionStorage.setItem('schoolMealCurrentUserId', activeSchoolUser.userId);
    else sessionStorage.removeItem('schoolMealCurrentUserId');
  } catch (error) {
    // Keep the current page session usable if storage is unavailable.
  }
  if (loginStatus) loginStatus.textContent = 'Signed in for this browser tab.';
  setLoginState(true);
  pageSections?.forEach(section => { section.hidden = section.id !== 'dashboardOverview'; });
  if (submittedReport) submittedReport.hidden = true;
  if (dailyReportHeading) dailyReportHeading.hidden = false;
  history.replaceState(null, '', '#home');
  if (activeSchoolUser?.mustChangePassword) {
    if (appShell) appShell.hidden = true;
    document.getElementById('firstLoginPasswordStatus').textContent = '';
    firstLoginPasswordForm?.reset();
    firstLoginPasswordDialog?.showModal();
    return;
  }
  if (welcomeDialog?.showModal) welcomeDialog.showModal();
});

firstLoginPasswordDialog?.addEventListener('cancel', event => event.preventDefault());
firstLoginPasswordForm?.addEventListener('submit', async event => {
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!firstLoginPasswordForm.reportValidity()) return;
  const next = document.getElementById('firstLoginNewPassword').value;
  const confirm = document.getElementById('firstLoginConfirmPassword').value;
  const status = document.getElementById('firstLoginPasswordStatus');
  if (next !== confirm) { status.textContent = 'The new passwords do not match.'; return; }
  if (!pendingLoginPassword || !serverSessionToken) {
    status.textContent = 'Your temporary password is no longer available. Sign out and sign in again to change it.';
    return;
  }
  try {
    await googleSheetsRequest({
      action: 'changePassword', token: serverSessionToken,
      currentPassword: pendingLoginPassword, newPassword: next
    });
    pendingLoginPassword = '';
    if (signedInSchoolUser) signedInSchoolUser.mustChangePassword = false;
    if (appShell) appShell.hidden = false;
    firstLoginPasswordDialog.close();
    welcomeDialog?.showModal?.();
  } catch (error) {
    status.textContent = error.message || 'Could not update the password in school portal.';
  }
}, true);
firstLoginPasswordForm?.addEventListener('submit', event => {
  event.preventDefault();
  if (!firstLoginPasswordForm.reportValidity()) return;
  const next = document.getElementById('firstLoginNewPassword').value;
  const confirm = document.getElementById('firstLoginConfirmPassword').value;
  const status = document.getElementById('firstLoginPasswordStatus');
  if (next !== confirm) {
    status.textContent = 'The new passwords do not match.';
    return;
  }
  let users = [];
  try {
    users = JSON.parse(localStorage.getItem('schoolMealActiveUsers') || '[]');
    if (!Array.isArray(users)) users = [];
  } catch (error) {
    status.textContent = 'Could not load your account. Please contact the department.';
    return;
  }
  const target = users.find(user => user.userId === signedInSchoolUser?.userId && user.role === 'incharge');
  if (!target) {
    status.textContent = 'Your Incharge account could not be found. Please contact the department.';
    return;
  }
  target.password = next;
  target.mustChangePassword = false;
  try {
    localStorage.setItem('schoolMealActiveUsers', JSON.stringify(users));
    signedInSchoolUser = target;
    if (appShell) appShell.hidden = false;
    firstLoginPasswordDialog.close();
  } catch (error) {
    status.textContent = 'Could not save your new password in this browser. Please try again.';
  }
});

if (loginActive && signedInSchoolUser?.mustChangePassword) {
  window.setTimeout(() => firstLoginPasswordDialog?.showModal(), 0);
}

document.getElementById('closeWelcome')?.addEventListener('click', () => welcomeDialog?.close());
document.getElementById('closeLogout')?.addEventListener('click', () => {
  logoutDialog?.close();
  document.getElementById('loginUsername')?.focus();
});

logoutButton?.addEventListener('click', () => {
  loginActive = false;
  if (serverSessionToken) googleSheetsRequest({ action: 'logout', token: serverSessionToken }).catch(() => {});
  serverSessionToken = '';
  pendingLoginPassword = '';
  try {
    sessionStorage.removeItem('schoolMealServerToken');
    sessionStorage.removeItem('schoolMealLoginV2');
    sessionStorage.removeItem('schoolMealRole');
    sessionStorage.removeItem('schoolMealCurrentSchoolId');
    sessionStorage.removeItem('schoolMealCurrentUserId');
  } catch (error) {
    // The app is still locked for the current page session.
  }
  signedInSchoolUser = null;
  cachedSchoolRegistration = null;
  cachedMonthlyDetails = null;
  cachedMonthlyUnlockRequest = null;
  currentRole = 'incharge';
  setLoginState(false);
  if (loginOtpStep) cancelLoginOtpButton?.click();
  loginForm?.reset();
  if (loginStatus) {
    loginStatus.textContent = '';
    loginStatus.classList.remove('login-error');
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (logoutDialog?.showModal) logoutDialog.showModal();
});

function showTime() {
  const time = document.getElementById('currentTime');
  if (time) {
    time.textContent = new Date().toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit'
    });
  }
}

showTime();
setInterval(showTime, 60_000);

let bananaDistributionDay = 1;

const todayButton = document.getElementById('todayButton');
const menuCards = [...document.querySelectorAll('.menu-card')];
function highlightTodayMenu() {
  const today = new Intl.DateTimeFormat('en', { weekday: 'long' }).format(new Date()).toLowerCase();
  menuCards.forEach(card => {
    const dayLabel = card.querySelector('.day-label')?.textContent.trim().toLowerCase();
    const isToday = dayLabel
      ? dayLabel === today
      : Number(card.dataset.day) === ((new Date().getDay() + 6) % 7) + 1;
    card.classList.toggle('is-today', isToday);
    card.setAttribute('aria-current', isToday ? 'date' : 'false');
    let badge = card.querySelector('.today-menu-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'today-menu-badge';
      badge.textContent = 'TODAY';
      card.prepend(badge);
    }
    badge.hidden = !isToday;
  });
}
highlightTodayMenu();

const menuEditorForm = document.getElementById('menuEditorForm');
const menuEditDay = document.getElementById('menuEditDay');
const menuEditText = document.getElementById('menuEditText');
const bananaDaySelect = document.getElementById('bananaDaySelect');
const menuEditorStatus = document.getElementById('menuEditorStatus');
let savedMenuItems = {};
menuCards.forEach(card => {
  const savedText = savedMenuItems[card.dataset.day];
  if (savedText) card.querySelector('h3').textContent = savedText;
});
if (bananaDaySelect) bananaDaySelect.value = String(bananaDistributionDay);
function loadMenuEditText() {
  const card = document.querySelector(`.menu-card[data-day="${menuEditDay?.value}"]`);
  if (menuEditText) menuEditText.value = card?.querySelector('h3')?.textContent.trim() || '';
}
menuEditDay?.addEventListener('change', loadMenuEditText);
loadMenuEditText();
menuEditorForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!menuEditorForm.reportValidity()) return;
  const card = document.querySelector(`.menu-card[data-day="${menuEditDay.value}"]`);
  const text = menuEditText.value.trim();
  if (card && text) {
    card.querySelector('h3').textContent = text;
    savedMenuItems[menuEditDay.value] = text;
  }
  bananaDistributionDay = Number(bananaDaySelect.value);
  const { token, schoolCode } = currentSheetsCredentials();
  if (!token || !schoolCode) {
    if (menuEditorStatus) menuEditorStatus.textContent = 'Sign in through the school portal account before saving the menu.';
    return;
  }
  try {
    const dayKey = String(menuEditDay.value);
    await googleSheetsRequest({
      action: 'saveRecord', token, module: 'MealMenu',
      data: {
        RecordID: `meal-menu-${schoolCode}-${dayKey}`, SchoolCode: schoolCode,
        DateKey: dayKey, day: dayKey, menuText: savedMenuItems[dayKey],
        bananaDistributionDay, updatedAt: new Date().toISOString()
      }
    });
    if (menuEditorStatus) menuEditorStatus.textContent = 'Menu and banana day saved in school portal.';
  } catch (error) {
    if (menuEditorStatus) menuEditorStatus.textContent = error.message || 'Could not save the menu in school portal.';
  }
  updateTotals();
});

if (todayButton) {
  todayButton.addEventListener('click', () => {
    highlightTodayMenu();
    const today = new Intl.DateTimeFormat('en', { weekday: 'long' }).format(new Date()).toLowerCase();
    const todayCard = menuCards.find(card => card.querySelector('.day-label')?.textContent.trim().toLowerCase() === today);
    if (todayCard) {
      todayCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      document.getElementById('weekly-menu')?.scrollIntoView({ behavior: 'smooth' });
    }
  });
}

const dailyForm = document.getElementById('dailyReportForm');
const servedSelect = document.getElementById('mealServed');
const grainSelect = document.getElementById('grainType');
const attendanceFields = document.getElementById('attendanceFields');
const attendanceInputs = [...(attendanceFields?.querySelectorAll('input') || [])];
const totalOutput = document.getElementById('attendanceTotal');
const todayMenu = document.getElementById('todayMenu');
const bananaAttendanceField = document.getElementById('bananaAttendanceField');
const bananaCountInput = document.getElementById('bananaCount');
const bananaExpenseField = document.getElementById('bananaExpenseField');
const bananaExpenseInput = document.getElementById('bananaExpense');
const mealExpenseInput = document.getElementById('mealExpense');
const MEAL_EXPENSE_PER_STUDENT = 10.17;
const BANANA_EXPENSE_PER_STUDENT = 5;
const reasonDialog = document.getElementById('reasonDialog');
const reasonForm = document.getElementById('reasonForm');
const reasonInput = document.getElementById('noMealReason');
const reportDate = document.getElementById('reportDate');
const reportRows = document.getElementById('reportRows');
const submittedReport = document.getElementById('submittedReport');
const reportRangeForm = document.getElementById('reportRangeForm');
const reportStartDate = document.getElementById('reportStartDate');
const reportEndDate = document.getElementById('reportEndDate');
const reportSearchStatus = document.getElementById('reportSearchStatus');
const reportResultsTableWrap = document.getElementById('reportResultsTableWrap');
const reportResultsNote = document.getElementById('reportResultsNote');
const reportProcessingDialog = document.getElementById('reportProcessingDialog');
const formStatus = document.getElementById('formStatus');
const successDialog = document.getElementById('successDialog');
// Operational records live in memory only; school portal is the durable source of truth.
function readSharedData(key, fallback) {
  return Array.isArray(fallback) ? fallback : [];
}

function saveSharedData(key, value) {
  return syncOperationalData(key, value);
}

const operationalModuleByKey = {
  schoolMealReports: ['Attendance', 'DailyMeal'],
  schoolMealStock: ['Stock'],
  schoolMealFunds: ['Funds', 'BananaFund'],
  schoolMealStudentEnrollments: ['Students']
};

function currentSheetsCredentials() {
  try {
    return {
      token: sessionStorage.getItem('schoolMealServerToken') || '',
      schoolCode: schoolCodeFromUser(signedInSchoolUser) || sessionStorage.getItem('schoolMealCurrentSchoolId') || ''
    };
  } catch (error) {
    return { token: '', schoolCode: schoolCodeFromUser(signedInSchoolUser) };
  }
}

function moduleRecordsForKey(key, module, records, schoolCode) {
  return records.filter(record => (!record.schoolId || String(record.schoolId) === schoolCode)
    && (module !== 'BananaFund' || record.type === 'Banana Fund')
    && (module !== 'Funds' || record.type !== 'Banana Fund'));
}

let operationalSyncQueue = Promise.resolve();
const operationalRecordsByModule = new Map();
// Keep failed cloud writes and retry them automatically when connectivity returns.
// Retries use the latest complete local snapshot for that collection.
const operationalSyncRetryState = new Map();
const OPERATIONAL_SYNC_MAX_RETRIES = 5;

function scheduleOperationalSyncRetry(key, records) {
  const previous = operationalSyncRetryState.get(key) || { attempts: 0, records };
  const attempts = previous.attempts + 1;
  if (attempts > OPERATIONAL_SYNC_MAX_RETRIES) return;
  const delay = Math.min(30000 * (2 ** (attempts - 1)), 5 * 60 * 1000);
  const state = { attempts, records, timer: null };
  state.timer = window.setTimeout(() => {
    if (!navigator.onLine) return;
    syncOperationalData(key, state.records);
  }, delay);
  operationalSyncRetryState.set(key, state);
}

window.addEventListener('online', () => {
  operationalSyncRetryState.forEach((state, key) => {
    if (state.timer) window.clearTimeout(state.timer);
    if (Array.isArray(state.records)) syncOperationalData(key, state.records);
  });
});

function syncOperationalData(key, records) {
  const pendingRetry = operationalSyncRetryState.get(key);
  if (pendingRetry?.timer) window.clearTimeout(pendingRetry.timer);
  const modules = operationalModuleByKey[key];
  if (!modules || !Array.isArray(records)) return Promise.resolve(false);

  // Serialize full-list syncs so updates cannot race with one another.
  const syncTask = operationalSyncQueue.catch(() => {}).then(async () => {
    const { token, schoolCode } = currentSheetsCredentials();
    const status = document.getElementById('sheetsSyncStatus');

    if (!token || !schoolCode) {
      if (status) status.textContent = 'Sign in with a school portal school account to save operational records.';
      return false;
    }

    if (status) status.textContent = 'Saving records to school portal…';

    try {
      // Native collection methods avoid watchdog-triggering script loops. Requests
      // are chained to keep writes ordered and prevent a burst against Apps Script.
      await modules.reduce((moduleTask, module) => moduleTask.then(async () => {
        const cacheKey = `${schoolCode}:${module}`;
        let savedById = operationalRecordsByModule.get(cacheKey);
        if (!savedById) {
          const listed = await googleSheetsRequest({ action: 'listRecords', token, module, schoolCode });
          savedById = new Map((listed.records || []).map(saved => [String(saved.recordId), saved]));
          operationalRecordsByModule.set(cacheKey, savedById);
        }

        const desiredById = records
          .filter(record => (!record.schoolId || String(record.schoolId) === schoolCode)
            && (module !== 'BananaFund' || record.type === 'Banana Fund')
            && (module !== 'Funds' || record.type !== 'Banana Fund'))
          .reduce((desired, record) => {
            let recordId = String(record.id || record.RecordID || record.reportId || '').trim();
            if (!recordId || desired.has(recordId)) recordId = createOperationalRecordId(module.toLowerCase());
            record.id = recordId;
            record.RecordID = recordId;
            desired.set(recordId, record);
            return desired;
          }, new Map());

        const staleIds = [...savedById.keys()].filter(recordId => !desiredById.has(recordId));
        await staleIds.reduce((task, recordId) => task.then(async () => {
          const saved = savedById.get(recordId);
          await googleSheetsRequest({
            action: 'deleteRecord', token, module,
            recordId: saved?.recordId || recordId
          });
          savedById.delete(recordId);
        }), Promise.resolve());

        await [...desiredById.entries()].reduce((task, [recordId, record]) => task.then(async () => {
          const data = {
            ...record,
            id: recordId,
            RecordID: recordId,
            SchoolCode: schoolCode,
            schoolCode,
            schoolId: schoolCode,
            UDISECode: schoolCode,
            udiseCode: schoolCode,
            DateKey: String(record.date || record.academicYear || record.monthKey || record.day || '')
          };
          const savedData = savedById.get(recordId)?.data;
          const unchanged = savedData && Object.keys(data).every(field =>
            JSON.stringify(savedData[field]) === JSON.stringify(data[field])
          );
          if (unchanged) return;
          await googleSheetsRequest({ action: 'saveRecord', token, module, schoolCode, data });
          savedById.set(recordId, { recordId, data });
        }), Promise.resolve());
      }), Promise.resolve());

      const retryState = operationalSyncRetryState.get(key);
      if (retryState?.timer) window.clearTimeout(retryState.timer);
      operationalSyncRetryState.delete(key);
      SpreadsheetSyncSuccess();
      if (status) status.textContent = '✓ Automatically synced with the school cloud. Other signed-in devices can load the latest records.';
      return true;
    } catch (error) {
      if (status) status.textContent = `Cloud sync paused: ${error.message || 'Please check your connection.'} Your changes remain saved on this device; automatic retry is enabled.`;
      console.error('Operational sync error:', error);
      if (navigator.onLine) scheduleOperationalSyncRetry(key, records);
      else operationalSyncRetryState.set(key, { attempts: 0, records, timer: null });
      return false;
    }
  });

  operationalSyncQueue = syncTask.catch(() => {});
  return syncTask;
}

function SpreadsheetSyncSuccess() {
  console.log('school portal synchronization completed.');
}

function normalizeReportDate(report) {
  const rawDate = report?.date ?? report?.reportDate ?? report?.ReportDate ?? report?.Date ?? report?.DateKey;
  if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
    const year = rawDate.getFullYear();
    const month = String(rawDate.getMonth() + 1).padStart(2, '0');
    const day = String(rawDate.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  const value = String(rawDate ?? '').trim();
  const isoDate = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoDate) return `${isoDate[1]}-${isoDate[2].padStart(2, '0')}-${isoDate[3].padStart(2, '0')}`;
  const parsed = new Date(value);
  if (value && !Number.isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return value;
}

function normalizeAttendanceReport(report) {
  const classCounts = Array.isArray(report?.classCounts)
    ? report.classCounts
    : [report?.class6 ?? report?.Class6, report?.class7 ?? report?.Class7, report?.class8 ?? report?.Class8];
  const numericCounts = classCounts.map(count => count === '' || count == null ? 0 : Number(count) || 0);
  const totalValue = report?.total ?? report?.Total ?? report?.totalPresent ?? report?.TotalPresent;
  const total = totalValue === '' || totalValue == null || !Number.isFinite(Number(totalValue))
    ? numericCounts.reduce((sum, count) => sum + count, 0)
    : Number(totalValue);
  const servedValue = report?.served ?? report?.mealServed ?? report?.MealServed ?? report?.Served;
  const served = /^yes$/i.test(String(servedValue ?? '').trim()) ? 'Yes'
    : /^no$/i.test(String(servedValue ?? '').trim()) ? 'No'
      : String(servedValue ?? '').trim();
  return { ...report, date: normalizeReportDate(report), classCounts: numericCounts, total, served };
}

async function refreshAttendanceFromSheets() {
  const { token, schoolCode } = currentSheetsCredentials();
  if (!token || !schoolCode) throw new Error('Sign in with your school portal school account to fetch attendance records.');
  const result = await googleSheetsRequest({ action: 'listRecords', token, module: 'Attendance', schoolCode });
  const rows = Array.isArray(result.records) ? result.records : [];
  operationalRecordsByModule.set(`${schoolCode}:Attendance`, new Map(rows.map(row => [String(row.recordId), row])));
  const reports = rows.map(row => normalizeAttendanceReport({
    ...(row.data || {}),
    id: row.data?.id || row.data?.RecordID || row.recordId,
    schoolId: row.data?.schoolId || row.data?.SchoolCode || row.schoolCode || schoolCode
  }));
  submittedReports.splice(0, submittedReports.length, ...reports);
  updateReportDateStatus();
  renderDashboardSummary();
  return reports.length;
}

async function loadOperationalDataFromSheets() {
  const { token, schoolCode } = currentSheetsCredentials();
  if (!token || !schoolCode) throw new Error('A valid school portal school session is required.');
  const loadModule = async module => {
    const result = await googleSheetsRequest({ action: 'listRecords', token, module, schoolCode });
    const rows = result.records || [];
    operationalRecordsByModule.set(`${schoolCode}:${module}`, new Map(rows.map(row => [String(row.recordId), row])));
    return rows.map(row => {
      const record = {
        ...(row.data || {}),
        id: row.data?.id || row.data?.RecordID || row.recordId,
        schoolId: row.data?.schoolId || row.data?.SchoolCode || row.schoolCode
      };
      return module === 'Attendance' ? normalizeAttendanceReport(record) : record;
    });
  };
  const [attendance, dailyMeals, stock, funds, bananas, students, monthly] = await Promise.all([
    loadModule('Attendance'), loadModule('DailyMeal'), loadModule('Stock'),
    loadModule('Funds'), loadModule('BananaFund'), loadModule('Students'), loadModule('MonthlyDetails')
  ]);
  submittedReports.splice(0, submittedReports.length, ...attendance);
  stockTransactions.splice(0, stockTransactions.length, ...stock);
  fundTransactions.splice(0, fundTransactions.length, ...funds, ...bananas);
  studentEnrollments.splice(0, studentEnrollments.length, ...students);
  if (monthly.length) {
    cachedMonthlyDetails = monthly[monthly.length - 1];
    let unlockRequest = cachedMonthlyDetails.unlockRequest ?? cachedMonthlyDetails.UnlockRequest ?? null;
    if (typeof unlockRequest === 'string') {
      try { unlockRequest = unlockRequest ? JSON.parse(unlockRequest) : null; } catch (error) { unlockRequest = null; }
    }
    cachedMonthlyUnlockRequest = unlockRequest && typeof unlockRequest === 'object' ? unlockRequest : null;
    const unlockedValue = cachedMonthlyDetails.detailsUnlocked ?? cachedMonthlyDetails.DetailsUnlocked;
    const detailsAreUnlocked = unlockedValue === true || /^(true|1|yes)$/i.test(String(unlockedValue || ''));
    setMonthlyDetailsLocked(cachedMonthlyDetails);
    if (detailsAreUnlocked && currentRole === 'head') enableMonthlyDetailsEditing();
    updateHeaderStaffIdentity();
  } else {
    cachedMonthlyDetails = null;
    cachedMonthlyUnlockRequest = null;
    renderMonthlyUnlockControls();
  }
  const menuRows = await loadModule('MealMenu');
  const actualMenuRows = menuRows.filter(item => !String(item.id || item.RecordID || '').startsWith('vendor-'));
  savedMenuItems = Object.fromEntries(actualMenuRows.map(item => [String(item.day), item.menuText || item.menu || '']));
  const savedBananaDay = Number(actualMenuRows.find(item => Number.isInteger(Number(item.bananaDistributionDay)))?.bananaDistributionDay);
  if (savedBananaDay >= 1 && savedBananaDay <= 6) {
    bananaDistributionDay = savedBananaDay;
    if (bananaDaySelect) bananaDaySelect.value = String(savedBananaDay);
  }
  Object.entries(savedMenuItems).forEach(([day, text]) => {
    const heading = document.querySelector(`.menu-card[data-day="${day}"] h3`);
    if (heading && text) heading.textContent = text;
  });
  renderStudentEnrollments();
  loadStudentEnrollmentForYear();
  renderStockLedger();
  renderFundLedger();
  renderDashboardSummary();
  updateTotals();
  updateReportDateStatus();
}

// Generate a unique ID for every new record, including fallback browsers.
const generatedRecordIDs = new Set();
let recordIDCounter = 0;
function generateRecordID() {
  let id = '';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    id = crypto.randomUUID();
  }
  if (!id || generatedRecordIDs.has(id)) {
    // This prefix and increasing counter make the fallback unique without a retry loop.
    recordIDCounter += 1;
    id = `REC-${Date.now()}-${recordIDCounter}`;
  }
  generatedRecordIDs.add(id);
  return id;
}

function createOperationalRecordId(prefix) {
  return `${prefix}-${generateRecordID()}`;
}

function simpleRecordHash(record) {
  const text = JSON.stringify(record);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function saveMonthlyDetailsToSheets(details) {
  let token = '';
  let schoolCode = '';
  try {
    token = sessionStorage.getItem('schoolMealServerToken') || '';
    schoolCode = sessionStorage.getItem('schoolMealCurrentSchoolId') || '';
  } catch (error) { throw new Error('Could not access the school portal sign-in session.'); }
  if (!token || !schoolCode) throw new Error('Sign in with a school portal school account before saving monthly details.');
  const status = document.getElementById('sheetsSyncStatus');
  return googleSheetsRequest({
    action: 'saveRecord', token, module: 'MonthlyDetails',
    data: {
      ...details,
      UnlockRequest: details.unlockRequest ?? null,
      DetailsUnlocked: details.detailsUnlocked === true,
      RecordID: `monthly-details-${schoolCode}`,
      SchoolCode: schoolCode,
      MonthKey: new Date().toISOString().slice(0, 7),
      DateKey: new Date().toISOString().slice(0, 7)
    }
  }).then(() => {
    if (status) status.textContent = 'School-head monthly details saved to school portal.';
  }).catch(error => {
    if (status) status.textContent = `school portal save failed: ${error.message || 'Check your login session and backend deployment.'}`;
    throw error;
  });
}

async function loadSchoolRegistrationFromSheets() {
  const { token, schoolCode } = currentSheetsCredentials();
  if (!token || !schoolCode) {
    throw new Error('school portal school login is missing.');
  }

  const result = await googleSheetsRequest({
    action: 'getSchool',
    token,
    schoolCode,
    udiseCode: schoolCode
  });
  const registration = result.school || result.registration || {};
  const schoolName = schoolNameFromRecord(registration, result);
  if (!schoolName) {
    throw new Error('School Name is missing in the school portal registration DataJSON.');
  }

  const updatedRegistration = {
    ...registration,
    schoolName,
    udiseCode: schoolCode,
    schoolCode
  };
  updateHeaderRegistrationIdentity(updatedRegistration);

  const normalizedRegistration = Object.fromEntries(
    Object.entries(updatedRegistration).map(([key, value]) => [key.replace(/[^a-z0-9]/gi, '').toLowerCase(), value])
  );
  const registrationField = (...aliases) => {
    for (const alias of aliases) {
      const value = normalizedRegistration[alias.replace(/[^a-z0-9]/gi, '').toLowerCase()];
      if (value !== undefined && value !== null && String(value).trim()) return String(value).trim();
    }
    return '';
  };
  const sheetInchargeDetails = {
    name: registrationField('inchargeName', 'midDayMealInchargeName', 'inchargeContactName'),
    mobile: registrationField('inchargeMobile', 'inchargePhone', 'midDayMealInchargeMobile'),
    email: registrationField('inchargeEmail', 'midDayMealInchargeEmail'),
    employeeId: registrationField('inchargeEmployeeId', 'inchargeStaffId', 'midDayMealInchargeEmployeeId'),
    address: registrationField('address', 'schoolAddress')
  };
  Object.entries(sheetInchargeDetails).forEach(([field, value]) => {
    if (value) inchargeDetails[field] = value;
  });
  renderInchargeDetails();

  const status = document.getElementById('sheetsSyncStatus');
  if (status) status.textContent = 'School profile and name synchronized successfully.';
  return updatedRegistration;
}

async function syncAllLocalOperationalData() {
  await loadSchoolRegistrationFromSheets();
  await loadOperationalDataFromSheets();
  updateHeaderStaffIdentity();
}

let actionConfirmResolver;
function confirmAction(message, title = 'Delete this entry?') {
  const dialog = document.getElementById('actionConfirmDialog');
  if (!dialog?.showModal) return Promise.resolve(window.confirm(message));
  document.getElementById('actionConfirmTitle').textContent = title;
  document.getElementById('actionConfirmMessage').textContent = message;
  dialog.showModal();
  return new Promise(resolve => { actionConfirmResolver = resolve; });
}

document.getElementById('acceptActionConfirm')?.addEventListener('click', () => {
  document.getElementById('actionConfirmDialog')?.close();
  actionConfirmResolver?.(true);
  actionConfirmResolver = null;
});
document.getElementById('cancelActionConfirm')?.addEventListener('click', () => {
  document.getElementById('actionConfirmDialog')?.close();
  actionConfirmResolver?.(false);
  actionConfirmResolver = null;
});
document.getElementById('actionConfirmDialog')?.addEventListener('cancel', () => {
  actionConfirmResolver?.(false);
  actionConfirmResolver = null;
});

const submittedReports = readSharedData('schoolMealReports', []);
const stockTransactions = readSharedData('schoolMealStock', []);
const fundTransactions = readSharedData('schoolMealFunds', []);
window.addEventListener('schoolMealDepartmentDataChanged', () => {
  submittedReports.splice(0, submittedReports.length, ...readSharedData('schoolMealReports', []));
  stockTransactions.splice(0, stockTransactions.length, ...readSharedData('schoolMealStock', []));
  fundTransactions.splice(0, fundTransactions.length, ...readSharedData('schoolMealFunds', []));
  renderStockLedger();
  renderFundLedger();
  renderDashboardSummary();
  updateReportDateStatus();
});
const openingStockRecorded = {
  Wheat: stockTransactions.some(transaction => transaction.activity === 'Opening stock' && transaction.grain === 'Wheat'),
  Rice: stockTransactions.some(transaction => transaction.activity === 'Opening stock' && transaction.grain === 'Rice')
};

function localDateString() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

const studentEnrollmentKey = 'schoolMealStudentEnrollments';
let studentEnrollments = readSharedData(studentEnrollmentKey, []);
let registeredStudentTotal = 0;
let registeredClassCounts = [0, 0, 0];

const studentAcademicYear = document.getElementById('studentAcademicYear');
const studentClassInputs = ['studentClass6', 'studentClass7', 'studentClass8'].map(id => document.getElementById(id));
const studentEnrollmentList = document.getElementById('studentEnrollmentList');
const studentDetailsStatus = document.getElementById('studentDetailsStatus');
const studentSuccessDialog = document.getElementById('studentSuccessDialog');
const currentDate = new Date();
const academicYearStart = currentDate.getMonth() >= 3 ? currentDate.getFullYear() : currentDate.getFullYear() - 1;
const latestAvailableAcademicYearStart = academicYearStart + 10;
for (let year = latestAvailableAcademicYearStart; year >= academicYearStart - 10; year -= 1) {
  const option = new Option(`${year}-${year + 1}`, `${year}-${year + 1}`);
  studentAcademicYear?.appendChild(option);
}
if (studentAcademicYear) studentAcademicYear.value = `${academicYearStart}-${academicYearStart + 1}`;

function currentStudentSchoolId() {
  try { return sessionStorage.getItem('schoolMealCurrentSchoolId') || ''; } catch (error) { return ''; }
}

function requireStudentSheetsSession() {
  const { token, schoolCode } = currentSheetsCredentials();
  if (!token) throw new Error('Your school portal sign-in session is missing. Sign out and sign in again.');
  if (!schoolCode) throw new Error('Your account has no school UDISE code, so student details cannot be linked to a school. Contact the department.');
  return { token, schoolCode };
}

async function saveStudentEnrollmentToSheets(entry) {
  const { token, schoolCode } = requireStudentSheetsSession();
  if (entry.schoolId && String(entry.schoolId) !== schoolCode) {
    throw new Error('These student details are linked to another school. Reload the page and verify the signed-in school before saving.');
  }
  const recordId = `student-enrollment-${schoolCode}-${entry.academicYear}`;
  await googleSheetsRequest({
    action: 'saveRecord', token, module: 'Students', schoolCode,
    data: {
      ...entry,
      id: recordId,
      schoolId: schoolCode,
      SchoolCode: schoolCode,
      RecordID: recordId,
      DateKey: entry.academicYear,
      academicYear: entry.academicYear,
      classCounts: entry.classCounts,
      total: entry.total,
      updatedAt: entry.updatedAt || new Date().toISOString()
    }
  });
  return { ...entry, id: recordId, schoolId: schoolCode };
}

async function deleteStudentEnrollmentFromSheets(entry) {
  const { token, schoolCode } = requireStudentSheetsSession();
  if (!entry?.id) throw new Error('This student record has no school portal RecordID and cannot be deleted safely. Reload the student list and try again.');
  if (String(entry.schoolId || '') !== schoolCode) {
    throw new Error('This student record is not linked to the signed-in school and cannot be deleted. Reload the student list or contact the department.');
  }
  await googleSheetsRequest({ action: 'deleteRecord', token, module: 'Students', schoolCode, recordId: entry.id });
}

function currentSchoolStudentEnrollments() {
  const schoolId = currentStudentSchoolId();
  return studentEnrollments.filter(entry => (entry.schoolId || '') === schoolId);
}

function updateStudentEnrollmentTotal() {
  const total = studentClassInputs.reduce((sum, input) => sum + (Number(input?.value) || 0), 0);
  const output = document.getElementById('studentEnrollmentTotal');
  if (output) output.textContent = `Total enrolled: ${total} student${total === 1 ? '' : 's'}`;
}

function loadStudentEnrollmentForYear() {
  const entry = currentSchoolStudentEnrollments().find(item => item.academicYear === studentAcademicYear?.value);
  studentClassInputs.forEach((input, index) => { if (input) input.value = entry ? String(entry.classCounts[index] ?? 0) : ''; });
  if (studentDetailsStatus) studentDetailsStatus.textContent = '';
  updateStudentEnrollmentTotal();
}

function renderStudentEnrollments() {
  if (!studentEnrollmentList) return;
  studentEnrollmentList.replaceChildren();
  const entries = currentSchoolStudentEnrollments().sort((first, second) => second.academicYear.localeCompare(first.academicYear));
  if (!entries.length) {
    studentEnrollmentList.textContent = 'No student entries saved yet. Add the class-wise enrollment above.';
    return;
  }
  entries.forEach(entry => {
    const card = document.createElement('article');
    card.className = 'student-enrollment-card';
    const details = document.createElement('div');
    details.className = 'student-enrollment-card-copy';
    const title = document.createElement('strong');
    title.textContent = `Financial year ${entry.academicYear}`;
    const counts = document.createElement('p');
    counts.textContent = `Class 6th: ${entry.classCounts[0]} · Class 7th: ${entry.classCounts[1]} · Class 8th: ${entry.classCounts[2]}`;
    const total = document.createElement('span');
    total.textContent = `Total: ${entry.total} students`;
    details.append(title, counts, total);
    const actions = document.createElement('div');
    actions.className = 'student-enrollment-actions';
    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'button button-secondary';
    editButton.textContent = 'Edit';
    editButton.dataset.editStudentEnrollment = entry.id;
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'button button-danger';
    deleteButton.textContent = 'Delete';
    deleteButton.dataset.deleteStudentEnrollment = entry.id;
    actions.append(editButton, deleteButton);
    card.append(details, actions);
    studentEnrollmentList.appendChild(card);
  });
}

studentClassInputs.forEach(input => input?.addEventListener('input', updateStudentEnrollmentTotal));
studentAcademicYear?.addEventListener('change', loadStudentEnrollmentForYear);
document.getElementById('studentTotalForm')?.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const counts = studentClassInputs.map(input => Number(input.value));
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total < 1 || total > 5000) {
    studentDetailsStatus.textContent = 'The total enrollment must be between 1 and 5,000 students.';
    return;
  }
  const academicYear = studentAcademicYear.value;
  const schoolId = currentStudentSchoolId();
  const existing = studentEnrollments.find(entry => entry.academicYear === academicYear && (entry.schoolId || '') === schoolId);
  if (studentDetailsStatus) studentDetailsStatus.textContent = 'Saving student details to school portal…';
  try {
    const updatedEntry = {
      ...(existing || {}),
      id: existing?.id || `student-enrollment-${schoolId}-${academicYear}`,
      academicYear, classCounts: counts, total, schoolId, updatedAt: new Date().toISOString()
    };
    const savedEntry = await saveStudentEnrollmentToSheets(updatedEntry);
    studentEnrollments = existing
      ? studentEnrollments.map(entry => entry.academicYear === academicYear && (entry.schoolId || '') === schoolId ? savedEntry : entry)
      : [...studentEnrollments, savedEntry];
  } catch (error) {
    const message = error.message || 'Could not save student details to school portal.';
    if (studentDetailsStatus) studentDetailsStatus.textContent = message;
    const sheetsStatus = document.getElementById('sheetsSyncStatus');
    if (sheetsStatus) sheetsStatus.textContent = `Student details were not saved: ${message}`;
    return;
  }
  const latestEnrollment = currentSchoolStudentEnrollments().sort((first, second) => second.academicYear.localeCompare(first.academicYear))[0];
  registeredClassCounts = latestEnrollment?.classCounts || [0, 0, 0];
  registeredStudentTotal = latestEnrollment?.total || 0;
  updateAttendanceEnrollmentLimits();
  updateTotals();
  renderDashboardSummary();
  renderStudentEnrollments();
  studentDetailsStatus.textContent = '';
  document.getElementById('studentSuccessMessage').textContent = `Enrollment for ${academicYear} has been saved: Class 6th ${counts[0]}, Class 7th ${counts[1]}, Class 8th ${counts[2]} — ${total} students in total.`;
  studentSuccessDialog?.showModal();
});

studentEnrollmentList?.addEventListener('click', async event => {
  const editButton = event.target.closest('[data-edit-student-enrollment]');
  if (editButton) {
    const entry = studentEnrollments.find(item => item.id === editButton.dataset.editStudentEnrollment);
    if (!entry) return;
    studentAcademicYear.value = entry.academicYear;
    studentClassInputs.forEach((input, index) => { if (input) input.value = String(entry.classCounts[index] ?? 0); });
    updateStudentEnrollmentTotal();
    document.getElementById('studentTotalForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const deleteButton = event.target.closest('[data-delete-student-enrollment]');
  if (!deleteButton) return;
  const entry = studentEnrollments.find(item => item.id === deleteButton.dataset.deleteStudentEnrollment);
  if (!entry || !await confirmAction(`The student enrollment for financial year ${entry.academicYear} will be permanently deleted.`)) return;
  if (studentDetailsStatus) studentDetailsStatus.textContent = 'Deleting student details from school portal…';
  try {
    await deleteStudentEnrollmentFromSheets(entry);
    studentEnrollments = studentEnrollments.filter(item => item.id !== entry.id);
    renderStudentEnrollments();
    if (studentAcademicYear.value === entry.academicYear) loadStudentEnrollmentForYear();
    const latest = currentSchoolStudentEnrollments().sort((first, second) => second.academicYear.localeCompare(first.academicYear))[0];
    registeredClassCounts = latest?.classCounts || [0, 0, 0];
    registeredStudentTotal = latest?.total || 0;
    updateAttendanceEnrollmentLimits();
    updateTotals();
    renderDashboardSummary();
    if (studentDetailsStatus) studentDetailsStatus.textContent = `Financial year ${entry.academicYear} entry deleted.`;
  } catch (error) {
    const message = error.message || 'Could not delete student details from school portal.';
    if (studentDetailsStatus) studentDetailsStatus.textContent = message;
    const sheetsStatus = document.getElementById('sheetsSyncStatus');
    if (sheetsStatus) sheetsStatus.textContent = `Student details were not deleted: ${message}`;
  }
});

document.getElementById('closeStudentSuccess')?.addEventListener('click', () => studentSuccessDialog?.close());
renderStudentEnrollments();
loadStudentEnrollmentForYear();

const initialStudentEnrollment = currentSchoolStudentEnrollments().sort((first, second) => second.academicYear.localeCompare(first.academicYear))[0];
if (initialStudentEnrollment) {
  registeredStudentTotal = initialStudentEnrollment.total;
  registeredClassCounts = initialStudentEnrollment.classCounts || [0, 0, 0];
}

function addStockTransaction(date, activity, grain, quantity, metadata = {}) {
  let schoolId = '';
  try { schoolId = sessionStorage.getItem('schoolMealCurrentSchoolId') || ''; } catch (error) { /* Keep local reporting available. */ }
  stockTransactions.push({ id: createOperationalRecordId('stock'), date, activity, grain, quantity, ...metadata, schoolId: metadata.schoolId || schoolId });
  saveSharedData('schoolMealStock', stockTransactions);
  renderStockLedger();
}

function stockBalance(grain, throughDate = '9999-99-99') {
  return stockTransactions.reduce((balance, transaction) => {
    if (transaction.grain === grain && transaction.date <= throughDate) {
      return balance + (Number(transaction.quantity) || 0);
    }
    return balance;
  }, 0);
}

function fundBalance(type, throughDate = '9999-99-99') {
  return fundTransactions.reduce((balance, transaction) => {
    const transactionType = transaction.type === 'Banana Fund' ? 'Banana Fund' : 'Fund';
    if (transactionType === type && transaction.date <= throughDate) {
      return balance + (Number(transaction.amount) || 0);
    }
    return balance;
  }, 0);
}

function renderStockLedger() {
  const rows = document.getElementById('stockRows');
  if (!rows) return;
  rows.replaceChildren();
  const balances = { Wheat: 0, Rice: 0 };
  const transactions = stockTransactions
    .map((transaction, index) => ({ ...transaction, index }))
    .sort((first, second) => first.date.localeCompare(second.date) || first.index - second.index);
  transactions.forEach(transaction => {
    balances[transaction.grain] = (balances[transaction.grain] || 0) + transaction.quantity;
    const row = document.createElement('tr');
    [
      ['Date', transaction.date],
      ['Activity', transaction.activity],
      ['Grain', transaction.grain],
      ['Quantity change (kg)', `${transaction.quantity >= 0 ? '+' : ''}${transaction.quantity.toFixed(3)}`],
      ['Balance (kg)', `${balances[transaction.grain] >= 0 ? '+' : ''}${balances[transaction.grain].toFixed(3)}`]
    ].forEach(([label, value]) => {
      const cell = document.createElement('td');
      cell.dataset.label = label;
      cell.textContent = value;
      row.appendChild(cell);
    });
    const actionCell = document.createElement('td');
    if (currentRole === 'head') {
      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'button button-secondary';
      deleteButton.textContent = transaction.reportId ? 'Delete meal use' : 'Delete';
      deleteButton.dataset.deleteStock = String(transaction.index);
      actionCell.appendChild(deleteButton);
    } else {
      actionCell.textContent = '—';
    }
    row.appendChild(actionCell);
    rows.appendChild(row);
  });
  renderDashboardSummary();
}

document.getElementById('stockRows')?.addEventListener('click', async event => {
  const button = event.target.closest('[data-delete-stock]');
  if (!button || currentRole !== 'head') return;
  const index = Number(button.dataset.deleteStock);
  const transaction = stockTransactions[index];
  if (!transaction || !await confirmAction('This stock / meal-use entry will be permanently deleted from school portal.')) return;
  showSheetsProcessing('Deleting this stock or daily meal-use record from school portal…');
  try {
    await deleteOperationalRecordFromSheets('Stock', transaction);
    stockTransactions.splice(index, 1);
    openingStockRecorded.Wheat = stockTransactions.some(item => item.activity === 'Opening stock' && item.grain === 'Wheat');
    openingStockRecorded.Rice = stockTransactions.some(item => item.activity === 'Opening stock' && item.grain === 'Rice');
    renderStockLedger();
    showSheetActionNotice('success', 'Deleted successfully', 'The stock or daily meal-use record was deleted from school portal.');
  } catch (error) {
    showSheetActionNotice('error', 'Could not delete record', error.message || 'The record was not confirmed as deleted from school portal.');
  } finally {
    hideSheetsProcessing();
  }
});

function renderReportsForRange(startDate, endDate) {
  if (!reportRows || !submittedReport) return;
  reportRows.replaceChildren();
  const reports = submittedReports
    .filter(report => report.date >= startDate && report.date <= endDate)
    .sort((first, second) => first.date.localeCompare(second.date));

  reports.forEach(report => {
    ['6th', '7th', '8th'].forEach((className, index) => {
      const row = document.createElement('tr');
      row.className = `attendance-detail-row attendance-class-${index + 6}${index === 0 ? ' attendance-date-start' : ''}`;
      const classCell = document.createElement('th');
      classCell.scope = 'row';
      classCell.className = 'attendance-class-label';
      classCell.textContent = `Class ${className}`;
      const countCell = document.createElement('td');
      countCell.textContent = report.classCounts[index] ?? '—';
      row.append(classCell, countCell);

      if (index === 0) {
        const dateCell = document.createElement('td');
        dateCell.className = 'attendance-date-cell';
        dateCell.rowSpan = 3;
        dateCell.textContent = report.date;
        row.prepend(dateCell);
        const actionCell = document.createElement('td');
        actionCell.className = 'attendance-action-cell';
        actionCell.rowSpan = 3;
        if (currentRole === 'head') {
          const deleteButton = document.createElement('button');
          deleteButton.type = 'button';
          deleteButton.className = 'button button-secondary';
          deleteButton.textContent = 'Delete';
          deleteButton.dataset.deleteReport = report.id || '';
          actionCell.appendChild(deleteButton);
        } else {
          actionCell.textContent = '—';
        }
        const bananaCell = document.createElement('td');
        bananaCell.className = 'attendance-banana-cell';
        bananaCell.rowSpan = 3;
        bananaCell.textContent = report.served === 'Yes' && report.bananaCount != null ? String(report.bananaCount) : '—';
        row.appendChild(bananaCell);
        const bananaCostCell = document.createElement('td');
        bananaCostCell.className = 'attendance-expense-cell';
        bananaCostCell.rowSpan = 3;
        const bananaCost = Number(report.bananaExpense ?? (Number(report.bananaCount) * BANANA_EXPENSE_PER_STUDENT)) || 0;
        bananaCostCell.textContent = report.served === 'Yes' && report.bananaCount != null ? `₹${bananaCost.toFixed(2)}` : '—';
        row.appendChild(bananaCostCell);
        [
          ['total', report.served === 'Yes' ? String(report.total) : '—'],
          ['grain', report.grain],
          ['grainKg', `${report.grainKg.toFixed(3)} kg`],
          ['menu', report.menu],
          ['served', report.served],
          ['reason', report.served === 'No' ? report.reason : '—']
        ].forEach(([name, value]) => {
          const cell = document.createElement('td');
          cell.className = `attendance-${name}-cell`;
          cell.rowSpan = 3;
          cell.textContent = value;
          if (name === 'reason' && report.served === 'No') cell.classList.add('reason-cell', 'reason-text');
          if (name === 'served' && report.served === 'No') cell.classList.add('reason-cell');
          row.appendChild(cell);
        });
        row.appendChild(actionCell);
      }
      reportRows.appendChild(row);
    });
  });

  if (reports.length) {
    const totals = reports.reduce((summary, report) => {
      if (report.served !== 'Yes') return summary;
      const classCounts = Array.isArray(report.classCounts) ? report.classCounts : [];
      const classTotal = classCounts.reduce((sum, count) => sum + (Number(count) || 0), 0);
      const students = Number(report.total) || classTotal;
      summary.students += students;
      summary.bananas += Number(report.bananaCount) || 0;
      summary.bananaExpense += Number(report.bananaExpense ?? ((Number(report.bananaCount) || 0) * BANANA_EXPENSE_PER_STUDENT)) || 0;
      const grainKg = Number(report.grainKg) || 0;
      summary.grainKg += grainKg;
      const grain = String(report.grain || '').trim().toLowerCase();
      if (grain === 'wheat') summary.wheatKg += grainKg;
      if (grain === 'rice') summary.riceKg += grainKg;
      return summary;
    }, { students: 0, bananas: 0, bananaExpense: 0, grainKg: 0, wheatKg: 0, riceKg: 0 });

    const totalRow = document.createElement('tr');
    totalRow.className = 'report-total-row grand-total-row';
    const totalLabel = document.createElement('th');
    totalLabel.scope = 'row';
    totalLabel.colSpan = 2;
    totalLabel.textContent = 'Grand total';
    totalRow.appendChild(totalLabel);
    [
      String(totals.students),
      String(totals.bananas),
      `₹${totals.bananaExpense.toFixed(2)}`,
      String(totals.students),
      '—',
      `${totals.grainKg.toFixed(3)} kg`,
      '—', '—', '—', '—'
    ].forEach(value => {
      const cell = document.createElement('td');
      cell.textContent = value;
      totalRow.appendChild(cell);
    });
    reportRows.appendChild(totalRow);

    [['Wheat total', totals.wheatKg], ['Rice total', totals.riceKg]].forEach(([label, amount]) => {
      const row = document.createElement('tr');
      row.className = `report-total-row grain-total-row ${label === 'Wheat total' ? 'wheat-total-row' : 'rice-total-row'}`;
      const totalLabel = document.createElement('th');
      totalLabel.scope = 'row';
      totalLabel.colSpan = 7;
      totalLabel.textContent = label;
      const totalAmount = document.createElement('td');
      totalAmount.textContent = `${amount.toFixed(3)} kg`;
      totalAmount.colSpan = 1;
      row.append(totalLabel, totalAmount);
      const remainingColumns = document.createElement('td');
      remainingColumns.colSpan = 4;
      remainingColumns.textContent = '—';
      row.appendChild(remainingColumns);
      reportRows.appendChild(row);
    });
  }

  if (reportResultsTableWrap) reportResultsTableWrap.hidden = reports.length === 0;
  if (reportResultsNote) reportResultsNote.hidden = reports.length === 0;
  const pdfButton = document.getElementById('dailyReportPdfButton');
  if (pdfButton) pdfButton.hidden = reports.length === 0;
  if (reportSearchStatus) {
    reportSearchStatus.textContent = reports.length
      ? `Showing ${reports.length} attendance report${reports.length === 1 ? '' : 's'} from ${startDate} to ${endDate}.`
      : `No attendance reports found from ${startDate} to ${endDate}.`;
  }
}

reportRows?.addEventListener('click', async event => {
  const button = event.target.closest('[data-delete-report]');
  if (!button || currentRole !== 'head') return;
  const report = submittedReports.find(item => item.id === button.dataset.deleteReport);
  if (!report || !await confirmAction(`The attendance report for ${report.date} and its linked meal-use and fund expenditure records will be deleted from school portal.`)) return;
  const reportId = report.id;
  const linkedStock = stockTransactions.filter(item => item.reportId === reportId);
  const linkedFunds = fundTransactions.filter(item => item.reportId === reportId);
  showSheetsProcessing('Deleting the attendance report and its linked daily meal-use and fund expenditure records from school portal…');
  try {
    const deletions = [deleteOperationalRecordFromSheets('Attendance', report)];
    linkedStock.forEach(transaction => deletions.push(deleteOperationalRecordFromSheets('Stock', transaction)));
    linkedFunds.forEach(transaction => deletions.push(deleteOperationalRecordFromSheets(
      transaction.type === 'Banana Fund' ? 'BananaFund' : 'Funds', transaction
    )));
    await Promise.all(deletions);
    submittedReports.splice(submittedReports.indexOf(report), 1);
    stockTransactions.splice(0, stockTransactions.length, ...stockTransactions.filter(item => item.reportId !== reportId));
    fundTransactions.splice(0, fundTransactions.length, ...fundTransactions.filter(item => item.reportId !== reportId));
    renderStockLedger();
    renderFundLedger();
    renderDashboardSummary();
    updateReportDateStatus();
    renderReportsForRange(reportStartDate.value, reportEndDate.value);
    showSheetActionNotice('success', 'Deleted successfully', 'The attendance report and its linked daily meal-use and fund expenditure records were deleted from school portal.');
  } catch (error) {
    try { await loadOperationalDataFromSheets(); } catch (refreshError) { /* Keep the current view if a refresh is unavailable. */ }
    showSheetActionNotice('error', 'Deletion not confirmed', error.message || 'school portal did not confirm every deletion. Refresh the registers before retrying.');
  } finally {
    hideSheetsProcessing();
  }
});

document.getElementById('dailyReportPdfButton')?.addEventListener('click', downloadDailyAttendancePdf);

function downloadDailyAttendancePdf() {
  const startDate = reportStartDate?.value;
  const endDate = reportEndDate?.value;
  if (!startDate || !endDate) return;
  const reports = readSharedData('schoolMealReports', submittedReports)
    .filter(report => report.date >= startDate && report.date <= endDate)
    .sort((first, second) => first.date.localeCompare(second.date));
  if (!reports.length) return;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const rows = reports.map(report => `<tr>
    <td>${escape(report.date)}</td>
    <td>${escape(report.classCounts?.[0] ?? '—')}</td>
    <td>${escape(report.classCounts?.[1] ?? '—')}</td>
    <td>${escape(report.classCounts?.[2] ?? '—')}</td>
    <td>${report.served === 'Yes' ? Number(report.total) || 0 : '—'}</td>
    <td>${escape(report.bananaCount ?? '—')}</td>
    <td>${escape(report.grain || '—')}</td>
    <td>${(Number(report.grainKg) || 0).toFixed(3)}</td>
    <td>${escape(report.menu || '—')}</td>
    <td>${escape(report.served || '—')}</td>
    <td>${escape(report.served === 'No' ? report.reason || '—' : '—')}</td>
  </tr>`).join('');
  const totalServed = reports.reduce((sum, report) => sum + (report.served === 'Yes' ? Number(report.total) || 0 : 0), 0);
  const html = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Daily Attendance Report</title><style>
    @page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{margin:0;color:#18324d;font-family:Arial,Helvetica,sans-serif}.report{border:1px solid #9eb5ca;padding:18px 20px}.masthead{display:flex;align-items:center;gap:14px;padding-bottom:12px;border-bottom:3px solid #1764b1}.seal{display:grid;place-items:center;width:48px;height:48px;border:2px solid #1764b1;border-radius:50%;color:#1764b1;font-size:23px;font-weight:bold}.school h1{margin:0;color:#123b64;font-size:20px}.school p{margin:4px 0 0;color:#526a81;font-size:11px}.tag{margin-left:auto;color:#1764b1;font-size:10px;font-weight:bold;letter-spacing:1px;text-align:right}.title{text-align:center;margin:16px 0 5px;font-size:18px;color:#123b64}.range{text-align:center;margin:0 0 14px;color:#526a81;font-size:11px}.summary{display:flex;justify-content:space-between;margin:0 0 12px;padding:9px 12px;background:#edf5fc;border-left:4px solid #1764b1;font-size:11px;font-weight:bold}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:9px}th{background:#164d7a;color:#fff;font-size:8px}th,td{border:1px solid #aebdcc;padding:6px 4px;text-align:center;vertical-align:middle;overflow-wrap:anywhere}tbody tr:nth-child(even){background:#f4f8fb}td:nth-child(9),td:last-child{text-align:left}.signatures{display:flex;justify-content:space-between;margin:48px 24px 0;color:#253d55;font-size:11px;font-weight:bold}.signatures span{min-width:170px;border-top:1px solid #526a81;padding-top:6px;text-align:center}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}.report{border:0;padding:0}}
         </style></head><body><main class="report"><header class="masthead"><div class="seal">P</div><div class="school"><h1>Private MDM Management Portal</h1><p>Independent school meal reporting tool · Not affiliated with a government department</p></div><div class="tag">PRIVATE PORTAL<br>DAILY MID-DAY MEAL</div></header><h2 class="title">Daily Attendance &amp; Meal Service Report</h2><p class="range">Reporting period: ${escape(startDate)} to ${escape(endDate)}</p><div class="summary"><span>Attendance reports: ${reports.length}</span><span>Total beneficiaries served: ${totalServed}</span><span>Classes 6th–8th</span></div><table><thead><tr><th>Date</th><th>Class 6</th><th>Class 7</th><th>Class 8</th><th>Total present</th><th>Banana students</th><th>Grain</th><th>Grain used (kg)</th><th>Today's menu</th><th>Meal served</th><th>Reason if not served</th></tr></thead><tbody>${rows}</tbody></table><div class="signatures"><span>Mid-Day-Meal Incharge</span><span>School Head</span></div></main></body></html>`;
  openReportForPdf(html, `Daily Attendance ${startDate} to ${endDate}`);
}

function menuForDate(value) {
  if (!value) return 'Select a report date';
  const day = new Date(`${value}T12:00:00`).getDay();
  if (day === 0) return 'School holiday';
  const card = document.querySelector(`.menu-card[data-day="${day}"]`);
  return card?.querySelector('h3')?.textContent.trim() || 'Menu not listed';
}

function dashboardMenuForDate(value) {
  if (!value) return 'ਮੀਨੂ ਉਪਲਬਧ ਨਹੀਂ';
  const day = new Date(`${value}T12:00:00`).getDay();
  if (day === 0) return 'ਸਕੂਲ ਦੀ ਛੁੱਟੀ';
  const card = document.querySelector(`.menu-card[data-day="${day}"]`);
  return card?.querySelector('.meal-punjabi')?.textContent.trim() || 'ਮੀਨੂ ਦਰਜ ਨਹੀਂ';
}

function updateAttendanceEnrollmentLimits() {
  const classNames = ['6th', '7th', '8th'];
  attendanceInputs.forEach((input, index) => {
    const limit = Number(registeredClassCounts[index]) || 0;
    input.max = String(limit);
    input.setCustomValidity('');
    input.placeholder = `Maximum ${limit}`;
    input.setAttribute('aria-label', `Class ${classNames[index]} students present; maximum ${limit}`);
  });
}

function updateTotals() {
  const served = servedSelect.value === 'Yes';
  const counts = served ? attendanceInputs.map(input => Number(input.value) || 0) : [0, 0, 0];
  const total = counts.reduce((sum, count) => sum + count, 0);
  const grainKg = total * 0.15;
  if (mealExpenseInput) mealExpenseInput.value = (served ? total * MEAL_EXPENSE_PER_STUDENT : 0).toFixed(2);
  const isBananaDay = reportDate.value && new Date(`${reportDate.value}T12:00:00`).getDay() === bananaDistributionDay;
  const showBananaCount = served && isBananaDay;
  if (bananaAttendanceField) bananaAttendanceField.hidden = !showBananaCount;
  if (bananaExpenseField) bananaExpenseField.hidden = !showBananaCount;
  if (bananaExpenseInput) {
    bananaExpenseInput.disabled = !showBananaCount;
    bananaExpenseInput.value = showBananaCount
      ? (Number(bananaCountInput?.value) || 0) * BANANA_EXPENSE_PER_STUDENT
      : '0';
  }
  if (bananaCountInput) {
    bananaCountInput.disabled = !showBananaCount;
    bananaCountInput.required = showBananaCount;
    bananaCountInput.max = String(total);
    if (!showBananaCount) bananaCountInput.value = '';
    bananaCountInput.setCustomValidity(Number(bananaCountInput.value) > total ? 'Banana students cannot exceed total students present.' : '');
  }
  if (totalOutput) {
    const grainName = grainSelect.value || 'Grain';
    totalOutput.textContent = `Total present: ${total} / ${registeredStudentTotal} · ${grainName} required: ${grainKg.toFixed(3)} kg (${total} × 0.150 kg)`;
  }
  if (todayMenu) todayMenu.value = menuForDate(reportDate.value);
}

function reportAlreadySubmitted(date) {
  return submittedReports.some(report => report.date === date);
}

function updateReportDateStatus() {
  if (!reportDate || !formStatus) return;
  const alreadySubmitted = reportAlreadySubmitted(reportDate.value);
  formStatus.textContent = alreadySubmitted
    ? 'Report already submitted for this date. You can submit attendance for another date.'
    : '';
  formStatus.hidden = !alreadySubmitted;
  formStatus.classList.toggle('form-status-success', alreadySubmitted);
  if (dailyForm) dailyForm.hidden = alreadySubmitted;
}

if (reportDate) {
  reportDate.value = localDateString();
  reportDate.addEventListener('change', () => {
    updateTotals();
    updateReportDateStatus();
  });
  updateReportDateStatus();
}

function setAttendanceEnabled(enabled) {
  updateAttendanceEnrollmentLimits();
  attendanceInputs.forEach(input => {
    input.required = enabled;
    input.disabled = !enabled;
    if (!enabled) input.value = '';
  });
  if (attendanceFields) attendanceFields.hidden = !enabled;
  updateTotals();
}

servedSelect?.addEventListener('change', () => {
  setAttendanceEnabled(servedSelect.value === 'Yes');
  if (grainSelect) {
    grainSelect.required = servedSelect.value !== 'No';
    if (servedSelect.value === 'No') grainSelect.value = 'Not Applicable';
    else if (grainSelect.value === 'Not Applicable') grainSelect.value = '';
  }
  updateTotals();
  if (servedSelect.value === 'No') {
    reasonInput.value = '';
    reasonDialog.showModal();
    reasonInput.focus();
  }
});

attendanceInputs.forEach(input => input.addEventListener('input', () => {
  const total = attendanceInputs.reduce((sum, field) => sum + (Number(field.value) || 0), 0);
  attendanceInputs.forEach(field => field.setCustomValidity(''));
  const classNames = ['6th', '7th', '8th'];
  const overLimitIndex = attendanceInputs.findIndex((field, index) => Number(field.value) > registeredClassCounts[index]);
  if (overLimitIndex !== -1) {
    attendanceInputs[overLimitIndex].setCustomValidity(`Class ${classNames[overLimitIndex]} attendance cannot exceed ${registeredClassCounts[overLimitIndex]}.`);
  } else if (total > registeredStudentTotal) {
    input.setCustomValidity(`Total students present cannot be more than ${registeredStudentTotal}.`);
  }
  updateTotals();
}));

bananaCountInput?.addEventListener('input', () => {
  const total = attendanceInputs.reduce((sum, input) => sum + (Number(input.value) || 0), 0);
  bananaCountInput.setCustomValidity(Number(bananaCountInput.value) > total ? 'Banana students cannot exceed total students present.' : '');
  updateTotals();
});

grainSelect?.addEventListener('change', updateTotals);
setAttendanceEnabled(false);
updateTotals();

function renderDashboardSummary() {
  const today = localDateString();
  const latestEnrollment = currentSchoolStudentEnrollments()
    .sort((first, second) => second.academicYear.localeCompare(first.academicYear))[0];
  if (latestEnrollment) {
    registeredStudentTotal = Number(latestEnrollment.total) || 0;
    registeredClassCounts = latestEnrollment.classCounts || [0, 0, 0];
  }
  const todayReport = [...submittedReports].reverse()
    .map(normalizeAttendanceReport)
    .find(report => report.date === today);
  const servedToday = /^yes$/i.test(String(todayReport?.served ?? '').trim());
  const todayPresent = todayReport
    ? (Number(todayReport.total) || todayReport.classCounts.reduce((sum, count) => sum + count, 0))
    : 0;
  const dashboardPresent = document.getElementById('dashboardPresent');
  const dashboardMeals = document.getElementById('dashboardMeals');
  const dashboardAbsent = document.getElementById('dashboardAbsent');
  const dashboardMeal = document.getElementById('todayDashboardMeal');
  const reportStatusCard = document.getElementById('dashboardReportStatus');
  const reportStatusTitle = document.getElementById('dashboardReportStatusTitle');
  const reportStatusMessage = document.getElementById('dashboardReportStatusMessage');
  const reportStatusBadge = document.getElementById('dashboardReportStatusBadge');
  const reportStatusIcon = document.getElementById('dashboardReportStatusIcon');
  const isTodayReportSubmitted = Boolean(todayReport);
  if (reportStatusCard) {
    reportStatusCard.classList.toggle('is-submitted', isTodayReportSubmitted);
    reportStatusCard.classList.toggle('is-pending', !isTodayReportSubmitted);
  }
  if (reportStatusTitle) reportStatusTitle.textContent = isTodayReportSubmitted ? "Today's report is submitted" : "Today's report is pending";
  if (reportStatusMessage) reportStatusMessage.textContent = isTodayReportSubmitted
    ? 'Attendance and meal details are recorded for today.'
    : "Submit today's report to complete meal reporting.";
  if (reportStatusBadge) reportStatusBadge.textContent = isTodayReportSubmitted ? 'SUBMITTED' : 'PENDING';
  if (reportStatusIcon) reportStatusIcon.textContent = isTodayReportSubmitted ? '✓' : '⌛';
  if (dashboardPresent) dashboardPresent.textContent = servedToday ? String(todayPresent) : todayReport?.served === 'No' ? '—' : '—';
  if (dashboardMeals) dashboardMeals.textContent = todayReport ? (servedToday ? String(todayPresent) : '0') : '—';
  if (dashboardAbsent) dashboardAbsent.textContent = servedToday ? String(Math.max(0, registeredStudentTotal - todayPresent)) : '—';
  const totalDisplay = document.getElementById('totalStudentsDisplay');
  const enrollmentDetails = document.getElementById('dashboardEnrollmentDetails');
  const totalInput = document.getElementById('studentTotalInput');
  if (totalDisplay) totalDisplay.textContent = String(registeredStudentTotal);
  if (enrollmentDetails) {
    enrollmentDetails.textContent = latestEnrollment
      ? `F.Y. ${latestEnrollment.academicYear} · Class 6: ${latestEnrollment.classCounts[0]} · Class 7: ${latestEnrollment.classCounts[1]} · Class 8: ${latestEnrollment.classCounts[2]}`
      : 'No student enrollment saved yet';
  }
  const totalBasis = document.getElementById('studentTotalBasis');
  if (totalBasis) totalBasis.textContent = `Based on ${registeredStudentTotal} enrolled students`;
  if (totalInput && document.activeElement !== totalInput) totalInput.value = String(registeredStudentTotal);
  if (dashboardMeal) dashboardMeal.textContent = dashboardMenuForDate(today);

     const wheatBalance = document.getElementById('dashboardOpeningWheat');
   const riceBalance = document.getElementById('dashboardOpeningRice');
   const fundAmount = document.getElementById('dashboardOpeningFund');
   const bananaFundAmount = document.getElementById('dashboardOpeningBananaFund');
   // Show this month's closing balance, which carries forward as next month's opening.
   const currentMonthKey = today.slice(0, 7);
   const currentMonthEnd = monthDateBounds(currentMonthKey).end;
   const dashboardBalances = calculateMonthlyBalances(currentMonthKey, currentMonthEnd);
   const currentMonthReports = submittedReports
     .map(normalizeAttendanceReport)
     .filter(report => report.date >= `${currentMonthKey}-01` && report.date <= currentMonthEnd);
   applyAttendanceBasedMonthlyExpenditure(dashboardBalances, currentMonthReports);


// Update Dashboard balances
if (wheatBalance) {
  wheatBalance.textContent =
    `${dashboardBalances.Wheat.closing.toFixed(3)} kg`;
}

if (riceBalance) {
  riceBalance.textContent =
    `${dashboardBalances.Rice.closing.toFixed(3)} kg`;
}

if (fundAmount) {
  fundAmount.textContent =
    `₹${dashboardBalances.Fund.closing.toFixed(2)}`;
}

if (bananaFundAmount) {
  bananaFundAmount.textContent =
    `₹${dashboardBalances['Banana Fund'].closing.toFixed(2)}`;
}
}

const sheetsProcessingDialog = document.createElement('dialog');
sheetsProcessingDialog.className = 'sheets-processing-dialog';
sheetsProcessingDialog.setAttribute('aria-labelledby', 'sheetsProcessingTitle');
sheetsProcessingDialog.setAttribute('aria-describedby', 'sheetsProcessingMessage');
sheetsProcessingDialog.innerHTML = '<div class="sheets-processing-content"><span class="sheets-processing-orbit" aria-hidden="true"><span>☁</span></span><p class="eyebrow">SECURE SCHOOL DATA SERVICE SYNC</p><h2 id="sheetsProcessingTitle">Please wait…</h2><p id="sheetsProcessingMessage" role="status" aria-live="polite">Your attendance report is being saved.</p><div class="sheets-processing-bar" aria-hidden="true"><span></span></div><small>Keep this page open while your report is processed.</small></div>';
document.body.appendChild(sheetsProcessingDialog);
sheetsProcessingDialog.addEventListener('cancel', event => event.preventDefault());

function showSheetsProcessing(message) {
  const messageElement = document.getElementById('sheetsProcessingMessage');
  if (messageElement) messageElement.textContent = message;
  if (!sheetsProcessingDialog.open) sheetsProcessingDialog.showModal();
}

function hideSheetsProcessing() {
  if (sheetsProcessingDialog.open) sheetsProcessingDialog.close();
}

const sheetActionDialog = document.getElementById('sheetActionDialog');
function showSheetActionNotice(kind, title, message) {
  if (!sheetActionDialog) return;
  sheetActionDialog.classList.toggle('is-error', kind === 'error');
  document.getElementById('sheetActionIcon').textContent = kind === 'error' ? '!' : '✓';
  document.getElementById('sheetActionEyebrow').textContent = kind === 'error' ? 'SCHOOL DATA SERVICE ACTION FAILED' : 'SCHOOL DATA SERVICE UPDATED';
  document.getElementById('sheetActionTitle').textContent = title;
  document.getElementById('sheetActionMessage').textContent = message;
  if (!sheetActionDialog.open) sheetActionDialog.showModal();
}

document.getElementById('closeSheetActionDialog')?.addEventListener('click', () => sheetActionDialog?.close());
sheetActionDialog?.addEventListener('click', event => {
  if (event.target === sheetActionDialog) sheetActionDialog.close();
});

async function deleteOperationalRecordFromSheets(module, record) {
  const { token, schoolCode } = currentSheetsCredentials();
  if (!token || !schoolCode) throw new Error('Sign in with your school portal school account before deleting records.');
  if (record?.schoolId && String(record.schoolId) !== schoolCode) {
    throw new Error('This record is not linked to the signed-in school and cannot be deleted.');
  }
  const recordId = String(record?.id || record?.RecordID || record?.recordId || '').trim();
  if (!recordId) throw new Error('This entry has no school portal RecordID. Reload the register and try again.');

  // Finish any pending full-ledger save before deleting, so it cannot recreate the row.
  await operationalSyncQueue.catch(() => {});
  const list = await googleSheetsRequest({ action: 'listRecords', token, module, schoolCode });
  const rows = Array.isArray(list.records) ? list.records : [];
  const matchesRecord = row => {
    const data = row?.data && typeof row.data === 'object' ? row.data : {};
    const possibleIds = [
      row?.recordId, data.id, data.RecordID, data.recordId, data.reportId
    ].filter(value => value !== undefined && value !== null && String(value).trim());
    return possibleIds.some(value => String(value).trim() === recordId);
  };
  const savedRow = rows.find(matchesRecord);
  if (!savedRow) {
    operationalRecordsByModule.set(`${schoolCode}:${module}`, new Map(rows.map(row => [String(row.recordId), row])));
    return; // The record is already absent from the school portal.
  }

  const canonicalRecordId = String(savedRow.recordId || savedRow.RecordID || savedRow.recordID || recordId).trim();
  await googleSheetsRequest({
    action: 'deleteRecord', token, module, schoolCode, schoolId: schoolCode,
    recordId: canonicalRecordId,
    recordID: canonicalRecordId,
    RecordID: canonicalRecordId,
    id: canonicalRecordId
  });

  const verification = await googleSheetsRequest({ action: 'listRecords', token, module, schoolCode });
  const remainingRows = Array.isArray(verification.records) ? verification.records : [];
  if (remainingRows.some(row => String(row.recordId || '').trim() === canonicalRecordId || matchesRecord(row))) {
    throw new Error('The school portal still lists this fund/stock record after the delete request. Refresh the register or contact the department.');
  }
  operationalRecordsByModule.set(`${schoolCode}:${module}`, new Map(remainingRows.map(row => [String(row.recordId), row])));
}

async function saveAttendanceReportToSheets(report) {
  const { token, schoolCode } = currentSheetsCredentials();
  if (!token || !schoolCode) throw new Error('Sign in with your school portal school account before submitting attendance.');
  const recordId = report.id;
  const data = {
    ...report,
    id: recordId,
    RecordID: recordId,
    SchoolCode: schoolCode,
    schoolCode,
    schoolId: schoolCode,
    UDISECode: schoolCode,
    udiseCode: schoolCode,
    DateKey: report.date
  };
  await googleSheetsRequest({ action: 'saveRecord', token, module: 'Attendance', schoolCode, data });
  report.schoolId = schoolCode;
  const cacheKey = `${schoolCode}:Attendance`;
  let savedById = operationalRecordsByModule.get(cacheKey);
  if (!savedById) {
    savedById = new Map();
    operationalRecordsByModule.set(cacheKey, savedById);
  }
  savedById.set(recordId, { recordId, data });
}

let dailyReportSubmitting = false;

async function submitDailyReport(reason = '') {
  const data = new FormData(dailyForm);
  const date = data.get('reportDate');
  if (dailyReportSubmitting) return;
  if (reportAlreadySubmitted(date)) {
    formStatus.textContent = 'Report already submitted for this date. You can submit attendance for another date.';
    formStatus.hidden = false;
    formStatus.classList.add('form-status-success');
    dailyForm.hidden = true;
    return;
  }

  dailyReportSubmitting = true;
  const submitButton = dailyForm.querySelector('[type="submit"]');
  if (submitButton) submitButton.disabled = true;
  showSheetsProcessing('Checking school portal for an existing report, then saving your attendance.');
  try {
    await refreshAttendanceFromSheets();
    if (reportAlreadySubmitted(date)) {
      formStatus.textContent = 'Report already submitted for this date. You can submit attendance for another date.';
      formStatus.hidden = false;
      formStatus.classList.add('form-status-success');
      dailyForm.hidden = true;
      return;
    }

    const served = data.get('mealServed');
    const counts = served === 'Yes'
      ? [Number(data.get('class6')), Number(data.get('class7')), Number(data.get('class8'))]
      : [null, null, null];
    const total = counts.reduce((sum, count) => sum + (count || 0), 0);
    const grain = data.get('grainType');
    const grainKg = served === 'Yes' ? total * 0.15 : 0;
    const mealExpense = served === 'Yes' ? Number(data.get('mealExpense')) || 0 : 0;
    const bananaExpense = served === 'Yes' && bananaExpenseInput && !bananaExpenseInput.disabled
      ? Number(data.get('bananaExpense')) || 0
      : 0;
    const bananaCount = served === 'Yes' && bananaCountInput?.value !== '' ? Number(bananaCountInput.value) : null;
    formStatus.textContent = '';
    formStatus.hidden = true;
    formStatus.classList.remove('form-status-success');
    const menu = menuForDate(date);
    const { schoolCode } = currentSheetsCredentials();
    const reportId = `report-${schoolCode}-${date}-${Date.now()}-${generateRecordID()}`;
    const report = { id: reportId, createdBy: currentRole, schoolId: schoolCode, date, grain, served, reason, classCounts: counts, total, grainKg, menu, bananaCount, bananaExpense };
    document.getElementById('sheetsProcessingMessage').textContent = 'Saving your attendance report as a new school portal record…';
    await saveAttendanceReportToSheets(report);
    submittedReports.push(report);

    if (served === 'Yes' && grainKg > 0) addStockTransaction(date, 'Meal consumption', grain, -grainKg, { createdBy: currentRole, reportId });
    if (served === 'Yes' && (mealExpense > 0 || bananaExpense > 0)) {
      if (mealExpense > 0) fundTransactions.push({ id: `fund-${reportId}-meal`, date, type: 'Fund', amount: -mealExpense, details: 'Daily meal expenditure', createdBy: currentRole, reportId, schoolId: schoolCode });
      if (bananaExpense > 0) fundTransactions.push({ id: `fund-${reportId}-banana`, date, type: 'Banana Fund', amount: -bananaExpense, details: 'Banana expenditure', createdBy: currentRole, reportId, schoolId: schoolCode });
      saveSharedData('schoolMealFunds', fundTransactions);
      renderFundLedger();
    }
    renderDashboardSummary();
    dailyForm.reset();
    reportDate.value = date;
    setAttendanceEnabled(false);
    updateReportDateStatus();
    if (successDialog?.showModal) successDialog.showModal();
    else window.alert('Your report is submitted successfully!');
  } finally {
    hideSheetsProcessing();
    dailyReportSubmitting = false;
    if (submitButton) submitButton.disabled = false;
  }
}

if (dailyForm) {
  dailyForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!dailyForm.reportValidity()) return;
    if (reportAlreadySubmitted(reportDate.value)) {
      updateReportDateStatus();
      return;
    }
    if (servedSelect.value === 'No') {
      if (!reasonInput.value.trim()) {
        reasonDialog.showModal();
        reasonInput.focus();
        return;
      }
      reasonDialog.close();
      try {
        await submitDailyReport(reasonInput.value.trim());
      } catch (error) {
        formStatus.textContent = error.message || 'Attendance could not be saved to school portal.';
      }
      return;
    }
    const total = attendanceInputs.reduce((sum, input) => sum + (Number(input.value) || 0), 0);
    if (total > registeredStudentTotal) {
      attendanceInputs[0].setCustomValidity(`Total students present cannot be more than ${registeredStudentTotal}.`);
      attendanceInputs[0].reportValidity();
      return;
    }
    if (Number(bananaCountInput?.value) > total) {
      bananaCountInput.setCustomValidity('Banana students cannot exceed total students present.');
      bananaCountInput.reportValidity();
      return;
    }
    try {
      await submitDailyReport();
    } catch (error) {
      formStatus.textContent = error.message || 'Attendance could not be saved to school portal.';
    }
  });
}

if (reasonForm) {
  reasonForm.addEventListener('submit', async event => {
    event.preventDefault();
    const reason = reasonInput.value.trim();
    if (!reason) {
      reasonInput.setCustomValidity('Please enter a reason before submitting.');
      reasonInput.reportValidity();
      return;
    }
    reasonInput.setCustomValidity('');
    reasonDialog.close();
    if (dailyForm.reportValidity()) {
      try {
        await submitDailyReport(reason);
      } catch (error) {
        formStatus.textContent = error.message || 'Attendance could not be saved to school portal.';
      }
    }
  });
}

reasonInput?.addEventListener('input', () => reasonInput.setCustomValidity(''));
document.getElementById('cancelReason')?.addEventListener('click', () => {
  reasonDialog.close();
  servedSelect.value = '';
  setAttendanceEnabled(false);
});
document.getElementById('closeSuccess')?.addEventListener('click', () => successDialog.close());

const downloadMonthReport = document.getElementById('downloadMonthReport');
const monthReportSection = document.getElementById('monthlyReportSection');
const monthReportForm = document.getElementById('monthReportForm');
const reportMonth = document.getElementById('reportMonth');
const reportYear = document.getElementById('reportYear');
const monthReportProcessingDialog = document.getElementById('monthReportProcessingDialog');
const monthReportStatus = document.getElementById('monthReportStatus');
const monthlyReportResults = document.getElementById('monthlyReportResults');
const monthlyReportSummaryRows = document.getElementById('monthlyReportSummaryRows');
const monthlyReportPreview = document.getElementById('monthlyReportPreview');
const downloadMonthExcel = document.getElementById('downloadMonthExcel');
const downloadMonthPdf = document.getElementById('downloadMonthPdf');
const downloadFruitExcelButton = document.getElementById('downloadFruitExcel');
const downloadFruitPdfButton = document.getElementById('downloadFruitPdf');
const fruitReportPreview = document.getElementById('fruitReportPreview');

function markFruitHolidaysNil() {
  if (!fruitReportPreview) return;
  const reports = readSharedData('schoolMealReports', submittedReports);
  fruitReportPreview.querySelectorAll('tbody tr').forEach(row => {
    const cells = [...row.cells];
    if (cells.length < 2) return;
    const dateText = cells[0].textContent.trim();
    const isoDateMatch = dateText.match(/\b\d{4}-\d{2}-\d{2}\b/);
    const dayFirstMatch = dateText.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
    const isoDate = isoDateMatch?.[0] || (dayFirstMatch
      ? `${dayFirstMatch[3]}-${dayFirstMatch[2].padStart(2, '0')}-${dayFirstMatch[1].padStart(2, '0')}`
      : '');
    if (!isoDate || new Date(`${isoDate}T12:00:00`).getDay() !== bananaDistributionDay) return;
    const dailyReport = reports.find(report => report.date === isoDate);
    if (!dailyReport || dailyReport.served !== 'Yes') {
      cells.slice(1).forEach(cell => {
        if (cell.textContent.trim() !== 'NIL') cell.textContent = 'NIL';
      });
    }
  });
}

if (fruitReportPreview && window.MutationObserver) {
  new MutationObserver(markFruitHolidaysNil).observe(fruitReportPreview, { childList: true, subtree: true });
}
const mealReportDownloads = document.getElementById('mealReportDownloads');
const fruitReportDownloads = document.getElementById('fruitReportDownloads');
const monthlyReportNote = document.getElementById('monthlyReportNote');
const monthlySchoolDetailsForm = document.getElementById('monthlySchoolDetailsForm');
const monthlyDetailsStatus = document.getElementById('monthlyDetailsStatus');
let preparedMonthKey = '';
let preparedMonthlyReports = [];
let preparedMonthlyDetails = {};
let preparedBalances = {};

if (reportMonth && reportYear) {
  const currentYear = Number(localDateString().slice(0, 4));
  for (let year = currentYear - 10; year <= currentYear + 1; year += 1) {
    const option = document.createElement('option');
    option.value = String(year);
    option.textContent = String(year);
    reportYear.appendChild(option);
  }
  reportMonth.value = localDateString().slice(5, 7);
  reportYear.value = String(currentYear);
}

document.getElementById('sidebarReportsButton')?.addEventListener('click', () => downloadMonthReport?.click());
document.getElementById('sidebarLogoutButton')?.addEventListener('click', () => logoutButton?.click());
downloadMonthReport?.addEventListener('click', () => {
  if (!monthReportSection) return;
  pageSections.forEach(section => { section.hidden = section !== monthReportSection; });
  monthReportSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

function readMonthlyDetails() {
  return cachedMonthlyDetails;
}

function readMonthlyUnlockRequest() {
  return cachedMonthlyUnlockRequest;
}

function renderMonthlyUnlockControls() {
  const request = readMonthlyUnlockRequest();
  const details = readMonthlyDetails();
  const hasDetails = Boolean(details);
  const unlockedValue = details?.detailsUnlocked ?? details?.DetailsUnlocked;
  const detailsUnlocked = unlockedValue === true || /^(true|1|yes)$/i.test(String(unlockedValue || ''));
  const canEdit = currentRole === 'head' && (!hasDetails || detailsUnlocked);
  const requestPanel = document.getElementById('monthlyUnlockRequestPanel');
  const requestButton = document.getElementById('requestMonthlyUnlock');
  const approvalPanel = document.getElementById('monthlyUnlockApprovalPanel');
  const approvalButton = document.getElementById('approveMonthlyUnlock');
  const requestStatus = document.getElementById('monthlyUnlockRequestStatus');
  const approvalStatus = document.getElementById('monthlyUnlockApprovalStatus');
  const lockButton = document.getElementById('lockMonthlySchoolDetails');

  monthlySchoolDetailsForm?.querySelectorAll('input, textarea').forEach(field => { field.disabled = !canEdit; });
  if (lockButton) lockButton.hidden = !canEdit;
  if (requestPanel) requestPanel.hidden = !hasDetails || currentRole !== 'incharge';
  if (requestButton) requestButton.hidden = !hasDetails || Boolean(request) || detailsUnlocked;
  if (requestStatus) requestStatus.textContent = request
    ? 'Unlock request sent to the School Head. Please wait for approval.'
    : detailsUnlocked ? 'The School Head approved the unlock. These are the latest saved details; they remain read-only for Incharge accounts.' : '';
  if (approvalPanel) approvalPanel.hidden = !hasDetails || currentRole !== 'head';
  if (approvalButton) approvalButton.hidden = !hasDetails || detailsUnlocked;
  if (approvalStatus) approvalStatus.textContent = request
    ? `Unlock request received${request.requestedAt ? ` on ${new Date(request.requestedAt).toLocaleString()}` : ''}.`
    : detailsUnlocked ? 'Monthly details are unlocked for editing.' : 'No unlock request is pending. You can unlock the details directly.';
}

function enableMonthlyDetailsEditing() {
  if (currentRole !== 'head') return;
  if (monthlyDetailsStatus) monthlyDetailsStatus.textContent = 'Monthly details are unlocked. Update them and save again to lock your changes.';
  renderMonthlyUnlockControls();
}

function setMonthlyDetailsLocked(details) {
  if (!monthlySchoolDetailsForm || !details) return;
  Object.entries(details).forEach(([name, value]) => {
    const field = monthlySchoolDetailsForm.elements.namedItem(name);
    if (field) field.value = String(value ?? '');
  });
  const unlockedValue = details.detailsUnlocked ?? details.DetailsUnlocked;
  const detailsUnlocked = unlockedValue === true || /^(true|1|yes)$/i.test(String(unlockedValue || ''));
  if (monthlyDetailsStatus) monthlyDetailsStatus.textContent = detailsUnlocked
    ? currentRole === 'head' ? 'Monthly details are unlocked for editing.' : 'The School Head has unlocked these details. They are shown read-only to Incharge accounts.'
    : 'School details are saved and locked for monthly reports.';
  renderMonthlyUnlockControls();
}

const savedMonthlyDetails = readMonthlyDetails();
if (savedMonthlyDetails) setMonthlyDetailsLocked(savedMonthlyDetails);
renderMonthlyUnlockControls();
document.getElementById('requestMonthlyUnlock')?.addEventListener('click', async event => {
  if (currentRole !== 'incharge' || !readMonthlyDetails()) return;
  const button = event.currentTarget;
  button.disabled = true;
  const request = {
    requestedAt: new Date().toISOString(),
    requestedBy: inchargeDetails.name || 'Mid-Day-Meal Incharge',
    requestedByUserId: signedInSchoolUser?.userId || ''
  };
  try {
    const updatedDetails = { ...readMonthlyDetails(), unlockRequest: request, detailsUnlocked: false };
    await saveMonthlyDetailsToSheets(updatedDetails);
    cachedMonthlyDetails = updatedDetails;
    cachedMonthlyUnlockRequest = request;
    renderMonthlyUnlockControls();
  } catch (error) {
    if (monthlyDetailsStatus) monthlyDetailsStatus.textContent = error.message || 'Could not send the unlock request to school portal.';
  } finally {
    button.disabled = false;
  }
});
document.getElementById('approveMonthlyUnlock')?.addEventListener('click', async event => {
  if (currentRole !== 'head' || !readMonthlyDetails()) return;
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const updatedDetails = { ...readMonthlyDetails(), unlockRequest: null, detailsUnlocked: true };
    await saveMonthlyDetailsToSheets(updatedDetails);
    cachedMonthlyDetails = updatedDetails;
    cachedMonthlyUnlockRequest = null;
    enableMonthlyDetailsEditing();
  } catch (error) {
    if (monthlyDetailsStatus) monthlyDetailsStatus.textContent = error.message || 'Could not unlock monthly details in school portal.';
  } finally {
    button.disabled = false;
  }
});
monthlySchoolDetailsForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (currentRole !== 'head') {
    if (monthlyDetailsStatus) monthlyDetailsStatus.textContent = 'Only the School Head can save monthly details.';
    return;
  }
  if (!monthlySchoolDetailsForm.reportValidity()) return;
  const existingDetails = readMonthlyDetails();
  const existingDetailsUnlocked = existingDetails?.detailsUnlocked === true || /^(true|1|yes)$/i.test(String(existingDetails?.detailsUnlocked || ''));
  if (existingDetails && (currentRole !== 'head' || !existingDetailsUnlocked)) {
    setMonthlyDetailsLocked(existingDetails);
    return;
  }
  const data = new FormData(monthlySchoolDetailsForm);
  const details = Object.fromEntries(data.entries());
  details.bpeoName = String(details.bpeoName || '').trim();
  details.unlockRequest = null;
  details.detailsUnlocked = false;
  ['ifaBoys', 'ifaGirls', 'rbskBoys', 'rbskGirls', 'inspectionTaskForce', 'inspectionDistrict', 'inspectionBlock', 'inspectionSMC']
    .forEach(name => { details[name] = String(details[name] || '').trim(); });
  ['wpl1', 'wpl2', 'wpl3', 'wpl4'].forEach(name => { details[name] = String(details[name] || '').trim(); });
     details.otherDetails = String(details.otherDetails || '').trim();
   details.monthlyRemark = String(details.monthlyRemark || '').trim();
   try {
    await saveMonthlyDetailsToSheets(details);
    cachedMonthlyDetails = details;
    cachedMonthlyUnlockRequest = null;
    updateHeaderStaffIdentity();
    renderMonthlyUnlockControls();
  } catch (error) {
    if (monthlyDetailsStatus) monthlyDetailsStatus.textContent = error.message || 'Could not save details to school portal.';
    return;
  }
  setMonthlyDetailsLocked(details);
});

function punjabiMonthLabel(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const names = ['ਜਨਵਰੀ', 'ਫ਼ਰਵਰੀ', 'ਮਾਰਚ', 'ਅਪ੍ਰੈਲ', 'ਮਈ', 'ਜੂਨ', 'ਜੁਲਾਈ', 'ਅਗਸਤ', 'ਸਤੰਬਰ', 'ਅਕਤੂਬਰ', 'ਨਵੰਬਰ', 'ਦਸੰਬਰ'];
  return `${names[month - 1] || ''} ${year}`.trim();
}

function monthDateBounds(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return { start: `${monthKey}-01`, end: `${monthKey}-${String(lastDay).padStart(2, '0')}` };
}

function isAttendanceLedgerTransaction(item) {
  return Boolean(item.reportId || item.ReportID)
    || /meal consumption|daily meal expenditure|banana expenditure/i.test(
      String(item.activity ?? item.Activity ?? item.details ?? item.Details ?? '').trim()
    );
}

function calculateMonthlyBalances(monthKey, throughDate) {
  const { start, end } = monthDateBounds(monthKey);
  const periodEnd = throughDate && throughDate < end ? throughDate : end;
  const names = ['Wheat', 'Rice', 'Fund', 'Banana Fund'];
  const totals = Object.fromEntries(names.map(type => [type, { opening: 0, receipt: 0, expense: 0, closing: 0 }]));
  const transactions = [];
  const getDate = item => normalizeReportDate(item).slice(0, 10);
  const isOpeningEntry = item => /^opening(?:\s|$)/i.test([
    item.activity, item.Activity, item.details, item.Details, item.description, item.Description,
    item.purpose, item.Purpose, item.category, item.Category
  ].filter(Boolean).join(' ').trim());

  stockTransactions.forEach(item => {
    const grain = String(item.grain ?? item.Grain ?? '').trim().toLowerCase();
    if (grain === 'wheat' || grain === 'rice') {
      transactions.push({ type: grain[0].toUpperCase() + grain.slice(1), item, amount: Number(item.quantity ?? item.Quantity) || 0 });
    }
  });
  fundTransactions.forEach(item => {
    const type = String(item.type ?? item.Type ?? '').trim().toLowerCase() === 'banana fund' ? 'Banana Fund' : 'Fund';
    transactions.push({ type, item, amount: Number(item.amount ?? item.Amount) || 0 });
  });

  names.forEach(type => {
    const entries = transactions
      .filter(entry => entry.type === type && getDate(entry.item) && getDate(entry.item) <= periodEnd)
      .sort((a, b) => getDate(a.item).localeCompare(getDate(b.item)));
    const openings = entries.filter(entry => isOpeningEntry(entry.item));
    const baseOpening = openings[0];
    const openingDate = baseOpening ? getDate(baseOpening.item) : '';

    if (baseOpening) {
      if (openingDate < start) totals[type].opening = baseOpening.amount;
      else totals[type].opening = baseOpening.amount;
    }

    entries.forEach(entry => {
      if (isOpeningEntry(entry.item) || isAttendanceLedgerTransaction(entry.item)) return;
      const date = getDate(entry.item);
      if (openingDate && date < openingDate) return;
      if (date < start) totals[type].opening += entry.amount;
      else if (entry.amount >= 0) totals[type].receipt += entry.amount;
      else totals[type].expense += Math.abs(entry.amount);
    });

    // Daily attendance is the source of meal consumption; ignore linked ledger deductions
    // above so the same meal is never charged twice.
    submittedReports.forEach(saved => {
      const report = normalizeAttendanceReport(saved);
      if (!report.date || report.date > periodEnd || (openingDate && report.date < openingDate)) return;
      const consumption = getMonthlyMealConsumption([report]);
      if (report.date < start && String(report.served).trim().toLowerCase() === 'yes') {
        if (type === 'Wheat') totals[type].opening -= consumption.Wheat * 0.15;
        if (type === 'Rice') totals[type].opening -= consumption.Rice * 0.15;
        if (type === 'Fund') totals[type].opening -= consumption.Fund;
        if (type === 'Banana Fund') {
          const bananaCount = Number(report.bananaCount ?? report.BananaCount) || 0;
          const savedBananaExpense = report.bananaExpense ?? report.BananaExpense;
          const bananaExpense = savedBananaExpense !== undefined && savedBananaExpense !== null
            && savedBananaExpense !== '' && Number.isFinite(Number(savedBananaExpense))
            ? Number(savedBananaExpense)
            : bananaCount * BANANA_EXPENSE_PER_STUDENT;
          totals[type].opening -= bananaExpense;
        }
      }
    });
  });

  Object.values(totals).forEach(balance => {
    balance.opening = Math.round(balance.opening * 1000) / 1000;
    balance.closing = balance.opening + balance.receipt - balance.expense;
  });
  return totals;
}

function getMonthlyMealConsumption(reports) {
  const result = {
    Wheat: 0,
    Rice: 0,
    totalBeneficiaries: 0,
    Fund: 0
  };

  reports.forEach(report => {
    if (String(report.served).trim().toLowerCase() !== 'yes') return;

    const classTotal = Array.isArray(report.classCounts)
      ? report.classCounts.reduce(
          (sum, count) => sum + (Number(count) || 0), 0
        )
      : 0;

    const students = Number(report.total) || classTotal;
    if (students <= 0) return;

    const grain = String(report.grain || '').trim().toLowerCase();

    if (grain === 'wheat') {
      result.Wheat += students;
    } else if (grain === 'rice') {
      result.Rice += students;
    } else {
      return;
    }

    result.totalBeneficiaries += students;
  });

  result.Fund = result.totalBeneficiaries * 10.17;

  return result;
}

function applyAttendanceBasedMonthlyExpenditure(balances, reports) {
  const consumption = getMonthlyMealConsumption(reports);
  const bananaExpense = reports.reduce((sum, report) => {
    if (String(report.served).trim().toLowerCase() !== 'yes') return sum;
    const count = Number(report.bananaCount ?? report.BananaCount) || 0;
    const saved = report.bananaExpense ?? report.BananaExpense;
    return sum + (saved !== undefined && saved !== null && saved !== '' && Number.isFinite(Number(saved))
      ? Number(saved)
      : count * BANANA_EXPENSE_PER_STUDENT);
  }, 0);

  // Attendance entries are authoritative for daily meal use; linked ledger deductions are excluded.
  balances.Wheat.expense += Math.round(consumption.Wheat * 0.15 * 1000) / 1000;
  balances.Rice.expense += Math.round(consumption.Rice * 0.15 * 1000) / 1000;
  balances.Fund.expense += Math.round(consumption.Fund * 100) / 100;
  balances['Banana Fund'].expense += Math.round(bananaExpense * 100) / 100;

  Object.values(balances).forEach(balance => {
    balance.closing = balance.opening + balance.receipt - balance.expense;
  });
}

function monthlyWelfareDetails() {
  const reportValue = value =>
    value === undefined || value === null || String(value).trim() === ''
      ? ''
      : String(value);
  return {
    ifaBoys: reportValue(preparedMonthlyDetails.ifaBoys),
    ifaGirls: reportValue(preparedMonthlyDetails.ifaGirls),
    rbskBoys: reportValue(preparedMonthlyDetails.rbskBoys),
    rbskGirls: reportValue(preparedMonthlyDetails.rbskGirls),
    inspectionTaskForce: reportValue(preparedMonthlyDetails.inspectionTaskForce),
    inspectionDistrict: reportValue(preparedMonthlyDetails.inspectionDistrict),
    inspectionBlock: reportValue(preparedMonthlyDetails.inspectionBlock),
    inspectionSMC: reportValue(preparedMonthlyDetails.inspectionSMC)
  };
}

function monthlyWorkingDays() {
  return preparedMonthlyReports.filter(report => report.served === 'Yes').length;
}

function buildMonthlySummary() {
  if (!monthlyReportSummaryRows) return;
  const totalBeneficiaries = preparedMonthlyReports.reduce((sum, report) => sum + (report.served === 'Yes' ? Number(report.total) || 0 : 0), 0);
  const cookCount = [1, 2, 3, 4].filter(index => String(preparedMonthlyDetails[`cook${index}`] || '').trim()).length;
  const items = [
    ['BPEO', preparedMonthlyDetails.bpeoName || 'BPEO not entered'],
    ['School', preparedMonthlyDetails.schoolName || 'School name not set'],
    ['Reporting month', preparedMonthKey],
    ['Working days reported', monthlyWorkingDays()],
    ['Number of cooks', cookCount],
    ...[1, 2, 3, 4].filter(index => String(preparedMonthlyDetails[`cook${index}`] || '').trim()).map(index => [
      `Cook ${index} / WPL`, `${preparedMonthlyDetails[`cook${index}`]} / ${preparedMonthlyDetails[`wpl${index}`] || '0'}`
    ]),
    ['Students served during month', totalBeneficiaries],
    ...Object.entries(preparedBalances).flatMap(([name, balance]) => [
      [`${name} — opening balance`, balance.opening], [`${name} — receipt during month`, balance.receipt],
      [`${name} — expenditure during month`, balance.expense], [`${name} — closing balance`, balance.closing]
    ]),
    ['IFA tablets — boys', preparedMonthlyDetails.ifaBoys || '0'],
    ['IFA tablets — girls', preparedMonthlyDetails.ifaGirls || '0'],
    ['RBSK screened — boys', preparedMonthlyDetails.rbskBoys || '0'],
    ['RBSK screened — girls', preparedMonthlyDetails.rbskGirls || '0'],
         ['School inspections — Task Force / District / Block / SMC', `${preparedMonthlyDetails.inspectionTaskForce || 0} / ${preparedMonthlyDetails.inspectionDistrict || 0} / ${preparedMonthlyDetails.inspectionBlock || 0} / ${preparedMonthlyDetails.inspectionSMC || 0}`],
     ['Remark for monthly report', preparedMonthlyDetails.monthlyRemark || 'NIL'],
     ['Additional school-head details', preparedMonthlyDetails.otherDetails || 'NIL']
  ];
  monthlyReportSummaryRows.replaceChildren();
  items.forEach(([label, value]) => {
    const row = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    const cell = document.createElement('td');
    cell.textContent = typeof value === 'number' && /balance|receipt|expenditure/i.test(label)
      ? (label.includes('Fund') ? `₹${value.toFixed(2)}` : `${value.toFixed(3)} kg`)
      : String(value);
    row.append(heading, cell);
    monthlyReportSummaryRows.appendChild(row);
  });
}

function monthlyReportRows(reports) {
  return reports.map(report => [
    report.date || 'NIL',
    report.classCounts?.[0] ?? 'NIL',
    report.classCounts?.[1] ?? 'NIL',
    report.classCounts?.[2] ?? 'NIL',
    report.served === 'Yes' ? Number(report.total) || 0 : 'NIL',
    report.bananaCount ?? 'NIL',
    report.grain || 'NIL',
    report.served === 'Yes' ? (Number(report.grainKg) || 0) : 'NIL',
    report.served || 'NIL',
    report.served === 'No' ? (report.reason || 'NIL') : 'NIL'
  ]);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function monthlyWorkbookHtml() {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const { start, end } = monthDateBounds(preparedMonthKey);
  const welfare = monthlyWelfareDetails();
  const balanceRows = Object.entries(preparedBalances).map(([type, balance]) => {
    const isFund = type.includes('Fund');
    const displayAmount = amount => {
      if (Number(amount) === 0) return isFund ? '₹0' : '0';
      const formatted = isFund ? String(Math.round(Number(amount))) : Number(amount).toFixed(3);
      return isFund ? `₹${formatted} (${punjabiRupeeWords(Math.round(Number(amount)))})` : formatted;
    };
    return `<tr><th>${escape(type)}</th><td>${displayAmount(balance.opening)}</td><td>${displayAmount(balance.receipt)}</td><td>${displayAmount(balance.opening + balance.receipt)}</td><td>${displayAmount(balance.expense)}</td><td>${displayAmount(balance.closing)}</td></tr>`;
  }).join('');
  const dailyRows = monthlyReportRows(preparedMonthlyReports).map(row => `<tr>${row.map(value => `<td>${escape(value)}</td>`).join('')}</tr>`).join('');
  const displayMonthlyField = value =>
    value === null || value === undefined || String(value).trim() === ''
      ? ''
      : escape(value);

     const cookRows = [1, 2, 3, 4].map(index =>
     `<tr>
       <td>${index}</td>
       <td>${displayMonthlyField(preparedMonthlyDetails[`cook${index}`])}</td>
       <td>${displayMonthlyField(preparedMonthlyDetails[`wpl${index}`])}</td>
     </tr>`
   ).join('');
   const monthlyRemark = displayMonthlyField(preparedMonthlyDetails.monthlyRemark);
            const school = escape(preparedMonthlyDetails.schoolName || 'School name not set');
   const bpeoName = escape(preparedMonthlyDetails.bpeoName || 'BPEO not entered');
   const header = 'border:1px solid #222;padding:5px;text-align:center;';

  const cell = 'border:1px solid #555;padding:5px;';
  return `\uFEFF<html><head><meta charset="UTF-8"><style>body{font-family:Arial,sans-serif;color:#111}table{border-collapse:collapse;width:100%;margin:8px 0 18px}th{background:#e8eef4;font-weight:bold}td,th{${cell}}.title{font-size:20px;font-weight:bold;text-align:center}.sub{font-weight:bold;text-align:center;background:#dce8f3} .center{text-align:center}</style></head><body><table><tr><th colspan="10" class="title" style="${header}">ਮਹੀਨਾਵਾਰ ਰਿਪੋਰਟ — Mid-Day Meal Monthly Report — ${escape(preparedMonthKey)}</th></tr><tr><th colspan="10" class="sub" style="${header}">BPEO: ${bpeoName} | ${school}</th></tr><tr><td colspan="10" style="${cell}">Period: ${start} to ${end} | Working days: ${monthlyWorkingDays()} | Beneficiaries served: ${preparedMonthlyReports.reduce((sum, report) => sum + (report.served === 'Yes' ? Number(report.total) || 0 : 0), 0)}</td></tr></table><table><tr><th colspan="6" class="sub" style="${header}">Opening Balance, Receipt, Expenditure and Closing Balance</th></tr><tr><th style="${header}">Register</th><th style="${header}">Opening balance</th><th style="${header}">Receipt during month</th><th style="${header}">Total available</th><th style="${header}">Expenditure / use</th><th style="${header}">Closing balance</th></tr>${balanceRows}</table><table><tr><th colspan="3" class="sub" style="${header}">Cook Details and WPL</th></tr><tr><th style="${header}">Sr. No.</th><th style="${header}">Cook Name</th><th style="${header}">WPL</th></tr>${cookRows}</table><table><tr><th colspan="2" class="sub" style="${header}">Student Welfare and School Inspection</th></tr><tr><td style="${cell}">Boys received IFA tablets</td><td style="${cell}">${welfare.ifaBoys}</td></tr><tr><td style="${cell}">Girls received IFA tablets</td><td style="${cell}">${welfare.ifaGirls}</td></tr><tr><td style="${cell}">Boys screened by RBSK</td><td style="${cell}">${welfare.rbskBoys}</td></tr><tr><td style="${cell}">Girls screened by RBSK</td><td style="${cell}">${welfare.rbskGirls}</td></tr><tr><td style="${cell}">Inspection — Task Force / District / Block / SMC</td><td style="${cell}">${welfare.inspectionTaskForce} / ${welfare.inspectionDistrict} / ${welfare.inspectionBlock} / ${welfare.inspectionSMC}</td></tr><tr><td style="${cell}">Remark for monthly report</td><td style="${cell}">${monthlyRemark}</td></tr><tr><td style="${cell}">Additional school-head details</td><td style="${cell}">${preparedMonthlyDetails.otherDetails == null || String(preparedMonthlyDetails.otherDetails).trim() === '' ? '' : escape(preparedMonthlyDetails.otherDetails)}</td></tr></table><table><tr><th colspan="10" class="sub" style="${header}">Daily Attendance and Meal Service</th></tr><tr>${['Date', 'Class 6', 'Class 7', 'Class 8', 'Beneficiaries', 'Banana students', 'Grain', 'Grain used (kg)', 'Meal served', 'Reason'].map(label => `<th style="${header}">${label}</th>`).join('')}</tr>${dailyRows || '<tr><td colspan="10" class="center" style="${cell}">No daily reports were submitted for this month.</td></tr>'}</table></body></html>`;
}

function downloadMonthlyExcel() {
  const html = monthlyWorkbookHtml();
  downloadBlob(new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' }), `mid-day-meal-monthly-report-${preparedMonthKey}.xls`);
}

function downloadMonthlyPdf() {
  const monthLabel = preparedMonthKey;
     const school = preparedMonthlyDetails.schoolName || 'School name not set';
  const totalBeneficiaries = preparedMonthlyReports.reduce((sum, report) => sum + (report.served === 'Yes' ? Number(report.total) || 0 : 0), 0);
  const lines = [
    'MID-DAY MEAL MONTHLY REPORT',
    `School: ${school}`,
    `Month: ${monthLabel} | Working days: ${monthlyWorkingDays()} | Beneficiaries: ${totalBeneficiaries}`,
    'BALANCE REGISTER: Name | Opening | Receipt | Total available | Expenditure | Closing'
  ];
  Object.entries(preparedBalances).forEach(([name, balance]) => {
    const decimals = name.includes('Fund') ? 2 : 3;
    lines.push(`${name} | ${balance.opening.toFixed(decimals)} | ${balance.receipt.toFixed(decimals)} | ${(balance.opening + balance.receipt).toFixed(decimals)} | ${balance.expense.toFixed(decimals)} | ${balance.closing.toFixed(decimals)}`);
  });
  lines.push('COOK DETAILS: Sr. No. | Cook Name | WPL');
  [1, 2, 3, 4].forEach(index => lines.push(`${index} | ${preparedMonthlyDetails[`cook${index}`] || 'NIL'} | ${preparedMonthlyDetails[`wpl${index}`] || 'NIL'}`));
  const welfare = monthlyWelfareDetails();
  lines.push(`IFA tablets: Boys ${welfare.ifaBoys} | Girls ${welfare.ifaGirls} | RBSK screened: Boys ${welfare.rbskBoys}, Girls ${welfare.rbskGirls}`);
  lines.push(`Inspections: Task Force ${welfare.inspectionTaskForce} | District ${welfare.inspectionDistrict} | Block ${welfare.inspectionBlock} | SMC ${welfare.inspectionSMC}`);
     lines.push(`Remark for monthly report: ${preparedMonthlyDetails.monthlyRemark || 'NIL'}`);
   lines.push(`Additional school-head details: ${preparedMonthlyDetails.otherDetails || 'NIL'}`);
   lines.push('DAILY ATTENDANCE: Date | Class 6 | Class 7 | Class 8 | Served | Grain kg | Meal | Reason');
  preparedMonthlyReports.forEach(report => {
    lines.push(`${report.date || 'NIL'} | ${report.classCounts?.[0] ?? 'NIL'} | ${report.classCounts?.[1] ?? 'NIL'} | ${report.classCounts?.[2] ?? 'NIL'} | ${report.served === 'Yes' ? report.total : 'NIL'} | ${report.served === 'Yes' ? (Number(report.grainKg) || 0).toFixed(3) : 'NIL'} | ${report.served || 'NIL'} | ${report.served === 'No' ? (report.reason || 'NIL') : 'NIL'}`);
  });
  if (!preparedMonthlyReports.length) lines.push('No daily reports were submitted for this month.');
  const asciiLines = lines.flatMap(line => {
    const ascii = Array.from(String(line).replace(/[\\r\\n\\t]+/g, ' '), character => {
      const code = character.charCodeAt(0);
      return code >= 32 && code <= 126 ? character : '?';
    }).join('');
    const wrapped = [];
    for (let start = 0; start < ascii.length; start += 88) wrapped.push(ascii.slice(start, start + 88));
    return wrapped.length ? wrapped : [''];
  });
  const newline = String.fromCharCode(10);
  const pages = [];
  for (let index = 0; index < asciiLines.length; index += 48) pages.push(asciiLines.slice(index, index + 48));
  const objects = [];
  const pageIds = pages.map((_, index) => 5 + index * 2);
  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[2] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  const slash = String.fromCharCode(92);
  pages.forEach((page, index) => {
    const contentId = 4 + index * 2;
    const pageId = contentId + 1;
    const text = page.map(line => `(${line.split(slash).join(slash + slash).split('(').join(slash + '(').split(')').join(slash + ')')}) Tj T*`).join(newline);
    const content = `BT /F1 8 Tf 34 755 Td 13 TL ${text} ET`;
    objects[contentId - 1] = `<< /Length ${content.length} >>${newline}stream${newline}${content}${newline}endstream`;
    objects[pageId - 1] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
  });
  let pdf = `%PDF-1.4${newline}`;
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj${newline}${object}${newline}endobj${newline}`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref${newline}0 ${objects.length + 1}${newline}0000000000 65535 f ${newline}`;
  offsets.slice(1).forEach(offset => { pdf += `${String(offset).padStart(10, '0')} 00000 n ${newline}`; });
  pdf += `trailer${newline}<< /Size ${objects.length + 1} /Root 1 0 R >>${newline}startxref${newline}${xrefOffset}${newline}%%EOF`;
  downloadBlob(new Blob([pdf], { type: 'application/pdf' }), `mid-day-meal-monthly-report-${preparedMonthKey}.pdf`);
}

function monthlyReportTableHtml() {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const monthLabel = punjabiMonthLabel(preparedMonthKey);
  const workingDays = monthlyWorkingDays();
  const mealConsumption = getMonthlyMealConsumption(preparedMonthlyReports);
  const beneficiaries = mealConsumption.totalBeneficiaries;
  const cookCount = [1, 2, 3, 4].filter(index => String(preparedMonthlyDetails[`cook${index}`] || '').trim()).length;
  const balance = name => preparedBalances[name] || { opening: 0, receipt: 0, expense: 0, closing: 0 };
  const quantity = (value, isFund = false) => isFund ? String(Math.round(Number(value) || 0)) : (Number(value || 0)).toFixed(3);
  const welfareValue = value =>
    value === null || value === undefined || String(value).trim() === ''
      ? ''
      : escape(value);
  const hasFinancialEntry = (name, field) => {
    const { start, end } = monthDateBounds(preparedMonthKey);

    const records = name === 'Fund'
      ? fundTransactions.filter(item => item.type !== 'Banana Fund')
      : stockTransactions.filter(item => item.grain === name);

    if (field === 'opening') {
      return records.some(item => {
        const transactionDate = String(item.date || '').slice(0, 10);

        const description = [
          item.activity,
          item.details,
          item.description,
          item.purpose,
          item.category
        ].filter(Boolean).join(' ').trim();

        const isOpening =
          /^opening(?:\s|$)/i.test(description);

        return isOpening ||
          (transactionDate && transactionDate < start);
      });
    }

    if (field === 'receipt') {
      return records.some(item =>
        item.date >= start && item.date <= end &&
        Number(name === 'Fund' ? item.amount : item.quantity) >= 0
      );
    }

    if (field === 'expense') {
      const hasLedgerExpense = records.some(item =>
        item.date >= start && item.date <= end &&
        Number(name === 'Fund' ? item.amount : item.quantity) < 0
      );
      if (hasLedgerExpense) return true;

      const attendanceConsumption = getMonthlyMealConsumption(preparedMonthlyReports);
      return name === 'Wheat' ? attendanceConsumption.Wheat > 0
        : name === 'Rice' ? attendanceConsumption.Rice > 0
        : name === 'Fund' ? attendanceConsumption.totalBeneficiaries > 0
        : false;
    }

    if (field === 'total') {
      return hasFinancialEntry(name, 'opening') ||
             hasFinancialEntry(name, 'receipt');
    }

    if (field === 'closing') {
      return records.some(item => item.date <= end);
    }

    return false;
  };

  const financialCells = [
    'opening', 'receipt', 'total', 'expense', 'closing'
  ].flatMap(field =>
    ['Wheat', 'Rice', 'Fund'].map(name => {
      const item = balance(name);
      const amount = field === 'total'
        ? item.opening + item.receipt
        : item[field];

      if (!hasFinancialEntry(name, field)) {
        return '<td>----</td>';
      }

      const displayed = Number(amount) === 0
        ? '0'
        : name === 'Fund'
          ? `₹${quantity(amount, true)} (${punjabiRupeeWords(Math.round(Number(amount)))})`
          : quantity(amount);

      return `<td>${displayed}</td>`;
    })
  ).join('');
  const cookRows = [1, 2, 3, 4].map(index =>
    `<tr>
      <td>${index}</td>
      <td>${preparedMonthlyDetails[`cook${index}`] == null || String(preparedMonthlyDetails[`cook${index}`]).trim() === '' ? '' : escape(preparedMonthlyDetails[`cook${index}`])}</td>
      <td>${preparedMonthlyDetails[`wpl${index}`] == null || String(preparedMonthlyDetails[`wpl${index}`]).trim() === '' ? '' : escape(preparedMonthlyDetails[`wpl${index}`])}</td>
    </tr>`
  ).join('');
           const schoolName = escape(preparedMonthlyDetails.schoolName || currentSchoolDisplayName());
    const bpeoName = escape(preparedMonthlyDetails.bpeoName || 'BPEO not entered');
    const monthlyRemark = welfareValue(preparedMonthlyDetails.monthlyRemark);

   const columnWidths = ['3%', '8%', '5%', '5%', ...Array(15).fill('5.2%')]
    .map(width => `<col style="width:${width}">`).join('');

           return `<div class="official-report-page"><table class="official-monthly-table"><colgroup>${columnWidths}</colgroup>
    <thead>
      <tr><th class="official-title" colspan="19">ਮਹੀਨਾਵਾਰ ਰਿਪੋਰਟ ${escape(monthLabel)}</th></tr>
      <tr><th colspan="8">BPEO ${bpeoName}</th><th colspan="11">${schoolName}</th></tr>
      <tr><th colspan="4">Working Days: ${workingDays}</th><th colspan="15">Month: ${escape(monthLabel)}</th></tr>
      <tr><th rowspan="2">Sr No.</th><th rowspan="2">School Name</th><th rowspan="2">No. of Cooks</th><th rowspan="2">Labhpatri</th><th colspan="3">Opening Balance</th><th colspan="3">Receipt During Month (1st-8th)</th><th colspan="3">Total</th><th colspan="3">(1st-8th) Expenditure During</th><th colspan="3">Closing of the Month</th></tr>
      <tr>${'<th>Wheat</th><th>Rice</th><th>Fund</th>'.repeat(5)}</tr>
    </thead>
    <tbody>
      <tr class="official-main-row"><td>1</td><td>${schoolName}</td><td>${cookCount}</td><td>${beneficiaries}</td>${financialCells}</tr>
      <tr class="official-spacer"><td colspan="19"></td></tr>
      <tr><td colspan="9"><table class="official-subtable welfare-register"><tbody>
        <tr><td>1</td><td>No. of children from class 1 to 8 who had received 4 IFA tablets (Boys)</td><td>${welfareValue(preparedMonthlyDetails.ifaBoys)}</td></tr>
        <tr><td>2</td><td>No. of children screened by mobile health (RBSK) team</td><td>${welfareValue(preparedMonthlyDetails.rbskBoys)}</td></tr>
      </tbody></table></td><td class="official-gap"></td><td colspan="9"><table class="official-subtable welfare-register welfare-girls"><tbody>
        <tr><td>No. of children from class 1 to 8 who had received 4 IFA tablets (Girls)</td><td>${welfareValue(preparedMonthlyDetails.ifaGirls)}</td></tr>
        <tr><td>No. of children screened by mobile health (RBSK) team</td><td>${welfareValue(preparedMonthlyDetails.rbskGirls)}</td></tr>
      </tbody></table></td></tr>
      <tr class="official-spacer"><td colspan="19"></td></tr>
      <tr><td colspan="8"><table class="official-subtable cook-register"><thead><tr><th>Sr No</th><th>Cook Name</th><th>WPL</th></tr></thead><tbody>${cookRows}</tbody></table></td><td colspan="2" class="official-gap"></td><td colspan="9"><table class="official-subtable inspection-register"><thead><tr><th colspan="2">No. of School Inspection</th></tr></thead><tbody>
        <tr><td>By Members of Task Force</td><td>${welfareValue(preparedMonthlyDetails.inspectionTaskForce)}</td></tr>
        <tr><td>By District Officials</td><td>${welfareValue(preparedMonthlyDetails.inspectionDistrict)}</td></tr>
        <tr><td>By Block/Taluka Level Officials</td><td>${welfareValue(preparedMonthlyDetails.inspectionBlock)}</td></tr>
        <tr><td>By SMC Members</td><td>${welfareValue(preparedMonthlyDetails.inspectionSMC)}</td></tr>
      </tbody></table></td></tr>
    </tbody>
     </table>${monthlyRemark ? `<p class="official-note">Remark: ${monthlyRemark}</p>` : ''}<p class="fund-rounding-note" lang="pa">ਫੰਡ ਰਕਮ ਦਾ ਰਾਊਂਡ ਆਫ਼: ${preparedBalances.Fund ? (Math.round(preparedBalances.Fund.closing) - preparedBalances.Fund.closing >= 0 ? '+' : '−') + '₹' + Math.abs(Math.round(preparedBalances.Fund.closing) - preparedBalances.Fund.closing).toFixed(2) : '₹0.00'}</p><div class="official-signatures"><span lang="pa">ਮਿਡ-ਡੇ-ਮੀਲ ਇੰਚਾਰਜ</span><span lang="pa">ਸਕੂਲ ਮੁਖੀ</span></div></div>`;
}

function punjabiRupeeWords(amount) {
  const numberWords = [
    'ਜ਼ੀਰੋ', 'ਇੱਕ', 'ਦੋ', 'ਤਿੰਨ', 'ਚਾਰ', 'ਪੰਜ', 'ਛੇ', 'ਸੱਤ', 'ਅੱਠ', 'ਨੌਂ',
    'ਦਸ', 'ਗਿਆਰਾਂ', 'ਬਾਰਾਂ', 'ਤੇਰਾਂ', 'ਚੌਦਾਂ', 'ਪੰਦਰਾਂ', 'ਸੋਲਾਂ', 'ਸਤਾਰਾਂ', 'ਅਠਾਰਾਂ', 'ਉੱਨੀ',
    'ਵੀਹ', 'ਇੱਕੀ', 'ਬਾਈ', 'ਤੇਈ', 'ਚੌਵੀ', 'ਪੱਚੀ', 'ਛੱਬੀ', 'ਸਤਾਈ', 'ਅਠਾਈ', 'ਉਣੱਤੀ',
    'ਤੀਹ', 'ਇਕੱਤੀ', 'ਬੱਤੀ', 'ਤੇਤੀ', 'ਚੌਂਤੀ', 'ਪੈਂਤੀ', 'ਛੱਤੀ', 'ਸੈਂਤੀ', 'ਅਠੱਤੀ', 'ਉਨਤਾਲੀ',
    'ਚਾਲੀ', 'ਇਕਤਾਲੀ', 'ਬਿਆਲੀ', 'ਤਰਤਾਲੀ', 'ਚੁਤਾਲੀ', 'ਪੰਤਾਲੀ', 'ਛਿਆਲੀ', 'ਸੰਤਾਲੀ', 'ਅਠਤਾਲੀ', 'ਉਨੰਜਾ',
    'ਪੰਜਾਹ', 'ਇਕਵੰਜਾ', 'ਬਵੰਜਾ', 'ਤਰਵੰਜਾ', 'ਚੁਰੰਜਾ', 'ਪਚਵੰਜਾ', 'ਛਪੰਜਾ', 'ਸਤਵੰਜਾ', 'ਅਠਵੰਜਾ', 'ਉਨਾਹਠ',
    'ਸੱਠ', 'ਇਕਾਹਠ', 'ਬਾਹਠ', 'ਤ੍ਰੇਹਠ', 'ਚੌਂਹਠ', 'ਪੈਂਹਠ', 'ਛਿਆਹਠ', 'ਸਤਾਹਠ', 'ਅਠਾਹਠ', 'ਉਨੱਤਰ',
    'ਸੱਤਰ', 'ਇਕੱਤਰ', 'ਬਹੱਤਰ', 'ਤਿਹੱਤਰ', 'ਚੁਹੱਤਰ', 'ਪਚੱਤਰ', 'ਛਿਹੱਤਰ', 'ਸਤੱਤਰ', 'ਅਠੱਤਰ', 'ਉਣਾਸੀ',
    'ਅੱਸੀ', 'ਇਕਿਆਸੀ', 'ਬਿਆਸੀ', 'ਤਿਰਾਸੀ', 'ਚੁਰਾਸੀ', 'ਪਚਾਸੀ', 'ਛਿਆਸੀ', 'ਸਤਾਸੀ', 'ਅਠਾਸੀ', 'ਉਣਾਨਵੇਂ',
    'ਨੱਬੇ', 'ਇਕਾਨਵੇਂ', 'ਬਾਨਵੇਂ', 'ਤਿਰਾਨਵੇਂ', 'ਚੁਰਾਨਵੇਂ', 'ਪਚਾਨਵੇਂ', 'ਛਿਆਨਵੇਂ', 'ਸਤਾਨਵੇਂ', 'ਅਠਾਨਵੇਂ', 'ਨੜਿਨਵੇਂ'
  ];
  const underHundred = value => numberWords[value];
  const underThousand = value => `${value >= 100 ? `${underHundred(Math.floor(value / 100))} ਸੌ ` : ''}${value % 100 ? underHundred(value % 100) : ''}`.trim();
  let value = Math.abs(Math.round(Number(amount) || 0));
  const parts = [];
  [[10000000, 'ਕਰੋੜ'], [100000, 'ਲੱਖ'], [1000, 'ਹਜ਼ਾਰ']].forEach(([size, label]) => {
    if (value >= size) {
      const count = Math.floor(value / size);
      parts.push(`${underThousand(count)} ${label}`);
      value %= size;
    }
  });
  if (value) parts.push(underThousand(value));
  return `${Number(amount) < 0 ? '−' : ''}${parts.join(' ') || numberWords[0]} ਰੁਪਏ`;
}

function monthlyFruitReportTableHtml() {
  const escape = value => String(value ?? '').replace(/[&<>\"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' })[character]);
  const { start, end } = monthDateBounds(preparedMonthKey);
  const transactions = readSharedData('schoolMealFunds', fundTransactions).filter(item =>
    String(item.type ?? item.Type ?? '').trim().toLowerCase() === 'banana fund'
  );
  const ledgerReceived = transactions.reduce((sum, item) => {
    const transactionDate = normalizeReportDate(item);
    const amount = Number(item.amount ?? item.Amount) || 0;
    return transactionDate >= start && transactionDate <= end && amount > 0 ? sum + amount : sum;
  }, 0);
  const typedOpening = String(preparedMonthlyDetails.fruitOpeningBalance || '').trim();
  const typedReceived = String(preparedMonthlyDetails.fruitMonthlyReceipt || '').trim();
  const parseAmount = (value, fallback) => {
    const numeric = Number(String(value).replace(/[₹,\s]/g, ''));
    return String(value).trim() && Number.isFinite(numeric) ? numeric : fallback;
  };
  const previousDay = new Date(`${start}T12:00:00`);
  previousDay.setDate(previousDay.getDate() - 1);
  const previousDayKey = `${previousDay.getFullYear()}-${String(previousDay.getMonth() + 1).padStart(2, '0')}-${String(previousDay.getDate()).padStart(2, '0')}`;
  const calculatedPreviousClosing = calculateMonthlyBalances(preparedMonthKey, previousDayKey)['Banana Fund'].closing;
  const opening = parseAmount(typedOpening, calculatedPreviousClosing);
  const received = parseAmount(typedReceived, ledgerReceived);
  const weeks = Array.from({ length: 5 }, (_, index) => {
    const firstDay = index * 7 + 1;
    const lastDay = Math.min(firstDay + 6, Number(end.slice(-2)));
    const inWeek = date => {
      const day = Number(date.slice(-2));
      return day >= firstDay && day <= lastDay;
    };
    const students = preparedMonthlyReports
      .filter(report => report.served === 'Yes' && inWeek(report.date))
      .reduce((sum, report) => sum + (Number(report.bananaCount) || 0), 0);
    const expense = students * 5;
    return { students, expense };
  });
  const totalStudents = weeks.reduce((sum, week) => sum + week.students, 0);
  const totalExpense = totalStudents * 5;
  const closing = opening + received - totalExpense;
  const roundoff = Math.round(closing) - closing;
           const school = escape(preparedMonthlyDetails.schoolName || 'School name not set');
   const bpeoName = escape(preparedMonthlyDetails.bpeoName || 'BPEO not entered');
   const englishMonth = new Intl.DateTimeFormat('en', { month: 'short' }).format(new Date(`${preparedMonthKey}-01T12:00:00`));

  const monthLabel = punjabiMonthLabel(preparedMonthKey);
  const money = amount => String(Math.round(Number(amount) || 0));
  const weekCells = weeks.map(week => `<td>${week.students}</td><td>${week.students}</td>`).join('');
  const widths = ['4%', '12%', '6%', '7%', ...Array(10).fill('4.7%'), '8%', '8%', '8%']
    .map(width => `<col style="width:${width}">`).join('');
           return `<div class="official-report-page fruit-register-page"><h1 lang="pa">ਫਰੂਟ ਮਹੀਨਾਵਾਰ ਰਿਪੋਰਟ ${escape(monthLabel)}</h1><h2>Fruit Report for the Month of ${englishMonth} ${escape(preparedMonthKey.slice(0, 4))}</h2><p>BPEO: ${bpeoName}</p><table class="fruit-register-table"><colgroup>${widths}</colgroup><thead><tr><th rowspan="3">Sr<br>No.</th><th rowspan="3">Name of School</th><th rowspan="3" lang="pa">ਪਿਛਲੇ ਮਹੀਨੇ ਦਾ ਬਕਾਇਆ</th><th rowspan="3" lang="pa">ਵਿੱਤੀ ਸਾਲ ਦੌਰਾਨ ਪ੍ਰਾਪਤ ਰਕਮ</th><th colspan="10">Expenditure</th><th rowspan="3" lang="pa">ਕੁੱਲ ਲਾਭਪਾਤਰੀ</th><th rowspan="3" lang="pa">ਕੁੱਲ ਖਰਚ</th><th rowspan="3" lang="pa">ਬਕਾਇਆ ਰਕਮ</th></tr><tr>${weeks.map((_, index) => `<th colspan="2">${['1st','2nd','3rd','4th','5th'][index]}</th>`).join('')}</tr><tr>${weeks.map(() => '<th lang="pa">ਕਿੰਨੇ ਬੱਚਿਆਂ ਨੂੰ ਕੇਲਾ ਖਵਾਇਆ ਗਿਆ</th><th lang="pa">ਐਸ. ਐਮ. ਐਸ ਵਿੱਚ ਭੇਜੇ ਗਏ ਬੱਚਿਆਂ ਦੀ ਗਿਣਤੀ</th>').join('')}</tr></thead><tbody><tr><td>1</td><td lang="pa">${school}</td><td>${money(opening)}</td><td>${money(received)}</td>${weekCells}<td>${totalStudents}</td><td>${money(totalExpense)}</td><td>${money(closing)}</td></tr></tbody></table><p class="fruit-rounding-note" lang="pa">ਫੰਡ ਬਕਾਇਆ ਰਾਊਂਡ ਆਫ਼: ${roundoff > 0 ? '+' : roundoff < 0 ? '−' : ''}₹${Math.abs(roundoff).toFixed(2)}</p><div class="official-signatures"><span lang="pa">ਮਿਡ-ਡੇ-ਮੀਲ ਇੰਚਾਰਜ</span><span lang="pa">ਸਕੂਲ ਮੁਖੀ</span></div></div>`;
}

function fruitWorkbookHtml() {
  return `\uFEFF<!doctype html><html lang="pa"><head><meta charset="UTF-8"><title>Fruit Report ${punjabiMonthLabel(preparedMonthKey)}</title><style>
    @page{size:A4 landscape;margin:7mm}*{box-sizing:border-box}html,body{width:100%;margin:0;color:#111;font-family:Arial,"Noto Sans Gurmukhi",sans-serif}.fruit-register-page{width:100%;page-break-inside:avoid}.fruit-register-page>.report-note{display:none}.fruit-register-page h1,.fruit-register-page h2{text-align:center;font-weight:500}.fruit-register-page h1{font-size:22px;margin:0 0 4px}.fruit-register-page h2{font-size:18px;margin:0 0 10px}.fruit-register-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:10px}.fruit-register-table th,.fruit-register-table td{border:1px solid #111;padding:5px 3px;text-align:center;vertical-align:middle;overflow-wrap:anywhere}.fruit-register-table thead th{font-weight:600}.fruit-register-table tbody tr{height:92px}.fruit-register-table th[lang="pa"]{line-height:1.4}.fruit-rounding-note{font-size:10px;margin:5px 0}.official-signatures{display:flex;justify-content:space-between;margin:35mm 8mm 0;font-size:14px;font-weight:600}@media print{html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.fruit-register-page{page-break-inside:avoid}}</style></head><body>${monthlyFruitReportTableHtml()}</body></html>`;
}

function monthlyWorkbookHtml() {
  return `\uFEFF<!doctype html><html lang="pa"><head><meta charset="UTF-8"><title>ਮਹੀਨਾਵਾਰ ਰਿਪੋਰਟ ${punjabiMonthLabel(preparedMonthKey)}</title><style>
    @page{size:A4 landscape;margin:6mm}*{box-sizing:border-box}html,body{width:100%;margin:0;color:#111;font-family:Arial,"Noto Sans Gurmukhi",sans-serif}.official-report-page{width:100%;page-break-inside:avoid}.official-report-page>.report-note{display:none}.official-monthly-table{width:100%;min-width:0;border-collapse:collapse;table-layout:fixed;font-size:10px}.official-monthly-table th,.official-monthly-table td{border:.5pt solid #555;padding:3px 2px;text-align:center;vertical-align:middle;white-space:normal;overflow-wrap:anywhere;word-break:normal}.official-monthly-table th{font-weight:600}.official-title{font-size:18px;text-decoration:underline}.official-main-row td{height:26px}.official-spacer td{height:28px;border-color:#d4dbe0}.official-subtable{width:100%;height:100%;border-collapse:collapse;table-layout:fixed;font-size:10px}.official-subtable th,.official-subtable td{border:.5pt solid #777;padding:4px 3px;text-align:left;white-space:normal;overflow-wrap:anywhere}.official-subtable th{text-align:center}.official-subtable td:last-child{text-align:center}.official-subtable tr{height:30px}.welfare-register td:first-child{width:8%}.welfare-register td:nth-child(2){width:76%}.welfare-register td:last-child{width:16%}.welfare-girls td:first-child{width:80%}.welfare-girls td:last-child{width:20%}.cook-register th:first-child,.cook-register td:first-child{width:14%}.cook-register th:nth-child(2),.cook-register td:nth-child(2){width:62%}.cook-register th:last-child,.cook-register td:last-child{width:24%}.cook-register td:first-child,.cook-register td:last-child{text-align:center}.inspection-register th{font-size:15px}.inspection-register td:first-child{width:72%}.inspection-register td:last-child{width:28%}.official-gap{border-color:#d4dbe0!important}.official-note{margin:5px 0 2px;font-size:10px;letter-spacing:0;text-align:center}.fund-rounding-note{margin:2px 0;font-size:10px;text-align:left}.official-signatures{display:flex;justify-content:space-between;margin:30mm 8mm 0;font-size:15px;font-weight:600}.official-signatures span:first-child{text-align:left}.official-signatures span:last-child{text-align:right}@media print{html,body{width:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}.official-report-page{page-break-inside:avoid}.official-monthly-table{font-size:10px}.official-note,.fund-rounding-note{break-inside:avoid}.official-signatures{break-inside:avoid}}</style></head><body>${monthlyReportTableHtml()}</body></html>`;
}

function openReportForPdf(html, filename) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    const message = 'Allow pop-ups to open the report, then choose Save as PDF in the print dialog.';
    const status = document.getElementById('dailyReportPdfButton') ? reportSearchStatus : monthReportStatus;
    if (status) status.textContent = message;
    return;
  }
  printWindow.document.open();
  printWindow.document.write(html.replace('<title>', `<title>${filename} · `));
  printWindow.document.close();
  window.setTimeout(() => {
    if (!printWindow.closed) printWindow.print();
  }, 350);
}

function downloadMonthlyPdf() {
  openReportForPdf(monthlyWorkbookHtml(), `Mid-Day Meal ${punjabiMonthLabel(preparedMonthKey)}`);
}

function downloadFruitExcel() {
  downloadBlob(new Blob([fruitWorkbookHtml()], { type: 'application/vnd.ms-excel;charset=utf-8' }), `banana-fruit-report-${preparedMonthKey}.xls`);
}

function downloadFruitPdf() {
  openReportForPdf(fruitWorkbookHtml(), `Fruit Report ${punjabiMonthLabel(preparedMonthKey)}`);
}

downloadMonthExcel?.addEventListener('click', downloadMonthlyExcel);
downloadMonthPdf?.addEventListener('click', downloadMonthlyPdf);
downloadFruitExcelButton?.addEventListener('click', downloadFruitExcel);
downloadFruitPdfButton?.addEventListener('click', downloadFruitPdf);

monthReportForm?.addEventListener('submit', event => {
  event.preventDefault();
  if (!monthReportForm.reportValidity()) return;
  if (currentRole === 'head' && !readMonthlyDetails()) {
    if (monthReportStatus) {
      monthReportStatus.textContent = 'Please complete and lock the school-head details before fetching the monthly report.';
      monthReportStatus.hidden = false;
    }
    monthlySchoolDetailsForm?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const reportType = event.submitter?.value === 'fruit' ? 'fruit' : 'meal';
  preparedMonthKey = `${reportYear.value}-${reportMonth.value}`;
  monthReportStatus.hidden = true;
  monthlyReportResults.hidden = true;
  monthReportProcessingDialog?.showModal();
  window.setTimeout(() => {
         preparedMonthlyDetails = readMonthlyDetails() || { schoolName: 'School name not set' };
    const { start, end } = monthDateBounds(preparedMonthKey);
         preparedMonthlyReports = readSharedData('schoolMealReports', submittedReports)
       .map(normalizeAttendanceReport)
       .filter(report => report.date >= start && report.date <= end)
       .sort((first, second) => first.date.localeCompare(second.date));
    // Keep opening balances and receipts from the ledger, and calculate expenses from monthly attendance entries.
    preparedBalances = calculateMonthlyBalances(preparedMonthKey);
    applyAttendanceBasedMonthlyExpenditure(preparedBalances, preparedMonthlyReports);
    const isFruitReport = reportType === 'fruit';
    if (monthlyReportPreview) monthlyReportPreview.hidden = isFruitReport;
    if (fruitReportPreview) {
      fruitReportPreview.hidden = !isFruitReport;
      if (isFruitReport) fruitReportPreview.innerHTML = monthlyFruitReportTableHtml();
    }
    if (mealReportDownloads) mealReportDownloads.hidden = isFruitReport;
    if (fruitReportDownloads) fruitReportDownloads.hidden = !isFruitReport;
    if (monthlyReportNote) monthlyReportNote.hidden = isFruitReport;
    if (!isFruitReport && monthlyReportPreview) monthlyReportPreview.innerHTML = monthlyReportTableHtml();
    monthlyReportResults.hidden = false;
    if (monthReportStatus) {
      monthReportStatus.textContent = isFruitReport
        ? `Banana report fetched for ${punjabiMonthLabel(preparedMonthKey)}. Excel and PDF are ready to download.`
        : `${preparedMonthlyReports.length} daily report${preparedMonthlyReports.length === 1 ? '' : 's'} fetched for ${punjabiMonthLabel(preparedMonthKey)}. Excel and PDF are ready to download.`;
      monthReportStatus.hidden = false;
    }
    monthReportProcessingDialog?.close();
  }, 900);
});

const inchargeDetails = {
     name: 'Not provided',
  mobile: '',
  email: '',
  employeeId: '',
     address: 'Not provided'
};
try {
  const savedIncharge = JSON.parse(localStorage.getItem('schoolMealInchargeDetails') || 'null');
  if (savedIncharge && typeof savedIncharge === 'object') Object.assign(inchargeDetails, savedIncharge);
} catch (error) {
  // Use the default incharge details if session storage is unavailable.
}

function renderInchargeDetails() {
  const displayValues = {
    inchargeName: inchargeDetails.name || 'Not provided',
    inchargeMobile: inchargeDetails.mobile || 'Not provided',
    inchargeEmail: inchargeDetails.email || 'Not provided',
    inchargeEmployeeId: inchargeDetails.employeeId || 'Not provided',
    inchargeAddress: inchargeDetails.address || 'Not provided'
  };
  Object.entries(displayValues).forEach(([id, value]) => {
    const field = document.getElementById(id);
    if (field) field.textContent = value;
  });
  updateHeaderStaffIdentity();
}

const changeInchargeButton = document.getElementById('changeInchargeButton');
const changeInchargeDialog = document.getElementById('changeInchargeDialog');
const changeInchargeForm = document.getElementById('changeInchargeForm');
changeInchargeButton?.addEventListener('click', () => {
  Object.entries(inchargeDetails).forEach(([name, value]) => {
    const field = changeInchargeForm?.elements.namedItem(name);
    if (field) field.value = value;
  });
  changeInchargeDialog?.showModal();
});
document.getElementById('cancelInchargeChange')?.addEventListener('click', () => changeInchargeDialog?.close());
changeInchargeForm?.addEventListener('submit', event => {
  event.preventDefault();
  if (!changeInchargeForm.reportValidity()) return;
  const data = new FormData(changeInchargeForm);
  Object.keys(inchargeDetails).forEach(name => { inchargeDetails[name] = String(data.get(name) || '').trim(); });
  try {
    localStorage.setItem('schoolMealInchargeDetails', JSON.stringify(inchargeDetails));
  } catch (error) {
    // Keep the updated details available for the current page session.
  }
  renderInchargeDetails();
  changeInchargeDialog?.close();
});
renderInchargeDetails();

window.addEventListener('storage', event => {
  if (['schoolMealReports', 'schoolMealStock', 'schoolMealFunds', 'schoolMealStudentEnrollments'].includes(event.key)) {
    loadOperationalDataFromSheets().catch(error => {
      const status = document.getElementById('sheetsSyncStatus');
      if (status) status.textContent = error.message || 'Could not reload operational records from school portal.';
    });
    return;
  }
  if (event.key === 'schoolMealInchargeDetails') {
    try {
      const updated = JSON.parse(event.newValue || '{}');
      if (updated && typeof updated === 'object') Object.assign(inchargeDetails, updated);
    } catch (error) {
      // Ignore invalid shared data and keep the current details.
    }
    renderInchargeDetails();
  }
  if (event.key === 'schoolMealReports') {
    submittedReports.splice(0, submittedReports.length, ...readSharedData('schoolMealReports', []));
    updateReportDateStatus();
    renderDashboardSummary();
    if (reportStartDate?.value && reportEndDate?.value && !submittedReport?.hidden) {
      renderReportsForRange(reportStartDate.value, reportEndDate.value);
    }
  }
  if (event.key === 'schoolMealStock') {
    stockTransactions.splice(0, stockTransactions.length, ...readSharedData('schoolMealStock', []));
    openingStockRecorded.Wheat = stockTransactions.some(transaction => transaction.activity === 'Opening stock' && transaction.grain === 'Wheat');
    openingStockRecorded.Rice = stockTransactions.some(transaction => transaction.activity === 'Opening stock' && transaction.grain === 'Rice');
    renderStockLedger();
  }
  if (event.key === 'schoolMealFunds') {
    fundTransactions.splice(0, fundTransactions.length, ...readSharedData('schoolMealFunds', []));
    renderFundLedger();
  }
});

const openingStockForm = document.getElementById('openingStockForm');
const openingFundForm = document.getElementById('openingFundForm');
const openingBananaFundForm = document.getElementById('openingBananaFundForm');
const stockForm = document.getElementById('stockForm');
const fundForm = document.getElementById('fundForm');
document.getElementById('openingManagerSelect')?.addEventListener('change', renderOpeningManagerForm);
renderOpeningManagerForm();
[openingStockForm, openingFundForm, openingBananaFundForm, stockForm, fundForm].forEach(form => {
  const dateField = form?.elements.namedItem('date');
  if (dateField) dateField.value = localDateString();
});

if (openingFundForm) {
  openingFundForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!openingFundForm.reportValidity()) return;
    const status = document.getElementById('openingFundStatus');
    const alreadyRecorded = fundTransactions.some(transaction =>
      transaction.type !== 'Banana Fund' && transaction.details === 'Opening Fund'
    );
    if (alreadyRecorded) {
      if (status) status.textContent = 'Opening Fund has already been recorded.';
      return;
    }
    const data = new FormData(openingFundForm);
    fundTransactions.push({
      id: createOperationalRecordId('fund-opening'),
      date: data.get('date'),
      type: 'Fund',
      amount: Number(data.get('amount')),
      details: 'Opening Fund',
      createdBy: currentRole,
      schoolId: currentStudentSchoolId()
    });
    saveSharedData('schoolMealFunds', fundTransactions);
    renderFundLedger();
    if (status) status.textContent = 'Opening Fund saved to the fund report.';
    openingFundForm.reset();
    openingFundForm.elements.namedItem('date').value = localDateString();
  });
}

if (openingBananaFundForm) {
  openingBananaFundForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!openingBananaFundForm.reportValidity()) return;
    const status = document.getElementById('openingBananaFundStatus');
    const alreadyRecorded = fundTransactions.some(transaction =>
      transaction.type === 'Banana Fund' && transaction.details === 'Opening Banana Fund'
    );
    if (alreadyRecorded) {
      if (status) status.textContent = 'Opening Banana Fund has already been recorded.';
      return;
    }
    const data = new FormData(openingBananaFundForm);
    fundTransactions.push({
      id: createOperationalRecordId('banana-opening'),
      date: data.get('date'),
      type: 'Banana Fund',
      amount: Number(data.get('amount')),
      details: 'Opening Banana Fund',
      createdBy: currentRole,
      schoolId: currentStudentSchoolId()
    });
    saveSharedData('schoolMealFunds', fundTransactions);
    renderFundLedger();
    if (status) status.textContent = 'Opening Banana Fund saved to the fund report.';
    openingBananaFundForm.reset();
    openingBananaFundForm.elements.namedItem('date').value = localDateString();
  });
}

if (openingStockForm) {
  openingStockForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!openingStockForm.reportValidity()) return;
    const data = new FormData(openingStockForm);
    const grain = data.get('grain');
    if (openingStockRecorded[grain]) {
      document.getElementById('openingStockStatus').textContent = `Opening stock for ${grain} has already been recorded this session.`;
      return;
    }
    openingStockRecorded[grain] = true;
    addStockTransaction(data.get('date'), 'Opening stock', grain, Number(data.get('quantity')), { createdBy: currentRole });
    document.getElementById('openingStockStatus').textContent = 'Opening stock saved to the stock report.';
    openingStockForm.reset();
    openingStockForm.elements.namedItem('date').value = localDateString();
  });
}

if (stockForm) {
  stockForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!stockForm.reportValidity()) return;
    const data = new FormData(stockForm);
    addStockTransaction(data.get('date'), 'Stock received', data.get('grain'), Number(data.get('quantity')), { createdBy: currentRole });
    document.getElementById('stockStatus').textContent = 'Grain receipt added to this session register.';
    stockForm.reset();
    stockForm.elements.namedItem('date').value = localDateString();
  });
}

function renderFundLedger() {
  const rows = document.getElementById('fundRows');
  if (!rows) return;
  rows.replaceChildren();
  fundTransactions.forEach(transaction => {
    const row = document.createElement('tr');
    const amount = Number(transaction.amount) || 0;
    [['Date', transaction.date], ['Fund type', transaction.type || 'Fund'], ['Amount (₹)', `${amount < 0 ? '−' : ''}₹${Math.abs(amount).toFixed(2)}`], ['Reference / details', transaction.details || '—']].forEach(([label, value]) => {
      const cell = document.createElement('td');
      cell.dataset.label = label;
      cell.textContent = value;
      row.appendChild(cell);
    });
    const actionCell = document.createElement('td');
    const index = fundTransactions.indexOf(transaction);
    if (currentRole === 'head') {
      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'button button-secondary';
      deleteButton.textContent = transaction.reportId ? 'Delete expenditure' : 'Delete';
      deleteButton.dataset.deleteFund = String(index);
      actionCell.appendChild(deleteButton);
    } else {
      actionCell.textContent = '—';
    }
    row.appendChild(actionCell);
    rows.appendChild(row);
  });
  renderDashboardSummary();
}

document.getElementById('fundRows')?.addEventListener('click', async event => {
  const button = event.target.closest('[data-delete-fund]');
  if (!button || currentRole !== 'head') return;
  const index = Number(button.dataset.deleteFund);
  const transaction = fundTransactions[index];
  if (!transaction || !await confirmAction(`Delete the ${transaction.reportId ? 'daily meal expenditure' : (transaction.type || 'fund') + ' entry'} dated ${transaction.date} from school portal?`)) return;
  const module = transaction.type === 'Banana Fund' ? 'BananaFund' : 'Funds';
  showSheetsProcessing('Deleting this daily fund expenditure or fund entry from school portal…');
  try {
    await deleteOperationalRecordFromSheets(module, transaction);
    fundTransactions.splice(index, 1);
    renderFundLedger();
    showSheetActionNotice('success', 'Deleted successfully', 'The fund entry or daily meal expenditure was deleted from school portal.');
  } catch (error) {
    showSheetActionNotice('error', 'Could not delete record', error.message || 'The record was not confirmed as deleted from school portal.');
  } finally {
    hideSheetsProcessing();
  }
});
renderFundLedger();

document.getElementById('resetStockFundsButton')?.addEventListener('click', async () => {
  if (currentRole !== 'head') return;
  const confirmed = await confirmAction(
    'This permanently deletes rice stock and cooking cost fund entries, including transactions linked to daily reports. Wheat stock, banana fund entries, and daily attendance reports will remain saved.',
    'Reset rice stock and cooking fund to zero?'
  );
  if (!confirmed) return;
  stockTransactions.splice(0, stockTransactions.length, ...stockTransactions.filter(transaction => transaction.grain !== 'Rice'));
  fundTransactions.splice(0, fundTransactions.length, ...fundTransactions.filter(transaction => transaction.type === 'Banana Fund'));
  openingStockRecorded.Rice = false;
  saveSharedData('schoolMealStock', stockTransactions);
  saveSharedData('schoolMealFunds', fundTransactions);
  renderStockLedger();
  renderFundLedger();
});

document.getElementById('resetBananaFundButton')?.addEventListener('click', async () => {
  if (currentRole !== 'head') return;
  const status = document.getElementById('resetBananaFundStatus');
  const confirmed = await confirmAction(
    'This permanently deletes all Banana Fund entries for this school, including linked banana expenditure entries. Daily attendance reports will remain saved.',
    'Reset banana fund to zero?'
  );
  if (!confirmed) return;

  let schoolCode = '';
  try { schoolCode = sessionStorage.getItem('schoolMealCurrentSchoolId') || ''; } catch (error) { /* Keep the reset available for this browser session. */ }
  const removedEntries = fundTransactions.filter(transaction => transaction.type === 'Banana Fund'
    && (!transaction.schoolId || String(transaction.schoolId) === schoolCode));

  if (serverSessionToken && schoolCode) {
    try {
      const result = await googleSheetsRequest({
        action: 'listRecords', token: serverSessionToken, module: 'BananaFund', schoolCode
      });
      await Promise.all((result.records || []).map(record => googleSheetsRequest({
        action: 'deleteRecord', token: serverSessionToken, module: 'BananaFund', recordId: record.recordId
      })));
    } catch (error) {
      if (status) status.textContent = `Could not reset Banana Fund in school portal: ${error.message || 'Please try again.'}`;
      return;
    }
  }

  const removedSet = new Set(removedEntries);
  fundTransactions.splice(0, fundTransactions.length, ...fundTransactions.filter(transaction => !removedSet.has(transaction)));
  // The matching school portal rows were deleted above; avoid a second full-ledger sync.
  renderFundLedger();
  if (status) status.textContent = serverSessionToken && schoolCode
    ? 'All Banana Fund entries were deleted. Banana Fund balance is now ₹0.00 in school portal and this browser.'
    : 'All Banana Fund entries were deleted in this browser. Sign in through the school portal account to update the online register.';
});

const monthlyClosingForm = document.getElementById('monthlyClosingForm');
const closingMonth = document.getElementById('closingMonth');
const closingYear = document.getElementById('closingYear');
const closingProcessingDialog = document.getElementById('closingProcessingDialog');
const closingReportStatus = document.getElementById('closingReportStatus');
const closingReportWrap = document.getElementById('closingReportWrap');
const closingReportRows = document.getElementById('closingReportRows');
if (closingMonth && closingYear) {
  const currentDate = localDateString();
  const currentYear = Number(currentDate.slice(0, 4));
  for (let year = currentYear - 10; year <= currentYear + 1; year += 1) {
    const option = document.createElement('option');
    option.value = String(year);
    option.textContent = String(year);
    closingYear.appendChild(option);
  }
  closingMonth.value = currentDate.slice(5, 7);
  closingYear.value = String(currentYear);
}

function renderMonthlyClosingReport() {
  if (!closingMonth || !closingYear || !closingReportRows) return;
  const monthKey = `${closingYear.value}-${closingMonth.value}`;
  const [year, month] = monthKey.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  const monthEnd = `${monthKey}-${String(lastDay).padStart(2, '0')}`;
  const monthStart = `${monthKey}-01`;
  const balances = calculateMonthlyBalances(monthKey, monthEnd);
  const monthReports = submittedReports
    .map(normalizeAttendanceReport)
    .filter(report => report.date >= monthStart && report.date <= monthEnd);
  applyAttendanceBasedMonthlyExpenditure(balances, monthReports);
  closingReportRows.replaceChildren();
  Object.entries(balances).forEach(([label, balance]) => {
    const amount = balance.closing;
    const row = document.createElement('tr');
    const nameCell = document.createElement('th');
    nameCell.scope = 'row';
    nameCell.textContent = label;
    const amountCell = document.createElement('td');
    amountCell.textContent = label === 'Wheat' || label === 'Rice'
      ? `${amount.toFixed(3)} kg`
      : `₹${amount.toFixed(2)}`;
    row.append(nameCell, amountCell);
    closingReportRows.appendChild(row);
  });
  if (closingReportStatus) {
    closingReportStatus.textContent = `Closing balances through ${monthEnd} (${monthKey}).`;
    closingReportStatus.hidden = false;
  }
  if (closingReportWrap) closingReportWrap.hidden = false;
}

monthlyClosingForm?.addEventListener('submit', event => {
  event.preventDefault();
  if (!monthlyClosingForm.reportValidity()) return;
  closingReportWrap.hidden = true;
  closingReportStatus.hidden = true;
  closingProcessingDialog?.showModal();
  window.setTimeout(() => {
    closingProcessingDialog?.close();
    renderMonthlyClosingReport();
  }, 1000);
});

if (fundForm) {
  fundForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!fundForm.reportValidity()) return;
    const data = new FormData(fundForm);
    fundTransactions.push({ id: createOperationalRecordId('fund'), date: data.get('date'), type: data.get('fundType') || 'Fund', amount: Number(data.get('amount')), details: data.get('details') || '—', createdBy: currentRole, schoolId: currentStudentSchoolId() });
    saveSharedData('schoolMealFunds', fundTransactions);
    renderFundLedger();
    document.getElementById('fundStatus').textContent = 'Fund receipt added to this session register.';
    fundForm.reset();
    fundForm.elements.namedItem('date').value = localDateString();
  });
}

const showAttendanceLink = document.getElementById('showAttendanceLink');
const dailyReportHeading = document.querySelector('#daily-report > .section-heading');
showAttendanceLink?.addEventListener('click', async () => {
  if (dailyForm) dailyForm.hidden = true;
  if (dailyReportHeading) dailyReportHeading.hidden = true;
  submittedReport.hidden = false;
  const today = localDateString();
  if (reportStartDate && !reportStartDate.value) reportStartDate.value = today;
  if (reportEndDate && !reportEndDate.value) reportEndDate.value = today;
  if (reportEndDate && reportStartDate?.value) reportEndDate.min = reportStartDate.value;
  if (reportResultsTableWrap) reportResultsTableWrap.hidden = true;
  if (reportResultsNote) reportResultsNote.hidden = true;
  const pdfButton = document.getElementById('dailyReportPdfButton');
  if (pdfButton) pdfButton.hidden = true;
  if (reportSearchStatus) reportSearchStatus.textContent = 'Fetching attendance records from school portal…';
  try {
    const count = await refreshAttendanceFromSheets();
    if (reportSearchStatus) reportSearchStatus.textContent = `Fetched ${count} attendance report${count === 1 ? '' : 's'} from school portal. Choose a date range and submit to view reports.`;
  } catch (error) {
    if (reportSearchStatus) reportSearchStatus.textContent = `Could not fetch attendance from school portal: ${error.message || 'Please check your sign-in and backend.'}`;
  }
});

reportStartDate?.addEventListener('change', () => {
  reportEndDate.min = reportStartDate.value;
  reportEndDate.setCustomValidity('');
});
reportEndDate?.addEventListener('change', () => reportEndDate.setCustomValidity(''));

reportRangeForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!reportRangeForm.reportValidity()) return;
  if (reportEndDate.value < reportStartDate.value) {
    reportEndDate.setCustomValidity('End date must be the same as or later than the start date.');
    reportEndDate.reportValidity();
    return;
  }

  const searchButton = document.getElementById('searchReportsButton');
  if (searchButton) searchButton.disabled = true;
  if (reportSearchStatus) reportSearchStatus.textContent = 'Fetching attendance records from school portal…';
  reportProcessingDialog?.showModal();

  try {
    await refreshAttendanceFromSheets();
    renderReportsForRange(reportStartDate.value, reportEndDate.value);
  } catch (error) {
    if (reportSearchStatus) {
      reportSearchStatus.textContent = `Could not fetch attendance from school portal: ${error.message || 'Please check your sign-in and backend.'}`;
    }
    if (reportResultsTableWrap) reportResultsTableWrap.hidden = true;
    if (reportResultsNote) reportResultsNote.hidden = true;
    const pdfButton = document.getElementById('dailyReportPdfButton');
    if (pdfButton) pdfButton.hidden = true;
  } finally {
    reportProcessingDialog?.close();
    if (searchButton) searchButton.disabled = false;
  }
});

const mainContent = document.querySelector('main');
const pageSections = mainContent ? [...mainContent.children].filter(child => child.tagName === 'SECTION') : [];
pageSections.forEach(section => {
  section.hidden = section.id !== 'dashboardOverview';
});
const dashboardDate = document.getElementById('dashboardDate');
if (dashboardDate) {
  dashboardDate.textContent = new Date().toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
}
renderDashboardSummary();

function showOnlySection(section) {
  pageSections.forEach(item => { item.hidden = item !== section; });
  section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

document.getElementById('openStudentDetailsDashboard')?.addEventListener('click', () => {
  const studentSection = document.getElementById('studentDetailsSection');
  if (!studentSection) return;
  history.replaceState(null, '', '#studentDetailsSection');
  showOnlySection(studentSection);
});

mainContent?.addEventListener('click', event => {
  const link = event.target.closest('a[href="#weekly-menu"]');
  if (!link) return;
  const section = document.getElementById('weekly-menu');
  if (!section) return;
  event.preventDefault();
  highlightTodayMenu();
  history.replaceState(null, '', '#weekly-menu');
  showOnlySection(section);
});

const sidebarNav = document.querySelector('.sidebar-nav');
sidebarNav?.addEventListener('click', event => {
  if (event.defaultPrevented) return;
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  if (link.id === 'dashboardLink') {
    event.preventDefault();
    if (dailyForm) updateReportDateStatus();
    if (dailyReportHeading) dailyReportHeading.hidden = false;
    pageSections.forEach(section => {
      section.hidden = section.id !== 'dashboardOverview';
    });
    submittedReport.hidden = true;
    history.replaceState(null, '', '#home');
    mainContent?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const target = document.querySelector(link.getAttribute('href'));
  const section = target?.closest('section');
  if (!section || !pageSections.includes(section)) return;
  event.preventDefault();
  if (link.getAttribute('href') === '#daily-report') {
    if (dailyForm) updateReportDateStatus();
    if (dailyReportHeading) dailyReportHeading.hidden = false;
    submittedReport.hidden = true;
  }
  if (link.getAttribute('href') === '#weekly-menu') {
    menuCards.forEach(card => card.classList.remove('is-today'));
    document.querySelector(`.menu-card[data-day="${new Date().getDay()}"]`)?.classList.add('is-today');
  }
  history.replaceState(null, '', link.getAttribute('href'));
  showOnlySection(section);
});

// The configured Apps Script accepts MealMenu but rejects the Vendors module.
// Vendor records share that module and are identified by their vendor- RecordID prefix.
const VENDOR_STORAGE_MODULE = 'MealMenu';
const vendorForm = document.getElementById('vendorForm');
const vendorRows = document.getElementById('vendorRows');
const vendorFormStatus = document.getElementById('vendorFormStatus');
const vendorRecordCount = document.getElementById('vendorRecordCount');
let vendorRecords = [];
let vendorLoadInProgress = false;
let vendorRecordsLoaded = false;
let vendorRecordsSchoolCode = '';

function updatePrepaidPayeeOptions() {
  const options = document.getElementById('prepaidPayeeOptions');
  const status = document.getElementById('prepaidVendorStatus');
  if (!options) return;
  options.replaceChildren();
  const names = new Set();
  vendorRecords.forEach(record => {
    const cleanName = String(record.businessName || '').trim();
    if (!cleanName || names.has(cleanName.toLowerCase())) return;
    names.add(cleanName.toLowerCase());
    const option = document.createElement('option');
    option.value = cleanName;
    options.append(option);
  });
  if (status) {
    status.textContent = vendorRecords.length
      ? `Loaded ${vendorRecords.length} saved payee${vendorRecords.length === 1 ? '' : 's'} from school portal. Choose a name to fill its bank details.`
      : 'No saved vendor/payee details were found in school portal.';
  }
}

function fillPrepaidPayeeBankDetails(payeeInput) {
  const selectedName = payeeInput.value.trim().toLowerCase();
  const record = vendorRecords.find(item =>
    item.businessName.trim().toLowerCase() === selectedName || item.vendorName.trim().toLowerCase() === selectedName
  );
  if (!record) return;
  const row = payeeInput.closest('tr');
  if (!row) return;
  [['bank', record.bankName], ['account', record.accountNumber], ['ifsc', record.ifscCode]].forEach(([column, value]) => {
    const field = row.querySelector(`[data-column="${column}"]`);
    if (field && value) {
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
}

  document.getElementById('prepaidLetterForm')?.addEventListener('change', event => {
   const payeeInput = event.target.closest('[data-column="payee"]');
   if (payeeInput) fillPrepaidPayeeBankDetails(payeeInput);
 });

const savePrepaidLetterButton = document.getElementById('savePrepaidLetterButton');
const loadPrepaidLetterButton = document.getElementById('loadPrepaidLetterButton');
const prepaidLetterSaveStatus = document.getElementById('prepaidLetterSaveStatus');
const prepaidLetterForm = document.getElementById('prepaidLetterForm');
loadPrepaidLetterButton?.addEventListener('click', async () => {
  if (currentRole !== 'head') {
    const message = 'Only a signed-in School Head can load a prepaid sanction letter.';
    if (prepaidLetterSaveStatus) prepaidLetterSaveStatus.textContent = message;
    showSheetActionNotice('error', 'School Head access required', message);
    return;
  }
  const { token, schoolCode } = currentSheetsCredentials();
  if (!token || !schoolCode || !prepaidLetterForm) {
    const message = 'Sign in with the School Head school portal account before loading sanction letter details.';
    if (prepaidLetterSaveStatus) prepaidLetterSaveStatus.textContent = message;
    showSheetActionNotice('error', 'Cannot load sanction letter', message);
    return;
  }
  loadPrepaidLetterButton.disabled = true;
  const label = loadPrepaidLetterButton.textContent;
  loadPrepaidLetterButton.textContent = 'ਵੇਰਵੇ ਲੋਡ ਹੋ ਰਹੇ ਹਨ…';
  if (prepaidLetterSaveStatus) prepaidLetterSaveStatus.textContent = 'Fetching sanction letter details from school portal…';
  try {
    const result = await googleSheetsRequest({ action: 'prepaidSanctionLoad', token, schoolCode, schoolId: schoolCode });
    const parseJsonValue = value => {
      if (typeof value !== 'string') return value;
      try { return JSON.parse(value); } catch (error) { return value; }
    };
    const payload = parseJsonValue(result?.sanctionLetter || result?.letter || result?.record || result?.data || result) || {};
    const sheetRecord = payload.data && typeof payload.data === 'object' ? payload.data : payload;
    const dataJson = parseJsonValue(
      sheetRecord.DataJSON ?? sheetRecord.dataJSON ?? sheetRecord.dataJson
      ?? payload.DataJSON ?? payload.dataJSON ?? payload.dataJson
    );
    const letterData = dataJson && typeof dataJson === 'object' ? dataJson : {};
    const normalizeFieldName = name => String(name).replace(/[^a-z0-9]/gi, '').toLowerCase();
    const aliases = {
      district: ['district'],
      school: ['school', 'schoolname', 'nameofschool'],
      letterDate: ['letterdate'],
      financialYear: ['financialyear'],
      reference: ['reference', 'referenceno', 'refno'],
      officeName: ['officename', 'blockname'],
      referenceSuffix: ['referencesuffix'],
      pabReference: ['pabreference', 'approvalreference'],
      scheme: ['scheme'],
      approvedActivity: ['approvedactivity'],
      deoOrderNumber: ['deoordernumber'],
      deoOrderDate: ['deoorderdate'],
      expenditureHead: ['expenditurehead'],
      ruleReference: ['rulereference'],
      sanctionAmount: ['sanctionamount'],
      endorsementNumber: ['endorsementnumber'],
      endorsementDate: ['endorsementdate']
    };
    const groups = [
      sheetRecord,
      payload,
      letterData,
      letterData.fields || letterData.Fields,
      payload.fields || payload.Fields
    ].filter(group => group && typeof group === 'object' && !Array.isArray(group));
    const fields = {};
    Object.entries(aliases).forEach(([fieldName, names]) => {
      for (const group of groups) {
        const match = Object.entries(group).find(([key]) => names.includes(normalizeFieldName(key)));
        if (match && match[1] !== undefined && match[1] !== null) fields[fieldName] = match[1];
      }
    });
    const formatDate = value => {
      const text = String(value ?? '').trim();
      const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
      const local = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      if (local) return `${local[3]}-${local[1].padStart(2, '0')}-${local[2].padStart(2, '0')}`;
      return text;
    };
    Object.entries(fields).forEach(([name, value]) => {
      const input = prepaidLetterForm.querySelector(`[data-letter-field="${CSS.escape(name)}"]`);
      if (input) input.value = ['letterDate', 'deoOrderDate', 'endorsementDate'].includes(name)
        ? formatDate(value)
        : String(value);
    });
    const bills = letterData.bills || letterData.Bills || letterData.entries || letterData.Entries
      || payload.bills || payload.Bills || payload.entries || payload.Entries || [];
    prepaidLetterForm.dispatchEvent(new CustomEvent('prepaid-letter-load', { detail: { bills } }));
    prepaidLetterForm.dispatchEvent(new Event('input', { bubbles: true }));
    prepaidLetterForm.dispatchEvent(new Event('change', { bubbles: true }));
    const message = 'Sanction letter details loaded from school portal.';
    if (prepaidLetterSaveStatus) prepaidLetterSaveStatus.textContent = message;
    showSheetActionNotice('success', 'Sanction letter loaded', message);
  } catch (error) {
    const message = error.message || 'Could not load sanction letter details from school portal.';
    if (prepaidLetterSaveStatus) prepaidLetterSaveStatus.textContent = message;
    showSheetActionNotice('error', 'Could not load sanction letter', message);
  } finally {
    loadPrepaidLetterButton.disabled = false;
    loadPrepaidLetterButton.textContent = label;
  }
});
savePrepaidLetterButton?.addEventListener('click', async () => {
  if (currentRole !== 'head') {
    const message = 'Only a signed-in School Head can save a prepaid sanction letter.';
    if (prepaidLetterSaveStatus) prepaidLetterSaveStatus.textContent = message;
    showSheetActionNotice('error', 'School Head access required', message);
    return;
  }

  const { token, schoolCode } = currentSheetsCredentials();
  if (!token || !schoolCode) {
    const message = 'Sign in with the School Head school portal account before saving.';
    if (prepaidLetterSaveStatus) prepaidLetterSaveStatus.textContent = message;
    showSheetActionNotice('error', 'Cannot save sanction letter', message);
    return;
  }
  if (!prepaidLetterForm) return;

  const letterFields = {};
  prepaidLetterForm.querySelectorAll('[data-letter-field]').forEach(input => {
    letterFields[input.dataset.letterField] = input.value.trim();
  });
  const entries = Array.from(prepaidLetterForm.querySelectorAll('#prepaidEntryRows tr'), (row, index) => {
    const entry = { rowNumber: index + 1 };
    row.querySelectorAll('[data-column]').forEach(input => {
      entry[input.dataset.column] = input.value.trim();
    });
    return entry;
  });
  const amountTotal = entries.reduce((total, entry) => {
    const amount = Number(String(entry.amount || '').replace(/[^0-9.-]/g, ''));
    return Number.isFinite(amount) ? total + amount : total;
  }, 0);

  savePrepaidLetterButton.disabled = true;
  savePrepaidLetterButton.textContent = 'ਸੰਭਾਲਿਆ ਜਾ ਰਿਹਾ ਹੈ…';
  if (prepaidLetterSaveStatus) prepaidLetterSaveStatus.textContent = 'Saving sanction letter data to school portal…';
  try {
    await googleSheetsRequest({
      action: 'prepaidSanctionSave',
      token,
      schoolCode,
      schoolId: schoolCode,
      data: {
        fields: letterFields,
        bills: entries,
        amountTotal,
        financialYear: letterFields.financialYear || ''
      }
    });
    const message = 'Sanction letter form data and bill rows were saved to school portal.';
    if (prepaidLetterSaveStatus) prepaidLetterSaveStatus.textContent = message;
    showSheetActionNotice('success', 'Sanction letter saved', message);
  } catch (error) {
    const message = error.message || 'Could not save sanction letter data to school portal.';
    if (prepaidLetterSaveStatus) prepaidLetterSaveStatus.textContent = message;
    showSheetActionNotice('error', 'Could not save sanction letter', message);
  } finally {
    savePrepaidLetterButton.disabled = false;
    savePrepaidLetterButton.textContent = 'school portal ਵਿੱਚ ਸੰਭਾਲੋ';
  }
});

function normalizeVendorRecord(row) {
  const parseObject = value => {
    if (typeof value !== 'string') return value;
    const text = value.trim();
    if (!text.startsWith('{') && !text.startsWith('[')) return null;
    try { return JSON.parse(text); } catch (error) { return null; }
  };
  const outer = parseObject(row) || row || {};
  const pending = [outer];
  const visited = new Set();
  const values = new Map();
  while (pending.length) {
    let record = pending.shift();
    if (typeof record === 'string') record = parseObject(record);
    if (!record || typeof record !== 'object' || visited.has(record)) continue;
    visited.add(record);
    Object.entries(record).forEach(([key, value]) => {
      const normalizedKey = key.replace(/[^a-z0-9]/gi, '').toLowerCase();
      if (value !== undefined && value !== null && String(value).trim() && !values.has(normalizedKey)) {
        values.set(normalizedKey, value);
      }
      if (value && typeof value === 'object') pending.push(value);
      else if (typeof value === 'string' && /^[\[{]/.test(value.trim())) pending.push(value);
    });
  }
  const get = (...aliases) => aliases
    .map(alias => values.get(alias.replace(/[^a-z0-9]/gi, '').toLowerCase()))
    .find(value => value !== undefined && value !== null && String(value).trim()) || '';
  return {
    id: String(get('VendorID', 'id', 'RecordID') || outer.recordId || outer.RecordID || '').trim(),
    schoolCode: String(get('SchoolCode', 'schoolId', 'UDISECode', 'UDISE', 'UDISENumber', 'SchoolUDISECode', 'SchoolUDISE', 'SchoolUDISENumber') || '').trim(),
    businessName: String(get('BusinessName', 'business') || '').trim(),
    vendorName: String(get('VendorName', 'name') || '').trim(),
    bankName: String(get('BankName', 'bank') || '').trim(),
    accountNumber: String(get('AccountNumber', 'accountNo') || '').trim(),
    ifscCode: String(get('IFSCCode', 'ifsc') || '').trim(),
    mobileNumber: String(get('MobileNumber', 'mobile') || '').trim(),
    createdBy: String(get('CreatedBy', 'CreatedByUserId', 'CreatedByUserID', 'UserID', 'userId') || '').trim()
  };
}

function vendorRowsFromResponse(result) {
  const pending = [result];
  const visited = new Set();
  const collections = [];
  while (pending.length) {
    let value = pending.shift();
    if (typeof value === 'string') {
      const text = value.trim();
      if (!text.startsWith('{') && !text.startsWith('[')) continue;
      try { value = JSON.parse(text); } catch (error) { continue; }
    }
    if (!value || typeof value !== 'object' || visited.has(value)) continue;
    visited.add(value);
    if (Array.isArray(value)) {
      if (value.some(item => item && typeof item === 'object' && /vendor|business|schoolcode/i.test(Object.keys(item).join(' ')))) {
        collections.push(value);
      }
      value.forEach(item => pending.push(item));
      continue;
    }
    Object.entries(value).forEach(([key, child]) => {
      if (/^(vendors?|records?|rows|data|result|results)$/i.test(key)) {
        if (Array.isArray(child)) collections.push(child);
        pending.push(child);
      } else if (child && typeof child === 'object') {
        pending.push(child);
      }
    });
  }
  return collections.find(rows => rows.length) || collections[0] || [];
}

function renderVendorRecords(records) {
  if (!vendorRows) return;
  vendorRows.replaceChildren();
  if (!records.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 9;
    cell.textContent = 'No vendor details have been saved yet.';
    row.append(cell);
    vendorRows.append(row);
  } else {
    records.forEach(record => {
      const row = document.createElement('tr');
      [record.id, record.schoolCode, record.businessName, record.vendorName, record.bankName, record.accountNumber, record.ifscCode, record.mobileNumber]
        .forEach(value => {
          const cell = document.createElement('td');
          cell.textContent = String(value || '—');
          row.append(cell);
        });
      const actionCell = document.createElement('td');
      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'button vendor-delete-button';
      deleteButton.dataset.deleteVendor = record.id;
      deleteButton.textContent = 'Delete';
      deleteButton.setAttribute('aria-label', `Delete vendor ${record.businessName || record.vendorName || ''}`);
      actionCell.append(deleteButton);
      row.append(actionCell);
      vendorRows.append(row);
    });
  }
  if (vendorRecordCount) vendorRecordCount.textContent = `${records.length} ${records.length === 1 ? 'vendor' : 'vendors'}`;
}

async function loadVendorRecords(force = false) {
  if (currentRole !== 'head' || vendorLoadInProgress) return;
  const { token, schoolCode } = currentSheetsCredentials();
  if (vendorRecordsSchoolCode !== schoolCode) {
    vendorRecords = [];
    vendorRecordsLoaded = false;
    vendorRecordsSchoolCode = schoolCode;
    renderVendorRecords(vendorRecords);
    updatePrepaidPayeeOptions();
  }
  if (vendorRecordsLoaded && !force) {
    updatePrepaidPayeeOptions();
    return;
  }
  if (!token || !schoolCode) {
    const message = 'Sign in with the School Head account to load vendor records.';
    if (vendorFormStatus) vendorFormStatus.textContent = message;
    showSheetActionNotice('error', 'Vendor register unavailable', message);
    return;
  }
  vendorLoadInProgress = true;
  if (vendorFormStatus) vendorFormStatus.textContent = 'Loading vendor records from school portal…';
  try {
    const normalizedSchoolCode = String(schoolCode).trim().toLowerCase();
    const returnedVendors = [];
    let listError = null;

    // VendorSave writes to the dedicated vendor register on some deployments.
    // Read that register first, then merge MealMenu rows for older deployments.
    try {
      const result = await googleSheetsRequest({ action: 'vendorList', token, schoolCode, schoolId: schoolCode });
      // The authenticated vendorList route is requested for this school. Some
      // deployments omit the school code on returned rows, so retain that scope.
      returnedVendors.push(...vendorRowsFromResponse(result).map(row => {
        const record = normalizeVendorRecord(row);
        return record.schoolCode ? record : { ...record, schoolCode };
      }));
    } catch (error) {
      listError = error;
    }
    try {
      const result = await googleSheetsRequest({ action: 'listRecords', token, module: VENDOR_STORAGE_MODULE, schoolCode });
      const mealMenuVendors = vendorRowsFromResponse(result)
        .map(row => ({ row, record: normalizeVendorRecord(row) }))
        .filter(({ row, record }) => {
          const rowData = row?.data && typeof row.data === 'object' ? row.data : {};
          return /^vendor-/i.test(String(row?.recordId || record.id))
            || Boolean(record.businessName || record.vendorName || rowData.VendorID || rowData.vendorId);
        })
        .map(({ record }) => record);
      returnedVendors.push(...mealMenuVendors);
    } catch (error) {
      if (listError && !returnedVendors.length) throw listError;
      if (!returnedVendors.length) throw error;
    }

    // Prefer the explicit UDISE value. For older rows where the sheet/API omitted
    // it, only associate the row when its creator matches this authenticated user.
    let currentUserId = String(signedInSchoolUser?.userId || '').trim().toLowerCase();
    if (!currentUserId) {
      try { currentUserId = String(sessionStorage.getItem('schoolMealCurrentUserId') || '').trim().toLowerCase(); } catch (error) { /* Keep strict UDISE-only matching. */ }
    }
    const matchesSchoolCode = record => String(record.schoolCode || '').trim().toLowerCase() === normalizedSchoolCode;
    const createdByCurrentUser = record => Boolean(currentUserId)
      && String(record.createdBy || '').trim().toLowerCase() === currentUserId;
    const ownedByCurrentSchool = returnedVendors
      .filter(record => matchesSchoolCode(record) || (!record.schoolCode && createdByCurrentUser(record)))
      .map(record => record.schoolCode ? record : { ...record, schoolCode });
    const uniqueVendors = new Map();
    ownedByCurrentSchool.forEach(record => {
      const key = String(record.id || `${record.businessName}|${record.accountNumber}`).trim().toLowerCase();
      if (key && !uniqueVendors.has(key)) uniqueVendors.set(key, record);
    });
    vendorRecords = Array.from(uniqueVendors.values());
    const hiddenForOtherSchools = returnedVendors.filter(record => record.schoolCode && !matchesSchoolCode(record)).length;
    const missingSchoolCode = returnedVendors.filter(record => !record.schoolCode && !createdByCurrentUser(record)).length;
    vendorRecordsSchoolCode = schoolCode;
    vendorRecordsLoaded = true;
    renderVendorRecords(vendorRecords);
    updatePrepaidPayeeOptions();
    if (vendorFormStatus) {
      vendorFormStatus.textContent = missingSchoolCode
        ? `Loaded ${vendorRecords.length} vendor${vendorRecords.length === 1 ? '' : 's'} for UDISE ${schoolCode}. ${hiddenForOtherSchools} other-school record${hiddenForOtherSchools === 1 ? '' : 's'} hidden; ${missingSchoolCode} record${missingSchoolCode === 1 ? '' : 's'} without a UDISE code were withheld for privacy.`
        : hiddenForOtherSchools
          ? `Loaded ${vendorRecords.length} vendor${vendorRecords.length === 1 ? '' : 's'} for UDISE ${schoolCode}. ${hiddenForOtherSchools} other-school records hidden.`
          : vendorRecords.length
            ? `Vendor records loaded for UDISE ${schoolCode}.`
            : `No vendor records for UDISE ${schoolCode} were found.`;
    }
  } catch (error) {
    const message = error.message || 'Could not load vendor records from school portal.';
    if (vendorFormStatus) vendorFormStatus.textContent = message;
    showSheetActionNotice('error', 'Could not load vendors', message);
  } finally {
    vendorLoadInProgress = false;
  }
}

vendorForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (currentRole !== 'head') {
    const message = 'Only a signed-in School Head can manage vendor details.';
    if (vendorFormStatus) vendorFormStatus.textContent = message;
    showSheetActionNotice('error', 'School Head access required', message);
    return;
  }
  const { token, schoolCode } = currentSheetsCredentials();
  if (!token || !schoolCode) {
    const message = 'Sign in with the School Head school portal account before saving.';
    if (vendorFormStatus) vendorFormStatus.textContent = message;
    showSheetActionNotice('error', 'Cannot save vendor', message);
    return;
  }
  if (!vendorForm.checkValidity()) {
    const invalidField = vendorForm.querySelector(':invalid');
    const fieldLabel = invalidField?.closest('label')?.firstChild?.textContent.trim() || 'vendor details';
    const message = invalidField?.validationMessage || `Please check the ${fieldLabel} field and try again.`;
    if (vendorFormStatus) vendorFormStatus.textContent = message;
    showSheetActionNotice('error', 'Check vendor details', `${fieldLabel}: ${message}`);
    invalidField?.focus();
    return;
  }
  const formData = new FormData(vendorForm);
  const vendorId = createOperationalRecordId('vendor');
  const timestamp = new Date().toISOString();
  const businessName = String(formData.get('businessName') || '').trim();
  const vendorName = String(formData.get('vendorName') || '').trim();
  const bankName = String(formData.get('bankName') || '').trim();
  const accountNumber = String(formData.get('accountNumber') || '').trim();
  const ifscCode = String(formData.get('ifscCode') || '').trim().toUpperCase();
  const mobileNumber = String(formData.get('mobileNumber') || '').trim();
  const data = {
    VendorID: vendorId,
    RecordID: vendorId,
    SchoolCode: schoolCode,
    schoolCode,
    schoolId: schoolCode,
    UDISECode: schoolCode,
    udiseCode: schoolCode,
    BusinessName: businessName,
    VendorName: vendorName,
    BankName: bankName,
    AccountNumber: accountNumber,
    IFSCCode: ifscCode,
    MobileNumber: mobileNumber,
    CreatedBy: signedInSchoolUser?.userId || signedInSchoolUser?.name || '',
    CreatedAt: timestamp,
    UpdatedAt: timestamp
  };
  const saveButton = document.getElementById('saveVendorButton');
  if (saveButton) { saveButton.disabled = true; saveButton.textContent = 'Saving vendor…'; }
  if (vendorFormStatus) vendorFormStatus.textContent = 'Saving vendor details to the school portal MealMenu register…';
  try {
    const result = await googleSheetsRequest({
      action: 'vendorSave',
      token,
      schoolCode,
      schoolId: schoolCode,
      UDISECode: schoolCode,
      udiseCode: schoolCode,
      data,
      businessName,
      vendorName,
      bankName,
      accountNumber,
      ifscCode,
      mobileNumber
    });

    if (!result || result.success !== true) {
      throw new Error(result?.message || 'Vendor could not be saved.');
    }

    const savedRecord = normalizeVendorRecord(data);
    vendorRecords.unshift({ ...savedRecord, schoolCode });
    renderVendorRecords(vendorRecords);
    vendorForm.reset();
    const message = 'Vendor details were saved to the school portal register.';
    if (vendorFormStatus) vendorFormStatus.textContent = message;
    showSheetActionNotice('success', 'Vendor saved successfully', message);
  } catch (error) {
    const message = error.message || 'Could not save vendor details to school portal.';
    if (vendorFormStatus) vendorFormStatus.textContent = message;
    showSheetActionNotice('error', 'Could not save vendor', message);
  } finally {
    if (saveButton) { saveButton.disabled = false; saveButton.textContent = 'Save vendor details'; }
  }
});

vendorRows?.addEventListener('click', async event => {
  const button = event.target.closest('[data-delete-vendor]');
  if (!button) return;
  if (currentRole !== 'head') {
    showSheetActionNotice('error', 'School Head access required', 'Only a signed-in School Head can delete vendor details.');
    return;
  }
  const recordId = button.dataset.deleteVendor;
  const record = vendorRecords.find(item => item.id === recordId);
  if (!record) {
    showSheetActionNotice('error', 'Vendor not found', 'Refresh the vendor register and try again.');
    return;
  }
  const confirmed = await confirmAction(`Delete ${record.businessName || record.vendorName || 'this vendor'} from the school portal register? This cannot be undone.`, 'Delete vendor?');
  if (!confirmed) return;
  const { token, schoolCode } = currentSheetsCredentials();
  if (!token || !schoolCode) {
    showSheetActionNotice('error', 'Cannot delete vendor', 'Sign in with the School Head school portal account before deleting.');
    return;
  }
  button.disabled = true;
  button.textContent = 'Deleting…';
  try {
    await googleSheetsRequest({ action: 'deleteRecord', token, module: VENDOR_STORAGE_MODULE, schoolCode, recordId });
    vendorRecords = vendorRecords.filter(item => item.id !== recordId);
    renderVendorRecords(vendorRecords);
    const message = 'The vendor was deleted from the school portal register.';
    if (vendorFormStatus) vendorFormStatus.textContent = message;
    showSheetActionNotice('success', 'Vendor deleted', message);
  } catch (error) {
    const message = error.message || 'Could not delete this vendor from school portal.';
    if (vendorFormStatus) vendorFormStatus.textContent = message;
    showSheetActionNotice('error', 'Could not delete vendor', message);
    button.disabled = false;
    button.textContent = 'Delete';
  }
});

document.getElementById('refreshVendorsButton')?.addEventListener('click', () => loadVendorRecords(true));
sidebarNav?.addEventListener('click', event => {
  if (event.target.closest('a[href="#vendorSection"], a[href="#prepaidSanctionLetterSection"]')) loadVendorRecords();
});

const schoolHomeLink = document.querySelector('.brand[href="#home"]');
schoolHomeLink?.addEventListener('click', event => {
  event.preventDefault();
  if (dailyForm) updateReportDateStatus();
  if (dailyReportHeading) dailyReportHeading.hidden = false;
  pageSections.forEach(section => { section.hidden = section.id !== 'dashboardOverview'; });
  history.replaceState(null, '', '#home');
  mainContent.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

const languageSelect = document.getElementById('languageSelect');
const punjabiTranslations = {
  'Mobile view': 'ਮੋਬਾਈਲ ਦ੍ਰਿਸ਼',
  'Exit mobile view': 'ਮੋਬਾਈਲ ਦ੍ਰਿਸ਼ ਬੰਦ ਕਰੋ',
  'Help desk: middaymealposhan@gmail.com': 'ਮਦਦ ਕੇਂਦਰ: middaymealposhan@gmail.com',
  'New school registration': 'ਨਵੇਂ ਸਕੂਲ ਦੀ ਰਜਿਸਟ੍ਰੇਸ਼ਨ',
  'SCHOOL ONBOARDING': 'ਸਕੂਲ ਰਜਿਸਟ੍ਰੇਸ਼ਨ',
  'Submit school details to request registration. This demo saves the request only in this browser; email the help desk to send it.': 'ਰਜਿਸਟ੍ਰੇਸ਼ਨ ਲਈ ਸਕੂਲ ਦੇ ਵੇਰਵੇ ਭਰੋ। ਇਹ ਬੇਨਤੀ ਸਿਰਫ਼ ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਸੇਵ ਹੁੰਦੀ ਹੈ; ਭੇਜਣ ਲਈ ਮਦਦ ਕੇਂਦਰ ਨੂੰ ਈਮੇਲ ਕਰੋ।',
  'School name': 'ਸਕੂਲ ਦਾ ਨਾਮ',
  'UDISE code': 'UDISE ਕੋਡ',
  'District': 'ਜ਼ਿਲ੍ਹਾ',
  'Contact person': 'ਸੰਪਰਕ ਵਿਅਕਤੀ',
  'Mobile number': 'ਮੋਬਾਈਲ ਨੰਬਰ',
  'Email address': 'ਈਮੇਲ ਪਤਾ',
  'School address': 'ਸਕੂਲ ਦਾ ਪਤਾ',
  'Submit registration request': 'ਰਜਿਸਟ੍ਰੇਸ਼ਨ ਬੇਨਤੀ ਭੇਜੋ',
  'PLEASE CONFIRM': 'ਕਿਰਪਾ ਕਰਕੇ ਪੁਸ਼ਟੀ ਕਰੋ',
  'Delete this entry?': 'ਕੀ ਇਹ ਐਂਟਰੀ ਮਿਟਾਉਣੀ ਹੈ?',
  'This action cannot be undone.': 'ਇਹ ਕਾਰਵਾਈ ਵਾਪਸ ਨਹੀਂ ਕੀਤੀ ਜਾ ਸਕਦੀ।',
  'Yes, delete': 'ਹਾਂ, ਮਿਟਾਓ',
  'Cancel': 'ਰੱਦ ਕਰੋ',
  'Language': 'ਭਾਸ਼ਾ',
  'Log out': 'ਲਾਗ ਆਉਟ',
  'Actions': 'ਕਾਰਵਾਈਆਂ',
  'Delete': 'ਮਿਟਾਓ',
  'SCHOOL STAFF ACCESS': 'ਸਕੂਲ ਸਟਾਫ਼ ਦੀ ਪਹੁੰਚ',
  'FRESH, NOURISHING & DELICIOUS': 'ਤਾਜ਼ਾ, ਪੌਸ਼ਟਿਕ ਅਤੇ ਸੁਆਦਿਸ਼ਟ',
  'A little goodness': 'ਹਰ ਪਲੇਟ ਵਿੱਚ',
  'on every plate.': 'ਥੋੜ੍ਹੀ ਜਿਹੀ ਖੁਸ਼ੀ।',
  'Take a look at some of the meals on our weekly menu.': 'ਸਾਡੇ ਹਫ਼ਤਾਵਾਰੀ ਮੀਨੂ ਦੇ ਕੁਝ ਭੋਜਨ ਵੇਖੋ।',
  'The Mid-Day Meal programme helps students learn and grow by providing a nourishing meal at school. This portal supports staff in keeping daily attendance and meal-service records clear and up to date.': 'ਮਿਡ-ਡੇ ਮੀਲ ਪ੍ਰੋਗਰਾਮ ਸਕੂਲ ਵਿੱਚ ਪੌਸ਼ਟਿਕ ਭੋਜਨ ਦੇ ਕੇ ਵਿਦਿਆਰਥੀਆਂ ਦੇ ਸਿੱਖਣ ਅਤੇ ਵਿਕਾਸ ਵਿੱਚ ਮਦਦ ਕਰਦਾ ਹੈ। ਇਹ ਪੋਰਟਲ ਸਟਾਫ਼ ਨੂੰ ਰੋਜ਼ਾਨਾ ਹਾਜ਼ਰੀ ਅਤੇ ਭੋਜਨ ਸੇਵਾ ਦੇ ਰਿਕਾਰਡ ਸਹੀ ਅਤੇ ਅੱਪਡੇਟ ਰੱਖਣ ਵਿੱਚ ਸਹਾਇਤਾ ਕਰਦਾ ਹੈ।',
  'Nutrition for learning': 'ਸਿੱਖਣ ਲਈ ਪੋਸ਼ਣ',
  'Balanced meals help support healthy growth and focused classrooms.': 'ਸੰਤੁਲਿਤ ਭੋਜਨ ਸਿਹਤਮੰਦ ਵਿਕਾਸ ਅਤੇ ਧਿਆਨ ਕੇਂਦਰਿਤ ਕਲਾਸਾਂ ਵਿੱਚ ਮਦਦ ਕਰਦਾ ਹੈ।',
  'Daily attendance': 'ਰੋਜ਼ਾਨਾ ਹਾਜ਼ਰੀ',
  'Class-wise records help staff track participation and meal service.': 'ਜਮਾਤ-ਵਾਰ ਰਿਕਾਰਡ ਸਟਾਫ਼ ਨੂੰ ਵਿਦਿਆਰਥੀਆਂ ਦੀ ਭਾਗੀਦਾਰੀ ਅਤੇ ਭੋਜਨ ਸੇਵਾ ਦਾ ਲੇਖਾ ਰੱਖਣ ਵਿੱਚ ਮਦਦ ਕਰਦੇ ਹਨ।',
  'Care in every meal': 'ਹਰ ਭੋਜਨ ਵਿੱਚ ਦੇਖਭਾਲ',
  'Freshly prepared food brings students together at lunchtime.': 'ਤਾਜ਼ਾ ਤਿਆਰ ਭੋਜਨ ਦੁਪਹਿਰ ਦੇ ਖਾਣੇ ਵੇਲੇ ਵਿਦਿਆਰਥੀਆਂ ਨੂੰ ਇਕੱਠਾ ਕਰਦਾ ਹੈ।',
  'MONDAY': 'ਸੋਮਵਾਰ',
  'TUESDAY': 'ਮੰਗਲਵਾਰ',
  'THURSDAY': 'ਵੀਰਵਾਰ',
  'A wholesome start to the week.': 'ਹਫ਼ਤੇ ਦੀ ਪੌਸ਼ਟਿਕ ਸ਼ੁਰੂਆਤ।',
  'A comforting meal with a sweet finish.': 'ਮਿੱਠੇ ਦੇ ਨਾਲ ਸੁਆਦਿਸ਼ਟ ਭੋਜਨ।',
  'Made fresh and served with care.': 'ਤਾਜ਼ਾ ਤਿਆਰ ਕੀਤਾ ਅਤੇ ਪਿਆਰ ਨਾਲ ਪਰੋਸਿਆ।',
  'Previous meal': 'ਪਿਛਲਾ ਭੋਜਨ',
  'Next meal': 'ਅਗਲਾ ਭੋਜਨ',
  'Weekly meal highlights': 'ਹਫ਼ਤਾਵਾਰੀ ਭੋਜਨ ਦੀਆਂ ਝਲਕੀਆਂ',
  'Choose a meal slide': 'ਭੋਜਨ ਸਲਾਈਡ ਚੁਣੋ',
  'Sign in to access services': 'ਸੇਵਾਵਾਂ ਵਰਤਣ ਲਈ ਸਾਈਨ ਇਨ ਕਰੋ',
     'Sign in with your school-issued ID and password to access Govt. High School, Malkon (Mansa) services. Authentication is checked in this browser only and is not secure for protecting real accounts.': 'ਇਸ ਪੋਰਟਲ ਵਿੱਚ ਸਾਈਨ ਇਨ ਕਰਨ ਲਈ ਆਪਣੇ ਸਕੂਲ ਵੱਲੋਂ ਦਿੱਤੀ ਆਈਡੀ ਅਤੇ ਪਾਸਵਰਡ ਦੀ ਵਰਤੋਂ ਕਰੋ।',
  'Incorrect ID or password. Please try again.': 'ਆਈਡੀ ਜਾਂ ਪਾਸਵਰਡ ਗਲਤ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
  'Sign in role': 'ਸਾਈਨ ਇਨ ਦੀ ਭੂਮਿਕਾ',
  'Choose your role': 'ਆਪਣੀ ਭੂਮਿਕਾ ਚੁਣੋ',
  'Mid-Day-Meal Incharge': 'ਮਿਡ-ਡੇ-ਮੀਲ ਇੰਚਾਰਜ',
  'Institute Head (School Head)': 'ਸੰਸਥਾ ਮੁਖੀ (ਸਕੂਲ ਮੁਖੀ)',
  'Admin': 'ਐਡਮਿਨ',
  'SIGN IN SUCCESSFUL': 'ਸਫਲਤਾਪੂਰਵਕ ਸਾਈਨ ਇਨ',
  'SIGN OUT SUCCESSFUL': 'ਸਫਲਤਾਪੂਰਵਕ ਲਾਗ ਆਉਟ',
  'Logged out successfully': 'ਸਫਲਤਾਪੂਰਵਕ ਲਾਗ ਆਉਟ ਹੋ ਗਿਆ',
  'You have successfully logged out.': 'ਤੁਸੀਂ ਸਫਲਤਾਪੂਰਵਕ ਲਾਗ ਆਉਟ ਕਰ ਲਿਆ ਹੈ।',
  'Welcome!': 'ਜੀ ਆਇਆਂ ਨੂੰ!',
  'Continue': 'ਜਾਰੀ ਰੱਖੋ',
  'Username': 'ਯੂਜ਼ਰਨੇਮ',
  'Password': 'ਪਾਸਵਰਡ',
  'Sign in': 'ਸਾਈਨ ਇਨ',
  'Signed in for this browser tab.': 'ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਟੈਬ ਵਿੱਚ ਸਾਈਨ ਇਨ ਹੋ ਗਿਆ।',
     'PRIVATE MDM MANAGEMENT PORTAL': 'ਨਿੱਜੀ MDM ਪ੍ਰਬੰਧਨ ਪੋਰਟਲ',
     'Private MDM Management Portal': 'ਨਿੱਜੀ MDM ਪ੍ਰਬੰਧਨ ਪੋਰਟਲ',
  'REPORT MENU': 'ਰਿਪੋਰਟ ਮੀਨੂ',
  'Dashboard': 'ਡੈਸ਼ਬੋਰਡ',
  'Daily Attendance': 'ਰੋਜ਼ਾਨਾ ਹਾਜ਼ਰੀ',
  'Mid-Day-Meal Incharge': 'ਮਿਡ-ਡੇ-ਮੀਲ ਇੰਚਾਰਜ',
  'Opening Stock Manage': 'ਸ਼ੁਰੂਆਤੀ ਸਟਾਕ ਪ੍ਰਬੰਧਨ',
  'Incharge Details': 'ਇੰਚਾਰਜ ਦੇ ਵੇਰਵੇ',
  'Current staff details for the school meal programme.': 'ਸਕੂਲ ਭੋਜਨ ਪ੍ਰੋਗਰਾਮ ਦੇ ਮੌਜੂਦਾ ਸਟਾਫ਼ ਦੇ ਵੇਰਵੇ।',
  'Name': 'ਨਾਮ',
  'Mobile number': 'ਮੋਬਾਈਲ ਨੰਬਰ',
  'Email address': 'ਈਮੇਲ ਪਤਾ',
  'Employee ID': 'ਕਰਮਚਾਰੀ ਆਈਡੀ',
  'School address': 'ਸਕੂਲ ਦਾ ਪਤਾ',
  'Not provided': 'ਦਰਜ ਨਹੀਂ ਕੀਤਾ',
  'Change Incharge': 'ਇੰਚਾਰਜ ਬਦਲੋ',
  'Update Mid-Day-Meal Incharge': 'ਮਿਡ-ਡੇ-ਮੀਲ ਇੰਚਾਰਜ ਅੱਪਡੇਟ ਕਰੋ',
  'Save Incharge Details': 'ਇੰਚਾਰਜ ਦੇ ਵੇਰਵੇ ਸੇਵ ਕਰੋ',
  'Daily Meal Entry': 'ਰੋਜ਼ਾਨਾ ਭੋਜਨ ਐਂਟਰੀ',
  'Food Stock Register': 'ਭੋਜਨ ਸਟਾਕ ਰਜਿਸਟਰ',
  'Manage opening stock': 'ਸ਼ੁਰੂਆਤੀ ਸਟਾਕ ਪ੍ਰਬੰਧਿਤ ਕਰੋ',
  'Manage opening Fund': 'ਸ਼ੁਰੂਆਤੀ ਫੰਡ ਪ੍ਰਬੰਧਿਤ ਕਰੋ',
  'Opening Fund (₹)': 'ਸ਼ੁਰੂਆਤੀ ਫੰਡ (₹)',
  'Save opening Fund': 'ਸ਼ੁਰੂਆਤੀ ਫੰਡ ਸੇਵ ਕਰੋ',
  'Opening Fund saved to the fund report.': 'ਸ਼ੁਰੂਆਤੀ ਫੰਡ ਰਿਪੋਰਟ ਵਿੱਚ ਸੇਵ ਹੋ ਗਿਆ।',
  'Opening Fund has already been recorded.': 'ਸ਼ੁਰੂਆਤੀ ਫੰਡ ਪਹਿਲਾਂ ਹੀ ਦਰਜ ਕੀਤਾ ਜਾ ਚੁੱਕਾ ਹੈ।',
  'Manage opening Banana Fund': 'ਸ਼ੁਰੂਆਤੀ ਕੇਲਾ ਫੰਡ ਪ੍ਰਬੰਧਿਤ ਕਰੋ',
  'Opening Banana Fund (₹)': 'ਸ਼ੁਰੂਆਤੀ ਕੇਲਾ ਫੰਡ (₹)',
  'Enter opening amount': 'ਸ਼ੁਰੂਆਤੀ ਰਕਮ ਦਰਜ ਕਰੋ',
  'Save opening Banana Fund': 'ਸ਼ੁਰੂਆਤੀ ਕੇਲਾ ਫੰਡ ਸੇਵ ਕਰੋ',
  'Opening Banana Fund saved to the fund report.': 'ਸ਼ੁਰੂਆਤੀ ਕੇਲਾ ਫੰਡ ਰਿਪੋਰਟ ਵਿੱਚ ਸੇਵ ਹੋ ਗਿਆ।',
  'Opening Banana Fund has already been recorded.': 'ਸ਼ੁਰੂਆਤੀ ਕੇਲਾ ਫੰਡ ਪਹਿਲਾਂ ਹੀ ਦਰਜ ਕੀਤਾ ਜਾ ਚੁੱਕਾ ਹੈ।',
  'Opening date': 'ਸ਼ੁਰੂਆਤੀ ਮਿਤੀ',
  'Opening quantity (kg)': 'ਸ਼ੁਰੂਆਤੀ ਮਾਤਰਾ (ਕਿਲੋ)',
  'Enter opening quantity': 'ਸ਼ੁਰੂਆਤੀ ਮਾਤਰਾ ਦਰਜ ਕਰੋ',
  'Save opening stock': 'ਸ਼ੁਰੂਆਤੀ ਸਟਾਕ ਸੇਵ ਕਰੋ',
  'Activity': 'ਗਤੀਵਿਧੀ',
  'Quantity change (kg)': 'ਮਾਤਰਾ ਵਿੱਚ ਬਦਲਾਅ (ਕਿਲੋ)',
  'Balance (kg)': 'ਬਕਾਇਆ (ਕਿਲੋ)',
  'Opening stock': 'ਸ਼ੁਰੂਆਤੀ ਸਟਾਕ',
  'Stock received': 'ਪ੍ਰਾਪਤ ਸਟਾਕ',
  'Meal consumption': 'ਭੋਜਨ ਵਿੱਚ ਵਰਤੋਂ',
  'Opening stock saved to the stock report.': 'ਸ਼ੁਰੂਆਤੀ ਸਟਾਕ ਰਿਪੋਰਟ ਵਿੱਚ ਸੇਵ ਹੋ ਗਿਆ।',
  'Monthly Report': 'ਮਹੀਨਾਵਾਰ ਰਿਪੋਰਟ',
  'MONTHLY SCHOOL REGISTER': 'ਮਹੀਨਾਵਾਰ ਸਕੂਲ ਰਜਿਸਟਰ',
  'Mid-Day Meal Monthly Report': 'ਮਿਡ-ਡੇ ਮੀਲ ਮਹੀਨਾਵਾਰ ਰਿਪੋਰਟ',
  'Select a month and year, then fetch the saved daily attendance and ledger data into a school-style monthly report.': 'ਮਹੀਨਾ ਅਤੇ ਸਾਲ ਚੁਣੋ, ਫਿਰ ਸੇਵ ਕੀਤੀ ਹਾਜ਼ਰੀ ਅਤੇ ਲੈਜ਼ਰ ਜਾਣਕਾਰੀ ਤੋਂ ਮਹੀਨਾਵਾਰ ਰਿਪੋਰਟ ਬਣਾਓ।',
  'Select Month': 'ਮਹੀਨਾ ਚੁਣੋ',
  'Select Year': 'ਸਾਲ ਚੁਣੋ',
  'Fetch Data': 'ਡਾਟਾ ਪ੍ਰਾਪਤ ਕਰੋ',
  'School-head monthly details': 'ਸਕੂਲ ਮੁਖੀ ਵੱਲੋਂ ਭਰੇ ਜਾਣ ਵਾਲੇ ਮਹੀਨਾਵਾਰ ਵੇਰਵੇ',
  'School Name': 'ਸਕੂਲ ਦਾ ਨਾਮ',
  'Cook 1 Name': 'ਕੁੱਕ 1 ਦਾ ਨਾਮ',
  'Cook 2 Name': 'ਕੁੱਕ 2 ਦਾ ਨਾਮ',
  'Cook 3 Name': 'ਕੁੱਕ 3 ਦਾ ਨਾਮ',
  'Cook 4 Name': 'ਕੁੱਕ 4 ਦਾ ਨਾਮ',
  'Cook 1 WPL': 'ਕੁੱਕ 1 WPL',
  'Cook 2 WPL': 'ਕੁੱਕ 2 WPL',
  'Cook 3 WPL': 'ਕੁੱਕ 3 WPL',
  'Cook 4 WPL': 'ਕੁੱਕ 4 WPL',
  'Boys received IFA tablets': 'IFA ਗੋਲੀਆਂ ਲੈਣ ਵਾਲੇ ਲੜਕੇ',
  'Girls received IFA tablets': 'IFA ਗੋਲੀਆਂ ਲੈਣ ਵਾਲੀਆਂ ਲੜਕੀਆਂ',
  'Boys screened by RBSK team': 'RBSK ਟੀਮ ਵੱਲੋਂ ਜਾਂਚੇ ਲੜਕੇ',
  'Girls screened by RBSK team': 'RBSK ਟੀਮ ਵੱਲੋਂ ਜਾਂਚੀਆਂ ਲੜਕੀਆਂ',
  'Student welfare and school inspection': 'ਵਿਦਿਆਰਥੀ ਭਲਾਈ ਅਤੇ ਸਕੂਲ ਨਿਰੀਖਣ',
  'Save and Lock Details': 'ਵੇਰਵੇ ਸੇਵ ਕਰਕੇ ਲੌਕ ਕਰੋ',
  'Download Excel': 'ਐਕਸਲ ਡਾਊਨਲੋਡ ਕਰੋ',
  'Download PDF': 'PDF ਡਾਊਨਲੋਡ ਕਰੋ',
  'Student Details': 'ਵਿਦਿਆਰਥੀ ਵੇਰਵੇ',
  'Meal Menu': 'ਭੋਜਨ ਮੀਨੂ',
  'Stock In / Out': 'ਸਟਾਕ ਆਉਣਾ / ਜਾਣਾ',
  'Reports (PDF / Excel)': 'ਰਿਪੋਰਟਾਂ (PDF / Excel)',
  'Submit Daily Attendance': 'ਰੋਜ਼ਾਨਾ ਹਾਜ਼ਰੀ ਦਰਜ ਕਰੋ',
  'Show Daily Attendance': 'ਰੋਜ਼ਾਨਾ ਹਾਜ਼ਰੀ ਵੇਖੋ',
  'Download Month Report': 'ਮਹੀਨਾਵਾਰ ਰਿਪੋਰਟ ਡਾਊਨਲੋਡ ਕਰੋ',
  'Received Wheat / Rice': 'ਪ੍ਰਾਪਤ ਕਣਕ / ਚੌਲ',
  'Received Fund': 'ਪ੍ਰਾਪਤ ਫੰਡ',
  'Weekly Meal Menu': 'ਹਫ਼ਤਾਵਾਰੀ ਭੋਜਨ ਮੀਨੂ',
     'Independently operated private portal': 'ਸੁਤੰਤਰ ਤੌਰ ’ਤੇ ਚਲਾਇਆ ਜਾਂਦਾ ਨਿੱਜੀ ਪੋਰਟਲ',
  'Mid Day Meal': 'ਮਿਡ-ਡੇ ਮੀਲ',
  'Management System': 'ਪ੍ਰਬੰਧਨ ਪ੍ਰਣਾਲੀ',
  'Total Students': 'ਕੁੱਲ ਵਿਦਿਆਰਥੀ',
  'Today': 'ਅੱਜ',
  'Opening Wheat Stock': 'ਸ਼ੁਰੂਆਤੀ ਕਣਕ ਸਟਾਕ',
  'Opening Rice Stock': 'ਸ਼ੁਰੂਆਤੀ ਚੌਲ ਸਟਾਕ',
  'Opening Fund': 'ਸ਼ੁਰੂਆਤੀ ਫੰਡ',
  'Opening Banana Fund': 'ਸ਼ੁਰੂਆਤੀ ਕੇਲਾ ਫੰਡ',
  'Available Wheat Stock': 'ਉਪਲਬਧ ਕਣਕ ਸਟਾਕ',
  'Available Rice Stock': 'ਉਪਲਬਧ ਚੌਲ ਸਟਾਕ',
  'Available Fund': 'ਉਪਲਬਧ ਫੰਡ',
  'Available Banana Fund': 'ਉਪਲਬਧ ਕੇਲਾ ਫੰਡ',
  'Next month opening · through today': 'ਅਗਲੇ ਮਹੀਨੇ ਦਾ ਸ਼ੁਰੂਆਤੀ ਬਕਾਇਆ · ਅੱਜ ਤੱਕ',
  'After receipts and meal use': 'ਪ੍ਰਾਪਤੀਆਂ ਅਤੇ ਭੋਜਨ ਦੀ ਵਰਤੋਂ ਤੋਂ ਬਾਅਦ',
  'Receipts less recorded spending': 'ਦਰਜ ਖਰਚ ਕੱਢ ਕੇ ਪ੍ਰਾਪਤੀਆਂ',
  'Today’s meal': 'ਅੱਜ ਦਾ ਭੋਜਨ',
  'Meal expenditure from Fund (₹10.17 per student)': 'ਫੰਡ ਵਿੱਚੋਂ ਭੋਜਨ ਖਰਚ (ਹਰ ਵਿਦਿਆਰਥੀ ₹10.17)',
  'Banana expenditure from Banana Fund (₹5 per student)': 'ਕੇਲਾ ਫੰਡ ਵਿੱਚੋਂ ਕੇਲਿਆਂ ਦਾ ਖਰਚ (ਹਰ ਬੱਚੇ ਲਈ ₹5)',
  'Recorded opening quantity': 'ਦਰਜ ਕੀਤੀ ਸ਼ੁਰੂਆਤੀ ਮਾਤਰਾ',
  'Recorded fund receipts': 'ਦਰਜ ਫੰਡ ਪ੍ਰਾਪਤੀਆਂ',
  'Recorded banana fund receipts': 'ਦਰਜ ਕੇਲਾ ਫੰਡ ਪ੍ਰਾਪਤੀਆਂ',
  'Present Today': 'ਅੱਜ ਹਾਜ਼ਰ',
  'Meals Served': 'ਪਰੋਸੇ ਭੋਜਨ',
  'Absent Today': 'ਅੱਜ ਗੈਰਹਾਜ਼ਰ',
  'Classes 6th–8th': 'ਜਮਾਤਾਂ 6ਵੀਂ–8ਵੀਂ',
  'Current daily entry': 'ਮੌਜੂਦਾ ਰੋਜ਼ਾਨਾ ਐਂਟਰੀ',
  'Based on 74 enrolled students': 'ਦਰਜ 74 ਵਿਦਿਆਰਥੀਆਂ ਦੇ ਆਧਾਰ ਤੇ',
  "Today's Menu": 'ਅੱਜ ਦਾ ਮੀਨੂ',
  'Freshly prepared school meal': 'ਸਕੂਲ ਵਿੱਚ ਤਾਜ਼ਾ ਤਿਆਰ ਭੋਜਨ',
  'View the weekly menu': 'ਹਫ਼ਤਾਵਾਰੀ ਮੀਨੂ ਵੇਖੋ',
  'Meal Reporting': 'ਭੋਜਨ ਰਿਪੋਰਟਿੰਗ',
  'Submit a daily report to begin recording meal activity.': 'ਭੋਜਨ ਦੀ ਜਾਣਕਾਰੀ ਦਰਜ ਕਰਨ ਲਈ ਰੋਜ਼ਾਨਾ ਰਿਪੋਰਟ ਜਮ੍ਹਾਂ ਕਰੋ।',
  'Monthly activity will appear here as reports are submitted.': 'ਰਿਪੋਰਟਾਂ ਜਮ੍ਹਾਂ ਹੋਣ ਤੇ ਮਹੀਨਾਵਾਰ ਗਤੀਵਿਧੀ ਇੱਥੇ ਦਿਖਾਈ ਦੇਵੇਗੀ।',
  'Mid-Day Meal': 'ਮਿਡ-ਡੇ ਮੀਲ',
  'Daily Reporting': 'ਰੋਜ਼ਾਨਾ ਰਿਪੋਰਟਿੰਗ',
     'An independently operated portal for recording school meal attendance and service. This is not an official government website and is not affiliated with or endorsed by a government department.': 'ਸਕੂਲ ਦੇ ਭੋਜਨ ਦੀ ਹਾਜ਼ਰੀ ਅਤੇ ਸੇਵਾ ਦਰਜ ਕਰਨ ਲਈ ਸੁਤੰਤਰ ਤੌਰ ’ਤੇ ਚਲਾਇਆ ਜਾਂਦਾ ਪੋਰਟਲ। ਇਹ ਸਰਕਾਰੀ ਵੈੱਬਸਾਈਟ ਨਹੀਂ ਹੈ ਅਤੇ ਕਿਸੇ ਸਰਕਾਰੀ ਵਿਭਾਗ ਨਾਲ ਸੰਬੰਧਿਤ ਜਾਂ ਸਮਰਥਿਤ ਨਹੀਂ ਹੈ।',
  'See today’s meal': 'ਅੱਜ ਦਾ ਭੋਜਨ ਵੇਖੋ',
  'Explore weekly menu': 'ਹਫ਼ਤਾਵਾਰੀ ਮੀਨੂ ਵੇਖੋ',
  'Local time': 'ਸਥਾਨਕ ਸਮਾਂ',
  'Balanced nutrition': 'ਸੰਤੁਲਿਤ ਪੋਸ਼ਣ',
  'Wholesome food for growing minds': 'ਵਧ ਰਹੇ ਬੱਚਿਆਂ ਲਈ ਪੌਸ਼ਟਿਕ ਭੋਜਨ',
  'Freshly prepared': 'ਤਾਜ਼ਾ ਤਿਆਰ ਕੀਤਾ',
  'Made daily at your school': 'ਤੁਹਾਡੇ ਸਕੂਲ ਵਿੱਚ ਰੋਜ਼ ਤਿਆਰ',
  'Better together': 'ਇਕੱਠੇ ਹੋ ਕੇ ਬਿਹਤਰ',
  'Sharing meals, building community': 'ਭੋਜਨ ਸਾਂਝਾ ਕਰਕੇ ਭਾਈਚਾਰਾ ਬਣਾਉਣਾ',
  'DAILY SCHOOL RECORD': 'ਰੋਜ਼ਾਨਾ ਸਕੂਲ ਰਿਕਾਰਡ',
  ' attendance report': ' ਹਾਜ਼ਰੀ ਰਿਪੋਰਟ',
  'Enter the students present in Classes 6th, 7th and 8th, then record the meal details for today.': 'ਜਮਾਤ 6ਵੀਂ, 7ਵੀਂ ਅਤੇ 8ਵੀਂ ਦੇ ਹਾਜ਼ਰ ਵਿਦਿਆਰਥੀਆਂ ਦੀ ਗਿਣਤੀ ਅਤੇ ਅੱਜ ਦੇ ਭੋਜਨ ਦੇ ਵੇਰਵੇ ਦਰਜ ਕਰੋ।',
     'PRIVATE PORTAL · SCHOOL MEAL REPORT': 'ਨਿੱਜੀ ਪੋਰਟਲ · ਸਕੂਲ ਭੋਜਨ ਰਿਪੋਰਟ',
  'Report date': 'ਰਿਪੋਰਟ ਦੀ ਮਿਤੀ',
  'Meal grain': 'ਭੋਜਨ ਲਈ ਅਨਾਜ',
  'Choose wheat or rice': 'ਕਣਕ ਜਾਂ ਚੌਲ ਚੁਣੋ',
  'Wheat': 'ਕਣਕ',
  'Rice': 'ਚੌਲ',
  'Meal served today?': 'ਕੀ ਅੱਜ ਭੋਜਨ ਦਿੱਤਾ ਗਿਆ?',
  'Choose Yes or No': 'ਹਾਂ ਜਾਂ ਨਹੀਂ ਚੁਣੋ',
  'Yes': 'ਹਾਂ',
  'No': 'ਨਹੀਂ',
  "Today's menu": 'ਅੱਜ ਦਾ ਮੀਨੂ',
  'Select a report date': 'ਰਿਪੋਰਟ ਦੀ ਮਿਤੀ ਚੁਣੋ',
  'Students present by class': 'ਜਮਾਤ ਅਨੁਸਾਰ ਹਾਜ਼ਰ ਵਿਦਿਆਰਥੀ',
  'Class 6th present (maximum 26)': 'ਜਮਾਤ 6ਵੀਂ ਹਾਜ਼ਰ (ਵੱਧ ਤੋਂ ਵੱਧ 26)',
  'Class 7th present (maximum 28)': 'ਜਮਾਤ 7ਵੀਂ ਹਾਜ਼ਰ (ਵੱਧ ਤੋਂ ਵੱਧ 28)',
  'Class 8th present (maximum 19)': 'ਜਮਾਤ 8ਵੀਂ ਹਾਜ਼ਰ (ਵੱਧ ਤੋਂ ਵੱਧ 19)',
  'Enter count': 'ਗਿਣਤੀ ਦਰਜ ਕਰੋ',
  'Students who received bananas (selected day only)': 'ਕੇਲੇ ਪ੍ਰਾਪਤ ਕਰਨ ਵਾਲੇ ਵਿਦਿਆਰਥੀ (ਚੁਣੇ ਦਿਨ)',
  'Total present: 0 / 74 · Grain required: 0.000 kg': 'ਕੁੱਲ ਹਾਜ਼ਰ: 0 / 74 · ਲੋੜੀਂਦਾ ਅਨਾਜ: 0.000 ਕਿਲੋ',
  'Submit daily data': 'ਰੋਜ਼ਾਨਾ ਜਾਣਕਾਰੀ ਜਮ੍ਹਾਂ ਕਰੋ',
  'Submitted class-wise report': 'ਜਮਾਤ-ਵਾਰ ਜਮ੍ਹਾਂ ਰਿਪੋਰਟ',
  'Start date': 'ਸ਼ੁਰੂਆਤੀ ਮਿਤੀ',
  'End date': 'ਅੰਤਿਮ ਮਿਤੀ',
  'Show attendance reports': 'ਹਾਜ਼ਰੀ ਰਿਪੋਰਟਾਂ ਵੇਖੋ',
  'Choose a date range and submit to view reports.': 'ਰਿਪੋਰਟਾਂ ਵੇਖਣ ਲਈ ਮਿਤੀਆਂ ਦੀ ਹੱਦ ਚੁਣੋ ਅਤੇ ਜਮ੍ਹਾਂ ਕਰੋ।',
  'Date': 'ਮਿਤੀ',
  'Class': 'ਜਮਾਤ',
  'Students present': 'ਹਾਜ਼ਰ ਵਿਦਿਆਰਥੀ',
  'Banana students': 'ਕੇਲੇ ਲੈਣ ਵਾਲੇ ਵਿਦਿਆਰਥੀ',
  'Total present': 'ਕੁੱਲ ਹਾਜ਼ਰ',
  'Grain': 'ਅਨਾਜ',
  'Grain required (kg)': 'ਲੋੜੀਂਦਾ ਅਨਾਜ (ਕਿਲੋ)',
  'Meal served': 'ਭੋਜਨ ਦਿੱਤਾ ਗਿਆ',
  'Reason if meal not served': 'ਭੋਜਨ ਨਾ ਦੇਣ ਦਾ ਕਾਰਨ',
  'Reports are shown in this browser session. Save or print the page if you need a copy.': 'ਰਿਪੋਰਟਾਂ ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਸੈਸ਼ਨ ਵਿੱਚ ਦਿਖਾਈਆਂ ਜਾਂਦੀਆਂ ਹਨ। ਕਾਪੀ ਲਈ ਪੰਨਾ ਸੇਵ ਜਾਂ ਪ੍ਰਿੰਟ ਕਰੋ।',
  'SUPPLY REGISTER': 'ਸਪਲਾਈ ਰਜਿਸਟਰ',
  'Received ': 'ਪ੍ਰਾਪਤ ',
  'Record grain received by the school.': 'ਸਕੂਲ ਵੱਲੋਂ ਪ੍ਰਾਪਤ ਅਨਾਜ ਦਰਜ ਕਰੋ।',
  'Received date': 'ਪ੍ਰਾਪਤੀ ਦੀ ਮਿਤੀ',
  'Grain type': 'ਅਨਾਜ ਦੀ ਕਿਸਮ',
  'Quantity (kg)': 'ਮਾਤਰਾ (ਕਿਲੋ)',
  'Enter quantity': 'ਮਾਤਰਾ ਦਰਜ ਕਰੋ',
  'Add grain receipt': 'ਅਨਾਜ ਦੀ ਪ੍ਰਾਪਤੀ ਦਰਜ ਕਰੋ',
  'FUND REGISTER': 'ਫੰਡ ਰਜਿਸਟਰ',
  'Fund': 'ਫੰਡ',
  'Record funds received for the school meal programme.': 'ਸਕੂਲ ਭੋਜਨ ਪ੍ਰੋਗਰਾਮ ਲਈ ਪ੍ਰਾਪਤ ਫੰਡ ਦਰਜ ਕਰੋ।',
  'Amount (₹)': 'ਰਕਮ (₹)',
  'Enter amount': 'ਰਕਮ ਦਰਜ ਕਰੋ',
  'Reference / details': 'ਹਵਾਲਾ / ਵੇਰਵੇ',
  'Optional details': 'ਵਿਕਲਪਿਕ ਵੇਰਵੇ',
  'Add fund receipt': 'ਫੰਡ ਦੀ ਪ੍ਰਾਪਤੀ ਦਰਜ ਕਰੋ',
  'CONFIRM MEAL STATUS': 'ਭੋਜਨ ਦੀ ਸਥਿਤੀ ਦੀ ਪੁਸ਼ਟੀ ਕਰੋ',
  'Are you sure the meal was not served?': 'ਕੀ ਤੁਸੀਂ ਪੱਕਾ ਕਰਦੇ ਹੋ ਕਿ ਭੋਜਨ ਨਹੀਂ ਦਿੱਤਾ ਗਿਆ?',
  'Please enter the reason. This field is mandatory for a “No” report.': 'ਕਿਰਪਾ ਕਰਕੇ ਕਾਰਨ ਦਰਜ ਕਰੋ। “ਨਹੀਂ” ਰਿਪੋਰਟ ਲਈ ਇਹ ਲਾਜ਼ਮੀ ਹੈ।',
  'Reason': 'ਕਾਰਨ',
  'Enter the reason meal was not served': 'ਭੋਜਨ ਨਾ ਦੇਣ ਦਾ ਕਾਰਨ ਦਰਜ ਕਰੋ',
  'Go back': 'ਵਾਪਸ ਜਾਓ',
  'Confirm & submit': 'ਪੁਸ਼ਟੀ ਕਰਕੇ ਜਮ੍ਹਾਂ ਕਰੋ',
  'ATTENDANCE REPORT': 'ਹਾਜ਼ਰੀ ਰਿਪੋਰਟ',
  'Processing reports…': 'ਰਿਪੋਰਟਾਂ ਤਿਆਰ ਕੀਤੀਆਂ ਜਾ ਰਹੀਆਂ ਹਨ…',
  'Please wait while we prepare the selected date range.': 'ਚੁਣੀਆਂ ਮਿਤੀਆਂ ਦੀ ਰਿਪੋਰਟ ਤਿਆਰ ਹੋਣ ਤੱਕ ਉਡੀਕ ਕਰੋ।',
  'MONTHLY ATTENDANCE REPORT': 'ਮਹੀਨਾਵਾਰ ਹਾਜ਼ਰੀ ਰਿਪੋਰਟ',
  'Choose month and year': 'ਮਹੀਨਾ ਅਤੇ ਸਾਲ ਚੁਣੋ',
  'Month': 'ਮਹੀਨਾ',
  'Year': 'ਸਾਲ',
  'January': 'ਜਨਵਰੀ', 'February': 'ਫ਼ਰਵਰੀ', 'March': 'ਮਾਰਚ', 'April': 'ਅਪ੍ਰੈਲ',
  'May': 'ਮਈ', 'June': 'ਜੂਨ', 'July': 'ਜੁਲਾਈ', 'August': 'ਅਗਸਤ',
  'September': 'ਸਤੰਬਰ', 'October': 'ਅਕਤੂਬਰ', 'November': 'ਨਵੰਬਰ', 'December': 'ਦਸੰਬਰ',
  'Cancel': 'ਰੱਦ ਕਰੋ',
  'Prepare report': 'ਰਿਪੋਰਟ ਤਿਆਰ ਕਰੋ',
  'Preparing report…': 'ਰਿਪੋਰਟ ਤਿਆਰ ਕੀਤੀ ਜਾ ਰਹੀ ਹੈ…',
  'Please wait while we prepare the selected month.': 'ਚੁਣੇ ਮਹੀਨੇ ਦੀ ਰਿਪੋਰਟ ਤਿਆਰ ਹੋਣ ਤੱਕ ਉਡੀਕ ਕਰੋ।',
  'Monthly report is ready': 'ਮਹੀਨਾਵਾਰ ਰਿਪੋਰਟ ਤਿਆਰ ਹੈ',
  'Download Excel (.xls)': 'ਐਕਸਲ ਡਾਊਨਲੋਡ ਕਰੋ (.xls)',
  'Download PDF': 'PDF ਡਾਊਨਲੋਡ ਕਰੋ',
  'Export to PDF': 'PDF ਵਜੋਂ ਐਕਸਪੋਰਟ ਕਰੋ',
  'Close': 'ਬੰਦ ਕਰੋ',
  'Report submitted successfully!': 'ਰਿਪੋਰਟ ਸਫਲਤਾਪੂਰਵਕ ਜਮ੍ਹਾਂ ਹੋ ਗਈ!',
  'Your daily mid-day meal report has been recorded.': 'ਤੁਹਾਡੀ ਰੋਜ਼ਾਨਾ ਮਿਡ-ਡੇ ਮੀਲ ਰਿਪੋਰਟ ਦਰਜ ਹੋ ਗਈ ਹੈ।',
  'Done': 'ਮੁਕੰਮਲ',
  'ON THE MENU': 'ਮੀਨੂ ਵਿੱਚ',
  'This week’s ': 'ਇਸ ਹਫ਼ਤੇ ਦੀ ',
  'goodness.': 'ਸੁਆਦਿਸ਼ਟਤਾ।',
  'A sample menu made to bring variety, nourishment, and a little joy to lunchtime.': 'ਦੁਪਹਿਰ ਦੇ ਭੋਜਨ ਵਿੱਚ ਵੱਖਰਾਪਣ, ਪੋਸ਼ਣ ਅਤੇ ਖੁਸ਼ੀ ਲਿਆਉਣ ਲਈ ਨਮੂਨਾ ਮੀਨੂ।',
  'MONDAY – SATURDAY': 'ਸੋਮਵਾਰ – ਸ਼ਨੀਵਾਰ',
  'Weekly menu': 'ਹਫ਼ਤਾਵਾਰੀ ਮੀਨੂ',
  'Maah channe di dal, chapati & banana': 'ਮਾਂਹ ਛੋਲਿਆਂ ਦੀ ਦਾਲ, ਰੋਟੀ ਅਤੇ ਕੇਲਾ',
  'Rajma, rice & kheer': 'ਰਾਜਮਾਹ, ਚੌਲ ਅਤੇ ਖੀਰ',
  'Black or white chana with potato; puri or chapati': 'ਆਲੂ ਵਾਲੇ ਕਾਲੇ ਜਾਂ ਚਿੱਟੇ ਛੋਲੇ; ਪੂਰੀ ਜਾਂ ਰੋਟੀ',
  'Kadhi with potato & onion pakoras, and rice': 'ਆਲੂ ਅਤੇ ਪਿਆਜ਼ ਦੇ ਪਕੌੜਿਆਂ ਵਾਲੀ ਕੜ੍ਹੀ ਅਤੇ ਚੌਲ',
  'Seasonal vegetable & chapati': 'ਮੌਸਮੀ ਸਬਜ਼ੀ ਅਤੇ ਰੋਟੀ',
  'Whole maah dal, rice & seasonal fruit': 'ਸਾਬਤ ਮਾਹ ਦੀ ਦਾਲ, ਚੌਲ ਅਤੇ ਮੌਸਮੀ ਫਲ',
  'Kheer is served as a sweet dish on one day of the week for all students. Menu may vary; please check with your school for confirmed meals and allergen information. ': 'ਹਫ਼ਤੇ ਦੇ ਇੱਕ ਦਿਨ ਸਾਰੇ ਵਿਦਿਆਰਥੀਆਂ ਨੂੰ ਮਿੱਠੇ ਵਿੱਚ ਖੀਰ ਦਿੱਤੀ ਜਾਂਦੀ ਹੈ। ਮੀਨੂ ਬਦਲ ਸਕਦਾ ਹੈ; ਪੱਕੇ ਭੋਜਨ ਅਤੇ ਐਲਰਜੀ ਸੰਬੰਧੀ ਜਾਣਕਾਰੀ ਲਈ ਸਕੂਲ ਨਾਲ ਪੁੱਛੋ। ',
  'EVERY MEAL MATTERS': 'ਹਰ ਭੋਜਨ ਮਹੱਤਵਪੂਰਨ ਹੈ',
  'Healthy children.': 'ਸਿਹਤਮੰਦ ਬੱਚੇ।',
  'Happy classrooms.': 'ਖੁਸ਼ਹਾਲ ਕਲਾਸਾਂ।',
  'Good nutrition supports healthy growth, regular attendance, and a greater opportunity to learn.': 'ਚੰਗਾ ਪੋਸ਼ਣ ਸਿਹਤਮੰਦ ਵਿਕਾਸ, ਨਿਯਮਿਤ ਹਾਜ਼ਰੀ ਅਤੇ ਸਿੱਖਣ ਦੇ ਵਧੀਆ ਮੌਕੇ ਦਿੰਦਾ ਹੈ।',
  'Daily Mid-Day Meal Record · For school use': 'ਰੋਜ਼ਾਨਾ ਮਿਡ-ਡੇ ਮੀਲ ਰਿਕਾਰਡ · ਸਕੂਲ ਲਈ',
  'Total present:': 'ਕੁੱਲ ਹਾਜ਼ਰ:',
  'Grain required:': 'ਲੋੜੀਂਦਾ ਅਨਾਜ:',
  'kg': 'ਕਿਲੋ',
  'kg (': 'ਕਿਲੋ (',
  ' × 0.150 kg)': ' × 0.150 ਕਿਲੋ)',
  'Please enter a reason before submitting.': 'ਜਮ੍ਹਾਂ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਕਿਰਪਾ ਕਰਕੇ ਕਾਰਨ ਦਰਜ ਕਰੋ।',
  'Total students present cannot be more than 74.': 'ਹਾਜ਼ਰ ਵਿਦਿਆਰਥੀਆਂ ਦੀ ਕੁੱਲ સંખਿਆ 74 ਤੋਂ ਵੱਧ ਨਹੀਂ ਹੋ ਸਕਦੀ।',
  'Banana students cannot exceed total students present.': 'ਕੇਲੇ ਲੈਣ ਵਾਲੇ ਵਿਦਿਆਰਥੀਆਂ ਦੀ ਗਿਣਤੀ ਕੁੱਲ ਹਾਜ਼ਰੀ ਤੋਂ ਵੱਧ ਨਹੀਂ ਹੋ ਸਕਦੀ।',
  'End date must be the same as or later than the start date.': 'ਅੰਤਿਮ ਮਿਤੀ ਸ਼ੁਰੂਆਤੀ ਮਿਤੀ ਦੇ ਬਰਾਬਰ ਜਾਂ ਬਾਅਦ ਦੀ ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ。'
};

const originalTextNodes = new WeakMap();
const originalAttributes = new WeakMap();
function translatedValue(value) {
  if (punjabiTranslations[value]) return punjabiTranslations[value];
  let match = value.match(/^Total present: (\\d+) \/ (\\d+) · (.+) required: ([\\d.]+) kg \\((\\d+) × 0\\.150 kg\\)$/);
  if (match) {
    const grain = punjabiTranslations[match[3]] || match[3];
    return `ਕੁੱਲ ਹਾਜ਼ਰ: ${match[1]} / ${match[2]} · ${grain} ਦੀ ਲੋੜ: ${match[4]} ਕਿਲੋ (${match[5]} × 0.150 ਕਿਲੋ)`;
  }
  match = value.match(/^Showing (\\d+) attendance report(s?) from (.+) to (.+)\\.$/);
  if (match) return `${match[1]} ਹਾਜ਼ਰੀ ਰਿਪੋਰਟਾਂ ${match[3]} ਤੋਂ ${match[4]} ਤੱਕ ਦਿਖਾਈਆਂ ਜਾ ਰਹੀਆਂ ਹਨ।`;
  match = value.match(/^No attendance reports found from (.+) to (.+)\\.$/);
  if (match) return `${match[1]} ਤੋਂ ${match[2]} ਤੱਕ ਕੋਈ ਹਾਜ਼ਰੀ ਰਿਪੋਰਟ ਨਹੀਂ ਮਿਲੀ।`;
  if (value === 'Processing attendance reports…') return 'ਹਾਜ਼ਰੀ ਰਿਪੋਰਟਾਂ ਤਿਆਰ ਕੀਤੀਆਂ ਜਾ ਰਹੀਆਂ ਹਨ…';
  if (value === 'Grain receipt added to this session register.') return 'ਅਨਾਜ ਦੀ ਪ੍ਰਾਪਤੀ ਇਸ ਸੈਸ਼ਨ ਦੇ ਰਜਿਸਟਰ ਵਿੱਚ ਦਰਜ ਹੋ ਗਈ ਹੈ।';
  if (value === 'Fund receipt added to this session register.') return 'ਫੰਡ ਦੀ ਪ੍ਰਾਪਤੀ ਇਸ ਸੈਸ਼ਨ ਦੇ ਰਜਿਸਟਰ ਵਿੱਚ ਦਰਜ ਹੋ ਗਈ ਹੈ।';
  match = value.match(/^Found (\\d+) submitted attendance report(s?) for (.+)\\. Choose a format to download\\.$/);
  if (match) return `${match[1]} ਜਮ੍ਹਾਂ ਹਾਜ਼ਰੀ ਰਿਪੋਰਟਾਂ ${match[3]} ਲਈ ਮਿਲੀਆਂ। ਡਾਊਨਲੋਡ ਕਰਨ ਲਈ ਫਾਰਮੈਟ ਚੁਣੋ।`;
  match = value.match(/^No submitted attendance reports were found for (.+)\\.$/);
  if (match) return `${match[1]} ਲਈ ਕੋਈ ਜਮ੍ਹਾਂ ਹਾਜ਼ਰੀ ਰਿਪੋਰਟ ਨਹੀਂ ਮਿਲੀ।`;
  return value;
}
function translateTextNode(node, language = languageSelect?.value || 'en') {
  if (!originalTextNodes.has(node)) originalTextNodes.set(node, node.data);
  const original = originalTextNodes.get(node);
  const leading = original.match(/^\\s*/)?.[0] || '';
  const trailing = original.match(/\\s*$/)?.[0] || '';
  const key = original.trim();
  node.data = leading + (language === 'pa' ? translatedValue(key) : key) + trailing;
}
function translatePage(language = languageSelect?.value || 'en') {
  document.documentElement.lang = language === 'pa' ? 'pa' : 'en';
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let textNode;
  while ((textNode = walker.nextNode())) translateTextNode(textNode, language);
  document.querySelectorAll('[placeholder], [aria-label], [title]').forEach(element => {
    if (!originalAttributes.has(element)) originalAttributes.set(element, {});
    const originals = originalAttributes.get(element);
    ['placeholder', 'aria-label', 'title'].forEach(attribute => {
      if (!element.hasAttribute(attribute)) return;
      if (!(attribute in originals)) originals[attribute] = element.getAttribute(attribute);
      const value = originals[attribute];
      element.setAttribute(attribute, language === 'pa' ? (punjabiTranslations[value] || value) : value);
    });
  });
  const languageToggle = document.getElementById('languageToggle');
  if (languageToggle) languageToggle.textContent = language === 'pa' ? 'English' : 'ਪੰਜਾਬੀ';
}

languageSelect?.addEventListener('change', () => translatePage(languageSelect.value));
document.getElementById('languageToggle')?.addEventListener('click', () => {
  languageSelect.value = languageSelect.value === 'en' ? 'pa' : 'en';
  translatePage(languageSelect.value);
});
const languageObserver = new MutationObserver(records => {
  records.forEach(record => record.addedNodes.forEach(node => {
    if (node.nodeType === Node.TEXT_NODE) translateTextNode(node);
    else if (node.nodeType === Node.ELEMENT_NODE) {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      let textNode;
      while ((textNode = walker.nextNode())) translateTextNode(textNode);
    }
  }));
});
languageObserver.observe(document.body, { childList: true, subtree: true });
translatePage();

// Send only school-scoped operational records; never send credentials or account passwords.
const GOOGLE_SHEETS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycby8nu1HvAImT667ft4X9vozURfWF2teuMi3T5gAak-OLca51SwbPuw3M35kWXSVL0Ch6g/exec';
const GOOGLE_SHEETS_ID = '1JqJPiEEFvtiAH1mpDusTpTt_iVwky1olpnDkpVdeGMg';
const SHEETS_SYNC_KEYS = ['schoolMealReports', 'schoolMealStock', 'schoolMealFunds', 'schoolMealStudentEnrollments'];
const sheetsSyncStatus = document.getElementById('sheetsSyncStatus');
const pendingSheetsSync = new Map();
let sheetsSyncTimer;

function queueGoogleSheetsSync(key) {
  if (!SHEETS_SYNC_KEYS.includes(key)) return;
  pendingSheetsSync.set(key, true);
  window.clearTimeout(sheetsSyncTimer);
  sheetsSyncTimer = window.setTimeout(flushGoogleSheetsSync, 350);
}

async function flushGoogleSheetsSync() {
  let schoolId = '';
  try {
    if (sessionStorage.getItem('schoolMealLoginV2') !== 'true') return;
    schoolId = sessionStorage.getItem('schoolMealCurrentSchoolId') || '';
  } catch (error) {
    return;
  }
  if (!schoolId) {
    if (sheetsSyncStatus) sheetsSyncStatus.textContent = 'school portal sync needs a school UDISE code on the signed-in account.';
    pendingSheetsSync.clear();
    return;
  }
  const keys = [...pendingSheetsSync.keys()];
  pendingSheetsSync.clear();
  for (const key of keys) {
    let records;
    try {
      records = JSON.parse(localStorage.getItem(key) || '[]');
    } catch (error) {
      continue;
    }
    if (!Array.isArray(records)) continue;
    const schoolReports = key === 'schoolMealReports'
      ? records.filter(record => String(record.schoolId || '') === schoolId)
      : null;
    let allReports = schoolReports;
    if (!allReports) {
      try {
        const savedReports = JSON.parse(localStorage.getItem('schoolMealReports') || '[]');
        allReports = Array.isArray(savedReports) ? savedReports : [];
      } catch (error) {
        allReports = [];
      }
    }
    const relatedReportIds = new Set(allReports
      .filter(record => String(record.schoolId || '') === schoolId).map(record => record.id).filter(Boolean));
    const schoolRecords = key === 'schoolMealReports'
      ? schoolReports
      : records.filter(record => String(record.schoolId || '') === schoolId
        || (record.reportId && relatedReportIds.has(record.reportId)));
    const payload = {
      action: 'syncSchoolMealData',
      spreadsheetId: GOOGLE_SHEETS_ID,
      schoolId,
      dataType: key,
      records: schoolRecords
    };
    try {
      await fetch(GOOGLE_SHEETS_WEB_APP_URL, {
        method: 'POST',
        mode: 'no-cors',
        credentials: 'omit',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(payload)
      });
    } catch (error) {
      pendingSheetsSync.set(key, true);
      if (sheetsSyncStatus) sheetsSyncStatus.textContent = 'Could not send records to school portal. They are still saved in this browser.';
      continue;
    }
  }
  if (sheetsSyncStatus && !pendingSheetsSync.size) {
    sheetsSyncStatus.textContent = 'school portal sync request sent. The browser cannot confirm whether Apps Script saved it; local records are retained.';
  }
}

// The Apps Script supplied for this portal exposes authenticated saveRecord/listRecords
// routes, not the legacy unauthenticated bulk-sync action. Do not send fake no-cors syncs.




