const profileDialog = document.getElementById('profileDialog');
const passwordDialog = document.getElementById('passwordDialog');
const profileForm = document.getElementById('profileForm');
const passwordForm = document.getElementById('passwordForm');

const accountProfiles = {};
function getSchoolAccountRole() {
  try {
    if (typeof currentRole !== 'undefined') return currentRole;
  } catch (error) {
    // Fall back to the saved role while the main script initializes.
  }
  try {
    const savedRole = sessionStorage.getItem('schoolMealRole');
    return savedRole === 'head' || savedRole === 'incharge' ? savedRole : 'incharge';
  } catch (error) {
    return 'incharge';
  }
}
function getSignedInSchoolUser() {
  try {
    return typeof signedInSchoolUser !== 'undefined' ? signedInSchoolUser : null;
  } catch (error) {
    return null;
  }
}
function getAccountProfile(role = getSchoolAccountRole()) {
  return accountProfiles[role] || {};
}

function syncAccountProfile() {
  const profile = getAccountProfile();
  const role = getSchoolAccountRole();
  const signedInUser = getSignedInSchoolUser();
  const signedInName = signedInUser?.name || signedInUser?.displayName || signedInUser?.contactName;
  const displayName = profile.name || signedInName || (role === 'incharge'
    ? document.getElementById('inchargeName')?.textContent.trim() || 'Not provided'
    : 'School Head');
  const candidateName = document.getElementById('sidebarLoginName');
  if (candidateName) candidateName.textContent = displayName;
}

function loadProfileForm() {
  const profile = getAccountProfile();
  const role = getSchoolAccountRole();
  const signedInUser = getSignedInSchoolUser();
  const defaultName = signedInUser?.name || signedInUser?.displayName || signedInUser?.contactName || (role === 'incharge'
    ? document.getElementById('inchargeName')?.textContent.trim() || 'Not provided'
    : 'School Head');
  document.getElementById('profileName').value = profile.name || defaultName;
  document.getElementById('profileContact').value = profile.contact || '';
}

document.getElementById('updateProfileButton')?.addEventListener('click', async () => {
  const status = document.getElementById('profileStatus');
  try {
    const token = sessionStorage.getItem('schoolMealServerToken') || '';
    if (!token) throw new Error('Sign in to school portal before updating the profile.');
    const result = await googleSheetsRequest({ action: 'getProfile', token });
    const profile = result.profile || {};
    accountProfiles[getSchoolAccountRole()] = { name: profile.name || '', contact: profile.mobile || '', email: profile.email || '' };
    loadProfileForm();
    document.getElementById('profileContact').value = profile.mobile || '';
    if (status) status.textContent = '';
    profileDialog?.showModal();
  } catch (error) {
    if (status) status.textContent = error.message || 'Could not load the profile from school portal.';
  }
});

document.getElementById('changePasswordButton')?.addEventListener('click', () => {
  passwordForm?.reset();
  document.getElementById('passwordStatus').textContent = '';
  passwordDialog?.showModal();
});

document.querySelectorAll('[data-close-dialog]').forEach(button => {
  button.addEventListener('click', () => document.getElementById(button.dataset.closeDialog)?.close());
});

profileForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!profileForm.reportValidity()) return;
  const profile = {
    name: document.getElementById('profileName').value.trim(),
    contact: document.getElementById('profileContact').value.trim()
  };
  const status = document.getElementById('profileStatus');
  try {
    const token = sessionStorage.getItem('schoolMealServerToken') || '';
    if (!token) throw new Error('Sign in to school portal before saving the profile.');
    await googleSheetsRequest({ action: 'updateProfile', token, name: profile.name, mobile: profile.contact });
    accountProfiles[getSchoolAccountRole()] = profile;
    syncAccountProfile();
    if (status) status.textContent = 'Profile saved in school portal.';
    profileDialog.close();
  } catch (error) {
    if (status) status.textContent = error.message || 'Could not save the profile to school portal.';
  }
});

passwordForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!passwordForm.reportValidity()) return;
  const current = document.getElementById('currentPassword').value;
  const next = document.getElementById('newPassword').value;
  const confirm = document.getElementById('confirmPassword').value;
  const status = document.getElementById('passwordStatus');
  const submitButton = passwordForm.querySelector('button[type="submit"]');
  if (next !== confirm) {
    status.textContent = 'The new passwords do not match.';
    return;
  }
  let token = '';
  try { token = sessionStorage.getItem('schoolMealServerToken') || ''; } catch (error) { /* Report a missing session below. */ }
  if (!token) {
    status.textContent = 'Your sign-in session has expired. Sign in again before changing your password.';
    return;
  }
  if (submitButton) { submitButton.disabled = true; submitButton.textContent = 'Saving…'; }
  try {
    await googleSheetsRequest({ action: 'changePassword', token, currentPassword: current, newPassword: next });
    passwordDialog.close();
    passwordForm.reset();
    window.alert('Password changed successfully.');
  } catch (error) {
    status.textContent = error.message || 'Could not update your password in school portal.';
  } finally {
    if (submitButton) { submitButton.disabled = false; submitButton.textContent = 'Save password'; }
  }
});

loginForm?.addEventListener('submit', () => {
  window.setTimeout(() => {
    if (loginActive) {
      syncAccountProfile();
      const profile = getAccountProfile(getSchoolAccountRole());
      if (profile.name && welcomeTitle) welcomeTitle.textContent = `Welcome, ${profile.name}!`;
    }
  }, 0);
});
syncAccountProfile();

document.querySelector('.sidebar-nav a[href="#studentDetailsSection"]')?.addEventListener('click', () => {
  document.querySelectorAll('main > section').forEach(section => {
    section.hidden = section.id !== 'studentDetailsSection';
  });
  const detailsSection = document.getElementById('studentDetailsSection');
  if (detailsSection) detailsSection.hidden = false;
});

const fundRowsElement = document.getElementById('fundRows');
function addFundDeleteControls() {
  if (!fundRowsElement) return;
  const claimedIndices = new Set([...fundRowsElement.rows]
    .map(row => Number(row.dataset.fundTransactionIndex))
    .filter(Number.isInteger));
  [...fundRowsElement.rows].forEach((row, rowNumber) => {
    const cells = [...row.cells];
    if (cells.length < 2) return;
    const date = cells[0].textContent.trim();
    const typeText = cells.find(cell => /Fund/.test(cell.dataset.label || ''))?.textContent.trim()
      || cells[1]?.textContent.trim() || '';
    const amountText = cells.find(cell => /Amount/.test(cell.dataset.label || ''))?.textContent.trim() || '';
    const detailsText = cells.find(cell => /Reference|details/i.test(cell.dataset.label || ''))?.textContent.trim() || '';
    let transactionIndex = fundTransactions.findIndex((transaction, index) => {
      if (transaction.reportId || transaction.date !== date) return false;
      const type = transaction.type === 'Banana Fund' ? 'Banana Fund' : 'Fund';
      const amountMatches = !amountText || amountText.replace(/[^\d.-]/g, '').includes(String(Math.abs(Number(transaction.amount))));
      const typeMatches = !typeText || typeText.includes(type);
      const detailsMatches = !detailsText || detailsText.includes(transaction.details || '');
      return !claimedIndices.has(index) && typeMatches && amountMatches && detailsMatches;
    });
    if (transactionIndex < 0) {
      const candidate = fundTransactions[rowNumber];
      if (candidate && !candidate.reportId && candidate.date === date) transactionIndex = rowNumber;
    }
    if (transactionIndex < 0 || fundTransactions[transactionIndex]?.reportId) return;
    const actionCell = cells[cells.length - 1];
    if (!actionCell || actionCell.querySelector('[data-delete-fund]')) return;
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'button button-secondary ledger-delete-button';
    const transaction = fundTransactions[transactionIndex];
    const isBananaFund = transaction?.type === 'Banana Fund';
    deleteButton.textContent = isBananaFund ? 'Delete Banana Fund' : 'Delete';
    deleteButton.setAttribute('aria-label', `${isBananaFund ? 'Delete Banana Fund' : 'Delete fund'} entry dated ${date}`);
    deleteButton.dataset.deleteFund = String(transactionIndex);
    actionCell.appendChild(deleteButton);
    row.dataset.fundDeleteBound = 'true';
    row.dataset.fundTransactionIndex = String(transactionIndex);
    claimedIndices.add(transactionIndex);
  });
}

if (fundRowsElement && window.MutationObserver) {
  new MutationObserver(addFundDeleteControls).observe(fundRowsElement, { childList: true, subtree: true });
}
addFundDeleteControls();

const formToast = document.createElement('div');
formToast.id = 'formToast';
formToast.className = 'form-toast';
formToast.setAttribute('role', 'status');
formToast.setAttribute('aria-live', 'polite');
document.body.appendChild(formToast);
let formToastTimer;
function showFormToast(message) {
  if (!message || !message.trim()) return;
  formToast.textContent = message.trim();
  formToast.classList.add('is-visible');
  window.clearTimeout(formToastTimer);
  formToastTimer = window.setTimeout(() => formToast.classList.remove('is-visible'), 3600);
}

function showDepartmentSuccess(title, message) {
  const dialog = document.getElementById('departmentSuccessDialog');
  if (!dialog) return;
  document.getElementById('departmentSuccessTitle').textContent = title || 'Update successful!';
  document.getElementById('departmentSuccessMessage').textContent = message || 'Your changes have been saved successfully.';
  if (!dialog.open) dialog.showModal();
}

function confirmDepartmentAccountChange(action, userId) {
  const dialog = document.getElementById('departmentAccountConfirmDialog');
  if (!dialog) return Promise.resolve(window.confirm(`${action} ${userId}?`));
  const reactivating = action === 'Reactivate';
  dialog.classList.toggle('is-reactivate', reactivating);
  document.getElementById('departmentAccountConfirmIcon').textContent = reactivating ? '✓' : '!';
  document.getElementById('departmentAccountConfirmEyebrow').textContent = reactivating ? 'RESTORE ACCOUNT ACCESS' : 'ACCOUNT ACCESS';
  document.getElementById('departmentAccountConfirmTitle').textContent = reactivating ? 'Reactivate this user?' : 'Deactivate this user?';
  document.getElementById('departmentAccountConfirmMessage').textContent = reactivating
    ? `Restore sign-in access for ${userId}? The account will become active again.`
    : `Deactivate ${userId}? This will prevent the account from signing in.`;
  document.getElementById('acceptDepartmentAccountConfirm').textContent = reactivating ? 'Yes, reactivate' : 'Yes, deactivate';

  return new Promise(resolve => {
    let settled = false;
    const finish = confirmed => {
      if (settled) return;
      settled = true;
      dialog.removeEventListener('close', onClose);
      resolve(confirmed);
    };
    const onClose = () => finish(false);
    const cancel = document.getElementById('cancelDepartmentAccountConfirm');
    const accept = document.getElementById('acceptDepartmentAccountConfirm');
    cancel.onclick = () => { dialog.close(); finish(false); };
    accept.onclick = () => { dialog.close(); finish(true); };
    dialog.addEventListener('close', onClose, { once: true });
    dialog.showModal();
  });
}
document.getElementById('closeDepartmentSuccess')?.addEventListener('click', () => {
  document.getElementById('departmentSuccessDialog')?.close();
});
document.getElementById('departmentSuccessDialog')?.addEventListener('click', event => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});
document.querySelectorAll('.form-status').forEach(status => {
  if (window.MutationObserver) new MutationObserver(() => showFormToast(status.textContent)).observe(status, { childList: true, characterData: true, subtree: true });
});

const reportPreviewElement = document.getElementById('monthlyReportPreview');
function monthlyReportKey() {
  const previewText = reportPreviewElement?.textContent || '';
  const match = previewText.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])\b/);
  if (match) return `${match[1]}-${match[2]}`;
  const monthName = previewText.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(20\d{2})\b/i);
  if (monthName) {
    const monthNumber = new Date(`${monthName[1]} 1, ${monthName[2]}`).getMonth() + 1;
    return `${monthName[2]}-${String(monthNumber).padStart(2, '0')}`;
  }
  const monthInput = document.querySelector('input[type="month"]');
  if (monthInput?.value) return monthInput.value;
  const monthSelect = [...document.querySelectorAll('select[name*="month" i]')].find(select => select.value);
  const yearInput = [...document.querySelectorAll('input[name*="year" i]')].find(input => input.value);
  if (monthSelect?.value && yearInput?.value) return `${yearInput.value}-${String(monthSelect.value).padStart(2, '0')}`;
  return new Date().toISOString().slice(0, 7);
}

function refreshMonthlyLedgerColumns() {
  // Do not overwrite the monthly report preview.
  // Preview must use the same preparedBalances
  // calculation as the correct PDF report.
  return;
}

function normalizedMonthlyFieldName(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function monthlyDetailsValueForLabel(label) {
  if (typeof cachedMonthlyDetails === 'undefined' || !cachedMonthlyDetails) return undefined;
  const normalizedLabel = normalizedMonthlyFieldName(label);
  const aliases = [
    [/taskforce/, ['taskforce', 'inspectiontaskforce', 'membersoftaskforce']],
    [/districtofficials/, ['districtofficials', 'inspectiondistrict', 'membersofdistrictofficials']],
    [/blocktalukalevelofficials/, ['blocktalukalevelofficials', 'blocklevelofficials', 'talukalevelofficials']],
    [/smcmembers/, ['smcmembers', 'schoolmanagementcommitteemembers', 'inspectionsmc']],
    [/cooks?/, ['cookscount', 'numberofcooks', 'noofcooks', 'cookcount', 'cooks']]
  ];
  const alias = aliases.find(([pattern]) => pattern.test(normalizedLabel))?.[1] || [];
  const fields = Object.entries(cachedMonthlyDetails);
  const match = fields.find(([key]) => {
    const normalizedKey = normalizedMonthlyFieldName(key);
    return alias.some(candidate => normalizedKey.includes(candidate) || candidate.includes(normalizedKey));
  });
  return match?.[1];
}

function preserveMonthlyDetailsZeroValues() {
  if (!reportPreviewElement || typeof cachedMonthlyDetails === 'undefined') return;
  reportPreviewElement.querySelectorAll('tr').forEach(row => {
    const cells = [...row.cells];
    if (cells.length < 2) return;
    const label = cells[0].textContent.trim();
    const valueCell = cells[cells.length - 1];
    if (valueCell.textContent.trim().toUpperCase() !== 'NIL') return;
    const sourceValue = monthlyDetailsValueForLabel(label);
    if (sourceValue === 0 || String(sourceValue).trim() === '0') valueCell.textContent = '0';
  });
}

function normalizeMonthlyPreviewText() {
  [reportPreviewElement, document.getElementById('fruitReportPreview')].forEach(preview => {
    preview?.querySelectorAll('td, th').forEach(cell => {
      const value = cell.textContent.trim();
      if (!value || value === '—') cell.textContent = '---';
    });
  });
  preserveMonthlyDetailsZeroValues();
  refreshMonthlyLedgerColumns();
}
if (window.MutationObserver) {
  new MutationObserver(normalizeMonthlyPreviewText).observe(document.getElementById('monthlyReportResults'), { childList: true, subtree: true });
}
async function refreshMonthlyLedgerFromSheets() {
  if (typeof currentSheetsCredentials !== 'function' || typeof googleSheetsRequest !== 'function') {
    refreshMonthlyLedgerColumns();
    return;
  }
  const { token, schoolCode } = currentSheetsCredentials();
  if (!token || !schoolCode) {
    refreshMonthlyLedgerColumns();
    return;
  }
  try {
    const [stockResult, fundsResult, bananaResult] = await Promise.all([
      googleSheetsRequest({ action: 'listRecords', token, module: 'Stock', schoolCode }),
      googleSheetsRequest({ action: 'listRecords', token, module: 'Funds', schoolCode }),
      googleSheetsRequest({ action: 'listRecords', token, module: 'BananaFund', schoolCode })
    ]);
    const recordsFrom = result => (result.records || []).map(row => ({
      ...(row.data || {}),
      id: row.data?.id || row.data?.RecordID || row.recordId,
      schoolId: row.data?.schoolId || row.data?.SchoolCode || row.schoolCode || schoolCode
    }));
    stockTransactions.splice(0, stockTransactions.length, ...recordsFrom(stockResult));
    fundTransactions.splice(0, fundTransactions.length, ...recordsFrom(fundsResult), ...recordsFrom(bananaResult));
  } catch (error) {
    console.warn('Could not refresh monthly report ledgers from school portal:', error);
  }
  refreshMonthlyLedgerColumns();
}

document.getElementById('downloadMonthReport')?.addEventListener('click', () => {
  window.setTimeout(refreshMonthlyLedgerFromSheets, 0);
});

const mobileViewToggle = document.getElementById('mobileViewToggle');
mobileViewToggle?.addEventListener('click', () => {
  const enabled = document.body.classList.toggle('mobile-preview');
  mobileViewToggle.setAttribute('aria-pressed', String(enabled));
  mobileViewToggle.textContent = enabled ? 'Exit mobile view' : 'Mobile view';
});

const forgotPasswordDialog = document.getElementById('forgotPasswordDialog');
const forgotPasswordForm = document.getElementById('forgotPasswordForm');
const forgotPasswordStatus = document.getElementById('forgotPasswordStatus');
const forgotPasswordSteps = [...document.querySelectorAll('[data-recovery-step]')];
const forgotPasswordSuccess = document.getElementById('forgotPasswordSuccess');
const recoveryOtpInput = document.getElementById('recoveryOtp');
const resendRecoveryOtpButton = document.getElementById('resendRecoveryOtp');
let recoveryStep = 1;
let recoveryResendTimer;
let recoveryResendAt = 0;
let recoveryOtp = '';
let recoveryEmail = '';
let recoveryMobile = '';

function setRecoveryStep(step) {
  recoveryStep = step;
  forgotPasswordSteps.forEach(fieldset => {
    const active = Number(fieldset.dataset.recoveryStep) === step;
    fieldset.hidden = !active;
    fieldset.disabled = !active;
  });
  if (forgotPasswordStatus) forgotPasswordStatus.textContent = '';
  forgotPasswordSteps.find(fieldset => Number(fieldset.dataset.recoveryStep) === step)
    ?.querySelector('input')?.focus();
}

document.getElementById('openForgotPassword')?.addEventListener('click', () => {
  forgotPasswordForm?.reset();
  forgotPasswordForm.hidden = false;
  forgotPasswordSuccess.hidden = true;
  recoveryOtp = '';
  window.clearInterval(recoveryResendTimer);
  if (resendRecoveryOtpButton) {
    resendRecoveryOtpButton.disabled = true;
    resendRecoveryOtpButton.textContent = 'Resend code in 2:00';
  }
  setRecoveryStep(1);
  forgotPasswordDialog?.showModal();
});

document.querySelectorAll('[data-recovery-back]').forEach(button => {
  button.addEventListener('click', () => setRecoveryStep(Math.max(1, recoveryStep - 1)));
});

function startRecoveryOtpCooldown() {
  window.clearInterval(recoveryResendTimer);
  recoveryResendAt = Date.now() + 120_000;
  if (!resendRecoveryOtpButton) return;
  resendRecoveryOtpButton.disabled = true;
  const updateCountdown = () => {
    const remaining = Math.max(0, recoveryResendAt - Date.now());
    if (remaining <= 0) {
      window.clearInterval(recoveryResendTimer);
      resendRecoveryOtpButton.disabled = false;
      resendRecoveryOtpButton.textContent = 'Resend verification code';
      return;
    }
    const seconds = Math.ceil(remaining / 1000);
    resendRecoveryOtpButton.textContent = `Resend code in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  };
  updateCountdown();
  recoveryResendTimer = window.setInterval(updateCountdown, 1000);
}

async function sendRecoveryOtp() {
  const username = document.getElementById('recoveryUsername').value.trim();
  const mobile = document.getElementById('recoveryMobile').value.trim();
  const email = document.getElementById('recoveryEmail').value.trim().toLowerCase();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid email address.');
  }

  // Keep the confirmed contact details for OTP verification and password reset.
  recoveryEmail = email;
  recoveryMobile = mobile;

  await googleSheetsRequest({
    action: 'forgotPasswordVerifyDetails',
    username,
    userId: username,
    mobile,
    email
  });

  const result = await googleSheetsRequest({
    action: 'forgotPasswordSendOtp',
    username,
    userId: username,
    email
  });

  startRecoveryOtpCooldown();
  setRecoveryStep(3);
  if (forgotPasswordStatus) {
    forgotPasswordStatus.textContent = `A 6-digit verification code was sent to ${result.emailMasked || email}.`;
  }
}

resendRecoveryOtpButton?.addEventListener('click', async () => {
  if (Date.now() < recoveryResendAt) return;
  resendRecoveryOtpButton.disabled = true;
  resendRecoveryOtpButton.textContent = 'Sending code…';
  if (forgotPasswordStatus) forgotPasswordStatus.textContent = '';
  try {
    await sendRecoveryOtp();
  } catch (error) {
    resendRecoveryOtpButton.disabled = false;
    resendRecoveryOtpButton.textContent = 'Try resending verification code';
    if (forgotPasswordStatus) forgotPasswordStatus.textContent = error.message || 'Could not send the verification code. Please try again.';
  }
});

document.querySelectorAll('[data-toggle-password]').forEach(button => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.togglePassword);
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.textContent = show ? 'Hide' : 'Show';
    button.setAttribute('aria-label', `${show ? 'Hide' : 'Show'} ${input.id === 'recoveryNewPassword' ? 'new password' : 'confirmed password'}`);
  });
});

forgotPasswordForm?.addEventListener('submit', async event => {
  event.preventDefault();
  const activeRecoveryStep = forgotPasswordSteps.find(fieldset => Number(fieldset.dataset.recoveryStep) === recoveryStep);
  const activeFields = [...(activeRecoveryStep?.querySelectorAll('input, select, textarea') || [])];
  if (!activeFields.every(input => input.reportValidity())) return;
  const submitButton = activeRecoveryStep?.querySelector('button[type="submit"]');
  const originalLabel = submitButton?.textContent || '';
  if (submitButton) { submitButton.disabled = true; submitButton.textContent = 'Checking…'; }
  if (forgotPasswordStatus) forgotPasswordStatus.textContent = '';

  const username = document.getElementById('recoveryUsername').value.trim();
  try {
    if (recoveryStep === 1) {
      await googleSheetsRequest({ action: 'forgotPasswordLookup', username, userId: username });
      setRecoveryStep(2);
      if (forgotPasswordStatus) forgotPasswordStatus.textContent = 'User ID verified. Enter the mobile number and Gmail address registered to this account.';
    } else if (recoveryStep === 2) {
      await sendRecoveryOtp();
    } else if (recoveryStep === 3) {
      recoveryOtp = recoveryOtpInput.value.trim();
      await googleSheetsRequest({
        action: 'forgotPasswordVerifyOtp',
        username,
        userId: username,
        email: recoveryEmail,
        mobile: recoveryMobile,
        otp: recoveryOtp
      });
      setRecoveryStep(4);
    } else {
      const newPassword = document.getElementById('recoveryNewPassword').value;
      const confirmPassword = document.getElementById('recoveryConfirmPassword').value;
      if (newPassword !== confirmPassword) throw new Error('The new passwords do not match.');
      await googleSheetsRequest({
        action: 'forgotPasswordReset',
        username,
        userId: username,
        email: recoveryEmail,
        mobile: recoveryMobile,
        otp: recoveryOtp,
        newPassword
      });
      forgotPasswordForm.hidden = true;
      forgotPasswordSuccess.hidden = false;
      forgotPasswordSuccess.querySelector('button')?.focus();
    }
  } catch (error) {
    if (forgotPasswordStatus) forgotPasswordStatus.textContent = error.message || 'Could not verify or update your password in school portal.';
  } finally {
    if (submitButton) { submitButton.disabled = false; submitButton.textContent = originalLabel; }
  }
});

const helpDeskDialog = document.getElementById('helpDeskDialog');
document.querySelectorAll('[data-open-helpdesk]').forEach(button => {
  button.addEventListener('click', () => helpDeskDialog?.showModal());
});
document.querySelectorAll('[data-close-helpdesk]').forEach(button => {
  button.addEventListener('click', () => helpDeskDialog?.close());
});
helpDeskDialog?.addEventListener('click', event => {
  if (event.target === helpDeskDialog) helpDeskDialog.close();
});

const schoolRegistrationDialog = document.getElementById('schoolRegistrationDialog');
const schoolRegistrationForm = document.getElementById('schoolRegistrationForm');
const schoolRegistrationStatus = document.getElementById('schoolRegistrationStatus');
  const registrationSubmitButton = schoolRegistrationForm?.querySelector('button[type="submit"]');
  let registrationOtpSent = false;
  let registrationDetailsVerified = false;
  let registrationVerifiedSignature = '';
  let registrationOtpInput = document.getElementById('registrationOtp');
  let registrationOtpResendTimer;
  let registrationOtpResendAt = 0;
    let registrationOtpResendButton = document.getElementById('resendRegistrationOtp');
  const registrationFeedbackDialog = document.getElementById('registrationFeedbackDialog');
  const udiseInput = schoolRegistrationForm?.querySelector('[name="udiseCode"]');
  udiseInput?.addEventListener('input', function () {
    this.value = this.value.replace(/\D/g, '').slice(0, 11);
  });
  const registrationPreview = document.getElementById('registrationPreview');
  const registrationPreviewDetails = document.getElementById('registrationPreviewDetails');
  const registrationPreviewButton = document.getElementById('toggleRegistrationPreview');
  const registrationPreviewActions = document.getElementById('registrationPreviewActions');
  const registrationCheckButton = schoolRegistrationForm ? document.createElement('button') : null;
  if (registrationCheckButton) {
    registrationCheckButton.type = 'button';
    registrationCheckButton.id = 'checkRegistrationDetails';
    registrationCheckButton.className = 'button button-primary registration-check-button';
    registrationCheckButton.textContent = '✓ Check UDISE · Mobile · Gmail';
    registrationPreviewActions?.prepend(registrationCheckButton);
  }
  const registrationPreviewFields = [
    ['School name', 'schoolName'], ['UDISE code', 'udiseCode'], ['District', 'district'],
    ['School Head name', 'contactName'], ['Mobile number', 'phone'], ['Email / Gmail', 'email'],
    ['School address', 'address'], ['Incharge name', 'inchargeName'],
    ['Incharge mobile', 'inchargeMobile'], ['Incharge email', 'inchargeEmail'],
    ['Incharge employee ID', 'inchargeEmployeeId'], ['Document type', 'documentType']
  ];
  function updateRegistrationPreview() {
    if (!schoolRegistrationForm || !registrationPreviewDetails) return;
    registrationPreviewDetails.replaceChildren();
    registrationPreviewFields.forEach(([label, name]) => {
      const field = schoolRegistrationForm.elements.namedItem(name);
      const value = field?.tagName === 'SELECT'
        ? field.selectedOptions[0]?.textContent.trim() || ''
        : field?.value.trim() || '';
      const item = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value || 'Not provided';
      item.append(term, detail);
      registrationPreviewDetails.appendChild(item);
    });
  }
  registrationPreviewButton?.addEventListener('click', () => {
    if (!registrationPreview || registrationPreview.open) return;
    updateRegistrationPreview();
    registrationPreview.showModal();
    registrationPreviewButton.setAttribute('aria-expanded', 'true');
  });
  const closeRegistrationPreview = () => {
    if (registrationPreview?.open) registrationPreview.close();
    registrationPreviewButton?.setAttribute('aria-expanded', 'false');
  };
  document.getElementById('closeRegistrationPreview')?.addEventListener('click', closeRegistrationPreview);
  registrationPreview?.addEventListener('close', () => registrationPreviewButton?.setAttribute('aria-expanded', 'false'));
  registrationPreview?.addEventListener('click', event => {
    if (event.target === registrationPreview) closeRegistrationPreview();
  });
  function showRegistrationFeedback(message, title, success = false) {
    const duplicate = !success && /already|duplicate|exists|registered|already in use/i.test(message);
    const heading = document.getElementById('registrationFeedbackTitle');
    const copy = document.getElementById('registrationFeedbackMessage');
    const icon = registrationFeedbackDialog?.querySelector('.registration-feedback-icon');
    const dialog = registrationFeedbackDialog;
    if (heading) heading.textContent = title || (success ? 'Details verified' : duplicate ? 'Registration details already in use' : 'Could not verify registration details');
    if (copy) copy.textContent = message;
    if (icon) icon.textContent = success ? '✓' : duplicate ? '!' : '×';
    dialog?.classList.toggle('is-duplicate', duplicate);
    dialog?.classList.toggle('is-success', success);
    if (dialog && !dialog.open) dialog.showModal();
  }
  function registrationDetailsSignature() {
    return JSON.stringify([...new FormData(schoolRegistrationForm).entries()]
      .filter(([key, value]) => key !== 'otp' && key !== 'documentFile' && !(value instanceof File))
      .map(([key, value]) => [key, String(value).trim()]));
  }
  function invalidateRegistrationCheck() {
    if (!registrationDetailsVerified && !registrationOtpSent) return;
    registrationDetailsVerified = false;
    registrationVerifiedSignature = '';
    registrationCheckButton?.classList.remove('is-verified');
    if (registrationOtpSent) {
      registrationOtpSent = false;
      if (registrationOtpInput) {
        registrationOtpInput.value = '';
        registrationOtpInput.required = false;
        registrationOtpInput.disabled = true;
        registrationOtpInput.closest('label').hidden = true;
      }
      window.clearInterval(registrationOtpResendTimer);
      if (registrationOtpResendButton) registrationOtpResendButton.hidden = true;
      if (registrationSubmitButton) registrationSubmitButton.textContent = 'Send verification code';
    }
    if (registrationSubmitButton) registrationSubmitButton.disabled = true;
    if (schoolRegistrationStatus) schoolRegistrationStatus.textContent = 'Registration details changed. Check UDISE, email and mobile again before requesting an OTP.';
  }
  schoolRegistrationForm?.querySelectorAll('input:not([type="file"]), select, textarea').forEach(input => {
    if (input.name !== 'otp') {
      input.addEventListener('input', invalidateRegistrationCheck);
      input.addEventListener('change', invalidateRegistrationCheck);
    }
  });
  registrationCheckButton?.addEventListener('click', async () => {
    closeRegistrationPreview();
    if (!schoolRegistrationForm.reportValidity()) return;
    registrationCheckButton.disabled = true;
    registrationCheckButton.classList.remove('is-verified');
    registrationCheckButton.textContent = 'Checking school portal…';
    schoolRegistrationStatus.textContent = 'Checking UDISE code, email and mobile against existing registrations…';
    try {
      const result = await googleSheetsRequest(registrationOtpPayload('checkRegistrationAvailability'));
      const duplicateValue = result.duplicateFields ?? result.duplicates ?? [];
      const duplicates = Array.isArray(duplicateValue)
        ? duplicateValue
        : String(duplicateValue || '').split(/[,;|]/).map(field => field.trim()).filter(Boolean);
      if (result.available === false || result.isAvailable === false || result.alreadyRegistered === true
        || result.hasDuplicates === true || result.duplicate === true || duplicates.length) {
        const fields = duplicates.length ? ` Already registered: ${duplicates.join(', ')}.` : '';
        throw new Error(result.message || `This UDISE code, Gmail address, or mobile number is already registered with us.${fields}`);
      }
      if (result.available !== true && result.isAvailable !== true) {
        throw new Error(result.message || 'school portal did not confirm that these registration details are available. Please try again.');
      }
      registrationDetailsVerified = true;
      registrationVerifiedSignature = registrationDetailsSignature();
      registrationCheckButton.classList.add('is-verified');
      if (registrationSubmitButton) {
        registrationSubmitButton.disabled = false;
        registrationSubmitButton.textContent = 'Send verification code';
      }
      schoolRegistrationStatus.textContent = 'Details are available. You can now request the email verification code.';
      showRegistrationFeedback('No matching UDISE code, Gmail address, or mobile number was found. You can now request your OTP.', 'Details checked successfully', true);
    } catch (error) {
      registrationDetailsVerified = false;
      registrationVerifiedSignature = '';
      registrationCheckButton.classList.remove('is-verified');
      if (registrationSubmitButton) registrationSubmitButton.disabled = true;
      const rawMessage = error.message || 'Could not check registration details in school portal.';
      const isMissingUdiseKey = /udiseKey is not defined/i.test(rawMessage);
      const message = isMissingUdiseKey
        ? 'The school portal registration check has a backend error: udiseKey is not defined. The Apps Script must define this value from the request UDISE string.'
        : rawMessage;
      schoolRegistrationStatus.textContent = message;
      showRegistrationFeedback(message, /already|duplicate|exists|registered/i.test(message) ? 'Registration details already in use' : 'Could not verify registration details');
    } finally {
      registrationCheckButton.disabled = false;
      registrationCheckButton.textContent = registrationDetailsVerified
        ? '✓ Details verified — continue to OTP'
        : '✓ Check UDISE · Mobile · Gmail';
    }
  });
 function startRegistrationOtpCooldown() {
   window.clearInterval(registrationOtpResendTimer);
   registrationOtpResendAt = Date.now() + 120_000;
   if (!registrationOtpResendButton) return;
   registrationOtpResendButton.hidden = false;
   registrationOtpResendButton.disabled = true;
   const update = () => {
     const remaining = Math.max(0, registrationOtpResendAt - Date.now());
     if (remaining <= 0) {
       window.clearInterval(registrationOtpResendTimer);
       registrationOtpResendButton.disabled = false;
       registrationOtpResendButton.textContent = '↻ Resend verification code';
       return;
     }
     const seconds = Math.ceil(remaining / 1000);
     registrationOtpResendButton.textContent = `Resend code in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
   };
   update();
   registrationOtpResendTimer = window.setInterval(update, 1000);
 }
       function registrationOtpPayload(action = 'sendRegistrationOtp') {
     const values = new FormData(schoolRegistrationForm);
     const submittedUdiseCode = String(values.get('udiseCode') || '').trim();
     const normalizedUdiseCode = submittedUdiseCode.startsWith('0')
       ? submittedUdiseCode.slice(1)
       : submittedUdiseCode;
           return {
        action,
       email: String(values.get('email') || '').trim(),
       schoolName: String(values.get('schoolName') || '').trim(),
               // Keep the entered code as a string; use normalized aliases only for legacy duplicate matching.
        udiseCode: submittedUdiseCode,
        udiseKey: submittedUdiseCode,
        submittedUdiseCode,
        normalizedUdiseCode,
        normalizedUdiseKey: normalizedUdiseCode,
        udiseCodeForCheck: normalizedUdiseCode,
      phone: String(values.get('phone') || '').trim(),
      inchargeMobile: String(values.get('inchargeMobile') || '').trim(),
      inchargeEmail: String(values.get('inchargeEmail') || '').trim()
    };
  }
 async function sendSchoolRegistrationOtp() {
   const result = await googleSheetsRequest(registrationOtpPayload());
   const duplicates = result.duplicateFields || result.duplicates;
   if (result.available === false || result.alreadyRegistered === true || (Array.isArray(duplicates) && duplicates.length)) {
     const fields = Array.isArray(duplicates) ? duplicates.join(', ') : '';
     throw new Error(result.message || `These registration details are already registered${fields ? `: ${fields}` : ''}. Check the UDISE code, email address, and mobile number.`);
   }
   registrationOtpSent = true;
   registrationOtpInput.disabled = false;
   registrationOtpInput.required = true;
   registrationOtpInput.closest('label').hidden = false;
   registrationOtpInput.focus();
   schoolRegistrationStatus.textContent = 'A 6-digit verification code was sent to the school email. Enter it to submit the request.';
   if (registrationSubmitButton) registrationSubmitButton.textContent = 'Verify code & submit registration';
   startRegistrationOtpCooldown();
 }
 if (schoolRegistrationForm && !registrationOtpInput) {
   const label = document.createElement('label');
  label.className = 'form-field';
  label.htmlFor = 'registrationOtp';
  label.textContent = 'Email verification code';
  registrationOtpInput = document.createElement('input');
  registrationOtpInput.id = 'registrationOtp';
  registrationOtpInput.name = 'otp';
  registrationOtpInput.type = 'text';
  registrationOtpInput.inputMode = 'numeric';
  registrationOtpInput.pattern = '[0-9]{6}';
  registrationOtpInput.maxLength = 6;
  registrationOtpInput.autocomplete = 'one-time-code';
  registrationOtpInput.placeholder = 'Enter the 6-digit code';
  registrationOtpInput.disabled = true;
     label.appendChild(registrationOtpInput);
   schoolRegistrationForm.querySelector('.dialog-actions')?.before(label);
  }
  if (schoolRegistrationForm && !registrationOtpResendButton) {
    const resendButton = document.createElement('button');
    resendButton.id = 'resendRegistrationOtp';
    resendButton.className = 'button button-secondary registration-otp-resend';
    resendButton.type = 'button';
    resendButton.textContent = '↻ Resend verification code';
    resendButton.hidden = true;
    resendButton.disabled = true;
    registrationOtpInput?.closest('label')?.after(resendButton);
    registrationOtpResendButton = resendButton;
  }
  const registrationDocumentInput = document.getElementById('registrationDocument');
 const registrationDocumentView = document.getElementById('viewRegistrationDocument');
 const documentUploadResultDialog = document.getElementById('documentUploadResultDialog');
   const viewDocumentFromResult = document.getElementById('viewDocumentFromResult');
  const registrationDocumentPreviewDialog = document.getElementById('registrationDocumentPreviewDialog');
  const registrationDocumentPreviewTitle = document.getElementById('registrationDocumentPreviewTitle');
     const registrationDocumentPreviewImage = document.getElementById('registrationDocumentPreviewImage');
   const registrationDocumentPdfFallback = document.getElementById('registrationDocumentPdfFallback');
   const downloadRegistrationDocument = document.getElementById('downloadRegistrationDocument');
   let registrationDocumentFile = null;
  let registrationDocumentUrl = '';
  const registrationDocumentLimit = 2 * 1024 * 1024;
     function setRegistrationDocumentPreview(file) {
     if (registrationDocumentPreviewImage) registrationDocumentPreviewImage.removeAttribute('src');
     if (downloadRegistrationDocument) downloadRegistrationDocument.removeAttribute('href');
     if (registrationDocumentPdfFallback) registrationDocumentPdfFallback.hidden = true;
     if (registrationDocumentUrl) URL.revokeObjectURL(registrationDocumentUrl);
     registrationDocumentUrl = file ? URL.createObjectURL(file) : '';
     [registrationDocumentView, viewDocumentFromResult].forEach(button => {
       if (button) button.hidden = !registrationDocumentUrl;
     });
   }
   function openRegistrationDocumentPreview() {
     if (!registrationDocumentFile || !registrationDocumentUrl || !registrationDocumentPreviewDialog) return;
     if (registrationDocumentPreviewTitle) registrationDocumentPreviewTitle.textContent = registrationDocumentFile.name;
     const isImage = registrationDocumentFile.type.startsWith('image/');
     if (registrationDocumentPreviewImage) {
       registrationDocumentPreviewImage.hidden = !isImage;
       if (isImage) registrationDocumentPreviewImage.src = registrationDocumentUrl;
     }
     if (registrationDocumentPdfFallback) registrationDocumentPdfFallback.hidden = isImage;
     if (!isImage && downloadRegistrationDocument) {
       downloadRegistrationDocument.href = registrationDocumentUrl;
       downloadRegistrationDocument.download = registrationDocumentFile.name;
     }
     if (!registrationDocumentPreviewDialog.open) registrationDocumentPreviewDialog.showModal();
   }
  [registrationDocumentView, viewDocumentFromResult].forEach(button => {
    button?.addEventListener('click', openRegistrationDocumentPreview);
  });
  document.getElementById('closeRegistrationDocumentPreview')?.addEventListener('click', () => registrationDocumentPreviewDialog?.close());
  registrationDocumentPreviewDialog?.addEventListener('click', event => {
    if (event.target === registrationDocumentPreviewDialog) registrationDocumentPreviewDialog.close();
  });
 function showDocumentUploadResult({ success, title, message }) {
   if (!documentUploadResultDialog) return;
   documentUploadResultDialog.classList.toggle('is-error', !success);
   const icon = document.getElementById('documentUploadResultIcon');
   if (icon) icon.textContent = success ? '✓' : '!';
   const eyebrow = document.getElementById('documentUploadResultEyebrow');
   if (eyebrow) eyebrow.textContent = success ? 'DOCUMENT READY' : 'DOCUMENT UPLOAD ERROR';
   const titleElement = document.getElementById('documentUploadResultTitle');
   if (titleElement) titleElement.textContent = title;
   const messageElement = document.getElementById('documentUploadResultMessage');
   if (messageElement) messageElement.textContent = message;
   if (!documentUploadResultDialog.open) documentUploadResultDialog.showModal();
 }
 registrationDocumentInput?.addEventListener('change', () => {
   const file = registrationDocumentInput.files?.[0] || null;
   if (!file) return;
   const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg'];
   if (!allowedTypes.includes(file.type)) {
     registrationDocumentInput.value = '';
     registrationDocumentFile = null;
     setRegistrationDocumentPreview(null);
     showDocumentUploadResult({ success: false, title: 'Unsupported document', message: 'Please choose a PDF, PNG, or JPG document.' });
     return;
   }
   if (file.size > registrationDocumentLimit) {
     registrationDocumentInput.value = '';
     registrationDocumentFile = null;
     setRegistrationDocumentPreview(null);
     showDocumentUploadResult({ success: false, title: 'Document is too large', message: 'Choose a document no larger than 2 MB, then try again.' });
     return;
   }
   registrationDocumentFile = file;
   setRegistrationDocumentPreview(file);
   showDocumentUploadResult({ success: true, title: 'Document selected successfully', message: `${file.name} is ready and will be attached when you submit the registration.` });
 });
 document.getElementById('closeDocumentUploadResult')?.addEventListener('click', () => documentUploadResultDialog?.close());
 documentUploadResultDialog?.addEventListener('click', event => {
   if (event.target === event.currentTarget) event.currentTarget.close();
 });
   function readRegistrationDocument(file) {
   return new Promise((resolve, reject) => {
     const reader = new FileReader();
     reader.onload = () => {
       const dataUrl = String(reader.result || '');
       const separator = dataUrl.indexOf(',');
       if (separator < 0) {
         reject(new Error('The selected document could not be encoded. Choose it again and retry.'));
         return;
       }
       resolve(dataUrl.slice(separator + 1));
     };
     reader.onerror = () => reject(new Error('The selected document could not be read. Choose it again and retry.'));
     reader.readAsDataURL(file);
   });
 }
     document.getElementById('openSchoolRegistration')?.addEventListener('click', () => {
    schoolRegistrationStatus.textContent = '';
    registrationOtpSent = false;
         registrationDetailsVerified = false;
     registrationVerifiedSignature = '';
     registrationCheckButton?.classList.remove('is-verified');
     if (registrationCheckButton) registrationCheckButton.textContent = '✓ Check UDISE · Mobile · Gmail';
          if (registrationSubmitButton) {
       registrationSubmitButton.disabled = true;
       registrationSubmitButton.textContent = 'Send verification code';
     }
     closeRegistrationPreview();
     registrationPreviewButton?.setAttribute('aria-expanded', 'false');

    window.clearInterval(registrationOtpResendTimer);
   registrationOtpResendAt = 0;
   if (registrationOtpResendButton) {
     registrationOtpResendButton.hidden = true;
     registrationOtpResendButton.disabled = true;
   }
   registrationDocumentInput.value = '';
   registrationDocumentFile = null;
   setRegistrationDocumentPreview(null);
   if (registrationOtpInput) {
     registrationOtpInput.value = '';
     registrationOtpInput.required = false;
     registrationOtpInput.disabled = true;
     registrationOtpInput.closest('label').hidden = true;
   }
   if (registrationSubmitButton) registrationSubmitButton.textContent = 'Send verification code';
   schoolRegistrationDialog?.showModal();
 });
 schoolRegistrationForm?.addEventListener('submit', async event => {
   event.preventDefault();
   const form = event.currentTarget;
   if (!form.reportValidity()) return;
       if (!registrationOtpSent) {
      if (!registrationDetailsVerified || registrationVerifiedSignature !== registrationDetailsSignature()) {
        registrationDetailsVerified = false;
        if (registrationSubmitButton) registrationSubmitButton.disabled = true;
        schoolRegistrationStatus.textContent = 'First check the UDISE code, email and mobile with school portal.';
        showRegistrationFeedback('Please use “Check UDISE, email & mobile” first. An OTP will only be sent after school portal confirms the details are available.', 'Check details before OTP');
        return;
      }
      if (registrationSubmitButton) registrationSubmitButton.disabled = true;
      try {
        await sendSchoolRegistrationOtp();
     } catch (error) {
       const message = error.message || 'Could not send the verification code. Please try again.';
       schoolRegistrationStatus.textContent = message;
       showRegistrationFeedback(message);
     } finally {
       if (registrationSubmitButton) registrationSubmitButton.disabled = false;
     }
     return;
   }
   if (registrationSubmitButton) registrationSubmitButton.disabled = true;
       const registrationFormData = new FormData(form);
    const registration = Object.fromEntries(registrationFormData.entries());
    // Keep the entered 11-digit UDISE as a string when saving the registration.
    registration.udiseCode = String(registrationFormData.get('udiseCode') || '').trim();
    delete registration.documentFile;
   try {
     if (registrationDocumentFile) {
       registration.documentName = registrationDocumentFile.name;
       registration.documentMimeType = registrationDocumentFile.type;
       registration.documentBase64 = await readRegistrationDocument(registrationDocumentFile);
     }
     const result = await googleSheetsRequest({ action: 'registerSchool', ...registration });
     const reference = result.referenceNo || result.requestId;
     schoolRegistrationDialog?.close();
     form.reset();
           registrationOtpSent = false;
      registrationDetailsVerified = false;
      registrationVerifiedSignature = '';
      window.clearInterval(registrationOtpResendTimer);
      if (registrationOtpResendButton) registrationOtpResendButton.hidden = true;
     registrationOtpInput.disabled = true;
     registrationOtpInput.required = false;
     registrationOtpInput.closest('label').hidden = true;
     if (registrationSubmitButton) registrationSubmitButton.textContent = 'Send verification code';
     const requestIdDisplay = document.getElementById('registrationRequestId');
     if (requestIdDisplay) requestIdDisplay.textContent = reference;
     document.querySelector('#registrationSuccessDialog .registration-success-note').textContent = 'Your registration request has been saved to school portal. Keep this reference number for account activation.';
     if (document.getElementById('registrationSuccessDialog')?.showModal) document.getElementById('registrationSuccessDialog').showModal();
     else showFormToast(`Registration saved. Reference ID: ${reference}`);
   } catch (error) {
     const message = error.message || 'Could not save the registration in school portal.';
     schoolRegistrationStatus.textContent = message;
     showRegistrationFeedback(message, /already|duplicate|exists|registered|udise|mobile|email/i.test(message) ? 'Registration details already in use' : 'Registration could not be submitted');
     if (registrationDocumentFile) {
       showDocumentUploadResult({ success: false, title: 'Registration could not be submitted', message });
     }
   } finally {
     if (registrationSubmitButton) registrationSubmitButton.disabled = false;
   }
 });
 registrationOtpResendButton?.addEventListener('click', async () => {
   if (!registrationOtpSent || Date.now() < registrationOtpResendAt) return;
   registrationOtpResendButton.disabled = true;
   registrationOtpResendButton.textContent = 'Sending code…';
   try {
     await sendSchoolRegistrationOtp();
     schoolRegistrationStatus.textContent = 'A new verification code was sent. Use the newest code to submit your registration.';
   } catch (error) {
     const message = error.message || 'Could not resend the verification code.';
     registrationOtpResendButton.disabled = false;
     registrationOtpResendButton.textContent = '↻ Try resending verification code';
     schoolRegistrationStatus.textContent = message;
     showRegistrationFeedback(message);
   }
 });
 document.getElementById('closeRegistrationFeedback')?.addEventListener('click', () => registrationFeedbackDialog?.close());
 registrationFeedbackDialog?.addEventListener('click', event => {
   if (event.target === event.currentTarget) registrationFeedbackDialog.close();
 });

document.getElementById('closeRegistrationSuccess')?.addEventListener('click', () => {
  document.getElementById('registrationSuccessDialog')?.close();
});

document.getElementById('registrationSuccessDialog')?.addEventListener('click', event => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});

