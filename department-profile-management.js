(() => {
  const styles = document.createElement('style');
  styles.textContent = `
    .department-profile-dialog { width: min(620px, calc(100% - 28px)); max-height: min(90vh, 820px); padding: 28px; overflow: auto; border: 1px solid #d8dcff; border-radius: 22px; background: linear-gradient(145deg, #f8fbff, #fff); color: #273957; box-shadow: 0 25px 80px rgba(34, 40, 100, .3); }
    .department-profile-dialog::backdrop { background: rgba(25, 31, 76, .68); backdrop-filter: blur(5px); }
    .department-profile-form { display: grid; gap: 13px; }
    .department-profile-form h2 { margin: 0 40px 5px 0; color: #293b70; }
    .department-profile-form .department-profile-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .department-profile-form .dialog-actions { display: flex; justify-content: flex-end; gap: 9px; margin-top: 5px; }
    .department-reset-password-button { background: linear-gradient(110deg, #7854dc, #4a63bd); color: #fff; }
    @media (max-width: 520px) { .department-profile-dialog { padding: 20px; } .department-profile-form .department-profile-grid { grid-template-columns: 1fr; } }
  `;
  document.head.appendChild(styles);

  function normalizeKey(key) {
    return String(key || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function profileFromElement(element) {
    const profile = {};
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      Object.entries(node.dataset || {}).forEach(([key, value]) => {
        if (key.toLowerCase().includes('profile') || (key.toLowerCase().includes('user') && key.toLowerCase().includes('data'))) {
          try { Object.assign(profile, JSON.parse(value)); } catch (error) { /* Ignore non-JSON data attributes. */ }
        }
        const normalized = normalizeKey(key);
        if (value && !profile[normalized]) profile[normalized] = value;
      });
      if (node.tagName === 'ARTICLE') break;
    }
    return profile;
  }

  function getProfileValue(profile, aliases, fallback = '') {
    const keys = new Set(aliases.map(normalizeKey));
    const entry = Object.entries(profile).find(([key, value]) => keys.has(normalizeKey(key)) && String(value || '').trim());
    return entry ? String(entry[1]).trim() : fallback;
  }

  function openProfileEditor(button) {
    const card = button.closest('article') || button.parentElement;
    const profile = profileFromElement(button);
    const title = card?.querySelector('strong')?.textContent.trim() || '';
    const metadata = card?.querySelector('small')?.textContent.trim() || '';
    const titleParts = title.split(/\s*[·|]\s*/);
    const metaParts = metadata.split(/\s*[·|]\s*/);
    const name = getProfileValue(profile, ['name', 'displayName', 'fullName'], titleParts[0] || '');
    const userId = getProfileValue(profile, ['userId', 'username', 'loginId', 'id'], titleParts[1] || button.dataset.userId || '');
    const statusToken = metaParts.find(value => /^(active|inactive|disabled|suspended)$/i.test(value)) || '';
    const role = getProfileValue(profile, ['role', 'accountRole', 'userRole'], '');
    const fields = [
      { name: 'name', label: 'Full name', value: name, required: true, maxLength: 100 },
      { name: 'userId', label: 'User ID', value: userId, required: true, maxLength: 60 },
      { name: 'email', label: 'Email address', value: getProfileValue(profile, ['email', 'emailAddress']), type: 'email', maxLength: 120 },
      { name: 'mobile', label: 'Mobile number', value: getProfileValue(profile, ['mobile', 'phone', 'phoneNumber', 'contact']), type: 'tel', maxLength: 24 },
      { name: 'role', label: 'Role', value: role || metaParts.find(value => !/active|inactive|disabled|suspended|account/i.test(value)) || '', maxLength: 60 },
      { name: 'status', label: 'Account status', value: getProfileValue(profile, ['status', 'accountStatus'], statusToken), maxLength: 30 },
      { name: 'newPassword', label: 'New password (leave blank to keep current)', type: 'password', maxLength: 128 },
      { name: 'confirmPassword', label: 'Confirm new password', type: 'password', maxLength: 128 }
    ];

    const dialog = document.createElement('dialog');
    dialog.className = 'department-profile-dialog';
    const form = document.createElement('form');
    form.className = 'department-profile-form';
    const eyebrow = document.createElement('p');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = 'DEPARTMENT USER MANAGEMENT';
    const heading = document.createElement('h2');
    heading.textContent = 'Manage user profile';
    const grid = document.createElement('div');
    grid.className = 'department-profile-grid';
    const inputs = {};
    fields.forEach(field => {
      const label = document.createElement('label');
      label.className = 'form-field';
      label.textContent = field.label;
      const input = document.createElement('input');
      input.name = field.name;
      input.type = field.type || 'text';
      input.value = field.value || '';
      input.maxLength = field.maxLength;
      input.required = Boolean(field.required);
      if (field.name === 'newPassword' || field.name === 'confirmPassword') {
        input.autocomplete = 'new-password';
        input.minLength = 8;
      }
      label.appendChild(input);
      grid.appendChild(label);
      inputs[field.name] = input;
    });
    const status = document.createElement('p');
    status.className = 'form-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const actions = document.createElement('div');
    actions.className = 'dialog-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'button button-secondary';
    cancel.textContent = 'Cancel';
    const save = document.createElement('button');
    save.type = 'submit';
    save.className = 'button button-primary';
    save.textContent = 'Save full profile';
    actions.append(cancel, save);
    form.append(eyebrow, heading, grid, status, actions);
    dialog.appendChild(form);
    document.body.appendChild(dialog);

    const close = () => {
      if (dialog.open) dialog.close();
      dialog.remove();
    };
    cancel.addEventListener('click', close);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const newPassword = inputs.newPassword.value;
      const confirmPassword = inputs.confirmPassword.value;
      if ((newPassword || confirmPassword) && (!newPassword || newPassword !== confirmPassword)) {
        status.textContent = 'Enter and confirm the same new password.';
        inputs.confirmPassword.focus();
        return;
      }
      const values = Object.fromEntries(Object.entries(inputs).map(([key, input]) => [
        key, key === 'newPassword' || key === 'confirmPassword' ? input.value : input.value.trim()
      ]));
      const originalUserId = getProfileValue(profile, ['userId', 'username', 'loginId', 'id'], titleParts[1] || button.dataset.userId || values.userId);
      const changes = Object.fromEntries(Object.entries(values).filter(([key, value]) =>
        !['newPassword', 'confirmPassword'].includes(key) && (key === 'name' || key === 'userId' || value)
      ));
      if (newPassword) {
        changes.password = newPassword;
        changes.newPassword = newPassword;
      }
      const token = typeof departmentSessionToken !== 'undefined' ? departmentSessionToken : '';
      if (!token) {
        status.textContent = 'Department session is missing. Sign in again before updating users.';
        return;
      }
      save.disabled = true;
      save.textContent = 'Saving…';
      try {
        await googleSheetsRequest({
          action: 'departmentUpdateUser', token,
          userId: originalUserId,
          originalUserId,
          profile: changes,
          user: changes,
          data: changes,
          ...changes
        });
        close();
        const dashboardStatus = document.getElementById('departmentDashboardStatus');
        const successMessage = newPassword
          ? 'User profile and password updated in Google Sheets.'
          : 'User profile updated in Google Sheets.';
        if (dashboardStatus) dashboardStatus.textContent = successMessage;
        if (typeof showDepartmentSuccess === 'function') showDepartmentSuccess(
          newPassword ? 'Profile and password updated!' : 'User profile updated!',
          newPassword ? 'Profile changes and the new password were saved in Google Sheets.' : 'Full user profile changes saved in Google Sheets.'
        );
        if (typeof renderSheetsDepartmentDashboard === 'function') await renderSheetsDepartmentDashboard();
      } catch (error) {
        status.textContent = error.message || 'Could not update the user profile in Google Sheets.';
        save.disabled = false;
        save.textContent = 'Save full profile';
      }
    });
    dialog.showModal();
    inputs.name.focus();
  }

  function openPasswordReset(button) {
    const card = button.closest('article') || button.parentElement;
    const profileButton = card?.querySelector('button:not([data-reset-user-password])');
    const profile = profileFromElement(button);
    const titleParts = (card?.querySelector('strong')?.textContent.trim() || '').split(/\s*[·|]\s*/);
    const userId = getProfileValue(profile, ['userId', 'username', 'loginId', 'id'], titleParts[1] || button.dataset.userId || '');
    const token = typeof departmentSessionToken !== 'undefined' ? departmentSessionToken : '';
    if (!userId) {
      const status = document.getElementById('departmentDashboardStatus');
      if (status) status.textContent = 'Could not identify this user account. Refresh the active users list and try again.';
      return;
    }
    if (!token) {
      const status = document.getElementById('departmentDashboardStatus');
      if (status) status.textContent = 'Department session is missing. Sign in again before changing a user password.';
      return;
    }

    const dialog = document.createElement('dialog');
    dialog.className = 'department-profile-dialog';
    const form = document.createElement('form');
    form.className = 'department-profile-form';
    const eyebrow = document.createElement('p');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = 'DEPARTMENT USER MANAGEMENT';
    const heading = document.createElement('h2');
    heading.textContent = `Change password for ${userId}`;
    const makePasswordField = (name, labelText) => {
      const label = document.createElement('label');
      label.className = 'form-field';
      label.textContent = labelText;
      const input = document.createElement('input');
      input.name = name;
      input.type = 'password';
      input.autocomplete = 'new-password';
      input.minLength = 8;
      input.required = true;
      label.appendChild(input);
      return input;
    };
    const newPassword = makePasswordField('newPassword', 'New password (at least 8 characters)');
    const confirmPassword = makePasswordField('confirmPassword', 'Confirm new password');
    const status = document.createElement('p');
    status.className = 'form-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const actions = document.createElement('div');
    actions.className = 'dialog-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'button button-secondary';
    cancel.textContent = 'Cancel';
    const save = document.createElement('button');
    save.type = 'submit';
    save.className = 'button button-primary';
    save.textContent = 'Update password';
    actions.append(cancel, save);
    form.append(eyebrow, heading, newPassword.closest('label'), confirmPassword.closest('label'), status, actions);
    dialog.appendChild(form);
    document.body.appendChild(dialog);

    const close = () => {
      if (dialog.open) dialog.close();
      dialog.remove();
    };
    cancel.addEventListener('click', close);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (newPassword.value !== confirmPassword.value) {
        status.textContent = 'The new passwords do not match.';
        confirmPassword.focus();
        return;
      }
      save.disabled = true;
      save.textContent = 'Updating…';
      try {
        await googleSheetsRequest({
          action: 'departmentUpdateUser', token,
          userId, originalUserId: userId, targetUserId: userId,
          password: newPassword.value, newPassword: newPassword.value,
          profile: { password: newPassword.value, newPassword: newPassword.value },
          user: { password: newPassword.value, newPassword: newPassword.value },
          data: { password: newPassword.value, newPassword: newPassword.value }
        });
        close();
        const dashboardStatus = document.getElementById('departmentDashboardStatus');
        if (dashboardStatus) dashboardStatus.textContent = `Password updated for ${userId}.`;
        if (typeof showDepartmentSuccess === 'function') showDepartmentSuccess('Password updated!', `The password for ${userId} has been changed.`);
      } catch (error) {
        status.textContent = error.message || 'Could not change the user password in Google Sheets.';
        save.disabled = false;
        save.textContent = 'Update password';
      }
    });
    dialog.showModal();
    newPassword.focus();
  }

  function addPasswordResetButtons() {
    const list = document.getElementById('activeUsersList');
    if (!list) return;
    list.querySelectorAll('article').forEach(card => {
      const profileButton = [...card.querySelectorAll('button')].find(button => /manage profile/i.test(button.textContent || ''));
      if (!profileButton || card.querySelector('[data-reset-user-password]')) return;
      const profile = profileFromElement(profileButton);
      const titleParts = (card.querySelector('strong')?.textContent.trim() || '').split(/\s*[·|]\s*/);
      const userId = getProfileValue(profile, ['userId', 'username', 'loginId', 'id'], titleParts[1] || profileButton.dataset.userId || '');
      if (!userId) return;
      const resetButton = document.createElement('button');
      resetButton.type = 'button';
      resetButton.className = 'button department-reset-password-button';
      resetButton.textContent = 'Change password';
      resetButton.dataset.resetUserPassword = 'true';
      resetButton.dataset.userId = userId;
      profileButton.parentElement.appendChild(resetButton);
    });
  }

  const activeUsersList = document.getElementById('activeUsersList');
  if (activeUsersList && window.MutationObserver) {
    new MutationObserver(addPasswordResetButtons).observe(activeUsersList, { childList: true, subtree: true });
  }
  addPasswordResetButtons();

  document.addEventListener('click', event => {
    const resetButton = event.target.closest('#activeUsersList [data-reset-user-password]');
    if (resetButton) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openPasswordReset(resetButton);
      return;
    }
    const button = event.target.closest('#activeUsersList button');
    if (!button || !/manage profile/i.test(button.textContent || '')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openProfileEditor(button);
  }, true);
})();