const noDataDialog = document.getElementById('noDataDialog');
function showNoDataPopup(message = 'We couldn’t find a matching record. Check the reference number and try again.') {
  const messageElement = document.getElementById('noDataMessage');
  if (messageElement) messageElement.textContent = message;
  if (noDataDialog && !noDataDialog.open) noDataDialog.showModal();
}
document.getElementById('closeNoDataDialog')?.addEventListener('click', () => noDataDialog?.close());
noDataDialog?.addEventListener('close', () => {
  if (applicationTrackerDialog?.open) {
    applicationTrackerStatus.textContent = '';
    document.getElementById('applicationTrackerReference')?.focus();
  }
});
noDataDialog?.addEventListener('click', event => {
  if (event.target === noDataDialog) noDataDialog.close();
});

const activationDialog = document.getElementById('activateUserDialog');
const activationLookupForm = document.getElementById('activationLookupForm');
const activationRequestForm = document.getElementById('activationRequestForm');
const activationUserRole = document.getElementById('activationUserRole');
const activationHeadCredentials = document.getElementById('activationHeadCredentials');
const activationInchargeCredentials = document.getElementById('activationInchargeCredentials');
const activationUserIdInput = document.getElementById('activationUserId');
const activationPasswordInput = document.getElementById('activationPassword');
const activationPasswordConfirmInput = document.getElementById('activationPasswordConfirm');
let fetchedActivationRegistration = null;
let activationUserIdAvailable = false;
let isInchargeActivationResend = false;
let lastInchargeActivationReference = '';

function updateActivationRoleFields() {
  const isHead = activationUserRole?.value === 'head';
  const submitButton = activationRequestForm?.querySelector('[type="submit"]');
  if (submitButton) {
    submitButton.textContent = isHead
      ? 'Send for department approval'
      : isInchargeActivationResend ? '↻ Resend Incharge ID request' : '🔓 Request Incharge ID';
  }
  if (activationHeadCredentials) activationHeadCredentials.hidden = !isHead;
  if (activationInchargeCredentials) activationInchargeCredentials.hidden = isHead;
  if (activationUserIdInput) {
    activationUserIdInput.disabled = !isHead;
    activationUserIdInput.required = isHead;
  }
  activationUserIdAvailable = false;
}
activationUserRole?.addEventListener('change', updateActivationRoleFields);

function readOnboardingList(key) {
  const records = {
    schoolMealReports: typeof submittedReports === 'undefined' ? [] : submittedReports,
    schoolMealStock: typeof stockTransactions === 'undefined' ? [] : stockTransactions,
    schoolMealFunds: typeof fundTransactions === 'undefined' ? [] : fundTransactions,
    schoolMealStudentEnrollments: typeof studentEnrollments === 'undefined' ? [] : studentEnrollments
  };
  return records[key] || [];
}

async function saveOnboardingList(key, value) {
  const token = departmentSessionToken || sessionStorage.getItem('schoolMealServerToken') || '';
  if (!token) throw new Error('A school portal login is required to save operational data.');
  const config = {
    schoolMealReports: ['Attendance', 'DailyMeal'],
    schoolMealStock: ['Stock'],
    schoolMealFunds: ['Funds', 'BananaFund'],
    schoolMealStudentEnrollments: ['Students']
  }[key];
  if (!config || !Array.isArray(value)) throw new Error('Unsupported school portal data category.');
  const allReports = key === 'schoolMealReports' ? value : readOnboardingList('schoolMealReports');
  const relatedIds = new Set(allReports.map(record => record.id).filter(Boolean));
  for (const module of config) {
    const records = value.filter(record => {
      const schoolCode = record.schoolId || allReports.find(report => report.id === record.reportId)?.schoolId;
      return Boolean(schoolCode)
        && (module !== 'BananaFund' || record.type === 'Banana Fund')
        && (module !== 'Funds' || record.type !== 'Banana Fund');
    });
    const schoolCodes = [...new Set(records.map(record => String(record.schoolId || allReports.find(report => report.id === record.reportId)?.schoolId || '')))].filter(Boolean);
    for (const schoolCode of schoolCodes) {
      const desired = records.filter(record => String(record.schoolId || allReports.find(report => report.id === record.reportId)?.schoolId || '') === schoolCode);
      const listed = await googleSheetsRequest({ action: 'listRecords', token, module, schoolCode });
      const desiredById = new Map(desired.map(record => {
        const id = String(record.id || record.RecordID || `${module.toLowerCase()}-${schoolCode}-${simpleRecordHash(record)}`);
        return [id, record];
      }));
      for (const saved of listed.records || []) {
        if (!desiredById.has(String(saved.recordId))) {
          await googleSheetsRequest({ action: 'deleteRecord', token, module, recordId: saved.recordId });
        }
      }
      for (const [recordId, record] of desiredById) {
        const data = { ...record, SchoolCode: schoolCode, RecordID: recordId };
        data.DateKey = String(record.date || record.academicYear || record.monthKey || '');
        await googleSheetsRequest({ action: 'saveRecord', token, module, data });
      }
    }
  }
}

function showRegistrationDetails(registration) {
  const details = document.getElementById('activationSchoolDetails');
  const list = document.getElementById('activationSchoolDetailsList');
  if (!details || !list) return;
  list.replaceChildren();
  [['School name', registration.schoolName], ['UDISE code', registration.udiseCode], ['District', registration.district],
    ['School Head / registration contact', registration.contactName], ['Mobile', registration.phone], ['Email', registration.email],
    ['Incharge name', registration.inchargeName], ['Incharge mobile', registration.inchargeMobile],
    ['Incharge email', registration.inchargeEmail], ['Incharge employee ID', registration.inchargeEmployeeId],
    ['Address', registration.address], ['Registered at', registration.submittedAt ? new Date(registration.submittedAt).toLocaleString() : 'Not recorded']]
    .forEach(([label, value]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value || '—';
      row.append(term, description);
      list.appendChild(row);
    });
  details.hidden = false;
}

document.getElementById('openActivateUser')?.addEventListener('click', () => {
  activationLookupForm?.reset();
  activationRequestForm?.reset();
  isInchargeActivationResend = false;
  if (activationUserRole) activationUserRole.value = 'incharge';
  updateActivationRoleFields();
  if (activationRequestForm) activationRequestForm.hidden = true;
  document.getElementById('activationSchoolDetails').hidden = true;
  document.getElementById('activationLookupStatus').textContent = '';
  document.getElementById('activationRequestStatus').textContent = '';
  document.getElementById('userIdAvailabilityStatus').textContent = '';
  fetchedActivationRegistration = null;
  activationUserIdAvailable = false;
  activationDialog?.showModal();
});

activationLookupForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!activationLookupForm.reportValidity()) return;
  const referenceNo = document.getElementById('activationReference').value.trim();
  const status = document.getElementById('activationLookupStatus');
  status.textContent = 'Looking up the registration in school portal…';
  try {
    const result = await googleSheetsRequest({ action: 'lookupRegistration', referenceNo });
    fetchedActivationRegistration = result.registration;
    if (!fetchedActivationRegistration || typeof fetchedActivationRegistration !== 'object' || !Object.keys(fetchedActivationRegistration).length) {
      fetchedActivationRegistration = null;
      activationRequestForm.hidden = true;
      document.getElementById('activationSchoolDetails').hidden = true;
      status.textContent = 'Registration data not found. Check the reference number and try again.';
      showNoDataPopup('No school registration matches that reference number. Check the number and try again.');
      return;
    }
    showRegistrationDetails(fetchedActivationRegistration);
    if (typeof updateHeaderRegistrationIdentity === 'function') updateHeaderRegistrationIdentity(fetchedActivationRegistration);
    activationRequestForm.hidden = false;
    updateActivationRoleFields();
    status.textContent = 'Registration found. Choose the role and submit the activation request.';
  } catch (error) {
    fetchedActivationRegistration = null;
    activationRequestForm.hidden = true;
    document.getElementById('activationSchoolDetails').hidden = true;
    status.textContent = error.message || 'Could not find that registration in school portal.';
    if (/not found|no matching|could not find|does not exist/i.test(error.message || '')) {
      showNoDataPopup('No school registration matches that reference number. Check the number and try again.');
    }
  }
});

function flattenRegistrationRecord(record, depth = 0) {
  if (!record || typeof record !== 'object' || Array.isArray(record) || depth > 4) return {};
  const flattened = { ...record };
  ['data', 'registration', 'registrationData', 'schoolRegistration', 'latestRegistration', 'updates', 'schoolDetails'].forEach(key => {
    const nested = record[key];
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      Object.assign(flattened, flattenRegistrationRecord(nested, depth + 1));
    }
  });
  return flattened;
}

const applicationTrackerDialog = document.getElementById('applicationTrackerDialog');
const applicationTrackerForm = document.getElementById('applicationTrackerForm');
const applicationTrackerStatus = document.getElementById('applicationTrackerStatus');
const applicationTrackerResult = document.getElementById('applicationTrackerResult');
document.getElementById('openApplicationTracker')?.addEventListener('click', () => {
  applicationTrackerForm?.reset();
  applicationTrackerResult.hidden = true;
  applicationTrackerStatus.textContent = '';
  applicationTrackerDialog?.showModal();
});
applicationTrackerForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!applicationTrackerForm.reportValidity()) return;
  const referenceNo = String(new FormData(applicationTrackerForm).get('referenceNo') || '').trim();
  applicationTrackerStatus.textContent = 'Checking the latest status in school portal…';
  applicationTrackerResult.hidden = true;
  try {
    const result = await googleSheetsRequest({
      action: 'lookupRegistration', referenceNo, refresh: true,
      includeApplications: true, includeActivationApplications: true
    });
         const registrationSource = result?.registration;
     if (!registrationSource || typeof registrationSource !== 'object' || !Object.keys(registrationSource).length) {
      applicationTrackerStatus.textContent = 'Application data not found. Check the reference number and try again.';
      showNoDataPopup('No application matches that reference number. Check the number and try again.');
             return;
     }
     const registration = flattenRegistrationRecord(registrationSource);
     if (typeof updateHeaderRegistrationIdentity === 'function') updateHeaderRegistrationIdentity(registration);
     const statusValue = String(registration.status || registration.applicationStatus || 'Pending').trim();
    const normalizedStatus = statusValue.toLowerCase();
    const registrationRejected = normalizedStatus.includes('reject');
    const approved = normalizedStatus.includes('approv') || normalizedStatus === 'active';
               const applicationSources = [result, result?.data, registrationSource, registration, registration?.data].filter(Boolean);
      const namedInchargeRecords = applicationSources.flatMap(source => [
        source.inchargeApplication, source.inchargeActivation, source.incharge,
        source.activationApplication, source.activation, source.headApplication,
        source.schoolHeadApplication
      ].filter(item => item && typeof item === 'object'));
      const activationRows = [...namedInchargeRecords];
      const applicationCollectionKeys = [
        'applications', 'activationApplications', 'activationRequests', 'roleApplications',
        'userApplications', 'userActivationApplications', 'activationRecords',
        'inchargeApplications', 'inchargeActivations', 'headApplications'
      ];
      for (const source of applicationSources) {
        for (const key of applicationCollectionKeys) {
          if (Array.isArray(source[key])) activationRows.push(...source[key]);
        }
      }
             const normalizedActivationRows = activationRows.map(item => ({
         ...flattenRegistrationRecord(item),
         ...item
       }));
       const uniqueActivationRows = [...new Map(normalizedActivationRows.map((item, index) => [
         String(item.applicationNo || item.applicationId || item.requestId || item.id || `${item.role || item.userRole || 'activation'}-${item.submittedAt || item.createdAt || item.status || index}`), item
       ])).values()];

    const trackerRecordObjects = value => {
      const records = [];
      const queue = [value];
      const seen = new Set();
      while (queue.length) {
        const current = queue.shift();
        if (typeof current === 'string') {
          const text = current.trim();
          if (text.startsWith('{') || text.startsWith('[')) {
            try { queue.push(JSON.parse(text)); } catch (error) { /* Ignore non-JSON text. */ }
          }
          continue;
        }
        if (!current || typeof current !== 'object' || seen.has(current)) continue;
        seen.add(current);
        if (Array.isArray(current)) {
          queue.push(...current);
          continue;
        }
        records.push(current);
        Object.values(current).forEach(nested => {
          if (nested && typeof nested === 'object') queue.push(nested);
          else if (typeof nested === 'string' && /^[\[{]/.test(nested.trim())) queue.push(nested);
        });
      }
      return records;
    };
    const safeTrackerText = value => {
      if (value == null || typeof value === 'object') return '';
      const text = String(value).trim();
      return /^[\[{]/.test(text) ? '' : text;
    };
    const rejectionReasonFor = item => {
      const reasonKeys = new Set([
        'sendbackreason', 'sendbackremark', 'sendbackremarks', 'returnreason', 'returnremark',
        'correctionreason', 'correctionremark', 'departmentremark', 'departmentremarks',
        'rejectionreason', 'rejectionremark', 'rejectreason', 'rejectremark',
        'remark', 'remarks', 'reason', 'comments', 'adminremark'
      ]);
      for (const record of trackerRecordObjects(item)) {
        const entry = Object.entries(record).find(([key, value]) =>
          reasonKeys.has(String(key).toLowerCase().replace(/[^a-z0-9]/g, '')) && safeTrackerText(value)
        );
        if (entry) return safeTrackerText(entry[1]);
      }
      return '';
    };
    const statusFor = item => {
      if (!item || typeof item !== 'object') return '';
      const statusKeys = new Set(['status', 'applicationstatus', 'approvalstatus', 'activationstatus', 'userstatus', 'accountstatus', 'approvalstate', 'state']);
      const entry = Object.entries(item).find(([key, value]) =>
        statusKeys.has(String(key).toLowerCase().replace(/[^a-z0-9]/g, '')) && value != null && String(value).trim()
      );
      return entry ? String(entry[1]).trim() : '';
    };
    const sendBackRemarkFor = item => {
      if (!item || typeof item !== 'object') return '';

      const records = trackerRecordObjects(item);
      const keys = [
        'sendbackremark',
        'sendbackreason',
        'sendbackremarks'
      ];

      for (const key of keys) {
        for (const record of records) {
          const entry = Object.entries(record).find(([field, value]) =>
            field.toLowerCase().replace(/[^a-z0-9]/g, '') === key &&
            value != null &&
            String(value).trim() !== ''
          );

          if (entry) return safeTrackerText(entry[1]);
        }
      }

      return '';
    };
    const departmentReviewValue = (records, aliases) => {
      const accepted = new Set(aliases.map(value => value.toLowerCase().replace(/[^a-z0-9]/g, '')));
      for (const record of records.flatMap(trackerRecordObjects)) {
        const entry = Object.entries(record).find(([key, value]) =>
          accepted.has(key.toLowerCase().replace(/[^a-z0-9]/g, '')) && safeTrackerText(value)
        );
        if (entry) return safeTrackerText(entry[1]);
      }
      return '';
    };
             const allApplicationRows = uniqueActivationRows;
    const rejectedRoleApplications = allApplicationRows.filter(item => statusFor(item).toLowerCase().includes('reject'));
    const isSentBackStatus = value => /send.?back|return(?:ed)?|correction|changes.?requested/i.test(String(value || '').toLowerCase());
    const roleNameFor = item => String(item?.role || item?.userRole || item?.accountRole || item?.roleName || item?.requestedRole || '').trim();
    const isInchargeRecord = item => /incharge|mid.?day.?meal/i.test(roleNameFor(item));
    const isHeadRecord = item => /head|school.?user/i.test(roleNameFor(item)) && !isInchargeRecord(item);
    const latestForRole = records => [...records].reverse().sort((first, second) => {
      const dateOf = item => new Date(item.submittedAt || item.submittedDate || item.createdAt || item.appliedOn || 0).getTime() || 0;
      return dateOf(second) - dateOf(first);
    })[0] || null;
    const roleRows = allApplicationRows.filter(item => isInchargeRecord(item) || isHeadRecord(item));
    const currentRoleRows = ['head', 'incharge'].map(role => latestForRole(roleRows.filter(item =>
      role === 'head' ? isHeadRecord(item) : isInchargeRecord(item)
    ))).filter(Boolean);
    const sentBackApplications = currentRoleRows.filter(item => isSentBackStatus(statusFor(item)));
    const registrationResubmitted = /resubmit/i.test(statusValue)
      || ['resubmittedAt', 'resubmittedDate', 'resubmissionAt', 'resubmissionDate', 'lastResubmittedAt']
        .some(key => Boolean(registration[key]));
    const registrationSentBack = isSentBackStatus(statusValue) && !registrationResubmitted;
    const activationSentBack = sentBackApplications.length > 0;
    const sentBack = registrationSentBack || activationSentBack;
    const rejected = registrationRejected || rejectedRoleApplications.length > 0;
    const isRoleActivationRecord = item => isInchargeRecord(item) || isHeadRecord(item);
    const inchargeApplication = latestForRole(roleRows.filter(isInchargeRecord)) || activationRows.find(item => isInchargeRecord(item)) || namedInchargeRecords.find(item => isInchargeRecord(item)) || {};
    const inchargeRecords = [
      ...namedInchargeRecords.filter(isInchargeRecord),
      ...activationRows.filter(isInchargeRecord)
    ];
    for (const source of [result, registration]) {
      for (const key of ['users', 'activeUsers', 'accounts']) {
        if (Array.isArray(source?.[key])) inchargeRecords.push(...source[key].filter(isInchargeRecord));
      }
    }
    const inchargeScalarStatus = [result, registration].flatMap(source => Object.entries(source || {})
      .filter(([key]) => /incharge/i.test(key.replace(/[^a-z0-9]/gi, ''))
        && /(status|approval|approved)/i.test(key)
      ).map(([, value]) => value === true ? 'Approved' : value === false ? '' : String(value || ''))
    ).find(Boolean) || '';
    const inchargeStatusValue = inchargeRecords.map(statusFor).find(Boolean)
      || inchargeScalarStatus || '';
    const inchargeStatus = inchargeStatusValue.toLowerCase();
    const inchargeUserId = inchargeApplication.userId || inchargeApplication.generatedUserId
      || inchargeRecords.find(item => item.userId || item.generatedUserId)?.userId
      || result.inchargeUserId || result.generatedInchargeUserId
      || registration.inchargeUserId || registration.generatedInchargeUserId || '';
    const roleActivationRecords = [...roleRows];
    const activeUserRecords = applicationSources.flatMap(source =>
      ['users', 'activeUsers', 'accounts'].flatMap(key => Array.isArray(source[key]) ? source[key] : [])
    ).filter(item => isRoleActivationRecord(item) && /active|approv|enabled/i.test(statusFor(item)));
    const headUserRecords = activeUserRecords.filter(isHeadRecord);
    const inchargeUserRecords = activeUserRecords.filter(isInchargeRecord);
    const headApplication = latestForRole(roleActivationRecords.filter(isHeadRecord));
    const currentInchargeApplication = latestForRole(roleActivationRecords.filter(isInchargeRecord)) || inchargeApplication;
    const isApprovedStatus = item => /approv|active|enabled|complete/i.test(statusFor(item));
    const isRejectedStatus = item => /reject/i.test(statusFor(item));
    const headRequested = Boolean(headApplication || headUserRecords.length);
    const inchargeRequested = Boolean(currentInchargeApplication && (roleActivationRecords.some(isInchargeRecord) || inchargeRecords.length)
      || inchargeUserRecords.length || inchargeScalarStatus);
    const headApproved = headUserRecords.length > 0 || isApprovedStatus(headApplication);
    const headRejected = isRejectedStatus(headApplication);
    const inchargeRejected = headRejected || isRejectedStatus(currentInchargeApplication) || inchargeStatus.includes('reject');
    const inchargeApproved = !inchargeRejected && (inchargeUserRecords.length > 0 || isApprovedStatus(currentInchargeApplication)
      || (inchargeScalarStatus && /approv|active|enabled/i.test(inchargeScalarStatus)));
    const headPending = headRequested && !headApproved && !headRejected;
    const inchargePending = inchargeRequested && !inchargeApproved && !inchargeRejected;
    const roleApplicationsRequested = headRequested || inchargeRequested;
    // Only records returned from the activation/application or active-user lists
    // count as a request sent to the department. Registration profile fields alone
    // must not mark self activation as complete.
    const activationRequested = roleActivationRecords.length > 0 || activeUserRecords.length > 0;
    const activationCompleted = activationRequested
      && (!headRequested || headApproved) && (!inchargeRequested || inchargeApproved);
    const activationRejected = (headRequested && headRejected) || (inchargeRequested && inchargeRejected);
    const activationPending = headPending || inchargePending
      || (activationRequested && !activationCompleted && !activationRejected);
    const activationSubmittedAt = roleActivationRecords.map(item => item.submittedAt || item.submittedDate || item.createdAt || item.appliedOn).find(Boolean)
      || inchargeApplication.submittedAt || inchargeApplication.createdAt || '';
    const activationReviewedAt = roleActivationRecords.map(item => item.reviewedAt || item.approvedAt || item.updatedAt).find(Boolean)
      || inchargeApplication.reviewedAt || inchargeApplication.approvedAt || '';
    const activationUserId = roleActivationRecords.map(item => item.userId || item.requestedUserId || item.generatedUserId).find(Boolean)
      || inchargeUserId;
    const activityList = document.getElementById('trackerActivityList');
    if (activityList) {
      activityList.replaceChildren();
      const formatTrackerDate = value => {
        if (!value) return 'Not recorded';
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
      };
      const addTrackerActivity = (heading, action, submittedAt, reviewedAt, submittedBy) => {
        const card = document.createElement('article');
        card.className = 'tracker-activity-card';
        const timing = document.createElement('div');
        const timingTitle = document.createElement('strong');
        timingTitle.textContent = heading;
        const timingValue = document.createElement('small');
        timingValue.textContent = `Submitted by: ${submittedBy || 'Not recorded'} · Submitted date: ${formatTrackerDate(submittedAt)}${reviewedAt ? ` · Reviewed: ${formatTrackerDate(reviewedAt)}` : ''}`;
        timing.append(timingTitle, timingValue);
        const actionCopy = document.createElement('div');
        const actionTitle = document.createElement('strong');
        actionTitle.textContent = 'Action taken / current status';
        const actionValue = document.createElement('small');
        actionValue.className = 'tracker-activity-status';
        actionValue.textContent = action;
        actionCopy.append(actionTitle, actionValue);
        card.append(timing, actionCopy);
        activityList.appendChild(card);
      };
      const registrationRemark = isSentBackStatus(statusValue) ? sendBackRemarkFor(registration) : rejectionReasonFor(registration);
      addTrackerActivity(
        'School registration',
        `Registration submitted · ${statusValue}${registrationRemark ? ` · Department remark: ${registrationRemark}` : ''}`,
        registration.submittedAt || registration.submittedDate || registration.registrationDate || registration.createdAt,
        registration.reviewedAt || registration.updatedAt,
        registration.submittedBy || registration.submittedByName || registration.createdBy || registration.contactName || registration.schoolHeadName
      );
      const roleApplications = allApplicationRows;
      const uniqueApplications = new Map();
      roleApplications.forEach(application => {
        const roleName = roleNameFor(application).toLowerCase();
        if (!roleName) return;
        const key = String(application.applicationNo || application.applicationId || `${roleName}-${application.submittedAt || application.createdAt || application.status || ''}`);
        if (!uniqueApplications.has(key)) uniqueApplications.set(key, application);
      });
      uniqueApplications.forEach(application => {
        const rawRole = String(application.role || '').toLowerCase();
        const roleLabel = rawRole.includes('incharge') ? 'Mid-Day-Meal Incharge'
          : rawRole.includes('head') ? 'School Head' : application.role;
                           const roleStatus = String(application.status || application.applicationStatus || application.approvalStatus || 'Submitted').trim();
          const activationStatus = /^pending$/i.test(roleStatus)
            ? 'Submitted by school · Pending department approval'
            : roleStatus;
                   const applicationRemark = isSentBackStatus(roleStatus) ? sendBackRemarkFor(application) : rejectionReasonFor(application);
          addTrackerActivity(

           `${roleLabel} application`,
           `${activationStatus}${application.userId ? ` · User ID: ${application.userId}` : ''}${applicationRemark ? ` · Department remark: ${applicationRemark}` : ''}`,
          application.submittedAt || application.submittedDate || application.createdAt,
          application.reviewedAt || application.approvedAt || application.rejectedAt || application.updatedAt,
          application.submittedBy || application.submittedByName || application.createdBy || application.applicantName || application.name
        );
      });
      if (!uniqueApplications.size && !inchargeApplication.status && !inchargeApplication.applicationStatus) {
        addTrackerActivity('User activation role', 'No role activation action has been recorded yet.', '', '');
      }
    }
    document.getElementById('trackerSchoolName').textContent = registration.schoolName || 'School registration';
    document.getElementById('trackerReferenceDisplay').textContent = `Reference ${registration.referenceNo || registration.requestId || referenceNo} · UDISE ${registration.udiseCode || '—'}`;
        const registrationReason = rejectionReasonFor(registration);
     const sentBackRecord = sentBackApplications.find(item => sendBackRemarkFor(item)) || sentBackApplications[0] || registration;
     const roleReason = sentBack
       ? sendBackRemarkFor(sentBackRecord)
       : rejectedRoleApplications.map(rejectionReasonFor).find(Boolean) || '';
           const latestSentBackRemark = sentBackApplications
        .map(application => ({
          application,
          remark: sendBackRemarkFor(application)
        }))
        .filter(item => item.remark)
        .sort((first, second) => {
          const reviewDate = application => new Date(
            application.reviewedAt || application.sentBackAt || application.updatedAt
            || application.submittedAt || application.submittedDate || application.createdAt || 0
          ).getTime() || 0;
          return reviewDate(second.application) - reviewDate(first.application);
        })[0]?.remark || '';
      const reason = sentBack
        ? latestSentBackRemark || (registrationSentBack ? sendBackRemarkFor(registration) : '')
        : roleReason || registrationReason || rejectionReasonFor(inchargeApplication);
     const reviewerSources = [sentBackRecord, ...sentBackApplications, registration, registrationSource, result];
     const reviewerId = departmentReviewValue(reviewerSources, [
       'reviewedBy', 'reviewerId', 'departmentOfficerId', 'departmentUserId', 'sentBackBy', 'actionBy'
     ]) || 'SKOW84278';
     const reviewerName = departmentReviewValue(reviewerSources, [
       'reviewedByName', 'reviewerName', 'departmentOfficerName', 'departmentName', 'sentBackByName', 'actionByName'
     ]) || (reviewerId.toUpperCase() === 'SKOW84278' ? 'Manpreet Singh' : 'Department Officer');

    const badge = document.getElementById('trackerStatusBadge');
    const isApprovalPending = activationPending || (!approved && !rejected && !sentBack);
    badge.textContent = rejected ? 'REJECTED' : sentBack ? 'CHANGES REQUESTED'
      : isApprovalPending ? 'PENDING' : approved ? 'APPROVED' : 'PENDING';
    badge.classList.toggle('is-approved', approved && !activationPending && !sentBack && !rejected);
    badge.classList.toggle('is-rejected', rejected);
    badge.classList.toggle('is-pending', isApprovalPending && !rejected && !sentBack);
    badge.classList.toggle('is-sent-back', sentBack && !rejected);
    if (sentBack && !rejected) badge.setAttribute('aria-label', `Changes requested: ${roleReason || registrationReason || 'Department remark not provided'}`);
    else badge.removeAttribute('aria-label');
    const roleState = (requested, complete, denied) => denied ? 'Rejected'
      : complete ? 'Completed' : requested ? 'Pending' : 'Not requested';
    const headState = roleState(headRequested, headApproved, headRejected);
    const inchargeState = roleState(inchargeRequested, inchargeApproved, inchargeRejected);
    const stages = [
      { title: 'Application submitted', date: registration.submittedAt || registration.submittedDate || registration.createdAt, detail: registrationResubmitted ? 'Your corrected application was resubmitted and is awaiting review.' : 'Your school details were received and saved.', done: true, state: registrationResubmitted ? '✓ Resubmitted' : '✓ Submitted' },
      { title: 'Self activation', date: activationSubmittedAt, detail: activationRequested ? 'The new user activation request was successfully sent to the department.' : 'No activation request has been received from school portal yet. Submit a new user activation request to complete this step.', done: activationRequested, pending: !activationRequested, state: activationRequested ? '✓ Complete' : '… Pending' },
      { title: 'Department review', date: activationReviewedAt || registration.reviewedAt || registration.updatedAt, detail: sentBack ? 'The department requested corrections. Your resubmitted application is awaiting a new review.' : activationPending ? 'The department has not yet approved the pending user activation request.' : approved ? 'Department review is complete.' : 'Your application is waiting for department review.', done: activationRequested ? activationCompleted : approved, pending: activationRequested ? activationPending : !approved && !rejected && !sentBack, rejected: rejected || activationRejected, correction: sentBack, state: sentBack ? '↻ Changes requested' : rejected || activationRejected ? '✕ Rejected' : (activationRequested ? activationCompleted : approved) ? '✓ Completed' : '… Pending' },
      { title: 'School Head ID', date: headApplication?.reviewedAt || headApplication?.approvedAt || headApplication?.submittedAt, detail: headApproved ? `School Head account approved${headApplication?.userId ? ` · User ID: ${headApplication.userId}` : ''}.` : headRejected ? 'The School Head activation request was rejected.' : headRequested ? 'School Head approval is pending with the department.' : 'No School Head activation request has been submitted.', done: headApproved, pending: headPending, rejected: headRejected, state: headApproved ? '✓ Activation Completed' : headRejected ? '✕ Rejected' : headRequested ? '… Pending' : '— Not requested' },
      { title: 'Incharge ID', date: currentInchargeApplication?.reviewedAt || currentInchargeApplication?.approvedAt || currentInchargeApplication?.submittedAt, detail: inchargeApproved ? `Incharge account approved${inchargeUserId ? ` · User ID: ${inchargeUserId}` : ''}.` : inchargeRejected ? 'The Incharge activation request was rejected.' : inchargeRequested ? 'Incharge approval is pending with the department.' : 'No Incharge activation request has been submitted.', done: inchargeApproved, pending: inchargePending, rejected: inchargeRejected, state: inchargeApproved ? '✓ Activation Completed' : inchargeRejected ? '✕ Rejected' : inchargeRequested ? '… Pending' : '— Not requested' }
    ];
    const timeline = document.getElementById('applicationTimeline');
    timeline.replaceChildren();
    stages.forEach(stage => {
      const { title, date, detail, done, pending, rejected: isRejectedStage, correction: isCorrectionStage, state: stateText } = stage;
      const item = document.createElement('li');
      item.classList.toggle('is-upcoming', !done && !pending && !isRejectedStage && !isCorrectionStage);
      item.classList.toggle('is-rejected', Boolean(isRejectedStage || isCorrectionStage));
      item.classList.toggle('is-pending', Boolean(pending));

      const card = document.createElement('article');
      card.className = 'tracker-stage-card';
      const headingRow = document.createElement('div');
      headingRow.className = 'tracker-stage-heading';
      const icon = document.createElement('span');
      icon.className = 'tracker-stage-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = isRejectedStage ? '!' : isCorrectionStage ? '↻' : done ? '✓' : '…';
      const heading = document.createElement('strong');
      heading.textContent = title;
      headingRow.append(icon, heading);

      const state = document.createElement('span');
      state.className = 'tracker-stage-state';
      state.textContent = stateText;
      const note = document.createElement('p');
      note.className = 'tracker-stage-note';
      note.textContent = detail;
      card.append(headingRow, state, note);

      if (date) {
        const dateLine = document.createElement('p');
        dateLine.className = 'tracker-stage-date';
        const parsedDate = new Date(date);
        dateLine.textContent = Number.isNaN(parsedDate.getTime()) ? String(date) : parsedDate.toLocaleString();
        card.appendChild(dateLine);
      }
      item.appendChild(card);
      timeline.appendChild(item);
    });
        const rejectionNote = document.getElementById('trackerRejectionNote');
     rejectionNote.hidden = !(rejected || sentBack || reason);
     rejectionNote.querySelector('strong').textContent = sentBack && !rejected ? 'Why the department sent this back' : 'Department remarks';
     document.getElementById('trackerRejectionReason').textContent = reason || (sentBack
       ? 'The department requested corrections but did not include a reason. Please contact the help desk for clarification.'
       : 'The department did not provide a remark. Please contact the help desk for clarification.');
     const reviewerLine = document.getElementById('trackerRemarkAuthor');
     if (reviewerLine) {
       reviewerLine.hidden = !sentBack;
       reviewerLine.textContent = sentBack ? `Reviewed by: ${reviewerName} (${reviewerId})` : '';
     }


    let schoolUpdatePanel = document.getElementById('schoolRegistrationUpdatePanel');
    if (!schoolUpdatePanel) {
      schoolUpdatePanel = document.createElement('section');
      schoolUpdatePanel.id = 'schoolRegistrationUpdatePanel';
      schoolUpdatePanel.className = 'tracker-rejection-note';
      applicationTrackerResult.appendChild(schoolUpdatePanel);
    }
    schoolUpdatePanel.replaceChildren();
    schoolUpdatePanel.hidden = !sentBack || rejected;
    if (sentBack && !rejected) {
      const updateHeading = document.createElement('strong');
      updateHeading.textContent = activationSentBack && !registrationSentBack
        ? 'Update account details and resubmit'
        : 'Update school details and resubmit';
      const updateHelp = document.createElement('p');
      updateHelp.textContent = activationSentBack && !registrationSentBack
        ? 'Correct the requested account details below, then resubmit the activation request for department review.'
        : 'Correct the requested information below, then resubmit the registration for department review.';
      const updateForm = document.createElement('form');
      updateForm.className = 'registration-fields';
      const updateFields = [
                 ['schoolName', 'School name', 'text', 140], ['udiseCode', 'UDISE code', 'text', 11],
        ['district', 'District', 'text', 80], ['contactName', 'School Head name', 'text', 100],
        ['phone', 'School Head mobile number', 'tel', 20], ['email', 'School Head email address', 'email', 120],
        ['address', 'School address', 'textarea', 240], ['inchargeName', 'Incharge name', 'text', 100],
        ['inchargeMobile', 'Incharge mobile number', 'tel', 20], ['inchargeEmail', 'Incharge email address', 'email', 120],
        ['inchargeEmployeeId', 'Incharge employee ID', 'text', 40]
      ];
      const fieldAliases = {
        schoolName: ['schoolName', 'school', 'institutionName'], udiseCode: ['udiseCode', 'schoolCode', 'schoolId'],
        district: ['district', 'districtName'], contactName: ['contactName', 'headName', 'schoolHeadName'],
                 phone: ['phone', 'mobile', 'mobileNumber', 'phoneNumber', 'headMobile', 'headMobileNumber', 'schoolHeadMobile', 'schoolHeadMobileNumber', 'contactMobile', 'contactPhone'],
         email: ['email', 'emailAddress', 'schoolHeadEmail', 'contactEmail'],
        address: ['address', 'schoolAddress'], inchargeName: ['inchargeName', 'midDayMealInchargeName'],
                 inchargeMobile: ['inchargeMobile', 'inchargePhone', 'midDayMealInchargeMobile'], inchargeEmail: ['inchargeEmail'],
        inchargeEmployeeId: ['inchargeEmployeeId', 'employeeId']
      };
      const normalizedFieldKey = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      updateFields.forEach(([name, labelText, type, maxLength]) => {
        const label = document.createElement('label');
        label.className = 'form-field';
        label.textContent = labelText;
        const input = type === 'textarea' ? document.createElement('textarea') : document.createElement('input');
        input.name = name;
        if (type !== 'textarea') input.type = type;
        input.maxLength = maxLength;
                 if (name === 'udiseCode') {
           input.inputMode = 'numeric';
           input.pattern = '[0-9]{10,11}';
           input.maxLength = 11;
           input.placeholder = 'Enter 10- or 11-digit UDISE code';
           input.title = 'Enter 10 or 11 digits';
         }
        const aliases = new Set((fieldAliases[name] || [name]).map(normalizedFieldKey));
        const found = Object.entries(registration).find(([key, value]) =>
          aliases.has(normalizedFieldKey(key)) && value != null && typeof value !== 'object' && String(value).trim() !== ''
        );
        input.value = found ? String(found[1]) : '';
        input.dataset.originalValue = input.value.trim();
                 
        const updateCorrectionHighlight = () => {
          label.classList.toggle('is-corrected', input.value.trim() !== input.dataset.originalValue);
        };
        input.addEventListener('input', updateCorrectionHighlight);
        input.addEventListener('change', updateCorrectionHighlight);
                 if (['schoolName', 'udiseCode', 'district', 'contactName', 'phone', 'email', 'address', 'inchargeName', 'inchargeMobile', 'inchargeEmail'].includes(name)) input.required = true;
                                   if (name === 'udiseCode') { input.inputMode = 'numeric'; input.pattern = '[0-9]{10,11}'; input.maxLength = 11; input.title = 'Enter 10 or 11 digits'; }
        if (name === 'phone' || name === 'inchargeMobile') { input.inputMode = 'tel'; input.pattern = '[0-9+() -]{7,20}'; }
        label.appendChild(input);
        updateForm.appendChild(label);
      });
      const documentField = document.createElement('label');
      documentField.className = 'form-field tracker-document-field';
      documentField.textContent = 'Replace or upload supporting document (optional)';
      const documentInput = document.createElement('input');
      documentInput.type = 'file';
      documentInput.name = 'replacementDocument';
      documentInput.accept = '.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg';
      documentInput.setAttribute('aria-describedby', 'trackerDocumentHelp');
      const documentHelp = document.createElement('small');
      documentHelp.id = 'trackerDocumentHelp';
             documentHelp.textContent = 'Choose a PDF, PNG, or JPG up to 2 MB. Leave empty to keep the current document.';
      const existingDocument = Object.entries(registration).find(([key, value]) =>
        /^(documentfilename|supportingdocumentfilename|uploadeddocumentfilename|uploadedfilename|latestdocumentname|replacementfilename)$/i.test(key.replace(/[^a-z0-9]/gi, '')) && value
      )?.[1];
      const existingDocumentNote = document.createElement('small');
      existingDocumentNote.className = 'tracker-current-document';
      existingDocumentNote.textContent = existingDocument ? `Current document: ${existingDocument}` : 'No previously uploaded document is listed.';
      const selectedDocumentNote = document.createElement('small');
      selectedDocumentNote.className = 'tracker-selected-document';
      selectedDocumentNote.setAttribute('role', 'status');
      selectedDocumentNote.setAttribute('aria-live', 'polite');
      documentInput.addEventListener('change', () => {
        const file = documentInput.files?.[0];
        if (!file) {
          selectedDocumentNote.textContent = '';
          return;
        }
        if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) {
          documentInput.value = '';
          selectedDocumentNote.textContent = 'Unsupported file. Choose a PDF, PNG, or JPG.';
          return;
        }
        if (file.size > 2 * 1024 * 1024) {
          documentInput.value = '';
          selectedDocumentNote.textContent = 'This file is larger than 2 MB. Choose a smaller document.';
          return;
        }
        selectedDocumentNote.textContent = `Ready to replace the current document with: ${file.name}`;
      });
      documentField.append(documentInput, documentHelp, existingDocumentNote, selectedDocumentNote);
      updateForm.appendChild(documentField);
      const saveUpdate = document.createElement('button');
      saveUpdate.type = 'submit';
      saveUpdate.className = 'button button-primary';
      saveUpdate.textContent = 'Save changes and resubmit';
      const updateStatus = document.createElement('p');
      updateStatus.className = 'form-status';
      updateStatus.setAttribute('role', 'status');
      updateForm.append(saveUpdate, updateStatus);
      updateForm.addEventListener('submit', async submitEvent => {
        submitEvent.preventDefault();
        if (!updateForm.reportValidity()) return;
        const updateData = new FormData(updateForm);
        const replacementDocument = updateData.get('replacementDocument');
        updateData.delete('replacementDocument');
        const updates = Object.fromEntries(updateData.entries());
        const correctionChanges = Object.fromEntries(
          [...updateForm.querySelectorAll('input:not([type="file"]), textarea')]
            .filter(input => input.value.trim() !== input.dataset.originalValue)
            .map(input => [input.name, {
              original: input.dataset.originalValue,
              corrected: input.value.trim()
            }])
        );
        saveUpdate.disabled = true;
        updateStatus.textContent = replacementDocument?.size ? 'Preparing your corrections and document…' : 'Saving your corrections…';
        try {
                     if (replacementDocument?.size) {
                                          updates.documentName = replacementDocument.name;
               updates.documentFileName = replacementDocument.name;
               updates.supportingDocumentFileName = replacementDocument.name;
               updates.uploadedDocumentFileName = replacementDocument.name;
               updates.uploadedFileName = replacementDocument.name;
               updates.documentMimeType = replacementDocument.type;
               updates.replacementDocumentMimeType = replacementDocument.type;
               updates.documentBase64 = await readRegistrationDocument(replacementDocument);
               updates.supportingDocumentBase64 = updates.documentBase64;
               updates.uploadedDocumentBase64 = updates.documentBase64;
               updates.replacementDocumentBase64 = updates.documentBase64;
           }
           const application = sentBackApplications[0];
          const isActivationResubmission = activationSentBack && !registrationSentBack;
          const applicationNo = application?.applicationNo || application?.applicationId || application?.requestId || '';
                     const registrationReference = registration.referenceNo || registration.requestId || referenceNo;
           const registrationUdise = registration.udiseCode || registration.schoolCode || registration.schoolId || '';
           const registrationSchoolName = updates.schoolName || registration.schoolName || registration.school || '';
           const replacementFile = replacementDocument?.size ? {
             referenceNo: registrationReference,
             ReferenceNo: registrationReference,
             udiseCode: registrationUdise,
             UDISECode: registrationUdise,
             schoolName: registrationSchoolName,
             SchoolName: registrationSchoolName,
             fileName: replacementDocument.name,
             FileName: replacementDocument.name,
             mimeType: replacementDocument.type,
             MimeType: replacementDocument.type,
             fileBase64: updates.documentBase64,
             documentBase64: updates.documentBase64
           } : null;
                       // Send common sheet/API aliases as well as the form's field names so the
            // backend can update whichever registration columns it uses.
            const sheetUpdates = { ...updates };
            const addAliases = (source, aliases) => {
              if (Object.prototype.hasOwnProperty.call(sheetUpdates, source)) {
                aliases.forEach(alias => { sheetUpdates[alias] = sheetUpdates[source]; });
              }
            };
            addAliases('schoolName', ['school', 'institutionName']);
            addAliases('udiseCode', ['schoolCode', 'schoolId', 'UDISECode']);
            addAliases('contactName', ['headName', 'schoolHeadName']);
            addAliases('phone', ['mobile', 'mobileNumber', 'phoneNumber', 'schoolHeadMobile']);
                         addAliases('email', ['emailAddress', 'schoolHeadEmail', 'newEmail', 'correctedEmail', 'updatedEmail']);
            addAliases('address', ['schoolAddress']);
            addAliases('inchargeName', ['midDayMealInchargeName']);
            addAliases('inchargeMobile', ['inchargePhone', 'midDayMealInchargeMobile']);
            addAliases('inchargeEmail', ['midDayMealInchargeEmail']);
            addAliases('inchargeEmployeeId', ['employeeId']);
            const changedFields = Object.keys(correctionChanges);
            // Persist the audit values alongside the corrected registration so the
            // department review can show both the latest values and their highlights.
            sheetUpdates.correctionChanges = correctionChanges;
            sheetUpdates.correctionChangesJson = JSON.stringify(correctionChanges);
            sheetUpdates.changedFields = changedFields;
            sheetUpdates.correctionFields = changedFields;
            const applicationRole = String(application?.role || application?.userRole || application?.accountRole || '').trim();
            const isInchargeResubmission = isActivationResubmission && /incharge/i.test(applicationRole);
            const originalRegisteredEmail = isInchargeResubmission
              ? String(application?.email || application?.inchargeEmail || registration.inchargeEmail || registration.inchargeEmailAddress || registration.email || registration.emailAddress || '').trim()
              : String(application?.email || registration.email || registration.emailAddress || '').trim();
            const correctedEmail = String(
              isInchargeResubmission
                ? updates.inchargeEmail || originalRegisteredEmail
                : updates.email || originalRegisteredEmail
            ).trim();
            const payload = {
              action: isActivationResubmission ? 'resubmitActivation' : 'resubmitRegistration',
              ...sheetUpdates,
              referenceNo: registrationReference,
              ReferenceNo: registrationReference,
              requestId: registration.requestId || registration.referenceNo || referenceNo,
              udiseCode: registrationUdise,
              UDISECode: registrationUdise,
              schoolName: registrationSchoolName,
              SchoolName: registrationSchoolName,
              // Match the activation request against its existing applicant email,
              // while sending the corrected address separately for the update.
              email: originalRegisteredEmail || correctedEmail,
              registeredEmail: originalRegisteredEmail,
              originalEmail: originalRegisteredEmail,
              applicantEmail: originalRegisteredEmail || correctedEmail,
              registeredApplicantEmail: originalRegisteredEmail,
              newEmail: correctedEmail,
              correctedEmail,
              updatedEmail: correctedEmail,
              ...(isInchargeResubmission ? {
                inchargeEmail: correctedEmail,
                inchargeEmailAddress: correctedEmail,
                newInchargeEmail: correctedEmail,
                correctedInchargeEmail: correctedEmail,
                registeredInchargeEmail: originalRegisteredEmail
              } : {}),
              applicationNo,
              applicationId: applicationNo,
              role: application?.role || application?.userRole || '',
              registration: sheetUpdates, registrationData: sheetUpdates, updates: sheetUpdates, data: sheetUpdates,
              correctionChanges,
              correctionChangesJson: JSON.stringify(correctionChanges),
              changedFields,
             ...(replacementFile ? {
               ...replacementFile,
               documentName: replacementDocument.name,
               documentFileName: replacementDocument.name,
               documentMimeType: replacementDocument.type,
               document: replacementFile,
               supportingDocument: replacementFile
             } : {})
           };
          await googleSheetsRequest(payload);
          updateStatus.textContent = 'Your corrected details were resubmitted for department review.';
          await applicationTrackerForm.requestSubmit();
        } catch (error) {
          updateStatus.textContent = error.message || 'Could not save the corrected details. Please try again or contact the help desk.';
          saveUpdate.disabled = false;
        }
      });
      schoolUpdatePanel.append(updateHeading, updateHelp, updateForm);
    }
    applicationTrackerResult.hidden = false;
    applicationTrackerStatus.textContent = '';
  } catch (error) {
    const errorMessage = error?.message || 'Could not find that reference number. Check it and try again.';
    applicationTrackerStatus.textContent = errorMessage;
    if (/not found|no matching|no data|no record|could not find|does not exist|doesn’t exist|doesn't exist|invalid reference/i.test(errorMessage)) {
      showNoDataPopup('No application matches that reference number. Check the number and try again.');
    }
  }
});

// Catch no-data messages written by any tracker handler and show the same popup.
if (applicationTrackerStatus && window.MutationObserver) {
  new MutationObserver(() => {
    const message = applicationTrackerStatus.textContent.trim();
    if (!/not found|no registration|no matching|no data|no record|invalid reference/i.test(message)) return;
    applicationTrackerResult.hidden = true;
    applicationTrackerStatus.textContent = '';
    showNoDataPopup('No application matches that reference number. Check the number and try again.');
  }).observe(applicationTrackerStatus, { childList: true, characterData: true, subtree: true });
}

const departmentRejectDialog = document.getElementById('departmentRejectDialog');
const departmentRejectForm = document.getElementById('departmentRejectForm');
const departmentRejectRemark = document.getElementById('departmentRejectRemark');
const departmentRejectReasonSelect = document.getElementById('departmentRejectReasonSelect');
let departmentRejectTarget = null;
let departmentRejectReplay = false;
let departmentRejectReasonForPrompt = '';

document.getElementById('cancelDepartmentReject')?.addEventListener('click', () => {
  departmentRejectDialog?.close();
  departmentRejectTarget = null;
});
departmentRejectDialog?.addEventListener('click', event => {
  if (event.target === departmentRejectDialog) {
    departmentRejectDialog.close();
    departmentRejectTarget = null;
  }
});
departmentRejectForm?.addEventListener('submit', event => {
  event.preventDefault();
  if (!departmentRejectForm.reportValidity() || !departmentRejectTarget) return;
  const selectedReason = departmentRejectReasonSelect?.value.trim() || '';
  const additionalRemark = departmentRejectRemark.value.trim();
  departmentRejectReasonForPrompt = [selectedReason, additionalRemark].filter(Boolean).join(': ');
  const target = departmentRejectTarget;
  departmentRejectTarget = null;
  departmentRejectReplay = true;
  departmentRejectDialog.close();
  target.click();
});

// Replace the browser's plain-text rejection prompt with a styled remark dialog.
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  const pendingList = document.getElementById('pendingApplicationsList');
  if (!button || !pendingList?.contains(button) || !/reject|send back/i.test(button.textContent || '')) return;
  if (departmentRejectReplay) {
    departmentRejectReplay = false;
    const originalPrompt = window.prompt;
    let suppliedRemark = false;
    window.prompt = function (message, defaultValue) {
      if (!suppliedRemark) {
        suppliedRemark = true;
        window.prompt = originalPrompt;
        return departmentRejectReasonForPrompt;
      }
      return originalPrompt.call(window, message, defaultValue);
    };
    window.setTimeout(() => {
      if (window.prompt !== originalPrompt) window.prompt = originalPrompt;
      departmentRejectReasonForPrompt = '';
    }, 0);
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  departmentRejectTarget = button;
  const isSendBack = /send back/i.test(button.textContent || '');
  document.getElementById('departmentRejectTitle').textContent = isSendBack ? 'Send application back to school' : 'Add rejection remark';
  document.getElementById('departmentRejectDescription').textContent = isSendBack
    ? 'Explain what the school needs to correct. The school will see this remark when it tracks the application.'
    : 'Write a clear reason. The applicant will see this remark when they track the application.';
  document.getElementById('departmentRejectSubmit').textContent = isSendBack ? 'Send back to school' : 'Reject application';
  departmentRejectForm?.reset();
  if (departmentRejectRemark) departmentRejectRemark.required = false;
  if (departmentRejectDialog && !departmentRejectDialog.open) departmentRejectDialog.showModal();
  departmentRejectReasonSelect?.focus();
}, true);

async function isUserIdAvailable(userId) {
  const result = await googleSheetsRequest({ action: 'checkUserId', userId });
  return result.available === true;
}

document.getElementById('checkUserIdAvailability')?.addEventListener('click', async () => {
  const input = document.getElementById('activationUserId');
  const status = document.getElementById('userIdAvailabilityStatus');
  const userId = input.value.trim();
  activationUserIdAvailable = false;
  if (!input.reportValidity()) {
    status.textContent = 'Enter a valid User ID before checking availability.';
    return;
  }
  status.textContent = 'Checking User ID in school portal…';
  try {
    activationUserIdAvailable = await isUserIdAvailable(userId);
    status.textContent = activationUserIdAvailable
      ? `“${userId}” is available. Submit this ID for approval.`
      : `“${userId}” is already used or reserved. Please choose another User ID.`;
  } catch (error) {
    status.textContent = error.message || 'Could not check User ID availability.';
  }
});
document.getElementById('activationUserId')?.addEventListener('input', () => {
  activationUserIdAvailable = false;
  document.getElementById('userIdAvailabilityStatus').textContent = 'Check availability again after changing the User ID.';
});

activationRequestForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!fetchedActivationRegistration || !activationRequestForm.reportValidity()) return;
  const status = document.getElementById('activationRequestStatus');
  const role = activationUserRole.value;
  const userId = role === 'head' ? activationUserIdInput.value.trim() : '';
  if (role === 'head') {
    if (!activationUserIdAvailable) {
      status.textContent = 'Check User ID availability in school portal before submitting.';
      return;
    }
    try {
      if (!await isUserIdAvailable(userId)) {
        activationUserIdAvailable = false;
        status.textContent = 'That User ID is already used or reserved. Choose another ID.';
        return;
      }
    } catch (error) {
      status.textContent = error.message || 'Could not verify User ID availability.';
      return;
    }
  }
  const submitButton = activationRequestForm.querySelector('[type="submit"]');
  if (submitButton) submitButton.disabled = true;
  try {
         const registrationReference = fetchedActivationRegistration.referenceNo || fetchedActivationRegistration.requestId;
     const result = await googleSheetsRequest({
       action: 'submitActivation',
       referenceNo: registrationReference,
       role,
       userId
     });
     if (role === 'incharge') lastInchargeActivationReference = String(registrationReference || '');
     const resendButton = document.getElementById('resendInchargeActivation');
     if (resendButton) resendButton.hidden = role !== 'incharge';
     const submittedUserId = result.userId || userId;
    const applicationId = result.applicationNo || result.applicationId;
    activationDialog.close();
    document.getElementById('activationRequestedUserId').textContent = submittedUserId;
    document.getElementById('activationApplicationNumber').textContent = applicationId;
    document.getElementById('activationUserIdLabel').textContent = role === 'incharge'
      ? 'GENERATED INCHARGE USER ID (PENDING APPROVAL)'
      : 'REQUESTED SCHOOL HEAD USER ID (PENDING APPROVAL)';
    document.getElementById('activationOutcomeMessage').textContent = role === 'incharge'
      ? 'The Incharge application is saved in school portal. Department approval is required before the generated ID can sign in.'
      : 'The School Head application is saved in school portal. Department approval is required before the requested ID can sign in.';
    document.getElementById('activationSuccessDialog')?.showModal();
  } catch (error) {
    status.textContent = error.message || 'Could not save the activation request in school portal.';
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

const departmentDialog = document.getElementById('departmentLoginDialog');
const departmentLoginPanel = document.getElementById('departmentLoginPanel');
const departmentDashboardPanel = document.getElementById('departmentDashboardPanel');
document.getElementById('openDepartmentLogin')?.addEventListener('click', () => {
  document.getElementById('departmentLoginForm')?.reset();
  resetDepartmentOtpStep();
  document.getElementById('departmentLoginStatus').textContent = '';
  departmentDashboardPanel.hidden = true;
  departmentLoginPanel.hidden = false;
  departmentDialog?.showModal();
});

 let departmentSessionToken = '';
 let departmentSessionId = '';
 let departmentSessionName = '';
 try {
   departmentSessionToken = sessionStorage.getItem('schoolMealDepartmentToken') || '';
   departmentSessionId = sessionStorage.getItem('schoolMealDepartmentId') || '';
   departmentSessionName = sessionStorage.getItem('schoolMealDepartmentName') || '';
 } catch (error) {
   departmentSessionToken = '';
   departmentSessionId = '';
   departmentSessionName = '';
 }
 const departmentHeaderId = document.getElementById('departmentHeaderId');
 const departmentHeaderName = document.getElementById('departmentHeaderName');
 function getDepartmentDisplayName(user = {}, id = departmentSessionId) {
   const name = user.displayName || user.fullName || user.name || user.contactName || user.userName || user.username;
   if (name && String(name).trim()) return String(name).trim();
   if (String(id).trim().toUpperCase() === 'SKOW84278') return 'Manpreet Singh';
   return departmentSessionName || 'Department Administrator';
 }
       function updateDepartmentHeaderId(value = departmentSessionId) {
     const id = String(value || '').trim();
     const name = departmentSessionName || getDepartmentDisplayName({}, id);
     if (departmentHeaderId) departmentHeaderId.textContent = id && id !== '—' ? `${name} (${id})` : '—';
     if (departmentHeaderName) departmentHeaderName.textContent = name;
   }

const DEPARTMENT_MODULES = [
  { key: 'studentDetails', settingKey: 'MODULE_Students', label: 'Student Details', description: 'Class-wise enrollment records.' },
  { key: 'dailyMealEntry', settingKey: 'MODULE_DailyMeal', label: 'Daily Meal Entry', description: 'Daily attendance and meal-service submissions.' },
  { key: 'attendanceReports', settingKey: 'MODULE_Attendance', label: 'Attendance Reports', description: 'View and export submitted attendance.' },
  { key: 'stockRegister', settingKey: 'MODULE_Stock', label: 'Food Stock Register', description: 'Opening stock and stock in/out.' },
  { key: 'fundRegister', settingKey: 'MODULE_Funds', label: 'Fund Register', description: 'Fund receipts, expenses and balances.' },
  { key: 'bananaFund', settingKey: 'MODULE_BananaFund', label: 'Banana Fund', description: 'Banana fund receipts and expenses.' },
  { key: 'monthlyDetails', settingKey: 'MODULE_MonthlyDetails', label: 'Monthly School Details', description: 'School-head monthly report details.' },
  { key: 'mealMenu', settingKey: 'MODULE_MealMenu', label: 'Meal Menu', description: 'Weekly menu and menu editing.' }
];

async function requestDepartmentModuleControl(actions, payload) {
  let lastError;
  for (const action of actions) {
    try {
      return await googleSheetsRequest({ ...payload, action });
    } catch (error) {
      lastError = error;
      if (!/unknown action|unsupported action|invalid action/i.test(error.message || '')) throw error;
    }
  }
  throw lastError || new Error('The school portal module-control API is unavailable.');
}

function renderDepartmentModuleControls() {
  const list = document.getElementById('departmentModuleControlList');
  if (!list) return;
  list.replaceChildren();
  const moduleControls = window.schoolMealModuleControls;
  DEPARTMENT_MODULES.forEach(module => {
    const enabled = !moduleControls.isDisabled(module.key);
    const row = document.createElement('article');
    row.className = 'department-module-control-row';
    const copy = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = module.label;
    const description = document.createElement('small');
    description.textContent = module.description;
    copy.append(title, description);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'button button-secondary department-module-toggle';
    toggle.dataset.moduleControl = module.key;
    toggle.textContent = enabled ? 'Disable' : 'Enable';
    toggle.setAttribute('aria-pressed', String(enabled));
    row.append(copy, toggle);
    list.appendChild(row);
  });
}

async function loadDepartmentModuleControls() {
  const status = document.getElementById('departmentModuleControlStatus');
  if (!departmentSessionToken) return;
  if (status) status.textContent = 'Loading module status from school portal…';
  try {
    const result = await requestDepartmentModuleControl(
      ['departmentGetModuleControls', 'getModuleControls', 'getSiteSettings'],
      { token: departmentSessionToken }
    );
    const controls = result.moduleControls || result.controls || result.modules || result.settings || result.siteSettings || {};
    if (!window.schoolMealModuleControls) throw new Error('School module controls are unavailable. Reload the page after the main script has loaded.');
    window.schoolMealModuleControls.setControls(controls);
    renderDepartmentModuleControls();
    if (status) status.textContent = 'Module status loaded from school portal.';
  } catch (error) {
    renderDepartmentModuleControls();
    if (status) status.textContent = `Could not load module status from school portal: ${error.message || 'The Department module-control API is unavailable.'}`;
  }
}

document.getElementById('departmentModuleControlList')?.addEventListener('click', async event => {
  const button = event.target.closest('[data-module-control]');
  if (!button || button.disabled) return;
  const status = document.getElementById('departmentModuleControlStatus');
  if (!departmentSessionToken) {
    if (status) status.textContent = 'Sign in to the Department dashboard before changing module access.';
    return;
  }
  const moduleKey = button.dataset.moduleControl;
  const module = DEPARTMENT_MODULES.find(item => item.key === moduleKey);
  if (!module) return;
  const moduleControls = window.schoolMealModuleControls;
  if (!moduleControls) {
    if (status) status.textContent = 'School module controls are unavailable. Reload the page and try again.';
    return;
  }
  const enabled = moduleControls.isDisabled(moduleKey);
  const wasDisabled = !enabled;
  button.disabled = true;
  moduleControls.setControl(moduleKey, enabled);
  button.setAttribute('aria-pressed', String(enabled));
  button.textContent = enabled ? 'Disable' : 'Enable';
  if (status) status.textContent = `Saving ${moduleKey} status to school portal…`;
  try {
    await googleSheetsRequest({
      action: 'setModuleControl',
      token: departmentSessionToken,
      module: module.settingKey.replace(/^MODULE_/, ''),
      enabled
    });
    if (status) status.textContent = `${moduleKey} is ${enabled ? 'enabled' : 'disabled'} for all schools.`;
  } catch (error) {
    moduleControls.setControl(moduleKey, wasDisabled);
    button.setAttribute('aria-pressed', String(wasDisabled));
    button.textContent = wasDisabled ? 'Disable' : 'Enable';
    if (status) status.textContent = `Could not save module status: ${error.message || 'school portal did not confirm the update.'}`;
  } finally {
    button.disabled = false;
  }
});

renderDepartmentModuleControls();

const departmentLoginForm = document.getElementById('departmentLoginForm');
const departmentUserIdInput = document.getElementById('departmentUserId');
const departmentPasswordInput = document.getElementById('departmentPassword');
const departmentPasswordField = document.getElementById('departmentPasswordField');
const departmentOtpInput = document.getElementById('departmentOtp');
const departmentOtpField = document.getElementById('departmentOtpField');
const departmentLoginSubmit = document.getElementById('departmentLoginSubmit');
const cancelDepartmentOtp = document.getElementById('cancelDepartmentOtp');
const resendDepartmentOtpButton = document.getElementById('resendDepartmentOtp');
const departmentOtpNoticeDialog = document.getElementById('otpNoticeDialog');
function showDepartmentOtpSent(emailMasked, isResend = false) {
  if (!departmentOtpNoticeDialog) return;
  departmentOtpNoticeDialog.classList.remove('is-error');
  document.getElementById('otpNoticeIcon').textContent = '✉';
  document.getElementById('otpNoticeEyebrow').textContent = 'DEPARTMENT EMAIL VERIFICATION';
  document.getElementById('otpNoticeTitle').textContent = isResend ? 'New OTP sent successfully' : 'OTP sent successfully';
  document.getElementById('otpNoticeMessage').textContent = `${isResend ? 'A new ' : 'A '}6-digit verification code was sent to ${emailMasked || 'your registered email'}. Enter it to continue to the Department dashboard.`;
  if (!departmentOtpNoticeDialog.open) departmentOtpNoticeDialog.showModal();
}
let departmentOtpStep = false;
let departmentOtpCountdownTimer;
let departmentOtpResendAt = 0;

function startDepartmentOtpResendCooldown() {
  window.clearInterval(departmentOtpCountdownTimer);
  departmentOtpResendAt = Date.now() + 120_000;
  if (!resendDepartmentOtpButton) return;
  resendDepartmentOtpButton.hidden = false;
  resendDepartmentOtpButton.disabled = true;
  const updateCountdown = () => {
    const remaining = Math.max(0, departmentOtpResendAt - Date.now());
    if (remaining <= 0) {
      window.clearInterval(departmentOtpCountdownTimer);
      resendDepartmentOtpButton.disabled = false;
      resendDepartmentOtpButton.textContent = 'Resend verification code';
      return;
    }
    const seconds = Math.ceil(remaining / 1000);
    resendDepartmentOtpButton.textContent = `Resend code in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  };
  updateCountdown();
  departmentOtpCountdownTimer = window.setInterval(updateCountdown, 1000);
}

function resetDepartmentOtpStep() {
  departmentOtpStep = false;
  if (departmentUserIdInput) departmentUserIdInput.disabled = false;
  if (departmentPasswordInput) departmentPasswordInput.disabled = false;
  if (departmentPasswordField) departmentPasswordField.hidden = false;
  if (departmentOtpInput) {
    departmentOtpInput.value = '';
    departmentOtpInput.required = false;
    departmentOtpInput.disabled = true;
  }
  if (departmentOtpField) departmentOtpField.hidden = true;
  if (cancelDepartmentOtp) cancelDepartmentOtp.hidden = true;
  window.clearInterval(departmentOtpCountdownTimer);
  departmentOtpResendAt = 0;
  if (resendDepartmentOtpButton) {
    resendDepartmentOtpButton.hidden = true;
    resendDepartmentOtpButton.disabled = true;
    resendDepartmentOtpButton.textContent = 'Resend code in 2:00';
  }
  if (departmentLoginSubmit) departmentLoginSubmit.textContent = 'Sign in to department dashboard';
}

function editDepartmentRecord(title, fields) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'reason-dialog account-dialog department-edit-dialog';
    const form = document.createElement('form');
    form.method = 'dialog';
    const eyebrow = document.createElement('p');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = 'SCHOOL DATA SERVICE PROFILE';
    const heading = document.createElement('h2');
    heading.textContent = title;
    form.append(eyebrow, heading);
    const inputs = {};
    fields.forEach(field => {
      const label = document.createElement('label');
      label.className = 'form-field';
      label.textContent = field.label;
      const input = field.multiline ? document.createElement('textarea') : document.createElement('input');
      input.name = field.name;
      input.value = field.value || '';
      input.maxLength = field.maxLength || 160;
      if (field.type) input.type = field.type;
      if (field.required) input.required = true;
      if (field.multiline) input.rows = 3;
      inputs[field.name] = input;
      label.appendChild(input);
      form.appendChild(label);
    });
    const actions = document.createElement('div');
    actions.className = 'dialog-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'button button-secondary';
    cancel.textContent = 'Cancel';
    const save = document.createElement('button');
    save.type = 'submit';
    save.className = 'button button-primary';
    save.textContent = 'Save to school portal';
    actions.append(cancel, save);
    form.appendChild(actions);
    const status = document.createElement('p');
    status.className = 'form-status';
    status.setAttribute('role', 'status');
    form.appendChild(status);
    dialog.appendChild(form);
    document.body.appendChild(dialog);
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      resolve(value);
    };
    cancel.addEventListener('click', () => finish(null));
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(null); });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const values = Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.value.trim()]));
      save.disabled = true;
      try {
        await fields.onSave(values);
        finish(values);
      } catch (error) {
        status.textContent = error.message || 'Could not save changes in school portal.';
        save.disabled = false;
      }
    });
    dialog.showModal();
  });
}

function normalizedDepartmentKey(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function applicationStatus(application) {
  const record = flattenRegistrationRecord(application);
  const statusKeys = new Set([
    'status', 'applicationstatus', 'approvalstatus', 'activationstatus',
    'accountstatus', 'userstatus', 'reviewstatus', 'approvalstate', 'state'
  ]);
  const status = Object.entries(record).find(([key, value]) =>
    statusKeys.has(normalizedDepartmentKey(key)) && value != null && String(value).trim()
  )?.[1];
  const approvedFlag = record.isApproved ?? record.approved;
  return String(status || (approvedFlag === true || String(approvedFlag).toLowerCase() === 'true' ? 'approved' : ''))
    .trim()
    .toLowerCase();
}

function isDepartmentApproved(application) {
  const state = applicationStatus(application);
  return /approv|active|enabled/.test(state) && !/not approv|unapprov|disapprov/.test(state);
}

function isDepartmentResubmission(application) {
  if (isDepartmentApproved(application)) return false;
  if (/resubmit/i.test(applicationStatus(application))) return true;
  return ['resubmitted', 'resubmittedAt', 'resubmittedDate', 'resubmissionAt', 'resubmissionDate',
    'lastResubmittedAt', 'resubmissionCount', 'resubmissionStatus']
    .some(key => {
      const value = departmentRecordValue(application, [key]).value;
      if (value === true || (typeof value === 'number' && value > 0)) return true;
      return typeof value === 'string' && value.trim() !== '' && !['false', 'no', '0'].includes(value.trim().toLowerCase());
    });
}

 function renderDepartmentSummary(summary, applications, otherStats = []) {
        const counts = { pending: 0, approved: 0, rejected: 0, sentBack: 0, resubmitted: 0 };
    applications.forEach(application => {
      const state = applicationStatus(application);
      if (isDepartmentResubmission(application)) counts.resubmitted += 1;
      else if (/pending|awaiting|under review/.test(state)) counts.pending += 1;
      if (isDepartmentApproved(application)) counts.approved += 1;
     if (/reject/.test(state)) counts.rejected += 1;
     if (/send.?back|return|correction|changes.?requested/.test(state)) counts.sentBack += 1;
   });

   summary.replaceChildren();
   [
     ...otherStats,
     ['Pending applications', counts.pending, 'pending', '…'],
     ['Approved applications', counts.approved, 'approved', '✓'],
     ['Rejected applications', counts.rejected, 'rejected', '×'],
     ['Sent back to school', counts.sentBack, 'sent-back', '↩'],
     ['Resubmitted applications', counts.resubmitted, 'resubmitted', '↻']
   ].forEach(([label, value, tone, icon]) => {

    const card = document.createElement('article');
    card.className = `department-stat-card department-stat-${tone || 'overview'}`;
    const cardDestination = {
      'Pending applications': ['departmentPendingView', 'pending'],
      'Approved applications': ['departmentHistoryView', 'approved'],
      'Rejected applications': ['departmentHistoryView', 'rejected'],
      'Sent back to school': ['departmentHistoryView', 'sent-back'],
      'Resubmitted applications': ['departmentHistoryView', 'resubmitted'],
      'Total activation applications': ['departmentHistoryView', 'all'],
      'School registrations': ['departmentSchoolsView', 'all'],
      'Active users': ['departmentActiveView', 'all']
    }[label] || ['departmentHistoryView', 'all'];
    card.dataset.departmentView = cardDestination[0];
    card.dataset.applicationFilter = cardDestination[1];
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.setAttribute('aria-label', `${label}: ${value}. Open related records`);
    const mark = document.createElement('span');
    mark.className = 'department-stat-icon';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = icon || '•';
    const number = document.createElement('strong');
    const caption = document.createElement('span');
    number.textContent = String(value);
    caption.textContent = label;
    card.append(mark, number, caption);
    summary.appendChild(card);
  });
}

function departmentRecordValue(record, aliases) {
  const accepted = new Set(aliases.map(normalizedDepartmentKey));
  const entry = Object.entries(record || {}).find(([key]) => accepted.has(normalizedDepartmentKey(key)));
  return entry ? { found: true, value: entry[1] } : { found: false, value: undefined };
}

const DEPARTMENT_USER_STATUS_KEYS = new Set(['status', 'accountstatus', 'userstatus', 'state']);

function departmentUserStatuses(user) {
  return Object.entries(user || {})
    .filter(([key]) => DEPARTMENT_USER_STATUS_KEYS.has(normalizedDepartmentKey(key)))
    .map(([, value]) => String(value || '').trim().toLowerCase())
    .filter(Boolean);
}

function departmentUserIsActive(user) {
  const statuses = departmentUserStatuses(user);
  if (statuses.some(state => ['active', 'approved', 'enabled'].includes(state))) return true;
  return user?.isActive === true || String(user?.isActive).toLowerCase() === 'true';
}

function departmentUserIsInactive(user) {
  const statuses = departmentUserStatuses(user);
  if (statuses.some(state => ['active', 'approved', 'enabled'].includes(state))) return false;
  if (statuses.some(state => ['inactive', 'deactivated', 'disabled', 'suspended'].includes(state))) return true;
  return user?.isActive === false || String(user?.isActive).toLowerCase() === 'false';
}

async function verifyDepartmentSheetUpdate(action, collection, findRecord, updates, aliases) {
  const result = await googleSheetsRequest({ action, token: departmentSessionToken });
  const record = (result[collection] || []).find(findRecord);
  if (!record) throw new Error('The save request was sent, but the updated record could not be found in school portal. Check the backend update action.');
  let verifiedFields = 0;
  for (const [field, expected] of Object.entries(updates)) {
    const saved = departmentRecordValue(record, aliases[field] || [field]);
    if (!saved.found) continue;
    verifiedFields += 1;
    if (String(saved.value ?? '').trim() !== String(expected ?? '').trim()) {
      throw new Error(`school portal still has the previous ${field}. The backend did not confirm this change was saved.`);
    }
  }
  if (!verifiedFields) throw new Error('school portal returned the record, but did not return any updated fields to verify. Check the backend update action.');
}

function formatDepartmentApplicationDate(value, includeTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return /^invalid date$/i.test(String(value).trim()) ? '—' : String(value);
  }
  const options = includeTime
    ? { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { day: '2-digit', month: '2-digit', year: 'numeric' };
  return new Intl.DateTimeFormat(includeTime ? 'en-US' : 'en-GB', options).format(date).replace(',', '');
}

function showDepartmentApplicationDetails(application, registration = {}, onReviewAction = () => {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'reason-dialog account-dialog department-application-view-dialog';
  dialog.setAttribute('aria-labelledby', 'departmentApplicationViewTitle');

  const heading = document.createElement('h2');
  heading.id = 'departmentApplicationViewTitle';
     heading.textContent = 'School application review';
   const note = document.createElement('p');
  note.className = 'department-note';
  note.textContent = 'Registration details and the account activation request submitted for department review.';

     const normalizedKey = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
   const readField = (record, aliases) => {
     const accepted = new Set(aliases.map(normalizedKey));
     return Object.entries(record || {}).find(([key, value]) => accepted.has(normalizedKey(key)) && value != null && value !== '')?.[1];
   };
   const flattenRecord = record => flattenRegistrationRecord(record);
       const parseCorrectionChanges = value => {
      if (typeof value === 'string') {
        try { return JSON.parse(value); } catch {
          return value.split(/[,;|]/).map(field => field.trim()).filter(Boolean);
        }
      }
      return value && typeof value === 'object' ? value : {};
    };
    const correctionRecords = [flattenRecord(application), flattenRecord(registration)];
    const changedCorrectionFields = new Set();
    correctionRecords.forEach(record => {
      Object.entries(record).forEach(([key, value]) => {
        if (!['correctionchanges', 'changedfields', 'correctionfields'].includes(normalizedKey(key))) return;
        const changes = parseCorrectionChanges(value);
        if (Array.isArray(changes)) {
          changes.forEach(field => {
            const normalized = normalizedKey(typeof field === 'object' && field ? field.field || field.name : field);
            if (normalized) changedCorrectionFields.add(normalized);
          });
        } else {
          Object.entries(changes).forEach(([field, change]) => {
            if (change !== false && change != null) changedCorrectionFields.add(normalizedKey(field));
          });
        }
      });
    });
   const addDetails = (title, record, fields) => {
    const section = document.createElement('section');
    section.className = 'department-application-view-section';
    const sectionTitle = document.createElement('h3');
    sectionTitle.textContent = title;
    const list = document.createElement('dl');
    list.className = 'department-application-details';
    fields.forEach(([label, aliases]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      term.textContent = label;
             const description = document.createElement('dd');
       const value = readField(record, aliases);
       description.textContent = value == null || value === '' ? '—'
         : typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
       const isCorrected = aliases.some(alias => changedCorrectionFields.has(normalizedKey(alias)));
       if (isCorrected) row.classList.add('is-corrected');
       row.append(term, description);
      list.appendChild(row);
    });
    section.append(sectionTitle, list);
    dialog.appendChild(section);
  };

     dialog.append(heading, note);
   if (changedCorrectionFields.size) {
     const correctionLegend = document.createElement('p');
     correctionLegend.className = 'department-correction-legend';
     correctionLegend.textContent = 'Yellow fields were changed by the school during correction.';
     dialog.appendChild(correctionLegend);
   }
       addDetails('School basic details', registration, [
     ['School name', ['schoolName', 'school', 'institutionName']],
     ['UDISE code', ['udiseCode', 'schoolCode', 'schoolId']],
     ['District', ['district', 'districtName']],
     ['School address', ['address', 'schoolAddress']]
   ]);
   addDetails('Contact details', registration, [
     ['School Head / contact name', ['contactName', 'headName', 'schoolHeadName']],
     ['Mobile number', ['phone', 'mobile', 'mobileNumber', 'phoneNumber', 'headMobile', 'schoolHeadMobile']],
     ['Email address', ['email', 'emailAddress', 'schoolHeadEmail']]
   ]);
   addDetails('Incharge details', registration, [
     ['Incharge name', ['inchargeName', 'midDayMealInchargeName']],
     ['Incharge mobile', ['inchargeMobile', 'inchargePhone', 'midDayMealInchargeMobile']],
     ['Incharge email', ['inchargeEmail']],
     ['Incharge employee ID', ['inchargeEmployeeId', 'employeeId']]
   ]);
   addDetails('Registration reference', registration, [
     ['Reference number', ['referenceNo', 'requestId', 'registrationId']],
     ['Submitted at', ['submittedAt', 'createdAt', 'submittedDate']],
     ['Registration status', ['status', 'registrationStatus', 'applicationStatus']]
   ]);

  addDetails('Activation application', application, [
    ['Application ID', ['applicationNo', 'applicationId', 'requestId']],
    ['Role', ['role', 'userRole', 'accountRole']],
    ['Applicant name', ['name', 'fullName', 'displayName', 'contactName']],
    ['Requested User ID', ['userId', 'requestedUserId', 'generatedUserId']],
    ['Status', ['status', 'applicationStatus', 'approvalStatus']],
    ['Submitted at', ['submittedAt', 'createdAt', 'appliedOn']]
  ]);

     const registrationRecord = flattenRecord(registration);
  const applicationRecord = flattenRecord(application);
  const nestedDocument = [registrationRecord, applicationRecord]
    .map(record => readField(record, ['document', 'supportingDocument', 'uploadedDocument', 'attachment', 'file']))
    .find(value => value && typeof value === 'object');
     const latestSheetDocument = flattenRecord(registration.latestRegistrationDocument);
   // The fresh RegistrationDocuments lookup is authoritative; never fall back to an older activation attachment.
   const documentRecord = Object.prototype.hasOwnProperty.call(registration, 'latestRegistrationDocument')
     ? latestSheetDocument
     : { ...applicationRecord, ...flattenRecord(nestedDocument), ...registrationRecord };
     const documentData = readField(documentRecord, [
            'documentBase64', 'supportingDocumentBase64', 'uploadedDocumentBase64', 'replacementDocumentBase64',
       'documentData', 'supportingDocumentData', 'uploadedDocumentData', 'replacementDocumentData', 'fileData',
     'documentContent', 'fileContent', 'base64Data', 'attachmentData', 'content'
   ]);
    let documentUrl = readField(documentRecord, [
    'documentUrl', 'supportingDocumentUrl', 'uploadedDocumentUrl', 'fileUrl', 'driveUrl', 'downloadUrl',
    'attachmentUrl', 'webViewLink', 'alternateLink'
  ]);
  const driveFileId = readField(documentRecord, ['driveFileId', 'fileId']);
  if (!documentUrl && driveFileId) documentUrl = `https://drive.google.com/file/d/${encodeURIComponent(driveFileId)}/view`;
      const fileName = readField(documentRecord, [
            'documentName', 'documentFileName', 'supportingDocumentFileName', 'uploadedDocumentFileName', 'uploadedFileName',
       'replacementDocumentName', 'replacementFileName', 'latestDocumentName', 'fileName', 'originalFileName', 'attachmentName'
   ]) || 'School supporting document';
  const detectedMimeType = String(documentData || '').match(/^data:([^;,]+)/i)?.[1] || '';
  const mimeType = readField(documentRecord, [
         'documentMimeType', 'supportingDocumentMimeType', 'uploadedDocumentMimeType', 'replacementDocumentMimeType', 'mimeType', 'fileType'
  ]) || detectedMimeType;
  const docSection = document.createElement('section');
  docSection.className = 'department-application-view-section';
  const docHeading = document.createElement('h3');
     docHeading.textContent = 'Latest supporting document uploaded by school';
     const docName = document.createElement('p');
   docName.className = 'department-note';
   const uploadedAt = readField(documentRecord, ['uploadedAt', 'uploadedDate', 'uploadTimestamp', 'createdAt', 'timestamp', 'dateKey']);
   docName.textContent = documentData || documentUrl
     ? `${fileName}${uploadedAt ? ` · Uploaded ${formatDepartmentApplicationDate(uploadedAt, true)}` : ''}`
     : 'No current supporting document was returned from the RegistrationDocuments sheet.';
   docSection.append(docHeading, docName);
  if (documentData || documentUrl) {
    // Prefer the returned file contents over a possibly stale URL from the original upload.
    let href = String(documentData || documentUrl);
    if (documentData && !/^data:|^https?:\/\//i.test(href)) {
      const base64 = href.replace(/^base64,/i, '');
      href = `data:${mimeType || 'application/octet-stream'};base64,${base64}`;
    }
    const isPdf = /pdf/i.test(mimeType) || /\.pdf(?:$|[?#])/i.test(fileName);
    const isImage = /^image\//i.test(mimeType) || /\.(png|jpe?g|gif|webp)(?:$|[?#])/i.test(fileName);
    if (isImage && (documentData || /^https?:\/\//i.test(href))) {
      const preview = document.createElement('img');
      preview.className = 'department-registration-document-preview';
      preview.src = href;
      preview.alt = `Uploaded school document: ${fileName}`;
      docSection.appendChild(preview);
    }
    const link = document.createElement('a');
    link.className = 'button button-primary';
    link.href = href;
    link.textContent = isPdf ? 'Download / open PDF' : 'View / download document';
    link.download = fileName;
    if (/^https?:\/\//i.test(href)) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    docSection.appendChild(link);
  }
  dialog.appendChild(docSection);

  const applicationDetails = document.createElement('dl');
  applicationDetails.className = 'department-application-details';
  const omitted = /password|token|secret|credential|documentdata|base64/i;
  Object.entries(application || {}).filter(([key]) => !omitted.test(key)
    && !['applicationno', 'applicationid', 'requestid', 'role', 'userrole', 'accountrole', 'name', 'fullname', 'displayname', 'contactname', 'userid', 'requesteduserid', 'generateduserid', 'status', 'applicationstatus', 'approvalstatus', 'submittedat', 'createdat', 'appliedon'].includes(normalizedKey(key)))
    .forEach(([key, value]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      term.textContent = key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ');
      const description = document.createElement('dd');
      description.textContent = value == null || value === '' ? '—'
        : typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
      row.append(term, description);
      applicationDetails.appendChild(row);
    });
  if (applicationDetails.childElementCount) {
    const extraSection = document.createElement('section');
    extraSection.className = 'department-application-view-section';
    const extraTitle = document.createElement('h3');
    extraTitle.textContent = 'Additional application information';
    extraSection.append(extraTitle, applicationDetails);
    dialog.appendChild(extraSection);
  }

  const reviewActions = document.createElement('footer');
  reviewActions.className = 'department-application-review-actions';
  [
    ['Approve & Activate', 'approve', 'is-review-approve'],
    ['Send Back to Source', 'sendBack', 'is-review-sendback'],
    ['Reject application', 'reject', 'is-review-reject']
  ].forEach(([label, action, tone]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `button ${tone}`;
    button.textContent = label;
    button.addEventListener('click', () => {
      dialog.close();
      onReviewAction(action);
    });
    reviewActions.appendChild(button);
  });
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'button button-secondary';
  close.textContent = 'Close';
  close.addEventListener('click', () => dialog.close());
  reviewActions.appendChild(close);
  dialog.appendChild(reviewActions);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.appendChild(dialog);
  dialog.showModal();
}

function addDepartmentApplicationIdSearch(container, rows) {
  if (!rows.length) return;
  const searchBar = document.createElement('div');
  searchBar.className = 'department-application-search';
  const label = document.createElement('label');
  label.htmlFor = `applicationIdSearch-${Math.random().toString(36).slice(2, 8)}`;
  label.textContent = 'Search by Application ID';
  const input = document.createElement('input');
  input.id = label.htmlFor;
  input.type = 'search';
  input.placeholder = 'Enter an application ID';
  input.autocomplete = 'off';
  const resultCount = document.createElement('span');
  resultCount.className = 'department-application-search-count';
  resultCount.setAttribute('aria-live', 'polite');
  const applyFilter = () => {
    const query = normalizedDepartmentKey(input.value);
    let visible = 0;
    rows.forEach(row => {
      const matchesQuery = !query || row.dataset.applicationId.includes(query);
      const filter = container.dataset.applicationFilter || 'all';
      const matchesStatus = filter === 'all'
        || (filter === 'resubmitted' ? row.dataset.isResubmission === 'true' : row.dataset.applicationStatus === filter);
      const matches = matchesQuery && matchesStatus;
      row.hidden = !matches;
      if (matches) visible += 1;
    });
    resultCount.textContent = query ? `${visible} of ${rows.length} application${rows.length === 1 ? '' : 's'} found` : `${rows.length} application${rows.length === 1 ? '' : 's'}`;
  };
  input.addEventListener('input', applyFilter);
  label.appendChild(input);
  searchBar.append(label, resultCount);
  container.appendChild(searchBar);
  applyFilter();
}

function renderDepartmentApplicationTable(container, applications, onAction, registrations = []) {
  container.replaceChildren();
  const searchableRows = []; 
  const wrapper = document.createElement('div');
  wrapper.className = 'department-applications-table-wrap';
  const table = document.createElement('table');
  table.className = 'department-applications-table';
  const columns = ['S. No.', 'App. ID', 'Status', 'Stage', 'Service', 'Applied On', 'Due Date', 'Action'];
  const thead = document.createElement('thead');
  const headingRow = document.createElement('tr');
  columns.forEach(label => {
    const heading = document.createElement('th');
    heading.scope = 'col';
    heading.textContent = label;
    headingRow.appendChild(heading);
  });
  thead.appendChild(headingRow);
  const tbody = document.createElement('tbody');

  applications.forEach((application, index) => {
    const row = document.createElement('tr');
    const rawStatus = applicationStatus(application) || 'Pending';
    const normalizedStatus = rawStatus.toLowerCase();
    const isComplete = ['approved', 'complete', 'completed', 'active'].includes(normalizedStatus);
    const isRejected = normalizedStatus.includes('reject');
    const isSentBack = /send.?back|return(?:ed)?|correction|changes.?requested/i.test(normalizedStatus);
    const statusText = isComplete ? 'Complete' : isRejected ? 'Rejected' : isSentBack ? 'Send Back to Source' : rawStatus;
    const role = String(application.role || '').toLowerCase();
    const service = application.service || application.serviceName || application.roleName
      || (role === 'head' ? 'School Head account activation' : role === 'incharge' ? 'Mid-Day-Meal Incharge account activation' : application.role || 'School account activation');
    const stage = application.stage || application.currentStage || application.stageName
      || (isComplete ? 'Application processed successfully.' : isRejected ? 'Application rejected.' : 'Application is awaiting department review.');
    const appliedOn = application.appliedOn || application.submittedAt || application.createdAt;
    const dueDate = application.dueDate || application.expectedDueDate || application.deadline || application.targetDate;
    const appId = application.applicationNo || application.applicationId || application.requestId || '—';
    row.dataset.applicationId = normalizedDepartmentKey(appId);
    searchableRows.push(row);
    const values = [String(index + 1), String(appId), statusText, String(stage), String(service), formatDepartmentApplicationDate(appliedOn, true), formatDepartmentApplicationDate(dueDate)];
    values.forEach((value, cellIndex) => {
      const cell = document.createElement('td');
      if (cellIndex === 2) {
        const badge = document.createElement('span');
        badge.className = `department-application-status${isComplete ? ' is-complete' : isRejected ? ' is-rejected' : isSentBack ? ' is-sent-back' : ' is-pending'}`;
        badge.textContent = value;
        cell.appendChild(badge);
      } else {
        cell.textContent = value;
      }
      row.appendChild(cell);
    });

    const actionCell = document.createElement('td');
    const actionGroup = document.createElement('div');
    actionGroup.className = 'department-application-action-menu';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'department-application-action-toggle';
    toggle.textContent = 'Actions ▾';
    toggle.setAttribute('aria-expanded', 'false');
    const menu = document.createElement('div');
    menu.className = 'department-application-action-options';
    menu.hidden = true;
    [['View application form', 'view'], ['Approve & Activate', 'approve'], ['Send Back to Source', 'sendBack'], ['Reject', 'reject']].forEach(([label, action]) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = `department-application-action-option is-${action}`;
      option.dataset.reviewAction = action;
      option.textContent = label;
      option.addEventListener('click', async () => {
        menu.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        if (action === 'view') {
          const applicationCode = departmentRecordValue(application, ['udiseCode', 'schoolCode', 'schoolId']).value;
          const applicationReference = departmentRecordValue(application, ['referenceNo', 'requestId', 'registrationId']).value;
          let registration = registrations.find(item =>
            (applicationCode && String(item.udiseCode || item.schoolCode || item.schoolId) === String(applicationCode))
            || (applicationReference && normalizedDepartmentKey(item.referenceNo || item.requestId || item.registrationId) === normalizedDepartmentKey(applicationReference))
          ) || {};
            const registrationReference = registration.referenceNo || registration.requestId || registration.registrationId || applicationReference;
            if (registrationReference) {
              try {
                // Refresh the registration itself so the review dialog shows school corrections
                // after the backend has written the latest values to school portal.
                const fullRecord = await googleSheetsRequest({
                  action: 'lookupRegistration', token: departmentSessionToken,
                  referenceNo: registrationReference, includeDocument: true, refresh: true
                });
                const registrationSource = fullRecord?.registration || fullRecord?.registrationData
                  || fullRecord?.data?.registration || fullRecord?.data?.registrationData
                  || fullRecord?.data || fullRecord;
                const latestRegistration = flattenRegistrationRecord(registrationSource);
                registration = { ...registration, ...latestRegistration };
                const suppliedDocument = fullRecord?.latestRegistrationDocument
                  || fullRecord?.registrationDocument || fullRecord?.supportingDocument
                  || fullRecord?.document || latestRegistration.latestRegistrationDocument
                  || latestRegistration.registrationDocument || latestRegistration.supportingDocument
                  || latestRegistration.document;
                const directDocumentFields = Object.fromEntries(Object.entries(latestRegistration)
                  .filter(([key]) => /document|file|drive|attachment/i.test(key)));
                registration.latestRegistrationDocument = suppliedDocument && typeof suppliedDocument === 'object'
                  ? suppliedDocument
                  : directDocumentFields;
              } catch (error) {
                console.warn('Could not refresh the school registration from school portal:', error);
              }
            }
            showDepartmentApplicationDetails(application, registration, reviewAction => {
              menu.querySelector(`[data-review-action="${reviewAction}"]`)?.click();
            });
          return;
        }
        onAction(application, action, option);
      });
      menu.appendChild(option);
    });
    toggle.addEventListener('click', () => {
      const opening = menu.hidden;
      container.querySelectorAll('.department-application-action-options').forEach(item => { item.hidden = true; });
      container.querySelectorAll('.department-application-action-toggle').forEach(item => item.setAttribute('aria-expanded', 'false'));
      menu.hidden = !opening;
      toggle.setAttribute('aria-expanded', String(opening));
    });
    actionGroup.append(toggle, menu);
    actionCell.appendChild(actionGroup);
    row.appendChild(actionCell);
    tbody.appendChild(row);
  });

  table.append(thead, tbody);
  wrapper.appendChild(table);
  container.appendChild(wrapper);
  addDepartmentApplicationIdSearch(container, searchableRows);
  if (!applications.length) container.textContent = 'No activation applications are waiting for approval.';
}

function renderDepartmentApplicationHistory(container, applications, registrations) {
  if (!container) return;
  container.replaceChildren();
  const wrapper = document.createElement('div');
  wrapper.className = 'department-applications-table-wrap';
  const table = document.createElement('table');
  table.className = 'department-applications-table';
  const headings = ['S. No.', 'App. ID', 'School / UDISE', 'Role', 'Status', 'Applied On', 'Reviewed On', 'Department remark'];
  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  headings.forEach(label => {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    headerRow.appendChild(cell);
  });
  thead.appendChild(headerRow);
  const tbody = document.createElement('tbody');
  const searchableRows = [];
  const ordered = [...applications].sort((a, b) => {
    const dateA = new Date(a.submittedAt || a.submittedDate || a.createdAt || 0).getTime() || 0;
    const dateB = new Date(b.submittedAt || b.submittedDate || b.createdAt || 0).getTime() || 0;
    return dateB - dateA;
  });
  ordered.forEach((application, index) => {
    const schoolCode = departmentRecordValue(application, ['udiseCode', 'schoolCode', 'schoolId']).value || '';
    const requestId = departmentRecordValue(application, ['referenceNo', 'requestId', 'registrationId']).value || '';
    const school = registrations.find(item =>
      (schoolCode && String(item.udiseCode) === String(schoolCode))
      || (requestId && String(item.referenceNo) === String(requestId))
    ) || {};
    const appId = departmentRecordValue(application, ['applicationNo', 'applicationId', 'requestId', 'id']).value || '—';
    const rawStatus = departmentRecordValue(application, ['status', 'applicationStatus', 'approvalStatus']).value || 'Pending';
    const submitted = departmentRecordValue(application, ['submittedAt', 'submittedDate', 'appliedOn', 'createdAt']).value;
    const reviewed = departmentRecordValue(application, ['reviewedAt', 'approvedAt', 'rejectedAt', 'updatedAt']).value;
    const remark = departmentRecordValue(application, ['sendBackReason', 'sendBackRemark', 'sendBackRemarks', 'correctionReason', 'returnReason', 'departmentRemark', 'departmentRemarks', 'rejectionReason', 'rejectionRemark', 'remark', 'remarks', 'reason', 'comments']).value || '—';
    const role = departmentRecordValue(application, ['role', 'userRole', 'accountRole']).value || 'School user';
    const schoolName = departmentRecordValue(application, ['schoolName']).value || school.schoolName || 'School details unavailable';
    const status = String(rawStatus).trim();
    const normalizedStatus = status.toLowerCase();
    const badgeClass = normalizedStatus.includes('reject') ? 'is-rejected'
      : ['approved', 'complete', 'completed', 'active'].includes(normalizedStatus) ? 'is-complete'
        : /send.?back|return(?:ed)?|correction|changes.?requested/i.test(normalizedStatus) ? 'is-sent-back' : 'is-pending';
    const row = document.createElement('tr');
    row.dataset.applicationId = normalizedDepartmentKey(appId);
    row.dataset.applicationStatus = badgeClass === 'is-complete' ? 'approved' : badgeClass.replace(/^is-/, '');
    row.dataset.isResubmission = String(isDepartmentResubmission(application));
    searchableRows.push(row);
    const displayStatus = /send.?back|return(?:ed)?|correction|changes.?requested/i.test(normalizedStatus) ? 'Send Back to Source' : status;
    const values = [String(index + 1), String(appId), `${schoolName} · ${schoolCode || school.udiseCode || 'UDISE unavailable'}`,
      String(role), displayStatus, formatDepartmentApplicationDate(submitted, true), formatDepartmentApplicationDate(reviewed, true), String(remark)];
    values.forEach((value, cellIndex) => {
      const cell = document.createElement('td');
      if (cellIndex === 4) {
        const badge = document.createElement('span');
        badge.className = `department-application-status ${badgeClass}`;
        badge.textContent = value;
        cell.appendChild(badge);
      } else {
        cell.textContent = value;
      }
      row.appendChild(cell);
    });
    tbody.appendChild(row);
  });
  table.append(thead, tbody);
  wrapper.appendChild(table);
  container.appendChild(wrapper);
  addDepartmentApplicationIdSearch(container, searchableRows);
  if (!ordered.length) container.textContent = 'No activation application history is available.';
}

function renderDepartmentResubmissionBox(container, applications, registrations) {
  if (!container) return;
  const resubmissions = applications.filter(isDepartmentResubmission);
  renderDepartmentApplicationHistory(container, resubmissions, registrations);
  if (!resubmissions.length) container.textContent = 'No school resubmissions have been received.';
}

function ensureAdmin001Overview() {
  const dialog = document.getElementById('departmentLoginDialog');
  const showOverview = dialog?.classList.contains('is-admin001-dashboard');
  const isAdminAccount = departmentSessionId.trim().toLowerCase() === 'admin001';
  const main = document.querySelector('.department-dashboard-main');
  const menu = document.querySelector('.department-menu');
  const existing = document.getElementById('admin001Overview');
  const heading = document.querySelector('.department-dashboard-heading');
  const eyebrow = heading?.querySelector('.eyebrow');
  const title = heading?.querySelector('h2');
  const brand = menu?.querySelector('.department-sidebar-brand strong');

  if (!showOverview) {
    existing?.remove();
    menu?.querySelector('[data-admin001-home]')?.remove();
    if (title) title.textContent = 'Department Control Centre';
    if (eyebrow) eyebrow.textContent = 'PRIVATE MDM MANAGEMENT SYSTEM';
    if (brand) brand.textContent = 'Private MDM';
    return;
  }

  if (title) title.textContent = isAdminAccount ? 'Admin Dashboard' : 'Department Dashboard';
  if (eyebrow) eyebrow.textContent = isAdminAccount ? 'WELCOME TO MDM SEVA PORTAL' : 'DEPARTMENT MANAGEMENT PORTAL';
  if (brand) brand.textContent = isAdminAccount ? 'MDM Seva Portal' : 'Private MDM';
  if (!main || !menu) return;
  if (!menu.querySelector('[data-admin001-home]')) {
    const home = document.createElement('button');
    home.type = 'button';
    home.dataset.admin001Home = 'true';
    home.dataset.departmentView = 'admin001Overview';
    home.textContent = 'Dashboard';
    home.addEventListener('click', () => {
      document.querySelectorAll('.department-view').forEach(view => { view.hidden = true; });
      const overview = document.getElementById('admin001Overview');
      if (overview) overview.hidden = false;
      document.querySelectorAll('.department-menu [data-department-view]').forEach(item => item.setAttribute('aria-current', String(item === home)));
    });
    menu.querySelector('.department-sidebar-label')?.after(home);
  }
  if (existing) return;

  const overview = document.createElement('section');
  overview.id = 'admin001Overview';
     overview.setAttribute('aria-label', isAdminAccount ? 'Admin dashboard overview' : 'Department dashboard overview');
  const stats = document.createElement('div');
  stats.className = 'admin001-stat-grid';
  stats.id = 'admin001StatGrid';
  const contentGrid = document.createElement('div');
  contentGrid.className = 'admin001-overview-grid';
  const chartCard = document.createElement('section');
  chartCard.className = 'admin001-overview-card';
  const chartTitle = document.createElement('h3');
  chartTitle.innerHTML = '<span aria-hidden="true">▥</span> Application statistics';
  const chart = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  chart.classList.add('admin001-chart');
  chart.setAttribute('viewBox', '0 0 640 250');
  chart.setAttribute('role', 'img');
  chart.setAttribute('aria-label', 'Monthly applications chart');
  chartCard.append(chartTitle, chart);

  const quickCard = document.createElement('section');
  quickCard.className = 'admin001-overview-card';
  const quickTitle = document.createElement('h3');
     quickTitle.innerHTML = '<span aria-hidden="true">⚡</span> Quick actions';
  const quickActions = document.createElement('div');
  quickActions.className = 'admin001-quick-actions';
  [
    ['＋  Review pending applications', 'departmentPendingView'],
    ['▥  View application reports', 'departmentHistoryView'],
    ['⌂  Manage school registrations', 'departmentSchoolsView'],
    ['⇩  Download dashboard data (PDF)', 'download']
  ].forEach(([label, destination]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'admin001-action-button';
    button.textContent = label;
    button.addEventListener('click', () => {
      if (destination === 'download') {
        const data = window.admin001DashboardData || { applications: [], registrations: [] };
        const popup = window.open('', '_blank');
        if (!popup) {
          document.getElementById('departmentDashboardStatus').textContent = 'Allow pop-ups to export dashboard data as PDF.';
          return;
        }
        const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character =>
          ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
        const safeRecord = record => Object.fromEntries(Object.entries(record || {}).filter(([key]) =>
          !/password|token|secret|credential|base64|documentdata|filedata/i.test(key)
        ));
        const recordSection = (title, records) => {
          const items = Array.isArray(records) ? records : [];
          return `<h2>${escapeHtml(title)} (${items.length})</h2>${items.length
            ? items.map((record, index) => `<article><h3>${escapeHtml(title.slice(0, -1))} ${index + 1}</h3><pre>${escapeHtml(JSON.stringify(safeRecord(record), null, 2))}</pre></article>`).join('')
            : '<p>No records available.</p>'}`;
        };
        popup.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Dashboard data report</title><style>
          @page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:11px Arial,sans-serif;color:#18324d;margin:0}.report{padding:16px}.head{border-bottom:3px solid #1764b1;padding-bottom:10px}.head h1{margin:0;color:#123b64;font-size:20px}.head p{margin:6px 0 0;color:#526a81}h2{margin:20px 0 8px;color:#164d7a;font-size:15px}article{border:1px solid #cbd6e2;border-radius:5px;padding:8px 10px;margin:8px 0;break-inside:avoid}h3{font-size:12px;margin:0 0 6px;color:#164d7a}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:10px/1.4 Arial,sans-serif;margin:0}p{color:#526a81}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body><main class="report"><header class="head"><h1>MDM Dashboard Data</h1><p>Exported: ${escapeHtml(data.exportedAt || new Date().toLocaleString())}</p></header>${recordSection('Applications', data.applications)}${recordSection('Registrations', data.registrations)}</main></body></html>`);
        popup.document.close();
        window.setTimeout(() => popup.print(), 250);
        return;
      }
      const navButton = menu.querySelector(`[data-department-view="${destination}"]`);
      navButton?.click();
    });
    quickActions.appendChild(button);
  });
  quickCard.append(quickTitle, quickActions);
  contentGrid.append(chartCard, quickCard);

  const lowerGrid = document.createElement('div');
  lowerGrid.className = 'admin001-lower-grid';
  const activityCard = document.createElement('section');
  activityCard.className = 'admin001-overview-card';
  const activityTitle = document.createElement('h3');
  activityTitle.innerHTML = '<span aria-hidden="true">◉</span> Recent activity';
  const activityList = document.createElement('ul');
  activityList.className = 'admin001-activity-list';
  activityList.id = 'admin001ActivityList';
  activityCard.append(activityTitle, activityList);
  const noticeCard = document.createElement('section');
  noticeCard.className = 'admin001-overview-card';
  const noticeTitle = document.createElement('h3');
     noticeTitle.innerHTML = '<span aria-hidden="true">◖</span> Department notices';
  const noticeOne = document.createElement('div');
  noticeOne.className = 'admin001-notice';
  const noticeOneTitle = document.createElement('strong');
  noticeOneTitle.textContent = 'Application review';
  const noticeOneCopy = document.createElement('span');
  noticeOneCopy.id = 'admin001PendingNotice';
  noticeOne.append(noticeOneTitle, noticeOneCopy);
  const noticeTwo = document.createElement('div');
  noticeTwo.className = 'admin001-notice';
  const noticeTwoTitle = document.createElement('strong');
  noticeTwoTitle.textContent = 'school portal sync';
  const noticeTwoCopy = document.createElement('span');
  noticeTwoCopy.textContent = 'Dashboard records refresh from school portal when you use Refresh all data.';
  noticeTwo.append(noticeTwoTitle, noticeTwoCopy);
  noticeCard.append(noticeTitle, noticeOne, noticeTwo);
  lowerGrid.append(activityCard, noticeCard);
  overview.append(stats, contentGrid, lowerGrid);
  main.prepend(overview);
}

function renderAdmin001Overview(applications, registrations) {
  if (!document.getElementById('departmentLoginDialog')?.classList.contains('is-admin001-dashboard')) return;
  ensureAdmin001Overview();
  const statsContainer = document.getElementById('admin001StatGrid');
  const activityList = document.getElementById('admin001ActivityList');
  const chart = document.querySelector('.admin001-chart');
  if (!statsContainer || !activityList || !chart) return;

  const stateOf = applicationStatus;
  const rejected = applications.filter(item => stateOf(item).includes('reject'));
  const sentBack = applications.filter(item => /send.?back|return|correction|changes.?requested/i.test(stateOf(item)));
  const approved = applications.filter(isDepartmentApproved);
  const pending = applications.filter(item => !isDepartmentApproved(item) && !stateOf(item).includes('reject')
    && !/send.?back|return|correction|changes.?requested/i.test(stateOf(item)));
  const cards = [
    ['Total applications', applications.length, '▣', 'all', 'admin001-stat-total'],
    ['Approved applications', approved.length, '✓', 'approved', 'admin001-stat-approved'],
    ['Pending applications', pending.length, '◷', 'pending', 'admin001-stat-pending'],
    ['Rejected applications', rejected.length, '×', 'rejected', 'admin001-stat-rejected'],
    ['Sent back applications', sentBack.length, '↻', 'sent-back', 'admin001-stat-sentback']
  ];
  statsContainer.replaceChildren();
  cards.forEach(([label, value, icon, filter, color]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `admin001-stat-card ${color}`;
    button.setAttribute('aria-label', `${label}: ${value}. View matching applications.`);
    const mark = document.createElement('span');
    mark.className = 'admin001-stat-icon';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = icon;
    const number = document.createElement('strong');
    number.textContent = String(value);
    const caption = document.createElement('span');
    caption.textContent = label;
    button.append(mark, number, caption);
    button.addEventListener('click', () => {
      const historyButton = document.querySelector('.department-menu [data-department-view="departmentHistoryView"]');
      historyButton?.click();
      const history = document.getElementById('departmentApplicationHistory');
      if (history) {
        history.dataset.applicationFilter = filter;
        history.querySelector('input[type="search"]')?.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    statsContainer.appendChild(button);
  });

  const monthLabels = [];
  const monthCounts = [];
  const now = new Date();
  for (let offset = 4; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    monthLabels.push({ key, label: date.toLocaleString(undefined, { month: 'short' }) });
    monthCounts.push(applications.filter(item => {
      const dateValue = item.submittedAt || item.submittedDate || item.createdAt || item.appliedOn;
      const parsed = dateValue ? new Date(dateValue) : null;
      return parsed && !Number.isNaN(parsed.getTime()) && `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}` === key;
    }).length);
  }
  chart.replaceChildren();
  const svg = 'http://www.w3.org/2000/svg';
  const defs = document.createElementNS(svg, 'defs');
  defs.innerHTML = '<linearGradient id="admin001ChartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8452f2" stop-opacity=".42"/><stop offset="1" stop-color="#36b8f3" stop-opacity=".05"/></linearGradient>';
  chart.appendChild(defs);
  const maxValue = Math.max(4, ...monthCounts);
  const chartTop = 20, chartBottom = 205, chartLeft = 42, chartRight = 615;
  for (let index = 0; index <= 4; index += 1) {
    const y = chartBottom - ((chartBottom - chartTop) * index / 4);
    const line = document.createElementNS(svg, 'line');
    line.setAttribute('x1', String(chartLeft)); line.setAttribute('x2', String(chartRight));
    line.setAttribute('y1', String(y)); line.setAttribute('y2', String(y)); line.setAttribute('class', 'admin001-chart-grid');
    const label = document.createElementNS(svg, 'text');
    label.setAttribute('x', '20'); label.setAttribute('y', String(y + 4)); label.setAttribute('class', 'admin001-chart-label');
    label.textContent = String(Math.round(maxValue * index / 4));
    chart.append(line, label);
  }
  const points = monthCounts.map((count, index) => ({
    x: chartLeft + (chartRight - chartLeft) * index / (monthCounts.length - 1),
    y: chartBottom - (chartBottom - chartTop) * count / maxValue
  }));
  const area = document.createElementNS(svg, 'polygon');
  area.setAttribute('points', `${chartLeft},${chartBottom} ${points.map(point => `${point.x},${point.y}`).join(' ')} ${chartRight},${chartBottom}`);
  area.setAttribute('class', 'admin001-chart-area');
  const line = document.createElementNS(svg, 'polyline');
  line.setAttribute('points', points.map(point => `${point.x},${point.y}`).join(' '));
  line.setAttribute('class', 'admin001-chart-line');
  chart.append(area, line);
  points.forEach((point, index) => {
    const dot = document.createElementNS(svg, 'circle');
    dot.setAttribute('cx', String(point.x)); dot.setAttribute('cy', String(point.y)); dot.setAttribute('r', '7');
    dot.setAttribute('class', 'admin001-chart-dot'); chart.appendChild(dot);
    const label = document.createElementNS(svg, 'text');
    label.setAttribute('x', String(point.x)); label.setAttribute('y', '232'); label.setAttribute('text-anchor', 'middle');
    label.setAttribute('class', 'admin001-chart-label'); label.textContent = monthLabels[index].label; chart.appendChild(label);
  });

  const events = [
    ...applications.map(item => ({ item, kind: 'application' })),
    ...registrations.map(item => ({ item, kind: 'registration' }))
  ].map(({ item, kind }) => {
    const rawDate = item.submittedAt || item.submittedDate || item.createdAt || item.appliedOn || '';
    const date = rawDate ? new Date(rawDate) : null;
    const state = String(item.status || item.applicationStatus || item.approvalStatus || (kind === 'registration' ? 'Registration received' : 'Submitted')).replace(/[_-]+/g, ' ');
    const school = item.schoolName || item.name || item.userId || item.applicationNo || item.referenceNo || 'School application';
    return { rawDate, date, kind, state, school };
  }).sort((a, b) => (b.date && !Number.isNaN(b.date.getTime()) ? b.date.getTime() : 0) - (a.date && !Number.isNaN(a.date.getTime()) ? a.date.getTime() : 0)).slice(0, 6);
  activityList.replaceChildren();
  if (!events.length) {
    const empty = document.createElement('li');
    empty.className = 'admin001-activity-item';
    empty.textContent = 'No school or application activity has been returned yet.';
    activityList.appendChild(empty);
  }
  events.forEach(event => {
    const item = document.createElement('li');
    item.className = 'admin001-activity-item';
    const dot = document.createElement('span');
    dot.className = 'admin001-activity-dot';
    dot.setAttribute('aria-hidden', 'true');
    const copy = document.createElement('span');
    copy.append(document.createTextNode(`${event.kind === 'registration' ? 'School registration' : event.state} · ${event.school}`));
    const time = document.createElement('small');
    time.textContent = event.date && !Number.isNaN(event.date.getTime()) ? event.date.toLocaleString() : 'Date not recorded';
    copy.appendChild(time);
    item.append(dot, copy);
    activityList.appendChild(item);
  });
  const notice = document.getElementById('admin001PendingNotice');
  if (notice) notice.textContent = pending.length
    ? `${pending.length} application${pending.length === 1 ? '' : 's'} awaiting department review. Use Quick actions to review them.`
    : 'There are no pending activation applications right now.';
  window.admin001DashboardData = { exportedAt: new Date().toISOString(), applications, registrations };
}

 async function renderSheetsDepartmentDashboard() {
  const status = document.getElementById('departmentDashboardStatus');
  const summary = document.getElementById('departmentSummary');
  const pendingList = document.getElementById('pendingApplicationsList');
  const rejectedList = document.getElementById('departmentRejectedList');
  const schoolList = document.getElementById('departmentSchoolsList');
     const usersList = document.getElementById('activeUsersList');
   const deactivatedUsersList = document.getElementById('deactivatedUsersList');
       if (!departmentSessionToken) return;
   status.textContent = 'Loading registrations and accounts from school portal…';
   await loadDepartmentModuleControls();
   try {
    const loadDepartmentList = async action => {
      let lastError;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          return { result: await googleSheetsRequest({ action, token: departmentSessionToken }), error: null };
        } catch (error) {
          lastError = error;
          const isNetworkError = error instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(error.message || '');
          if (!isNetworkError || attempt === 1) break;
          await new Promise(resolve => window.setTimeout(resolve, 500));
        }
      }
      return { result: {}, error: lastError };
    };
    const [registrationLoad, applicationLoad, userLoad] = await Promise.all([
      loadDepartmentList('departmentListRegistrations'),
      loadDepartmentList('departmentListApplications'),
      loadDepartmentList('departmentListUsers')
    ]);
    const registrationResult = registrationLoad.result;
    const applicationResult = applicationLoad.result;
    const userResult = userLoad.result;
    const listErrors = [
      registrationLoad.error && 'school registrations',
      applicationLoad.error && 'activation applications',
      userLoad.error && 'user profiles'
    ].filter(Boolean);
    const getCollection = (response, aliases) => {
      const accepted = new Set(aliases.map(normalizedDepartmentKey));
      for (const [key, value] of Object.entries(response || {})) {
        if (accepted.has(normalizedDepartmentKey(key)) && Array.isArray(value)) return value;
      }
      for (const [key, value] of Object.entries(response?.data || {})) {
        if (accepted.has(normalizedDepartmentKey(key)) && Array.isArray(value)) return value;
      }
      return [];
    };
    const fieldValue = (record, aliases) => departmentRecordValue(record, aliases).value;
    const registrations = getCollection(registrationResult, ['registrations', 'schools', 'records']).map(item => {
      const record = flattenRegistrationRecord(item);
      return {
        ...record,
        referenceNo: fieldValue(record, ['referenceNo', 'reference', 'requestId', 'registrationId', 'registrationNo', 'id']) || '',
        schoolName: fieldValue(record, ['schoolName', 'school', 'name', 'institutionName']) || '',
        udiseCode: fieldValue(record, ['udiseCode', 'UDISE', 'schoolCode', 'schoolId']) || '',
        district: fieldValue(record, ['district', 'districtName']) || '',
        contactName: fieldValue(record, ['contactName', 'headName', 'schoolHeadName']) || '',
        phone: fieldValue(record, ['phone', 'mobile', 'mobileNumber', 'phoneNumber', 'schoolHeadMobile']) || '',
        email: fieldValue(record, ['email', 'emailAddress', 'schoolHeadEmail']) || '',
        address: fieldValue(record, ['address', 'schoolAddress']) || '',
        status: fieldValue(record, ['status', 'registrationStatus', 'applicationStatus', 'reviewStatus']) || 'Pending'
      };
    });
    const applications = getCollection(applicationResult, ['applications', 'records']).map(item => ({
      ...(item?.data && typeof item.data === 'object' ? item.data : {}),
      ...item
    }));
    const users = getCollection(userResult, ['users', 'accounts', 'records']).map(item => {
      const record = { ...(item?.data && typeof item.data === 'object' ? item.data : {}), ...item };
      const statuses = departmentUserStatuses(record);
      const status = statuses.find(value => ['active', 'approved', 'enabled'].includes(value))
        || statuses[0]
        || '';
      return {
        ...record,
        userId: fieldValue(record, ['userId', 'username', 'loginId', 'userName']) || '',
        name: fieldValue(record, ['name', 'fullName', 'displayName', 'contactName']) || '',
        role: fieldValue(record, ['role', 'userRole', 'accountRole']) || '',
        status,
        schoolCode: fieldValue(record, ['schoolCode', 'schoolId', 'udiseCode', 'UDISE']) || ''
      };
    });
    const schoolCodes = [...new Set(registrations.map(item => String(item.udiseCode || '').trim()).filter(Boolean))];
    const modules = ['Attendance', 'Stock', 'Funds', 'BananaFund', 'Students'];
    const sheetData = await Promise.all(schoolCodes.flatMap(schoolCode => modules.map(async module => {
      try {
        const response = await googleSheetsRequest({ action: 'listRecords', token: departmentSessionToken, module, schoolCode });
        return { module, rows: response.records || [] };
      } catch (error) {
        return { module, rows: [] };
      }
    })));
    const byModule = Object.fromEntries(modules.map(module => [module, []]));
    sheetData.forEach(({ module, rows }) => byModule[module].push(...rows.map(row => ({
      ...(row.data || {}),
      id: row.data?.id || row.data?.RecordID || row.recordId,
      schoolId: row.data?.schoolId || row.data?.SchoolCode || row.schoolCode
    }))));
    submittedReports.splice(0, submittedReports.length, ...byModule.Attendance);
    stockTransactions.splice(0, stockTransactions.length, ...byModule.Stock);
    fundTransactions.splice(0, fundTransactions.length, ...byModule.Funds, ...byModule.BananaFund);
    studentEnrollments.splice(0, studentEnrollments.length, ...byModule.Students);
    renderStockLedger();
    renderFundLedger();
    renderStudentEnrollments();
    renderDashboardSummary();
                   renderDepartmentSummary(summary, applications, [
       ['Total activation applications', applications.length, 'overview', '▦'],
       ['School registrations', registrations.length, 'overview', '🏫'],
               ['Active users', users.filter(departmentUserIsActive).length, 'approved', '♙']
     ]);
     renderAdmin001Overview(applications, registrations);
 
     populateDepartmentSchoolSelectors(registrations);
         renderDepartmentApplicationHistory(document.getElementById('departmentApplicationHistory'), applications, registrations);
     renderDepartmentResubmissionBox(document.getElementById('departmentResubmissionsList'), applications, registrations);
     renderDepartmentApplicationHistory(document.getElementById('departmentApprovedList'), applications.filter(isDepartmentApproved), registrations);
     const pendingApplications = applications.filter(item => !isDepartmentApproved(item) && (applicationStatus(item) === 'pending' || isDepartmentResubmission(item)));
    renderDepartmentApplicationTable(pendingList, pendingApplications, async (application, action, button) => {
             const actionName = action === 'approve' ? 'approveActivation'
         : action === 'sendBack' ? 'sendBackActivation' : 'rejectActivation';
      let rejectionReason = '';
      if (action !== 'approve') {
        const promptText = action === 'sendBack'
          ? 'Enter the remark explaining what the school needs to correct before resubmitting:'
          : 'Enter the department remark/reason for rejecting this application:';
        rejectionReason = window.prompt(promptText)?.trim() || '';
        if (!rejectionReason) {
          status.textContent = 'A remark is required. The application was not changed.';
          return;
        }
      }
      button.disabled = true;
      try {
        const applicationNo = application.applicationNo || application.applicationId;
        const applicationSchoolCode = departmentRecordValue(application, ['udiseCode', 'schoolCode', 'schoolId']).value;
        const applicationReference = departmentRecordValue(application, ['referenceNo', 'requestId', 'registrationId']).value;
        const linkedSchool = registrations.find(registration =>
          (applicationSchoolCode && String(registration.udiseCode) === String(applicationSchoolCode))
          || (applicationReference && String(registration.referenceNo) === String(applicationReference))
        );
        const schoolEmail = action === 'sendBack'
          ? String(
            departmentRecordValue(linkedSchool, ['email', 'emailAddress', 'schoolEmail', 'contactEmail']).value
            || departmentRecordValue(application, ['schoolEmail', 'email', 'emailAddress', 'contactEmail']).value
            || ''
          ).trim()
          : '';
        const schoolName = linkedSchool?.schoolName || application.schoolName || 'School';
        const notificationSubject = `Correction required for ${schoolName} application`;
        const notificationBody = `Dear ${schoolName},\n\nYour application has been sent back by the department for correction.\n\nReason: ${rejectionReason}\n\nPlease sign in to the application tracker and update the requested details before resubmitting.\n\nApplication number: ${applicationNo || 'Not available'}`;
        const applicationId = application.applicationId || application.applicationNo || application.requestId;
                 const reviewerId = departmentSessionId || 'SKOW84278';
         const reviewerName = departmentSessionName || getDepartmentDisplayName({}, reviewerId);
         const reviewerFields = action === 'sendBack' ? {
           reviewedBy: reviewerId, reviewedByName: reviewerName,
           reviewerId, reviewerName,
           departmentOfficerId: reviewerId, departmentOfficerName: reviewerName,
           sentBackBy: reviewerId, sentBackByName: reviewerName
         } : {};
                   const reviewUpdates = {
            status: action === 'sendBack' ? 'sent_back' : action === 'reject' ? 'rejected' : 'approved',
            rejectionReason,
            rejectionRemark: action === 'sendBack' ? rejectionReason : rejectionReason,
            sendBackReason: action === 'sendBack' ? rejectionReason : '',
            sendBackRemark: action === 'sendBack' ? rejectionReason : '',
            sendBackRemarks: action === 'sendBack' ? rejectionReason : '',
            correctionReason: action === 'sendBack' ? rejectionReason : '',
            departmentRemark: rejectionReason,
            remark: rejectionReason,
            remarks: rejectionReason,
            reason: rejectionReason,
            reviewedAt: new Date().toISOString(),
            ...reviewerFields
          };
        const response = await googleSheetsRequest({
          action: actionName, token: departmentSessionToken,
          applicationNo, applicationId, requestId: application.requestId || applicationId,
          activationRequestId: application.activationRequestId || applicationId,
          id: application.id || applicationId,
          referenceNo: application.referenceNo || application.requestId || '',
          userId: application.userId || '', role: application.role || '',
          schoolCode: applicationSchoolCode || '', udiseCode: applicationSchoolCode || '',
                                           rejectionReason, rejectionRemark: reviewUpdates.rejectionRemark,
            sendBackReason: reviewUpdates.sendBackReason,
            sendBackRemark: reviewUpdates.sendBackRemark, sendBackRemarks: reviewUpdates.sendBackRemarks,
            correctionReason: reviewUpdates.correctionReason, departmentRemark: reviewUpdates.departmentRemark,
            remark: rejectionReason, remarks: rejectionReason, reason: rejectionReason,
            ...reviewerFields,
           updates: reviewUpdates, application: reviewUpdates, data: reviewUpdates,
          ...(action === 'sendBack' ? {
            schoolEmail, recipientEmail: schoolEmail, emailTo: schoolEmail, schoolName,
            notificationType: 'schoolApplicationSendBack', sendEmailNotification: true,
            emailSubject: notificationSubject, emailBody: notificationBody,
            emailNotification: { to: schoolEmail, subject: notificationSubject, body: notificationBody }
          } : {})
        });
        let linkedInchargeRejected = false;
        const selectedRole = String(application.role || application.userRole || application.accountRole || application.roleName || '').trim();
        if (action === 'reject' && /head/i.test(selectedRole) && !/incharge/i.test(selectedRole)) {
          const reference = String(application.referenceNo || application.requestId || '').trim();
          const schoolCode = String(applicationSchoolCode || '').trim();
          const linkedIncharge = applications.find(candidate => {
            const candidateRole = String(candidate.role || candidate.userRole || candidate.accountRole || candidate.roleName || '').trim();
            if (!/incharge/i.test(candidateRole)) return false;
            const candidateStatus = applicationStatus(candidate);
            if (candidateStatus.includes('reject') || isDepartmentApproved(candidate)) return false;
            if (candidateStatus && candidateStatus !== 'pending' && !isDepartmentResubmission(candidate)) return false;
            const candidateReference = String(candidate.referenceNo || candidate.requestId || '').trim();
            const candidateSchoolCode = String(departmentRecordValue(candidate, ['udiseCode', 'schoolCode', 'schoolId']).value || '').trim();
            return Boolean((reference && candidateReference === reference)
              || (schoolCode && candidateSchoolCode === schoolCode));
          });
          if (linkedIncharge) {
            const inchargeApplicationNo = linkedIncharge.applicationNo || linkedIncharge.applicationId || linkedIncharge.requestId;
            const inchargeSchoolCode = departmentRecordValue(linkedIncharge, ['udiseCode', 'schoolCode', 'schoolId']).value || schoolCode;
            await googleSheetsRequest({
              action: 'rejectActivation',
              token: departmentSessionToken,
              applicationNo: inchargeApplicationNo,
              applicationId: linkedIncharge.applicationId || linkedIncharge.applicationNo || inchargeApplicationNo,
              requestId: linkedIncharge.requestId || inchargeApplicationNo,
              activationRequestId: linkedIncharge.activationRequestId || inchargeApplicationNo,
              id: linkedIncharge.id || inchargeApplicationNo,
              referenceNo: linkedIncharge.referenceNo || linkedIncharge.requestId || reference,
              userId: linkedIncharge.userId || '',
              role: linkedIncharge.role || 'incharge',
              schoolCode: inchargeSchoolCode,
              udiseCode: inchargeSchoolCode,
              rejectionReason,
              rejectionRemark: rejectionReason,
              departmentRemark: rejectionReason,
              remark: rejectionReason,
              remarks: rejectionReason,
              reason: rejectionReason,
              reviewedAt: reviewUpdates.reviewedAt,
              updates: reviewUpdates,
              application: reviewUpdates,
              data: reviewUpdates
            });
            linkedInchargeRejected = true;
          }
        }
        status.textContent = `${response.message || `Application ${applicationNo} updated in school portal.`}${linkedInchargeRejected ? ' The linked Incharge ID request was also rejected.' : ''}`;
        showDepartmentSuccess('Application updated!', status.textContent);
        await renderSheetsDepartmentDashboard();
      } catch (error) {
        status.textContent = error.message || 'Could not update this application in school portal.';
        button.disabled = false;
      }
    });
    rejectedList.replaceChildren();
    const rejectedApplications = applications.filter(item => applicationStatus(item).includes('reject'));
    applications.filter(item => {
      const role = String(item.role || item.userRole || item.accountRole || item.roleName || '');
      return /head/i.test(role) && !/incharge/i.test(role) && applicationStatus(item).includes('reject');
    }).forEach(headApplication => {
      const reference = String(headApplication.referenceNo || headApplication.requestId || '').trim();
      const schoolCode = String(departmentRecordValue(headApplication, ['udiseCode', 'schoolCode', 'schoolId']).value || '').trim();
      const linkedIncharge = applications.find(candidate => {
        const role = String(candidate.role || candidate.userRole || candidate.accountRole || candidate.roleName || '');
        if (!/incharge/i.test(role)) return false;
        const candidateReference = String(candidate.referenceNo || candidate.requestId || '').trim();
        const candidateSchoolCode = String(departmentRecordValue(candidate, ['udiseCode', 'schoolCode', 'schoolId']).value || '').trim();
        return Boolean((reference && candidateReference === reference)
          || (schoolCode && candidateSchoolCode === schoolCode));
      });
      if (linkedIncharge && !rejectedApplications.some(item => item === linkedIncharge)) {
        const remark = departmentRecordValue(headApplication, ['rejectionReason', 'rejectionRemark', 'departmentRemark', 'remark', 'remarks', 'reason']).value || '';
        rejectedApplications.push({
          ...linkedIncharge,
          status: 'rejected',
          rejectionReason: linkedIncharge.rejectionReason || remark,
          rejectionRemark: linkedIncharge.rejectionRemark || remark,
          reviewedAt: linkedIncharge.reviewedAt || headApplication.reviewedAt || headApplication.rejectedAt || ''
        });
      }
    });
    rejectedApplications.forEach(application => {
      const school = registrations.find(registration =>
        String(registration.udiseCode || '').trim() === String(application.udiseCode || application.schoolCode || '').trim()
      ) || {};
      const card = document.createElement('article');
      card.className = 'department-application-card department-rejected-card';
      const copy = document.createElement('div');
      copy.className = 'department-record-copy';
      const title = document.createElement('strong');
      title.textContent = `${application.name || application.role || 'Account applicant'} · ${application.userId || 'ID pending'}`;
      const meta = document.createElement('small');
      meta.textContent = `Application ${application.applicationNo || '—'} · ${application.role || '—'} · ${application.schoolName || school.schoolName || 'School details'}`;
      const rejectedBadge = document.createElement('span');
      rejectedBadge.className = 'department-application-status is-rejected';
      rejectedBadge.textContent = 'REJECTED';
      copy.append(title, meta, rejectedBadge);
      const details = document.createElement('dl');
      details.className = 'department-application-details';
      [['UDISE code', application.udiseCode || application.schoolCode || school.udiseCode], ['District', application.district || school.district], ['Submitted', application.submittedAt ? new Date(application.submittedAt).toLocaleString() : 'Not recorded'], ['Reviewed', application.reviewedAt || application.rejectedAt ? new Date(application.reviewedAt || application.rejectedAt).toLocaleString() : 'Not recorded']].forEach(([label, value]) => {
        const cell = document.createElement('div');
        const term = document.createElement('dt');
        const description = document.createElement('dd');
        term.textContent = label;
        description.textContent = value || '—';
        cell.append(term, description);
        details.appendChild(cell);
      });
      const remark = document.createElement('div');
      remark.className = 'department-rejection-remark';
      const remarkTitle = document.createElement('strong');
      remarkTitle.textContent = 'Department rejection remark';
             const remarkText = document.createElement('span');
       remarkText.textContent = departmentRecordValue(application, ['sendBackReason', 'sendBackRemark', 'sendBackRemarks', 'correctionReason', 'returnReason', 'departmentRemark', 'departmentRemarks', 'rejectionReason', 'rejectionRemark', 'remark', 'remarks', 'reason', 'comments']).value || 'No department remark was returned by school portal.';
      remark.append(remarkTitle, remarkText);
      const retryButton = document.createElement('button');
      retryButton.type = 'button';
      retryButton.className = 'button button-secondary';
      retryButton.textContent = 'Allow applicant to resubmit';
      retryButton.addEventListener('click', async () => {
        const sendBackRemark = window.prompt(
          'Enter Send Back Remark for School:'
        );

        if (!sendBackRemark || !sendBackRemark.trim()) {
          return;
        }

        retryButton.disabled = true;
        try {
          const applicationNo = application.applicationNo || application.applicationId || application.requestId;
          await googleSheetsRequest({
            action: 'reopenActivation',
            token: departmentSessionToken,
            applicationNo,
            applicationId: applicationNo,
            referenceNo: application.referenceNo || application.requestId,
            userId: application.userId,
            role: application.role,
            sendBackRemark: sendBackRemark.trim(),
            remark: sendBackRemark.trim()
          });
          status.textContent = `Application ${applicationNo || ''} reopened for resubmission in school portal.`;
          showDepartmentSuccess('Resubmission enabled', status.textContent);
          await renderSheetsDepartmentDashboard();
        } catch (error) {
          const message = error?.message || '';
          status.textContent = /number of columns.*data.*range/i.test(message)
            ? 'school portal could not reopen this application: the Apps Script handler is writing 6 values to a 5-column range. Update the reopenActivation handler to use the sheet’s exact column count, then try again.'
            : message || 'Could not reopen this rejected application in school portal.';
          retryButton.disabled = false;
        }
      });
      card.append(copy, details, remark, retryButton);
      rejectedList.appendChild(card);
    });
    if (!rejectedList.children.length) rejectedList.textContent = 'No rejected applications.';
    schoolList.replaceChildren();
    registrations.forEach(registration => {
      const card = document.createElement('article');
      card.className = 'department-record-card department-school-record-card';
      const copy = document.createElement('div');
      copy.className = 'department-record-copy';
      const title = document.createElement('strong');
      title.textContent = registration.schoolName || 'School registration';
      const meta = document.createElement('small');
      meta.textContent = `Reference ${registration.referenceNo} · UDISE ${registration.udiseCode} · ${registration.district || ''} · ${registration.status || 'Pending'}`;
      copy.append(title, meta);
      const schoolActions = document.createElement('div');
      schoolActions.className = 'department-management-actions';
      const editSchool = document.createElement('button');
      editSchool.type = 'button';
      editSchool.className = 'button button-secondary';
      editSchool.textContent = 'Edit school details';
      editSchool.addEventListener('click', async () => {
        const fields = [
          { name: 'schoolName', label: 'School name', value: registration.schoolName, required: true },
          { name: 'udiseCode', label: 'UDISE code', value: registration.udiseCode, required: true, maxLength: 11 },
          { name: 'district', label: 'District', value: registration.district, required: true },
          { name: 'contactName', label: 'School Head / contact name', value: registration.contactName, required: true },
          { name: 'phone', label: 'Mobile number', value: registration.phone, required: true },
          { name: 'email', label: 'Email address', value: registration.email, type: 'email', required: true },
          { name: 'address', label: 'School address', value: registration.address, required: true, multiline: true }
        ];
        fields.onSave = async values => {
          const registrationUpdates = {
            ...values,
            school: values.schoolName,
            schoolCode: values.udiseCode,
            schoolId: values.udiseCode,
            mobile: values.phone,
            mobileNumber: values.phone,
            headName: values.contactName,
            schoolHeadName: values.contactName,
            emailAddress: values.email,
            schoolAddress: values.address
          };
          const originalReference = registration.referenceNo || registration.requestId || registration.registrationId;
          const originalSchoolCode = registration.udiseCode || registration.schoolCode || registration.schoolId;
          await googleSheetsRequest({
            action: 'departmentUpdateRegistration', token: departmentSessionToken,
            referenceNo: originalReference, requestId: registration.requestId,
            registrationId: registration.registrationId || originalReference,
            id: registration.id || originalReference,
            udiseCode: originalSchoolCode, schoolCode: originalSchoolCode, schoolId: originalSchoolCode,
            originalUdiseCode: originalSchoolCode, originalSchoolCode,
            registration: registrationUpdates, registrationData: registrationUpdates,
            updates: registrationUpdates, data: registrationUpdates, school: registrationUpdates,
            ...registrationUpdates
          });
          const id = normalizedDepartmentKey(originalReference);
          await verifyDepartmentSheetUpdate(
            'departmentListRegistrations', 'registrations', item => {
              const savedReference = departmentRecordValue(item, ['referenceNo', 'requestId', 'reference', 'registrationId', 'id']).value;
              const savedSchoolCode = departmentRecordValue(item, ['udiseCode', 'schoolCode', 'schoolId']).value;
              return (id && normalizedDepartmentKey(savedReference) === id)
                || String(savedSchoolCode || '') === String(originalSchoolCode || '');
            },
            values,
            {
              schoolName: ['schoolName', 'school'], udiseCode: ['udiseCode', 'schoolCode', 'schoolId'],
              district: ['district'], contactName: ['contactName', 'headName', 'schoolHeadName'],
              phone: ['phone', 'mobile', 'mobileNumber'], email: ['email', 'emailAddress'], address: ['address', 'schoolAddress']
            }
          );
        };
        const saved = await editDepartmentRecord('Update school registration', fields);
        if (saved) {
          status.textContent = 'School details updated in school portal.';
          showDepartmentSuccess('School details updated!', status.textContent);
          await renderSheetsDepartmentDashboard();
        }
      });
      const deleteSchool = document.createElement('button');
      deleteSchool.type = 'button';
      deleteSchool.className = 'button department-delete-button';
      deleteSchool.textContent = 'Delete school and all records';
      deleteSchool.addEventListener('click', async () => {
        const confirmed = window.confirm(`Permanently delete ${registration.schoolName || 'this school'} and its linked school data from school portal? This should remove attendance, stock, fund, student, account, registration records, and uploaded supporting documents.`);
        if (!confirmed) return;
        deleteSchool.disabled = true;
        try {
          await googleSheetsRequest({
            action: 'departmentDeleteSchool',
            token: departmentSessionToken,
            referenceNo: registration.referenceNo || registration.requestId || registration.registrationId,
            udiseCode: registration.udiseCode || registration.schoolCode || registration.schoolId,
            schoolId: registration.udiseCode || registration.schoolCode || registration.schoolId,
            deleteUploadedDocuments: true
          });
          status.textContent = 'School, associated records, and uploaded supporting documents deleted from school portal.';
          showDepartmentSuccess('School deleted successfully!', status.textContent);
          await renderSheetsDepartmentDashboard();
        } catch (error) {
          status.textContent = error.message || 'The backend could not delete the school and its associated school portal data.';
          deleteSchool.disabled = false;
        }
      });
      schoolActions.append(editSchool, deleteSchool);
      card.append(copy, schoolActions);
      schoolList.appendChild(card);
    });
    if (!schoolList.children.length) schoolList.textContent = 'No school registrations are saved in school portal.';
         usersList.replaceChildren();
     deactivatedUsersList?.replaceChildren();
           const inactiveUser = departmentUserIsInactive;
      users.filter(departmentUserIsActive).forEach(user => {
      const card = document.createElement('article');
      card.className = 'department-record-card';
      const copy = document.createElement('div');
      copy.className = 'department-record-copy';
      const title = document.createElement('strong');
      title.textContent = `${user.name || user.role} · ${user.userId}`;
      const meta = document.createElement('small');
      meta.textContent = `${user.role || 'School user'} · ${user.status || 'Active'} · ${user.schoolCode || 'Department account'}`;
      copy.append(title, meta);
      const profileActions = document.createElement('div');
      profileActions.className = 'department-management-actions';
      const editProfile = document.createElement('button');
      editProfile.type = 'button';
      editProfile.className = 'button button-secondary';
      editProfile.textContent = 'Manage profile';
      editProfile.addEventListener('click', async () => {
        const fields = [
          { name: 'name', label: 'Full name', value: user.name, required: true },
          { name: 'mobile', label: 'Mobile number', value: user.mobile || user.phone, required: true },
          { name: 'email', label: 'Email address', value: user.email, type: 'email', required: true }
        ];
        fields.onSave = async values => {
          await googleSheetsRequest({
            action: 'departmentUpdateUser', token: departmentSessionToken,
            userId: user.userId, originalUserId: user.userId,
            schoolCode: user.schoolCode, schoolId: user.schoolCode,
            updates: values, profile: values, user: values, data: values, ...values
          });
          const userId = normalizedDepartmentKey(user.userId);
          await verifyDepartmentSheetUpdate(
            'departmentListUsers', 'users', item =>
              normalizedDepartmentKey(departmentRecordValue(item, ['userId', 'username', 'loginId']).value) === userId,
            values,
            {
              name: ['name', 'fullName', 'displayName', 'contactName'],
              mobile: ['mobile', 'phone', 'phoneNumber', 'mobileNumber'],
              email: ['email', 'emailAddress']
            }
          );
        };
        const saved = await editDepartmentRecord(`Manage ${user.role || 'school'} profile`, fields);
        if (saved) {
          status.textContent = 'Profile changes saved in school portal.';
          showDepartmentSuccess('User profile updated!', status.textContent);
          await renderSheetsDepartmentDashboard();
        }
      });
      const deactivateUser = document.createElement('button');
      deactivateUser.type = 'button';
      deactivateUser.className = 'button button-secondary';
      deactivateUser.textContent = 'Deactivate user';
      deactivateUser.setAttribute('aria-label', `Deactivate ${user.userId}`);
      deactivateUser.addEventListener('click', async () => {
        if (!await confirmDepartmentAccountChange('Deactivate', user.userId)) return;
        deactivateUser.disabled = true;
        try {
          const updates = { status: 'inactive', accountStatus: 'inactive', userStatus: 'inactive', state: 'inactive', isActive: false };
          await googleSheetsRequest({
            action: 'departmentUpdateUser', token: departmentSessionToken,
            userId: user.userId, originalUserId: user.userId, targetUserId: user.userId,
            schoolCode: user.schoolCode, schoolId: user.schoolCode, updates, profile: updates, user: updates, data: updates, ...updates
          });
          await verifyDepartmentSheetUpdate(
            'departmentListUsers', 'users', item =>
              normalizedDepartmentKey(departmentRecordValue(item, ['userId', 'username', 'loginId']).value) === normalizedDepartmentKey(user.userId),
            { status: 'inactive' },
            { status: ['status', 'accountStatus', 'userStatus', 'state'] }
          );
          status.textContent = `${user.userId} was deactivated in school portal.`;
          showDepartmentSuccess('User deactivated', status.textContent);
          await renderSheetsDepartmentDashboard();
        } catch (error) {
          status.textContent = error.message || 'Could not deactivate this user in school portal.';
          deactivateUser.disabled = false;
        }
      });
      profileActions.append(editProfile, deactivateUser);
      card.append(copy, profileActions);
      usersList.appendChild(card);
    });
         if (!usersList.children.length) usersList.textContent = 'No active users are listed in school portal.';
     users.filter(inactiveUser).forEach(user => {
       const card = document.createElement('article');
       card.className = 'department-record-card';
       const copy = document.createElement('div');
       copy.className = 'department-record-copy';
       const title = document.createElement('strong');
       title.textContent = `${user.name || user.role || 'School user'} · ${user.userId}`;
       const meta = document.createElement('small');
       meta.textContent = `${user.role || 'School user'} · Deactivated · ${user.schoolCode || 'Department account'}`;
       copy.append(title, meta);
       const reactivate = document.createElement('button');
       reactivate.type = 'button';
       reactivate.className = 'button button-primary';
       reactivate.textContent = 'Reactivate user';
       reactivate.addEventListener('click', async () => {
                   if (!await confirmDepartmentAccountChange('Reactivate', user.userId)) return;
          reactivate.disabled = true;
                   const updates = {
            status: 'Active', Status: 'Active',
            accountStatus: 'Active', AccountStatus: 'Active',
            userStatus: 'Active', UserStatus: 'Active',
            state: 'Active', State: 'Active',
            isActive: true, IsActive: true, active: true, Active: true,
            enabled: true, Enabled: true
          };
          try {
            await googleSheetsRequest({
              action: 'departmentUpdateUser', token: departmentSessionToken,
              userId: user.userId, UserID: user.userId, username: user.userId,
              originalUserId: user.userId, targetUserId: user.userId,
              schoolCode: user.schoolCode, schoolId: user.schoolCode,
              updates, profile: updates, user: updates, data: updates, ...updates
            });
            await verifyDepartmentSheetUpdate(
              'departmentListUsers', 'users', item =>
                normalizedDepartmentKey(departmentRecordValue(item, ['userId', 'username', 'loginId']).value) === normalizedDepartmentKey(user.userId),
              { status: 'Active', isActive: true },
              {
                status: ['status', 'accountStatus', 'userStatus', 'state'],
                isActive: ['isActive', 'active', 'enabled']
              }
            );
           status.textContent = `${user.userId} was reactivated in school portal.`;
           showDepartmentSuccess('User reactivated', status.textContent);
           await renderSheetsDepartmentDashboard();
         } catch (error) {
           status.textContent = error.message || 'Could not reactivate this user in school portal.';
           reactivate.disabled = false;
         }
       });
       card.append(copy, reactivate);
       deactivatedUsersList?.appendChild(card);
     });
     if (deactivatedUsersList && !deactivatedUsersList.children.length) deactivatedUsersList.textContent = 'No deactivated users.';
     const profilesList = document.getElementById('departmentProfilesList');
    profilesList.replaceChildren();
    users.filter(user => /head|incharge/i.test(String(user.role || ''))).forEach(user => {
      const profileCard = document.createElement('article');
      profileCard.className = 'department-application-card';
      const profileCopy = document.createElement('div');
      profileCopy.className = 'department-record-copy';
      const profileName = document.createElement('strong');
      profileName.textContent = `${user.name || 'Staff profile'} · ${user.role}`;
      const profileMeta = document.createElement('small');
      profileMeta.textContent = `User ID ${user.userId || '—'} · UDISE ${user.schoolCode || '—'} · ${user.email || 'Email not listed'}`;
      profileCopy.append(profileName, profileMeta);
      const manage = document.createElement('button');
      manage.type = 'button';
      manage.className = 'button button-secondary';
      manage.textContent = 'Edit profile in school portal';
      manage.addEventListener('click', async () => {
        const fields = [
          { name: 'name', label: 'Full name', value: user.name, required: true },
          { name: 'mobile', label: 'Mobile number', value: user.mobile || user.phone, required: true },
          { name: 'email', label: 'Email address', value: user.email, type: 'email', required: true }
        ];
        fields.onSave = async values => {
          const updates = {
            ...values,
            fullName: values.name,
            displayName: values.name,
            contactName: values.name,
            phone: values.mobile,
            phoneNumber: values.mobile,
            mobileNumber: values.mobile,
            emailAddress: values.email
          };
          await googleSheetsRequest({
            action: 'departmentUpdateUser', token: departmentSessionToken,
            userId: user.userId, originalUserId: user.userId,
            schoolCode: user.schoolCode, schoolId: user.schoolCode, UDISECode: user.schoolCode,
            updates, profile: updates, user: updates, data: updates, ...updates
          });
          const targetId = normalizedDepartmentKey(user.userId);
          await verifyDepartmentSheetUpdate(
            'departmentListUsers', 'users', item =>
              normalizedDepartmentKey(departmentRecordValue(item, ['userId', 'username', 'loginId']).value) === targetId,
            values,
            {
              name: ['name', 'fullName', 'displayName', 'contactName'],
              mobile: ['mobile', 'phone', 'phoneNumber', 'mobileNumber'],
              email: ['email', 'emailAddress']
            }
          );
        };
        if (await editDepartmentRecord(`Manage ${user.role} profile`, fields)) {
          status.textContent = 'User profile changes were verified in school portal.';
          showDepartmentSuccess('User profile updated!', status.textContent);
          await renderSheetsDepartmentDashboard();
        }
      });
      profileCard.append(profileCopy, manage);
      profilesList.appendChild(profileCard);
    });
    if (!profilesList.children.length) profilesList.textContent = userLoad.error
      ? 'school portal could not return Head or Incharge profiles. Check the connection and reload the Department dashboard.'
      : 'No Head or Incharge profiles were returned from school portal.';
    status.textContent = listErrors.length
      ? `Could not load ${listErrors.join(', ')} from school portal. Data from other available lists is still shown; check the connection and reopen the Department dashboard.`
      : '';
  } catch (error) {
    const message = error?.message || '';
    status.textContent = /failed to fetch|networkerror|load failed/i.test(message)
      ? 'Could not connect to school portal. Check your internet connection and Department sign-in, then reopen the dashboard.'
      : message || 'Could not load department records from school portal.';
  }
}

document.getElementById('departmentRefreshAll')?.addEventListener('click', async event => {
  const button = event.currentTarget;
  const status = document.getElementById('departmentDashboardStatus');
  if (!departmentSessionToken || button.disabled) return;
  button.disabled = true;
  button.textContent = 'Refreshing…';
  status.textContent = '';
  try {
    await renderSheetsDepartmentDashboard();
    if (!status.textContent.trim()) status.textContent = 'All department data refreshed from school portal.';
  } finally {
    button.disabled = false;
    button.textContent = '↻ Refresh all data';
  }
});

departmentLoginForm?.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const username = departmentUserIdInput.value.trim();
  const status = document.getElementById('departmentLoginStatus');
  if (departmentLoginSubmit) {
    departmentLoginSubmit.disabled = true;
    departmentLoginSubmit.textContent = departmentOtpStep ? 'Verifying OTP…' : 'Checking credentials…';
  }
  try {
    if (!departmentOtpStep) {
      const password = departmentPasswordInput.value;
      const result = await googleSheetsRequest({ action: 'departmentLoginStart', username, password });
      const role = String(result.user?.role || result.role || '').trim().toLowerCase();
      if (!['department', 'admin'].includes(role)) {
        throw new Error('The backend did not identify this account as Department or Admin. Check the deployed login function and Users sheet role column.');
      }
      departmentOtpStep = true;
      departmentUserIdInput.disabled = true;
      departmentPasswordInput.disabled = true;
      departmentPasswordField.hidden = true;
      departmentOtpField.hidden = false;
      departmentOtpInput.disabled = false;
      departmentOtpInput.required = true;
      cancelDepartmentOtp.hidden = false;
      departmentLoginSubmit.textContent = 'Verify OTP';
      status.textContent = `A 6-digit verification code was sent to ${result.emailMasked || 'your registered email'}.`;
      showDepartmentOtpSent(result.emailMasked);
      startDepartmentOtpResendCooldown();
      departmentOtpInput.focus();
      return;
    }

    const otp = departmentOtpInput.value.trim();
    if (!/^[0-9]{6}$/.test(otp)) {
      departmentOtpInput.setCustomValidity('Enter the 6-digit OTP sent to your registered email.');
      departmentOtpInput.reportValidity();
      return;
    }
    departmentOtpInput.setCustomValidity('');
    const result = await googleSheetsRequest({ action: 'verifyLoginOtp', username, otp });
    const user = result.user || result.profile || {};
    const role = String(user.role || result.role || '').trim().toLowerCase();
    if (!result.token || !['department', 'admin'].includes(role)) {
      throw new Error('OTP was accepted, but the backend did not return an authorized Department/Admin session. Check the verifyLoginOtp response and role mapping.');
    }
         departmentSessionToken = result.token;
     departmentSessionId = username;
     departmentSessionName = getDepartmentDisplayName(user, departmentSessionId);
     sessionStorage.setItem('schoolMealDepartmentToken', departmentSessionToken);
     sessionStorage.setItem('schoolMealDepartmentId', departmentSessionId);
     sessionStorage.setItem('schoolMealDepartmentName', departmentSessionName);
     updateDepartmentHeaderId();

         status.textContent = '';
     departmentLoginPanel.hidden = true;
           departmentDashboardPanel.hidden = false;
      departmentDialog?.classList.add('is-dashboard');
      departmentDialog?.classList.add('is-admin001-dashboard');
      ensureAdmin001Overview();
      document.querySelectorAll('.department-view').forEach(view => { view.hidden = view.id !== 'departmentPendingView'; });
      const adminHome = document.querySelector('[data-admin001-home]');
      if (adminHome) {
        document.querySelectorAll('.department-view').forEach(view => { view.hidden = true; });
        document.getElementById('admin001Overview').hidden = false;
        document.querySelectorAll('.department-menu [data-department-view]').forEach(item => item.setAttribute('aria-current', String(item === adminHome)));
      } else {
        document.querySelectorAll('[data-department-view]').forEach(item => item.setAttribute('aria-current', String(item.dataset.departmentView === 'departmentPendingView')));
      }
    await renderSheetsDepartmentDashboard();
  } catch (error) {
    status.textContent = error.message || 'Could not connect to the school portal login service.';
  } finally {
    if (departmentLoginSubmit) {
      departmentLoginSubmit.disabled = false;
      departmentLoginSubmit.textContent = departmentOtpStep ? 'Verify OTP' : 'Sign in to department dashboard';
    }
  }
});

departmentOtpInput?.addEventListener('input', () => departmentOtpInput.setCustomValidity(''));
resendDepartmentOtpButton?.addEventListener('click', async () => {
  if (!departmentOtpStep || Date.now() < departmentOtpResendAt) return;
  resendDepartmentOtpButton.disabled = true;
  resendDepartmentOtpButton.textContent = 'Sending code…';
  const status = document.getElementById('departmentLoginStatus');
  try {
    const result = await googleSheetsRequest({
      action: 'departmentLoginStart',
      username: departmentUserIdInput.value.trim(),
      password: departmentPasswordInput.value
    });
    const role = String(result.user?.role || result.role || '').trim().toLowerCase();
    if (!['department', 'admin'].includes(role)) {
      throw new Error('The backend did not identify this account as Department or Admin.');
    }
    startDepartmentOtpResendCooldown();
    status.textContent = `A new 6-digit verification code was sent to ${result.emailMasked || 'your registered email'}.`;
    showDepartmentOtpSent(result.emailMasked, true);
  } catch (error) {
    resendDepartmentOtpButton.disabled = false;
    resendDepartmentOtpButton.textContent = 'Try resending verification code';
    status.textContent = error.message || 'Could not resend the verification code.';
  }
});
cancelDepartmentOtp?.addEventListener('click', () => {
  resetDepartmentOtpStep();
  document.getElementById('departmentLoginStatus').textContent = '';
  departmentPasswordInput?.focus();
});

document.getElementById('departmentLogout')?.addEventListener('click', async () => {
  const token = departmentSessionToken;
  departmentSessionToken = '';
  try {
         sessionStorage.removeItem('schoolMealDepartmentToken');
     sessionStorage.removeItem('schoolMealDepartmentId');
     sessionStorage.removeItem('schoolMealDepartmentName');

    if (token) await googleSheetsRequest({ action: 'logout', token });
  } catch (error) {
    // The browser session is cleared even if the logout request cannot reach Apps Script.
  }
     departmentSessionId = '';
   departmentSessionName = '';
   updateDepartmentHeaderId('—');

          departmentDialog?.classList.remove('is-dashboard', 'is-admin001-dashboard');
    ensureAdmin001Overview();
    departmentDashboardPanel.hidden = true;
  departmentLoginPanel.hidden = false;
  document.getElementById('departmentLoginForm')?.reset();
  resetDepartmentOtpStep();
});

if (departmentSessionToken) {
  updateDepartmentHeaderId();
     departmentLoginPanel.hidden = true;
       departmentDashboardPanel.hidden = false;
    departmentDialog?.classList.add('is-dashboard', 'is-admin001-dashboard');
    ensureAdmin001Overview();
   document.querySelectorAll('.department-view').forEach(view => { view.hidden = view.id !== 'departmentPendingView'; });
   const adminHome = document.querySelector('[data-admin001-home]');
   if (adminHome) {
     document.querySelectorAll('.department-view').forEach(view => { view.hidden = true; });
     document.getElementById('admin001Overview').hidden = false;
     document.querySelectorAll('.department-menu [data-department-view]').forEach(item => item.setAttribute('aria-current', String(item === adminHome)));
   } else {
     document.querySelectorAll('[data-department-view]').forEach(item => item.setAttribute('aria-current', String(item.dataset.departmentView === 'departmentPendingView')));
   }
  if (departmentDialog && !departmentDialog.open) departmentDialog.showModal();
  renderSheetsDepartmentDashboard();
}

 document.querySelectorAll('[data-department-view]').forEach(button => {
       button.addEventListener('click', () => {
      const viewId = button.dataset.departmentView;
      document.querySelectorAll('.department-view').forEach(view => { view.hidden = view.id !== viewId; });
      const overview = document.getElementById('admin001Overview');
      if (overview) overview.hidden = viewId !== 'admin001Overview';
      document.querySelectorAll('.department-menu [data-department-view]').forEach(item => item.setAttribute('aria-current', String(item === button)));
    });
 });

 const openDepartmentSummaryCard = card => {
   const viewId = card.dataset.departmentView;
   document.querySelectorAll('.department-view').forEach(view => { view.hidden = view.id !== viewId; });
   document.querySelectorAll('.department-menu [data-department-view]').forEach(item => {
     item.setAttribute('aria-current', String(item.dataset.departmentView === viewId));
   });
   if (viewId === 'departmentHistoryView') {
     const history = document.getElementById('departmentApplicationHistory');
     if (history) {
       history.dataset.applicationFilter = card.dataset.applicationFilter || 'all';
       history.querySelector('input[type="search"]')?.dispatchEvent(new Event('input', { bubbles: true }));
     }
   }
 };
 document.getElementById('departmentSummary')?.addEventListener('click', event => {
   const card = event.target.closest('.department-stat-card[role="button"]');
   if (card) openDepartmentSummaryCard(card);
 });
 document.getElementById('departmentSummary')?.addEventListener('keydown', event => {
   if (event.key !== 'Enter' && event.key !== ' ') return;
   const card = event.target.closest('.department-stat-card[role="button"]');
   if (!card) return;
   event.preventDefault();
   openDepartmentSummaryCard(card);
 });

document.getElementById('departmentPasswordForm')?.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const currentPassword = String(data.get('currentPassword') || '');
  const newPassword = String(data.get('newPassword') || '');
  const confirm = String(data.get('confirmPassword') || '');
  const status = document.getElementById('departmentPasswordStatus');
  if (!departmentSessionToken) { status.textContent = 'Department session expired. Sign in again.'; return; }
  if (newPassword !== confirm) { status.textContent = 'The new passwords do not match.'; return; }
  try {
    await googleSheetsRequest({ action: 'changePassword', token: departmentSessionToken, currentPassword, newPassword });
    status.textContent = 'Department password updated in school portal.';
    showDepartmentSuccess('Password updated!', status.textContent);
    form.reset();
  } catch (error) {
    status.textContent = error.message || 'Could not update the department password.';
  }
});

const departmentTrackerForm = document.getElementById('departmentTrackerForm');
const departmentTrackerType = document.getElementById('departmentTrackerSearchType');
const departmentTrackerValue = document.getElementById('departmentTrackerSearchValue');
const departmentTrackerStatus = document.getElementById('departmentTrackerStatus');
const departmentTrackerResults = document.getElementById('departmentTrackerResults');

departmentTrackerType?.addEventListener('change', () => {
  const searchingByApplication = departmentTrackerType.value === 'application';
  departmentTrackerValue.placeholder = searchingByApplication ? 'Enter application number' : 'Enter registration reference';
  departmentTrackerValue.setAttribute('aria-label', searchingByApplication ? 'Application number' : 'Registration reference');
});

departmentTrackerForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!departmentTrackerForm.reportValidity()) return;
  const searchType = departmentTrackerType.value;
  const searchValue = departmentTrackerValue.value.trim();
  const searchKey = normalizedDepartmentKey(searchValue);
  departmentTrackerResults.replaceChildren();
  departmentTrackerStatus.textContent = 'Searching school portal…';

  const getRows = response => {
    const sources = [response, response?.data].filter(Boolean);
    for (const source of sources) {
      const collection = Object.entries(source).find(([key, value]) =>
        ['applications', 'records'].includes(normalizedDepartmentKey(key)) && Array.isArray(value)
      )?.[1];
      if (collection) return collection.map(item => ({
        ...(item?.data && typeof item.data === 'object' ? item.data : {}), ...item
      }));
    }
    return [];
  };
  const valueFor = (record, aliases) => departmentRecordValue(record, aliases).value;
  const addDetail = (list, label, value) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value == null || value === '' ? '—' : String(value);
    row.append(term, description);
    list.appendChild(row);
  };

  try {
    let application = null;
    let registration = null;
    if (searchType === 'reference') {
      const response = await googleSheetsRequest({
        action: 'lookupRegistration', token: departmentSessionToken,
        referenceNo: searchValue, refresh: true,
        includeApplications: true, includeActivationApplications: true
      });
      const registrationSource = response?.registration || response?.registrationData
        || response?.data?.registration || response?.data?.registrationData;
      if (registrationSource && typeof registrationSource === 'object') {
        registration = flattenRegistrationRecord(registrationSource);
        const possibleApplications = getRows(response);
        application = possibleApplications.find(item => {
          const reference = valueFor(item, ['referenceNo', 'requestId', 'registrationId']);
          return reference && normalizedDepartmentKey(reference) === searchKey;
        }) || null;
      }
    } else {
      const response = await googleSheetsRequest({ action: 'departmentListApplications', token: departmentSessionToken });
      application = getRows(response).find(item => {
        const appNo = valueFor(item, ['applicationNo', 'applicationId', 'activationRequestId', 'id']);
        return appNo && normalizedDepartmentKey(appNo) === searchKey;
      }) || null;
      if (application) {
        const referenceNo = valueFor(application, ['referenceNo', 'registrationReference', 'registrationId']);
        if (referenceNo) {
          const response = await googleSheetsRequest({
            action: 'lookupRegistration', token: departmentSessionToken,
            referenceNo: String(referenceNo), refresh: true,
            includeApplications: true, includeActivationApplications: true
          });
          const source = response?.registration || response?.registrationData
            || response?.data?.registration || response?.data?.registrationData;
          if (source && typeof source === 'object') registration = flattenRegistrationRecord(source);
        }
      }
    }

    if (!application && !registration) {
      departmentTrackerStatus.textContent = 'No matching application was found. Check the number and try again.';
      return;
    }

    const heading = document.createElement('h4');
    heading.textContent = registration?.schoolName || application?.schoolName || 'Application record';
    departmentTrackerResults.appendChild(heading);
    const details = document.createElement('dl');
    details.className = 'department-application-details';
    if (registration) {
      addDetail(details, 'Registration reference', valueFor(registration, ['referenceNo', 'requestId', 'registrationId']));
      addDetail(details, 'School name', valueFor(registration, ['schoolName', 'school', 'institutionName']));
      addDetail(details, 'UDISE code', valueFor(registration, ['udiseCode', 'schoolCode', 'schoolId']));
      addDetail(details, 'Registration status', valueFor(registration, ['status', 'registrationStatus', 'applicationStatus']) || 'Pending');
      addDetail(details, 'Registration submitted', valueFor(registration, ['submittedAt', 'submittedDate', 'createdAt']));
    }
    if (application) {
      addDetail(details, 'Application number', valueFor(application, ['applicationNo', 'applicationId', 'activationRequestId', 'id']));
      addDetail(details, 'Role', valueFor(application, ['role', 'userRole', 'accountRole']));
      addDetail(details, 'Applicant / User ID', valueFor(application, ['name', 'applicantName', 'userId', 'requestedUserId']));
      addDetail(details, 'Application status', valueFor(application, ['status', 'applicationStatus', 'approvalStatus']) || 'Pending');
      addDetail(details, 'Submitted', valueFor(application, ['submittedAt', 'submittedDate', 'createdAt', 'appliedOn']));
      addDetail(details, 'Reviewed', valueFor(application, ['reviewedAt', 'approvedAt', 'rejectedAt', 'updatedAt']));
      addDetail(details, 'Department remark', valueFor(application, ['sendBackRemark', 'sendBackReason', 'correctionReason', 'departmentRemark', 'rejectionRemark', 'rejectionReason', 'remark', 'remarks', 'reason']));
    }
    departmentTrackerResults.appendChild(details);
    departmentTrackerStatus.textContent = 'Matching application details loaded from school portal.';
  } catch (error) {
    departmentTrackerStatus.textContent = error.message || 'Could not track this application in school portal.';
  }
});

document.getElementById('departmentReportsForm')?.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const schoolId = data.get('schoolId');
  const start = data.get('startDate');
  const end = data.get('endDate');
  const results = document.getElementById('departmentReportsResults');
  results.replaceChildren();
  if (start > end) { results.textContent = 'Start date must be on or before end date.'; return; }
  const reports = readOnboardingList('schoolMealReports').filter(report => report.schoolId === schoolId && report.date >= start && report.date <= end);
  if (!reports.length) { results.textContent = 'No reports found for this school and date range.'; return; }
  reports.sort((a, b) => a.date.localeCompare(b.date)).forEach(report => {
    const card = document.createElement('article');
    card.className = 'department-record-card';
    const copy = document.createElement('div');
    copy.className = 'department-record-copy';
    const title = document.createElement('strong');
    title.textContent = `Attendance report · ${report.date}`;
    const detail = document.createElement('small');
    detail.textContent = `Class 6: ${report.classCounts?.[0] ?? '—'} · Class 7: ${report.classCounts?.[1] ?? '—'} · Class 8: ${report.classCounts?.[2] ?? '—'} · Present: ${report.total ?? 0} · Meal served: ${report.served || '—'}`;
    copy.append(title, detail);
    card.appendChild(copy);
    results.appendChild(card);
  });
});

const departmentStockForm = document.getElementById('departmentStockForm');
const departmentStockSummary = document.getElementById('departmentStockSummary');
const departmentStockResults = document.getElementById('departmentStockResults');
const departmentMonthlyPdfButton = document.getElementById('departmentMonthlyPdfButton');
let latestDepartmentMonthlyReport = null;
const departmentStockYear = departmentStockForm?.elements.namedItem('year');
const departmentStockMonth = departmentStockForm?.elements.namedItem('month');
if (departmentStockYear) departmentStockYear.value = String(new Date().getFullYear());
if (departmentStockMonth) departmentStockMonth.value = String(new Date().getMonth() + 1).padStart(2, '0');

function tagLedgerEntryForCurrentSchool(form) {
  let schoolId = '';
  try { schoolId = sessionStorage.getItem('schoolMealCurrentSchoolId') || ''; } catch (error) { return; }
  if (!schoolId) return;
  const data = new FormData(form);
  const date = data.get('date');
  if (form.id === 'stockForm' || form.id === 'openingStockForm') {
    const grain = data.get('grain');
    const quantity = Number(data.get('quantity'));
    const entries = readOnboardingList('schoolMealStock');
    const entry = [...entries].reverse().find(item => !item.schoolId && item.date === date
      && item.grain === grain && Math.abs(Number(item.quantity)) === Math.abs(quantity));
    if (entry) {
      entry.schoolId = schoolId;
      saveOnboardingList('schoolMealStock', entries);
    }
  } else {
    const entries = readOnboardingList('schoolMealFunds');
    const amount = Number(data.get('amount'));
    const type = form.id === 'openingBananaFundForm' ? 'Banana Fund'
      : form.id === 'fundForm' ? (data.get('fundType') === 'Banana Fund' ? 'Banana Fund' : 'Fund') : 'Fund';
    const entry = [...entries].reverse().find(item => !item.schoolId && item.date === date
      && (item.type === 'Banana Fund' ? 'Banana Fund' : 'Fund') === type
      && Math.abs(Number(item.amount)) === Math.abs(amount));
    if (entry) {
      entry.schoolId = schoolId;
      saveOnboardingList('schoolMealFunds', entries);
    }
  }
  renderDepartmentStockTotals();
}
['stockForm', 'fundForm', 'openingStockForm', 'openingFundForm', 'openingBananaFundForm'].forEach(id => {
  document.getElementById(id)?.addEventListener('submit', event => tagLedgerEntryForCurrentSchool(event.currentTarget));
});

function getDepartmentSchoolLedger(schoolId) {
  const schoolReports = readOnboardingList('schoolMealReports').filter(report => report.schoolId === schoolId);
  const reportIds = new Set(schoolReports.map(report => report.id).filter(Boolean));
  const isLinkedToSchool = record => record.schoolId === schoolId || (record.reportId && reportIds.has(record.reportId));
  return {
    stock: readOnboardingList('schoolMealStock').filter(isLinkedToSchool),
    funds: readOnboardingList('schoolMealFunds').filter(isLinkedToSchool)
  };
}

function renderDepartmentStockTotals() {
  if (!departmentStockSummary) return;
  departmentStockSummary.replaceChildren();
  const schoolId = String(departmentStockForm?.elements.namedItem('schoolId')?.value || '');
  if (!schoolId) {
    departmentStockSummary.textContent = 'Select a school to view its stock and fund balances.';
    return;
  }
  const { stock, funds } = getDepartmentSchoolLedger(schoolId);
  const totals = [
    ['Wheat stock', `${stock.filter(item => item.grain === 'Wheat').reduce((sum, item) => sum + (Number(item.quantity) || 0), 0).toFixed(3)} kg`],
    ['Rice stock', `${stock.filter(item => item.grain === 'Rice').reduce((sum, item) => sum + (Number(item.quantity) || 0), 0).toFixed(3)} kg`],
    ['Cooking cost fund', `₹${funds.filter(item => item.type !== 'Banana Fund').reduce((sum, item) => sum + (Number(item.amount) || 0), 0).toFixed(2)}`],
    ['Banana fund', `₹${funds.filter(item => item.type === 'Banana Fund').reduce((sum, item) => sum + (Number(item.amount) || 0), 0).toFixed(2)}`]
  ];
  totals.forEach(([label, value]) => {
    const card = document.createElement('article');
    card.className = 'department-stat-card';
    const amount = document.createElement('strong');
    const caption = document.createElement('span');
    amount.textContent = value;
    caption.textContent = label;
    card.append(amount, caption);
    departmentStockSummary.appendChild(card);
  });
}

departmentStockForm?.elements.namedItem('schoolId')?.addEventListener('change', () => {
  renderDepartmentStockTotals();
  departmentStockResults?.replaceChildren();
  latestDepartmentMonthlyReport = null;
  if (departmentMonthlyPdfButton) departmentMonthlyPdfButton.hidden = true;
});

departmentStockForm?.addEventListener('submit', event => {
  event.preventDefault();
  if (!departmentStockForm.reportValidity()) return;
  departmentStockResults.replaceChildren();
  if (departmentMonthlyPdfButton) departmentMonthlyPdfButton.hidden = true;
  latestDepartmentMonthlyReport = null;
  const data = new FormData(departmentStockForm);
  const schoolId = String(data.get('schoolId'));
  const month = String(data.get('month')).padStart(2, '0');
  const year = String(data.get('year'));
  const monthKey = `${year}-${month}`;
  const startDate = `${monthKey}-01`;
  const endDate = `${monthKey}-${String(new Date(Number(year), Number(month), 0).getDate()).padStart(2, '0')}`;
  const schoolReports = readOnboardingList('schoolMealReports').filter(report => report.schoolId === schoolId);
  const { stock, funds } = getDepartmentSchoolLedger(schoolId);
  const monthReports = schoolReports.filter(report => report.date >= startDate && report.date <= endDate)
    .sort((first, second) => first.date.localeCompare(second.date));
  const monthStock = stock.filter(item => item.date >= startDate && item.date <= endDate)
    .sort((first, second) => first.date.localeCompare(second.date));
  const monthFunds = funds.filter(item => item.date >= startDate && item.date <= endDate)
    .sort((first, second) => first.date.localeCompare(second.date));
  const wheatBalance = stock.filter(item => item.grain === 'Wheat' && item.date <= endDate).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const riceBalance = stock.filter(item => item.grain === 'Rice' && item.date <= endDate).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const cookingBalance = funds.filter(item => item.type !== 'Banana Fund' && item.date <= endDate).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const bananaBalance = funds.filter(item => item.type === 'Banana Fund' && item.date <= endDate).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const monthlyMeals = monthReports.reduce((sum, report) => sum + (report.served === 'Yes' ? Number(report.total) || 0 : 0), 0);
  const summarizeBalance = (entries, matches, amountKey) => entries.filter(matches).reduce((balance, item) => {
    const amount = Number(item[amountKey]) || 0;
    const isOpeningEntry = /^opening(?:\s|$)/i.test(String(item.activity || item.details || ''));
    if (item.date < startDate || (isOpeningEntry && item.date <= endDate)) {
      balance.opening += amount;
    } else if (item.date <= endDate) {
      if (amount >= 0) balance.receipts += amount;
      else balance.expenditure += Math.abs(amount);
    }
    if (item.date <= endDate) balance.closing += amount;
    return balance;
  }, { opening: 0, receipts: 0, expenditure: 0, closing: 0 });
  const balanceSummary = {
    Wheat: summarizeBalance(stock, item => item.grain === 'Wheat', 'quantity'),
    Rice: summarizeBalance(stock, item => item.grain === 'Rice', 'quantity'),
    'Cooking Cost Fund': summarizeBalance(funds, item => item.type !== 'Banana Fund', 'amount'),
    'Banana Fund': summarizeBalance(funds, item => item.type === 'Banana Fund', 'amount')
  };
  const registration = readOnboardingList('schoolMealRegistrationRequests').find(item => item.udiseCode === schoolId);
  latestDepartmentMonthlyReport = {
    schoolId, schoolName: registration?.schoolName || 'School', monthKey,
    monthReports, monthStock, monthFunds, monthlyMeals, balanceSummary,
    balances: { wheat: wheatBalance, rice: riceBalance, cooking: cookingBalance, banana: bananaBalance }
  };

  const heading = document.createElement('h4');
  heading.textContent = `${latestDepartmentMonthlyReport.schoolName} · UDISE ${schoolId} · ${monthKey}`;
  departmentStockResults.appendChild(heading);
  const summary = document.createElement('p');
  summary.className = 'department-note';
  summary.textContent = `Attendance reports: ${monthReports.length} · Students served: ${monthlyMeals} · Wheat closing balance: ${wheatBalance.toFixed(3)} kg · Rice closing balance: ${riceBalance.toFixed(3)} kg · Cooking fund: ₹${cookingBalance.toFixed(2)} · Banana fund: ₹${bananaBalance.toFixed(2)} · Stock movements: ${monthStock.length} · Fund movements: ${monthFunds.length}`;
  departmentStockResults.appendChild(summary);
  if (!monthReports.length && !monthStock.length && !monthFunds.length) {
    const empty = document.createElement('p');
    empty.textContent = 'No school-linked reports or register entries were found for this month.';
    departmentStockResults.appendChild(empty);
    latestDepartmentMonthlyReport = null;
    return;
  }
  if (departmentMonthlyPdfButton) departmentMonthlyPdfButton.hidden = false;

  const addReportTable = (titleText, headings, rows) => {
    const title = document.createElement('h4');
    title.textContent = titleText;
    departmentStockResults.appendChild(title);
    if (!rows.length) {
      const empty = document.createElement('p');
      empty.className = 'department-note';
      empty.textContent = 'No entries for this month.';
      departmentStockResults.appendChild(empty);
      return;
    }
    const wrap = document.createElement('div');
    wrap.className = 'report-table-wrap';
    const table = document.createElement('table');
    table.className = 'report-table';
    const head = document.createElement('thead');
    const headRow = document.createElement('tr');
    headings.forEach(label => {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = label;
      headRow.appendChild(cell);
    });
    head.appendChild(headRow);
    const body = document.createElement('tbody');
    rows.forEach(values => {
      const row = document.createElement('tr');
      values.forEach(value => {
        const cell = document.createElement('td');
        cell.textContent = String(value ?? '—');
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
    table.append(head, body);
    wrap.appendChild(table);
    departmentStockResults.appendChild(wrap);
  };
  addReportTable('Monthly opening, receipts, expenditure & closing balances',
    ['Register', 'Opening balance', 'Receipts', 'Expenditure', 'Closing balance'],
    Object.entries(latestDepartmentMonthlyReport.balanceSummary).map(([label, balance]) => {
      const isFund = label.includes('Fund');
      const format = value => isFund ? `₹${value.toFixed(2)}` : `${value.toFixed(3)} kg`;
      return [label, format(balance.opening), format(balance.receipts), format(balance.expenditure), format(balance.closing)];
    }));
  addReportTable('Daily attendance & meal reports',
    ['Date', 'Class 6', 'Class 7', 'Class 8', 'Total served', 'Banana students', 'Banana expense', 'Grain', 'Grain used (kg)', 'Menu', 'Meal served', 'Reason'],
    monthReports.map(report => [report.date, ...(report.classCounts || [null, null, null]).slice(0, 3),
      report.served === 'Yes' ? Number(report.total) || 0 : '—', report.bananaCount ?? '—',
      `₹${(Number(report.bananaExpense) || 0).toFixed(2)}`, report.grain || '—',
      (Number(report.grainKg) || 0).toFixed(3), report.menu || '—', report.served || '—', report.served === 'No' ? report.reason || '—' : '—']));
  addReportTable('Monthly stock movements', ['Date', 'Activity', 'Grain', 'Quantity change (kg)'],
    monthStock.map(item => [item.date, item.activity || '—', item.grain || '—', `${(Number(item.quantity) || 0) >= 0 ? '+' : ''}${(Number(item.quantity) || 0).toFixed(3)}`]));
  addReportTable('Monthly fund movements', ['Date', 'Fund type', 'Amount change', 'Reference / details'],
    monthFunds.map(item => [item.date, item.type === 'Banana Fund' ? 'Banana Fund' : 'Cooking Cost Fund',
      `₹${(Number(item.amount) || 0).toFixed(2)}`, item.details || '—']));
});

function exportDepartmentMonthlyReport() {
  const report = latestDepartmentMonthlyReport;
  if (!report) return;
  const popup = window.open('', '_blank');
  if (!popup) {
    document.getElementById('departmentDashboardStatus').textContent = 'Allow pop-ups to export the report as PDF.';
    return;
  }
  const escapeHtml = value => String(value ?? '—').replace(/[&<>"']/g, character =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const tableRows = (rows, columnCount) => rows.length
    ? rows.map(row => `<tr>${row.map(value => `<td>${escapeHtml(value)}</td>`).join('')}</tr>`).join('')
    : `<tr><td colspan="${columnCount}">No entries for this month.</td></tr>`;
  const attendance = report.monthReports.map(item => [item.date, ...(item.classCounts || [null, null, null]).slice(0, 3),
    item.served === 'Yes' ? Number(item.total) || 0 : '—', item.bananaCount ?? '—',
    `₹${(Number(item.bananaExpense) || 0).toFixed(2)}`, item.grain || '—',
    (Number(item.grainKg) || 0).toFixed(3), item.menu || '—', item.served || '—',
    item.served === 'No' ? item.reason || '—' : '—']);
  const stockRows = report.monthStock.map(item => [item.date, item.activity || '—', item.grain || '—',
    `${(Number(item.quantity) || 0) >= 0 ? '+' : ''}${(Number(item.quantity) || 0).toFixed(3)} kg`]);
  const fundRows = report.monthFunds.map(item => [item.date, item.type === 'Banana Fund' ? 'Banana Fund' : 'Cooking Cost Fund',
    `₹${(Number(item.amount) || 0).toFixed(2)}`, item.details || '—']);
  const balanceRows = Object.entries(report.balanceSummary).map(([label, balance]) => {
    const isFund = label.includes('Fund');
    const format = value => isFund ? `₹${value.toFixed(2)}` : `${value.toFixed(3)} kg`;
    return [label, format(balance.opening), format(balance.receipts), format(balance.expenditure), format(balance.closing)];
  });
  popup.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Department monthly report</title><style>
    @page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font:11px Arial,sans-serif;color:#18324d;margin:0}.report{padding:18px}.head{border-bottom:3px solid #1764b1;padding-bottom:12px}.head h1{margin:0;color:#123b64;font-size:20px}.head p{margin:5px 0 0}.title{text-align:center;margin:18px 0 5px;color:#123b64}.meta{text-align:center;margin:0 0 15px;color:#526a81}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}.summary div{padding:9px;background:#edf5fc;border-left:3px solid #1764b1}.summary strong{display:block;font-size:13px}.summary span{font-size:9px;color:#526a81}h2{margin:18px 0 7px;color:#164d7a;font-size:14px}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8px;margin-bottom:12px}th{background:#164d7a;color:white}th,td{border:1px solid #aebdcc;padding:5px 4px;text-align:left;overflow-wrap:anywhere}tbody tr:nth-child(even){background:#f4f8fb}.signatures{display:flex;justify-content:space-between;margin:35px 20px 0}.signatures span{width:190px;border-top:1px solid #526a81;padding-top:5px;text-align:center}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body><main class="report"><header class="head"><h1>${escapeHtml(report.schoolName)}</h1></header><p class="meta">Reporting month: ${escapeHtml(report.monthKey)}</p><section class="summary"><div><strong>${report.monthReports.length}</strong><span>Attendance reports</span></div><div><strong>${report.monthlyMeals}</strong><span>Students served</span></div><div><strong>${report.balances.wheat.toFixed(3)} kg</strong><span>Wheat balance</span></div><div><strong>${report.balances.rice.toFixed(3)} kg</strong><span>Rice balance</span></div><div><strong>₹${report.balances.cooking.toFixed(2)}</strong><span>Cooking Cost Fund</span></div><div><strong>₹${report.balances.banana.toFixed(2)}</strong><span>Banana Fund</span></div></section><h2>Monthly balances</h2><table><thead><tr><th>Register</th><th>Opening balance</th><th>Receipts</th><th>Expenditure</th><th>Closing balance</th></tr></thead><tbody>${tableRows(balanceRows, 5)}</tbody></table><h2>Daily attendance &amp; meal reports</h2><table><thead><tr><th>Date</th><th>Class 6</th><th>Class 7</th><th>Class 8</th><th>Total served</th><th>Banana students</th><th>Banana expense</th><th>Grain</th><th>Grain used (kg)</th><th>Menu</th><th>Meal served</th><th>Reason</th></tr></thead><tbody>${tableRows(attendance, 12)}</tbody></table><h2>Monthly stock movements</h2><table><thead><tr><th>Date</th><th>Activity</th><th>Grain</th><th>Quantity change (kg)</th></tr></thead><tbody>${tableRows(stockRows, 4)}</tbody></table><h2>Monthly fund movements</h2><table><thead><tr><th>Date</th><th>Fund type</th><th>Amount change</th><th>Reference / details</th></tr></thead><tbody>${tableRows(fundRows, 4)}</tbody></table><div class="signatures"><span>Department officer</span><span>Authorized signature</span></div></main><script>window.addEventListener('load',()=>window.print());</script></body></html>`);
  popup.document.close();
}
departmentMonthlyPdfButton?.addEventListener('click', exportDepartmentMonthlyReport);

 document.getElementById('departmentAttendanceForm')?.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const results = document.getElementById('departmentAttendanceResults');
  results.replaceChildren();
  const report = readOnboardingList('schoolMealReports').find(item => item.schoolId === data.get('schoolId') && item.date === data.get('date'));
  if (!report) { results.textContent = 'No attendance entry found for the selected school and date.'; return; }
  const formEditor = document.createElement('form');
  formEditor.className = 'department-attendance-editor';
  [['class6', 'Class 6 present', 0], ['class7', 'Class 7 present', 1], ['class8', 'Class 8 present', 2]].forEach(([name, label, index]) => {
    const field = document.createElement('label');
    field.className = 'form-field';
    field.textContent = label;
    const input = document.createElement('input');
    input.name = name;
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.value = report.classCounts?.[index] ?? 0;
    input.required = true;
    field.appendChild(input);
    formEditor.appendChild(field);
  });
  const save = document.createElement('button');
  save.type = 'submit';
  save.className = 'button button-primary';
  save.textContent = 'Save attendance correction';
  formEditor.appendChild(save);
  formEditor.addEventListener('submit', async event => {
    event.preventDefault();
    if (!formEditor.reportValidity()) return;
    const counts = ['class6', 'class7', 'class8'].map(name => Number(new FormData(formEditor).get(name)));
    const allReports = readOnboardingList('schoolMealReports');
    const target = allReports.find(item => item.id === report.id);
    if (!target) return;
    target.classCounts = counts;
    target.total = counts.reduce((sum, value) => sum + value, 0);
    target.grainKg = target.served === 'Yes' ? target.total * 0.15 : 0;
    const stock = readOnboardingList('schoolMealStock').filter(item => item.reportId !== target.id);
    if (target.served === 'Yes' && target.grainKg > 0 && ['Wheat', 'Rice'].includes(target.grain)) {
      stock.push({ date: target.date, activity: 'Meal consumption', grain: target.grain, quantity: -target.grainKg, createdBy: 'department', reportId: target.id });
    }
    const funds = readOnboardingList('schoolMealFunds').filter(item => item.reportId !== target.id);
    if (target.served === 'Yes' && target.total > 0) {
      funds.push({ date: target.date, type: 'Fund', amount: -(target.total * 10.17), details: 'Daily meal expenditure (attendance corrected)', createdBy: 'department', reportId: target.id });
      const bananaCount = Math.min(Number(target.bananaCount) || 0, target.total);
      target.bananaCount = bananaCount;
      target.bananaExpense = bananaCount * 5;
      if (target.bananaExpense > 0) funds.push({ date: target.date, type: 'Banana Fund', amount: -target.bananaExpense, details: 'Banana expenditure (attendance corrected)', createdBy: 'department', reportId: target.id });
    } else {
      target.bananaExpense = 0;
    }
    try {
      await Promise.all([
        saveOnboardingList('schoolMealReports', allReports),
        saveOnboardingList('schoolMealStock', stock),
        saveOnboardingList('schoolMealFunds', funds)
      ]);
      window.dispatchEvent(new Event('schoolMealDepartmentDataChanged'));
      document.getElementById('departmentDashboardStatus').textContent = `Attendance correction saved in school portal for ${target.date}.`;
      showDepartmentSuccess('Attendance updated!', document.getElementById('departmentDashboardStatus').textContent);
    } catch (error) { document.getElementById('departmentDashboardStatus').textContent = error.message || 'Could not save the attendance correction to school portal.'; }
  });
  results.appendChild(formEditor);
});

document.getElementById('resendInchargeActivation')?.addEventListener('click', () => {
  if (!lastInchargeActivationReference) return;
  document.getElementById('activationSuccessDialog')?.close();
  activationLookupForm?.reset();
  activationRequestForm?.reset();
  isInchargeActivationResend = true;
  document.getElementById('activationReference').value = lastInchargeActivationReference;
  if (activationUserRole) activationUserRole.value = 'incharge';
  document.getElementById('activationSchoolDetails').hidden = true;
  activationRequestForm.hidden = true;
  document.getElementById('activationLookupStatus').textContent = '';
  document.getElementById('activationRequestStatus').textContent = '';
  activationDialog?.showModal();
  activationLookupForm?.requestSubmit();
});
document.getElementById('closeActivationSuccess')?.addEventListener('click', () => document.getElementById('activationSuccessDialog')?.close());

document.getElementById('activationSuccessDialog')?.addEventListener('click', event => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});

function createSchoolProfileEditor(registration) {
  const details = document.createElement('details');
  details.className = 'department-school-profile';
  const summary = document.createElement('summary');
  summary.textContent = 'View / manage school profile';
  details.appendChild(summary);

  const recordedAt = document.createElement('p');
  recordedAt.className = 'department-profile-date';
  recordedAt.textContent = `Registration submitted: ${registration.submittedAt ? new Date(registration.submittedAt).toLocaleString() : 'Not recorded'}`;
  details.appendChild(recordedAt);
  const linkedIncharge = readOnboardingList('schoolMealActiveUsers').find(item => item.requestId === registration.requestId && item.role === 'incharge')
    || readOnboardingList('schoolMealActivationApplications').find(item => item.requestId === registration.requestId && item.role === 'incharge');
  const inchargeValues = {
    inchargeName: registration.inchargeName || linkedIncharge?.displayName || linkedIncharge?.contactName || '',
    inchargeMobile: registration.inchargeMobile || linkedIncharge?.phone || '',
    inchargeEmail: registration.inchargeEmail || linkedIncharge?.email || '',
    inchargeEmployeeId: registration.inchargeEmployeeId || linkedIncharge?.employeeId || ''
  };

  const form = document.createElement('form');
  form.className = 'department-school-profile-form';
  const fields = [
    ['schoolName', 'School name', 'text'], ['udiseCode', 'UDISE code', 'text'],
    ['district', 'District', 'text'], ['contactName', 'School Head name', 'text'],
    ['phone', 'Mobile number', 'tel'], ['email', 'Email address', 'email'],
    ['address', 'School address', 'text']
  ];
  fields.forEach(([name, label, type]) => {
    const fieldLabel = document.createElement('label');
    fieldLabel.className = 'form-field';
    fieldLabel.textContent = label;
    const input = document.createElement('input');
    input.name = name;
    input.type = type;
    input.value = registration[name] || '';
    input.maxLength = name === 'address' ? 240 : 140;
    if (name === 'schoolName' || name === 'udiseCode' || name === 'district' || name === 'contactName') input.required = true;
    if (name === 'udiseCode') {
      input.inputMode = 'numeric';
      input.pattern = '[0-9]{10,11}';
      input.maxLength = 11;
    }
    if (name === 'email') input.required = true;
    fieldLabel.appendChild(input);
    form.appendChild(fieldLabel);
  });
  const saveButton = document.createElement('button');
  saveButton.type = 'submit';
  saveButton.className = 'button button-primary';
  saveButton.textContent = 'Save school profile';
  form.appendChild(saveButton);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const updated = Object.fromEntries(new FormData(form).entries());
    const registrations = readOnboardingList('schoolMealRegistrationRequests');
    const index = registrations.findIndex(item => item.requestId === registration.requestId);
    if (index < 0) return;
    if (registrations.some((item, itemIndex) => itemIndex !== index && item.udiseCode === updated.udiseCode)) {
      document.getElementById('departmentDashboardStatus').textContent = 'That UDISE code is already linked to another school.';
      return;
    }
    registrations[index] = { ...registrations[index], ...updated };
    const updatedRegistration = registrations[index];
    const syncSchoolAndRoleDetails = item => {
      Object.assign(item, { schoolName: updated.schoolName, schoolId: updated.udiseCode, udiseCode: updated.udiseCode, district: updated.district });
      if (item.role === 'incharge') {
        Object.assign(item, {
          contactName: updatedRegistration.inchargeName || item.contactName,
          phone: updatedRegistration.inchargeMobile || item.phone,
          email: updatedRegistration.inchargeEmail || item.email,
          employeeId: updatedRegistration.inchargeEmployeeId || item.employeeId
        });
      } else {
        Object.assign(item, { contactName: updated.contactName, phone: updated.phone, email: updated.email });
      }
    };
    const applications = readOnboardingList('schoolMealActivationApplications');
    applications.filter(item => item.requestId === registration.requestId).forEach(syncSchoolAndRoleDetails);
    const users = readOnboardingList('schoolMealActiveUsers');
    users.filter(item => item.requestId === registration.requestId).forEach(syncSchoolAndRoleDetails);
    const schoolReports = readOnboardingList('schoolMealReports');
    schoolReports.filter(item => item.schoolId === registration.udiseCode).forEach(item => { item.schoolId = updated.udiseCode; });
    try {
      saveOnboardingList('schoolMealRegistrationRequests', registrations);
      saveOnboardingList('schoolMealActivationApplications', applications);
      saveOnboardingList('schoolMealActiveUsers', users);
      saveOnboardingList('schoolMealReports', schoolReports);
      document.getElementById('departmentDashboardStatus').textContent = `School profile for ${updated.schoolName} saved.`;
      showDepartmentSuccess('School profile updated!', `School profile for ${updated.schoolName} saved successfully.`);
      renderDepartmentDashboard();
    } catch (error) {
      document.getElementById('departmentDashboardStatus').textContent = 'Could not save the school profile in browser storage.';
    }
  });
  details.appendChild(form);

  const inchargeToggle = document.createElement('button');
  inchargeToggle.type = 'button';
  inchargeToggle.className = 'button button-secondary department-incharge-toggle';
  inchargeToggle.textContent = 'Manage Incharge details';
  details.appendChild(inchargeToggle);

  const inchargeForm = document.createElement('form');
  inchargeForm.className = 'department-school-profile-form department-incharge-profile-form';
  inchargeForm.hidden = true;
  [
    ['inchargeName', 'Incharge name', 'text'],
    ['inchargeMobile', 'Incharge mobile number', 'tel'],
    ['inchargeEmail', 'Incharge email address', 'email'],
    ['inchargeEmployeeId', 'Incharge employee ID', 'text']
  ].forEach(([name, label, type]) => {
    const field = document.createElement('label');
    field.className = 'form-field';
    field.textContent = label;
    const input = document.createElement('input');
    input.name = name;
    input.type = type;
    input.value = inchargeValues[name] || '';
    input.maxLength = name === 'inchargeEmployeeId' ? 40 : 120;
    if (name === 'inchargeName' || name === 'inchargeMobile') input.required = true;
    if (name === 'inchargeMobile') {
      input.inputMode = 'tel';
      input.pattern = '[0-9+() -]{7,20}';
      input.maxLength = 20;
    }
    field.appendChild(input);
    inchargeForm.appendChild(field);
  });
  const saveIncharge = document.createElement('button');
  saveIncharge.type = 'submit';
  saveIncharge.className = 'button button-primary';
  saveIncharge.textContent = 'Save Incharge details';
  inchargeForm.appendChild(saveIncharge);
  inchargeToggle.addEventListener('click', () => {
    inchargeForm.hidden = !inchargeForm.hidden;
    inchargeToggle.setAttribute('aria-expanded', String(!inchargeForm.hidden));
  });
  inchargeForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!inchargeForm.reportValidity()) return;
    const values = Object.fromEntries(new FormData(inchargeForm).entries());
    const registrations = readOnboardingList('schoolMealRegistrationRequests');
    const targetRegistration = registrations.find(item => item.requestId === registration.requestId);
    if (!targetRegistration) return;
    Object.assign(targetRegistration, values);
    const applications = readOnboardingList('schoolMealActivationApplications');
    applications.filter(item => item.requestId === registration.requestId && item.role === 'incharge')
      .forEach(item => Object.assign(item, {
        contactName: values.inchargeName, phone: values.inchargeMobile,
        email: values.inchargeEmail, employeeId: values.inchargeEmployeeId
      }));
    const users = readOnboardingList('schoolMealActiveUsers');
    users.filter(item => item.requestId === registration.requestId && item.role === 'incharge')
      .forEach(item => Object.assign(item, {
        displayName: values.inchargeName, contactName: values.inchargeName,
        phone: values.inchargeMobile, email: values.inchargeEmail,
        employeeId: values.inchargeEmployeeId
      }));
    try {
      saveOnboardingList('schoolMealRegistrationRequests', registrations);
      saveOnboardingList('schoolMealActivationApplications', applications);
      saveOnboardingList('schoolMealActiveUsers', users);
      renderDepartmentDashboard();
      document.getElementById('departmentDashboardStatus').textContent = `Incharge details saved for ${registration.schoolName} and linked to its Incharge account.`;
      showDepartmentSuccess('Incharge details updated!', document.getElementById('departmentDashboardStatus').textContent);
    } catch (error) {
      document.getElementById('departmentDashboardStatus').textContent = 'Could not save Incharge details in browser storage.';
    }
  });
  details.appendChild(inchargeForm);
  return details;
}

function populateDepartmentSchoolSelectors(registrations) {
  document.querySelectorAll('.department-school-select').forEach(select => {
    const previous = select.value;
    select.replaceChildren(new Option('Choose a registered school', ''));
    registrations.forEach(registration => {
      const option = new Option(`${registration.schoolName} · ${registration.udiseCode}`, registration.udiseCode);
      select.appendChild(option);
    });
    if (registrations.some(item => item.udiseCode === previous)) select.value = previous;
  });
}

function renderDepartmentProfiles(registrations, activeUsers) {
  const container = document.getElementById('departmentProfilesList');
  if (!container) return;
  container.replaceChildren();
  registrations.forEach(registration => {
    const schoolUsers = activeUsers.filter(user => user.schoolId === registration.udiseCode || user.requestId === registration.requestId);
    const card = document.createElement('article');
    card.className = 'department-record-card department-profile-school-card';
    const heading = document.createElement('strong');
    heading.textContent = `${registration.schoolName} · UDISE ${registration.udiseCode}`;
    card.appendChild(heading);
    ['head', 'incharge'].forEach(role => {
      const user = schoolUsers.find(item => item.role === role);
      const form = document.createElement('form');
      form.className = 'department-user-profile-form';
      const title = document.createElement('h4');
      title.textContent = role === 'head' ? 'School Head profile' : 'Mid-Day-Meal Incharge profile';
      form.appendChild(title);
      if (!user) {
        const empty = document.createElement('p');
        empty.className = 'department-note';
        empty.textContent = 'No approved account for this role yet.';
        form.appendChild(empty);
      } else {
        const fields = [
          ['userId', 'User ID', user.userId, 'text'],
          ['displayName', 'Profile name', user.displayName || user.contactName || '', 'text'],
          ['phone', 'Mobile number', user.phone || registration.phone || '', 'tel'],
          ['email', 'Email address', user.email || registration.email || '', 'email'],
          ['newPassword', 'New password (leave blank to keep current)', '', 'password'],
          ['confirmPassword', 'Confirm new password', '', 'password']
        ];
        fields.forEach(([name, label, value, type]) => {
          const field = document.createElement('label');
          field.className = 'form-field';
          field.textContent = label;
          const input = document.createElement('input');
          input.name = name;
          input.type = type;
          input.value = value;
          if (name === 'userId') {
            input.required = true;
            input.minLength = 4;
            input.maxLength = 30;
            if (role === 'incharge') input.readOnly = true;
          }
          if (name === 'newPassword' || name === 'confirmPassword') input.minLength = 6;
          field.appendChild(input);
          form.appendChild(field);
        });
        const save = document.createElement('button');
        save.type = 'submit';
        save.className = 'button button-primary';
        save.textContent = `Save ${role} profile`;
        form.appendChild(save);
        form.addEventListener('submit', event => {
          event.preventDefault();
          if (!form.reportValidity()) return;
          const values = Object.fromEntries(new FormData(form).entries());
          if (values.newPassword && values.newPassword !== values.confirmPassword) {
            document.getElementById('departmentDashboardStatus').textContent = 'The new passwords do not match.';
            return;
          }
          const users = readOnboardingList('schoolMealActiveUsers');
          const target = users.find(item => item.userId === user.userId);
          if (!target) return;
          const normalizedId = values.userId.trim().toLowerCase();
          if (users.some(item => item !== target && item.userId.toLowerCase() === normalizedId)
            || readOnboardingList('schoolMealActivationApplications').some(item => item.status === 'pending' && item.userId.toLowerCase() === normalizedId)) {
            document.getElementById('departmentDashboardStatus').textContent = 'That User ID is already in use or reserved.';
            return;
          }
          target.userId = values.userId.trim();
          target.displayName = values.displayName.trim();
          target.contactName = values.displayName.trim();
          target.phone = values.phone.trim();
          target.email = values.email.trim();
          target.schoolId = registration.udiseCode;
          if (values.newPassword) {
            target.password = values.newPassword;
            target.mustChangePassword = role === 'incharge';
          }
          try {
            saveOnboardingList('schoolMealActiveUsers', users);
            document.getElementById('departmentDashboardStatus').textContent = `${role === 'head' ? 'School Head' : 'Incharge'} profile updated for ${registration.schoolName}.`;
            showDepartmentSuccess('User profile updated!', document.getElementById('departmentDashboardStatus').textContent);
            renderDepartmentDashboard();
          } catch (error) {
            document.getElementById('departmentDashboardStatus').textContent = 'Could not save this profile in browser storage.';
          }
        });
      }
      card.appendChild(form);
    });
    container.appendChild(card);
  });
  if (!container.children.length) container.textContent = 'No registered school profiles are available.';
}

function renderDepartmentDashboard() {
  const applications = readOnboardingList('schoolMealActivationApplications');
  const activeUsers = readOnboardingList('schoolMealActiveUsers');
  const registrations = readOnboardingList('schoolMealRegistrationRequests');
  const summary = document.getElementById('departmentSummary');
     renderDepartmentSummary(summary, applications, [
     ['Total activation applications', applications.length, 'overview', '▦'],
     ['School registrations', registrations.length, 'overview', '🏫'],
     ['Active users', activeUsers.length, 'approved', '♙']
   ]);

  const pendingList = document.getElementById('pendingApplicationsList');
  const schoolList = document.getElementById('departmentSchoolsList');
  const usersList = document.getElementById('activeUsersList');
  pendingList.replaceChildren();
  schoolList.replaceChildren();
  usersList.replaceChildren();
  populateDepartmentSchoolSelectors(registrations);
  renderDepartmentProfiles(registrations, activeUsers);
  renderDepartmentStockTotals();
     renderDepartmentResubmissionBox(document.getElementById('departmentResubmissionsList'), applications, registrations);
   renderDepartmentApplicationHistory(document.getElementById('departmentApprovedList'), applications.filter(isDepartmentApproved), registrations);
 
   const pendingApplications = applications.filter(item => !isDepartmentApproved(item) && (String(item.status || '').toLowerCase() === 'pending' || isDepartmentResubmission(item)));
  renderDepartmentApplicationTable(pendingList, pendingApplications, (application, action) => {
    updateApplication(application.applicationId || application.applicationNo, action);
  });

  registrations.forEach(registration => {
    const app = applications.find(item => item.requestId === registration.requestId);
    const card = document.createElement('article');
    card.className = 'department-record-card department-school-record-card';
    const info = document.createElement('div');
    info.className = 'department-record-copy';
    const title = document.createElement('strong');
    title.textContent = registration.schoolName || 'School registration';
    const meta = document.createElement('small');
    meta.textContent = `Reference ${registration.requestId} · UDISE ${registration.udiseCode} · ${registration.district || ''} · ${app ? `User activation ${app.status}` : 'No activation application'}`;
    info.append(title, meta);
    const profileEditor = createSchoolProfileEditor(registration);
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'button button-danger';
    deleteButton.textContent = 'Delete request';
    deleteButton.addEventListener('click', () => deleteSchoolRegistration(registration.requestId));
    card.append(info, profileEditor, deleteButton);
    schoolList.appendChild(card);
  });
  if (!schoolList.children.length) schoolList.textContent = 'No school registration requests are saved in this browser.';

  activeUsers.forEach(user => {
    const card = document.createElement('article');
    card.className = 'department-record-card';
    const info = document.createElement('div');
    info.className = 'department-record-copy';
    const title = document.createElement('strong');
    title.textContent = `${user.schoolName} · ${user.userId}`;
    const meta = document.createElement('small');
    meta.textContent = `UDISE ${user.udiseCode} · Active since ${new Date(user.activatedAt).toLocaleString()}`;
    info.append(title, meta);
    const actions = document.createElement('div');
    actions.className = 'department-record-actions';
    const passwordInput = document.createElement('input');
    passwordInput.type = 'password';
    passwordInput.minLength = 6;
    passwordInput.placeholder = 'Set new password';
    passwordInput.setAttribute('aria-label', `New password for ${user.userId}`);
    const changeButton = document.createElement('button');
    changeButton.type = 'button';
    changeButton.className = 'button button-secondary';
    changeButton.textContent = 'Change password';
    changeButton.addEventListener('click', () => changeDepartmentPassword(user.userId, passwordInput.value));
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
         deleteButton.className = 'button button-danger';
     deleteButton.textContent = 'Deactivate user';
     deleteButton.setAttribute('aria-label', `Deactivate ${user.userId}`);
     deleteButton.addEventListener('click', () => deleteActiveUser(user.userId));
    actions.append(passwordInput, changeButton, deleteButton);
    card.append(info, actions);
    usersList.appendChild(card);
  });
  if (!usersList.children.length) usersList.textContent = 'No active school users yet.';
}

function updateApplication(applicationId, action) {
  const applications = readOnboardingList('schoolMealActivationApplications');
  const application = applications.find(item => item.applicationId === applicationId && item.status === 'pending');
  if (!application) return;
  if (action === 'approve') {
    const users = readOnboardingList('schoolMealActiveUsers');
    if (users.some(user => user.userId.toLowerCase() === application.userId.toLowerCase())) {
      document.getElementById('departmentDashboardStatus').textContent = 'That User ID is already active. The request was not approved.';
      return;
    }
    const now = new Date().toISOString();
    const createActiveUser = (accountApplication, password) => ({
      userId: accountApplication.userId, password, role: accountApplication.role,
      schoolId: accountApplication.schoolId || accountApplication.udiseCode, schoolName: accountApplication.schoolName, udiseCode: accountApplication.udiseCode,
      displayName: accountApplication.contactName, contactName: accountApplication.contactName, phone: accountApplication.phone || '', email: accountApplication.email || '',
      employeeId: accountApplication.employeeId || '', requestId: accountApplication.requestId,
      departmentId: accountApplication.departmentId || 'SKOW84278',
      mustChangePassword: accountApplication.role === 'incharge', activatedAt: now
    });
    const headAccount = application.role === 'incharge'
      ? users.find(user => user.requestId === application.requestId && user.role === 'head')
        || applications.find(item => item.requestId === application.requestId && item.role === 'head' && ['pending', 'approved'].includes(item.status))
      : null;
    if (application.role === 'incharge' && !headAccount?.password) {
      document.getElementById('departmentDashboardStatus').textContent = 'Cannot activate this Incharge account until its School Head account is available.';
      return;
    }

    users.push(createActiveUser(application, headAccount?.password || application.password));
    application.status = 'approved';
    application.reviewedAt = now;

    // Approving the School Head also approves any linked pending Incharge application.
    if (application.role === 'head') {
      const linkedIncharge = applications.find(item => item.requestId === application.requestId
        && item.role === 'incharge' && item.status === 'pending');
      if (linkedIncharge && !users.some(user => user.userId.toLowerCase() === linkedIncharge.userId.toLowerCase())) {
        users.push(createActiveUser(linkedIncharge, application.password));
        linkedIncharge.status = 'approved';
        linkedIncharge.reviewedAt = now;
        linkedIncharge.approvedWithHead = application.userId;
      }
    }
    try {
      saveOnboardingList('schoolMealActiveUsers', users);
      saveOnboardingList('schoolMealActivationApplications', applications);
    } catch (error) {
      document.getElementById('departmentDashboardStatus').textContent = 'Could not save the approval decision in browser storage.';
      return;
    }
  } else {
    application.status = 'rejected';
    application.reviewedAt = new Date().toISOString();
    application.password = '';
  }
  try { saveOnboardingList('schoolMealActivationApplications', applications); } catch (error) {
    document.getElementById('departmentDashboardStatus').textContent = 'Could not save the review decision.';
    return;
  }
  const linkedInchargeApproved = action === 'approve' && application.role === 'head'
    && applications.some(item => item.requestId === application.requestId && item.role === 'incharge'
      && item.status === 'approved' && item.approvedWithHead === application.userId);
  document.getElementById('departmentDashboardStatus').textContent = action === 'approve'
    ? `${application.userId} is active${linkedInchargeApproved ? ', and the linked Incharge profile was also approved and activated' : ''}.`
    : `Application ${applicationId} was rejected.`;
  showDepartmentSuccess(action === 'approve' ? 'Application approved!' : 'Application rejected!', document.getElementById('departmentDashboardStatus').textContent);
  renderDepartmentDashboard();
}

function deleteSchoolRegistration(requestId) {
  const deletedSchool = readOnboardingList('schoolMealRegistrationRequests').find(item => item.requestId === requestId);
  const registrations = readOnboardingList('schoolMealRegistrationRequests').filter(item => item.requestId !== requestId);
  const applications = readOnboardingList('schoolMealActivationApplications').filter(item => item.requestId !== requestId);
  const users = readOnboardingList('schoolMealActiveUsers').filter(item => item.requestId !== requestId);
  const reports = readOnboardingList('schoolMealReports').filter(item => !deletedSchool || item.schoolId !== deletedSchool.udiseCode);
  try {
    saveOnboardingList('schoolMealRegistrationRequests', registrations);
    saveOnboardingList('schoolMealActivationApplications', applications);
    saveOnboardingList('schoolMealActiveUsers', users);
    saveOnboardingList('schoolMealReports', reports);
    showDepartmentSuccess('School data deleted!', 'The school registration and linked records were removed successfully.');
    renderDepartmentDashboard();
  } catch (error) {
    document.getElementById('departmentDashboardStatus').textContent = 'Could not delete the school request.';
  }
}

function changeDepartmentPassword(userId, password) {
  if (password.length < 6) {
    document.getElementById('departmentDashboardStatus').textContent = 'Enter a password with at least 6 characters.';
    return;
  }
  const users = readOnboardingList('schoolMealActiveUsers');
  const user = users.find(item => item.userId === userId);
  if (!user) return;
  user.password = password;
  user.mustChangePassword = user.role === 'incharge';
  try {
    saveOnboardingList('schoolMealActiveUsers', users);
    document.getElementById('departmentDashboardStatus').textContent = `Password updated for ${userId}.`;
    showDepartmentSuccess('Password updated!', document.getElementById('departmentDashboardStatus').textContent);
    renderDepartmentDashboard();
  } catch (error) {
    document.getElementById('departmentDashboardStatus').textContent = 'Could not save the password change.';
  }
}

async function deleteActiveUser(userId) {
  if (!await confirmDepartmentAccountChange('Deactivate', userId)) return;
  const currentUsers = readOnboardingList('schoolMealActiveUsers');
  const removedUser = currentUsers.find(item => item.userId === userId);
  const users = currentUsers.filter(item => item.userId !== userId);
  const applications = readOnboardingList('schoolMealActivationApplications');
  applications.filter(item => item.requestId === removedUser?.requestId && item.userId === userId && item.status === 'approved')
    .forEach(item => { item.status = 'deactivated'; item.deactivatedAt = new Date().toISOString(); });
  try {
    saveOnboardingList('schoolMealActiveUsers', users);
    saveOnboardingList('schoolMealActivationApplications', applications);
    document.getElementById('departmentDashboardStatus').textContent = `${userId} has been deactivated and removed from active users.`;
    showDepartmentSuccess('User deactivated', document.getElementById('departmentDashboardStatus').textContent);
    renderDepartmentDashboard();
  } catch (error) {
    document.getElementById('departmentDashboardStatus').textContent = 'Could not deactivate this user.';
  }
}

const siteMaintenanceToggle = document.getElementById('siteMaintenanceToggle');
const siteMaintenanceBanner = document.getElementById('siteMaintenanceBanner');
let siteMaintenanceEnabled = false;

function applySiteMaintenanceMode(enabled) {
  siteMaintenanceEnabled = Boolean(enabled);
  document.body.classList.toggle('site-maintenance-active', siteMaintenanceEnabled);
  if (siteMaintenanceBanner) siteMaintenanceBanner.hidden = !siteMaintenanceEnabled;
  if (siteMaintenanceToggle) {
    siteMaintenanceToggle.setAttribute('aria-pressed', String(siteMaintenanceEnabled));
    siteMaintenanceToggle.textContent = siteMaintenanceEnabled ? '✓ Resume school site' : '🛠 Site maintenance';
  }
}

const SITE_MAINTENANCE_POLL_INTERVAL = 30000;
let siteMaintenanceRequestInProgress = false;
let siteMaintenancePollTimer;

function readMaintenanceEnabled(result) {
  const value = result.enabled ?? result.maintenanceEnabled ?? result.maintenance ?? result.isMaintenance ?? result.siteMaintenance;
  if (typeof value === 'boolean') return value;
  return ['true', '1', 'yes', 'on', 'enabled', 'active'].includes(String(value ?? '').trim().toLowerCase());
}

async function refreshSharedSiteMaintenance() {
  if (siteMaintenanceRequestInProgress) return;
  siteMaintenanceRequestInProgress = true;
  try {
    const result = await googleSheetsRequest({ action: 'getSiteMaintenance', silent: true });
    applySiteMaintenanceMode(readMaintenanceEnabled(result));
    if (siteMaintenanceToggle) {
      siteMaintenanceToggle.disabled = false;
      siteMaintenanceToggle.title = 'This setting is shared through school portal with all visitors.';
    }
  } catch (error) {
    if (siteMaintenanceToggle) {
      siteMaintenanceToggle.disabled = !departmentSessionToken;
      siteMaintenanceToggle.title = error.message || 'Could not load shared maintenance status.';
    }
  } finally {
    siteMaintenanceRequestInProgress = false;
  }
}

function scheduleSharedSiteMaintenanceRefresh() {
  window.clearTimeout(siteMaintenancePollTimer);
  if (document.hidden) return;

  siteMaintenancePollTimer = window.setTimeout(async () => {
    await refreshSharedSiteMaintenance();
    scheduleSharedSiteMaintenanceRefresh();
  }, SITE_MAINTENANCE_POLL_INTERVAL);
}

document.addEventListener('visibilitychange', () => {
  window.clearTimeout(siteMaintenancePollTimer);
  if (!document.hidden) {
    refreshSharedSiteMaintenance();
    scheduleSharedSiteMaintenanceRefresh();
  }
});

applySiteMaintenanceMode(false);
refreshSharedSiteMaintenance();
scheduleSharedSiteMaintenanceRefresh();

siteMaintenanceToggle?.addEventListener('click', async () => {
  if (!departmentSessionToken || siteMaintenanceRequestInProgress) return;
  const dashboardStatus = document.getElementById('departmentDashboardStatus');
  const nextEnabled = !siteMaintenanceEnabled;
  siteMaintenanceRequestInProgress = true;
  siteMaintenanceToggle.disabled = true;
  if (dashboardStatus) dashboardStatus.textContent = nextEnabled ? 'Activating shared site maintenance…' : 'Resuming the school site…';
  try {
    const result = await googleSheetsRequest({
      action: 'setSiteMaintenance',
      token: departmentSessionToken,
      enabled: nextEnabled
    });
    applySiteMaintenanceMode(readMaintenanceEnabled(result));
    if (dashboardStatus) dashboardStatus.textContent = siteMaintenanceEnabled
      ? 'Site maintenance is active for all visitors and browsers.'
      : 'The school site has resumed for all visitors and browsers.';
  } catch (error) {
    if (dashboardStatus) dashboardStatus.textContent = error.message || 'Could not save the shared site maintenance setting.';
  } finally {
    siteMaintenanceRequestInProgress = false;
    siteMaintenanceToggle.disabled = false;
  }
});

