
import AsyncStorage from "@react-native-async-storage/async-storage";

// ========================================
// STORAGE KEYS
// ========================================

const SESSION_KEY = "washtrack_session_v1";
const ACCOUNTS_KEY = "washtrack_accounts_v1";
const DELETED_STAFF_KEY = "washtrack_deleted_staff_v1";

// ========================================
// DEFAULT ADMIN ACCOUNT
// ========================================

const DEFAULT_ACCOUNTS = [
  {
    id: "ADMIN001",
    email: "admin@washtrack.com",
    password: "admin123",
    role: "admin",
    name: "WashTrack Admin",
    active: true,
  },
];

// ========================================
// VALIDATION HELPERS
// ========================================

const normalizeEmail = (email) =>
  String(email || "").trim().toLowerCase();

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const validatePassword = (password) => {
  if (String(password || "").length < 8) {
    throw new Error(
      "Password must contain at least 8 characters."
    );
  }
};

const toPublicAccount = (account) => ({
  id: account.id,
  name: account.name,
  email: account.email,
  role: account.role,
  active: account.active !== false,
  status:
    account.deleted === true
      ? "deleted"
      : account.active === false
        ? "deactivated"
        : "active",
});

// ========================================
// INITIALIZE ACCOUNTS
// ========================================

export async function initializeAccounts() {
  const existing = await AsyncStorage.getItem(
    ACCOUNTS_KEY
  );

  if (existing !== null) return;

  await AsyncStorage.setItem(
    ACCOUNTS_KEY,
    JSON.stringify(DEFAULT_ACCOUNTS)
  );
}

// ========================================
// READ AND SAVE ACCOUNTS
// ========================================

async function readAccounts() {
  await initializeAccounts();

  const data = await AsyncStorage.getItem(
    ACCOUNTS_KEY
  );

  if (!data) return [];

  try {
    const accounts = JSON.parse(data);

    if (!Array.isArray(accounts)) {
      throw new Error("Invalid account data.");
    }

    return accounts;
  } catch {
    throw new Error(
      "Unable to read saved accounts."
    );
  }
}

async function saveAccounts(accounts) {
  await AsyncStorage.setItem(
    ACCOUNTS_KEY,
    JSON.stringify(accounts)
  );
}

// ========================================
// DELETED STAFF HISTORY
// ========================================

async function readDeletedStaff() {
  const data = await AsyncStorage.getItem(
    DELETED_STAFF_KEY
  );

  if (!data) return [];

  try {
    const records = JSON.parse(data);

    if (!Array.isArray(records)) {
      throw new Error(
        "Invalid deleted staff history."
      );
    }

    return records;
  } catch {
    throw new Error(
      "Unable to read deleted staff history."
    );
  }
}

async function saveDeletedStaff(records) {
  await AsyncStorage.setItem(
    DELETED_STAFF_KEY,
    JSON.stringify(records)
  );
}

// ========================================
// SESSION MANAGEMENT
// ========================================

async function saveSession(account) {
  const session = toPublicAccount(account);

  await AsyncStorage.setItem(
    SESSION_KEY,
    JSON.stringify(session)
  );

  return session;
}

// ========================================
// LOGIN
// ========================================

export async function login(email, password) {
  const accounts = await readAccounts();

  const normalizedEmail = normalizeEmail(email);

  const account = accounts.find(
    (user) =>
      normalizeEmail(user.email) === normalizedEmail &&
      user.password === password
  );

  if (!account) {
    throw new Error(
      "Invalid email or password."
    );
  }

  if (account.active === false) {
    throw new Error(
      "Account Deactivated: Your staff account has been deactivated by the administrator. Please contact the administrator to restore your access."
    );
  }

  if (account.deleted === true) {
    throw new Error(
      "This account is no longer available. Please contact the administrator."
    );
  }

  return saveSession(account);
}

// ========================================
// GET CURRENT SESSION
// ========================================

export async function getSession() {
  const data = await AsyncStorage.getItem(
    SESSION_KEY
  );

  if (!data) return null;

  try {
    const savedSession = JSON.parse(data);
    const accounts = await readAccounts();

    const account = accounts.find(
      (user) =>
        user.id === savedSession.id &&
        user.role === savedSession.role &&
        user.active !== false &&
        user.deleted !== true
    );

    if (!account) {
      await AsyncStorage.removeItem(
        SESSION_KEY
      );

      return null;
    }

    return toPublicAccount(account);
  } catch {
    return null;
  }
}

// ========================================
// LOGOUT
// ========================================

export async function logout() {
  await AsyncStorage.multiRemove([
    SESSION_KEY,
    "isLoggedIn",
  ]);
}

// ========================================
// AUTHORIZATION HELPERS
// ========================================

async function requireUser() {
  const session = await getSession();

  if (!session) {
    throw new Error(
      "Please log in to continue."
    );
  }

  return session;
}

async function requireAdmin() {
  const session = await requireUser();

  if (session.role !== "admin") {
    throw new Error(
      "Admin access is required."
    );
  }

  return session;
}

// ========================================
// GET MY PROFILE
// ========================================

export async function getMyProfile() {
  return requireUser();
}

// ========================================
// UPDATE MY PROFILE
// ========================================

export async function updateMyProfile({
  name,
  email,
}) {
  const session = await requireUser();
  const accounts = await readAccounts();

  const index = accounts.findIndex(
    (account) => account.id === session.id
  );

  if (index === -1) {
    throw new Error(
      "Account not found."
    );
  }

  const updated = {
    ...accounts[index],
  };

  if (name !== undefined) {
    const newName = String(name).trim();

    if (!newName) {
      throw new Error(
        "Name cannot be empty."
      );
    }

    updated.name = newName;
  }

  if (email !== undefined) {
    const newEmail = normalizeEmail(email);

    if (!isValidEmail(newEmail)) {
      throw new Error(
        "Enter a valid email address."
      );
    }

    const emailExists = accounts.some(
      (account) =>
        account.id !== session.id &&
        normalizeEmail(account.email) === newEmail
    );

    if (emailExists) {
      throw new Error(
        "This email address is already registered."
      );
    }

    updated.email = newEmail;
  }

  accounts[index] = updated;

  await saveAccounts(accounts);

  return saveSession(updated);
}

// ========================================
// CHANGE MY PASSWORD
// ========================================

export async function changeMyPassword({
  currentPassword,
  newPassword,
  confirmPassword,
}) {
  const session = await requireUser();
  const accounts = await readAccounts();

  const index = accounts.findIndex(
    (account) => account.id === session.id
  );

  if (index === -1) {
    throw new Error(
      "Account not found."
    );
  }

  const account = accounts[index];

  if (!currentPassword) {
    throw new Error(
      "Current password is required."
    );
  }

  if (account.password !== currentPassword) {
    throw new Error(
      "Current password is incorrect."
    );
  }

  validatePassword(newPassword);

  if (newPassword !== confirmPassword) {
    throw new Error(
      "New passwords do not match."
    );
  }

  if (newPassword === currentPassword) {
    throw new Error(
      "New password must be different from your current password."
    );
  }

  accounts[index] = {
    ...account,
    password: newPassword,
  };

  await saveAccounts(accounts);

  return true;
}

// ========================================
// GET STAFF ACCOUNTS
// ========================================

// Used by Admin Staff Management.
// Admin is intentionally excluded here.

export async function getStaffAccounts() {
  await requireAdmin();

  const accounts = await readAccounts();

  return accounts
    .filter(
      (account) =>
        account.role === "staff" &&
        account.deleted !== true
    )
    .map(toPublicAccount);
}

// ========================================
// GET ACCOUNTS FOR BUSINESS REPORTS
// ========================================

// UPDATED:
// Includes Admin and Staff accounts.
// Includes active and deactivated accounts.
// Preserves deleted Staff historical records.
// Does not expose passwords.

export async function getStaffAccountsForReports() {
  await requireAdmin();

  const accounts = await readAccounts();
  const deletedStaff = await readDeletedStaff();

  // Include both Admin and Staff accounts.
  const currentAccounts = accounts
    .filter(
      (account) =>
        ["admin", "staff"].includes(account.role) &&
        account.deleted !== true
    )
    .map(toPublicAccount);

  // Include previously deleted Staff accounts.
  const deletedRecords = deletedStaff.map(
    (staff) => ({
      id: staff.id,
      name: staff.name,
      email: staff.email,
      role: "staff",
      active: false,
      status: "deleted",
      deleted: true,
      deletedAt: staff.deletedAt,
    })
  );

  const allAccounts = [
    ...currentAccounts,
    ...deletedRecords,
  ];

  // Prevent duplicate IDs in reports.
  return allAccounts.filter(
    (account, index, array) =>
      index ===
      array.findIndex(
        (item) =>
          String(item.id) === String(account.id)
      )
  );
}

// ========================================
// CREATE STAFF ACCOUNT
// ========================================

export async function createStaffAccount({
  name,
  email,
  password,
}) {
  await requireAdmin();

  const staffName = String(name || "").trim();
  const staffEmail = normalizeEmail(email);
  const staffPassword = String(password || "");

  if (!staffName) {
    throw new Error(
      "Staff name is required."
    );
  }

  if (!isValidEmail(staffEmail)) {
    throw new Error(
      "Enter a valid email address."
    );
  }

  validatePassword(staffPassword);

  const accounts = await readAccounts();

  const emailExists = accounts.some(
    (account) =>
      normalizeEmail(account.email) === staffEmail
  );

  if (emailExists) {
    throw new Error(
      "This email address is already registered."
    );
  }

  const deletedStaff = await readDeletedStaff();

  let staffId;

  do {
    staffId =
      "STAFF-" +
      Date.now().toString(36).toUpperCase() +
      "-" +
      Math.random()
        .toString(36)
        .slice(2, 8)
        .toUpperCase();
  } while (
    accounts.some(
      (account) => account.id === staffId
    ) ||
    deletedStaff.some(
      (account) => account.id === staffId
    )
  );

  const newStaff = {
    id: staffId,
    name: staffName,
    email: staffEmail,
    password: staffPassword,
    role: "staff",
    active: true,
  };

  accounts.push(newStaff);

  await saveAccounts(accounts);

  return toPublicAccount(newStaff);
}

// ========================================
// UPDATE STAFF ACCOUNT
// ========================================

export async function updateStaffAccount(
  staffId,
  updates = {}
) {
  await requireAdmin();

  const accounts = await readAccounts();

  const index = accounts.findIndex(
    (account) =>
      account.id === staffId &&
      account.role === "staff" &&
      account.deleted !== true
  );

  if (index === -1) {
    throw new Error(
      "Staff account not found."
    );
  }

  const updated = {
    ...accounts[index],
  };

  // Update name.
  if (updates.name !== undefined) {
    const newName = String(
      updates.name
    ).trim();

    if (!newName) {
      throw new Error(
        "Staff name cannot be empty."
      );
    }

    updated.name = newName;
  }

  // Update email.
  if (updates.email !== undefined) {
    const newEmail = normalizeEmail(
      updates.email
    );

    if (!isValidEmail(newEmail)) {
      throw new Error(
        "Enter a valid email address."
      );
    }

    const emailExists = accounts.some(
      (account) =>
        account.id !== staffId &&
        normalizeEmail(account.email) ===
          newEmail
    );

    if (emailExists) {
      throw new Error(
        "This email address is already registered."
      );
    }

    updated.email = newEmail;
  }

  // Update password.
  if (updates.password !== undefined) {
    const newPassword = String(
      updates.password
    );

    validatePassword(newPassword);

    updated.password = newPassword;
  }

  // Update active status.
  if (updates.active !== undefined) {
    if (typeof updates.active !== "boolean") {
      throw new Error(
        "Invalid account status."
      );
    }

    updated.active = updates.active;
  }

  accounts[index] = updated;

  await saveAccounts(accounts);

  return toPublicAccount(updated);
}

// ========================================
// DEACTIVATE STAFF ACCOUNT
// ========================================

export async function deactivateStaffAccount(
  staffId
) {
  return updateStaffAccount(
    staffId,
    {
      active: false,
    }
  );
}

// ========================================
// REACTIVATE STAFF ACCOUNT
// ========================================

export async function reactivateStaffAccount(
  staffId
) {
  return updateStaffAccount(
    staffId,
    {
      active: true,
    }
  );
}

// ========================================
// DELETE STAFF ACCOUNT
// ========================================

// Removes the Staff login account.
// Preserves identity information for reports.
// Does not preserve the password.

export async function deleteStaffAccount(
  staffId
) {
  const admin = await requireAdmin();

  const accounts = await readAccounts();

  const index = accounts.findIndex(
    (account) =>
      account.id === staffId &&
      account.role === "staff"
  );

  if (index === -1) {
    throw new Error(
      "Staff account not found."
    );
  }

  const staff = accounts[index];

  const deletedStaff = await readDeletedStaff();

  const deletedRecord = {
    id: staff.id,
    name: staff.name,
    email: staff.email,
    role: "staff",
    active: false,
    deleted: true,
    status: "deleted",
    deletedAt: new Date().toISOString(),
    deletedBy: admin.id,
    deletedByName: admin.name,
  };

  const existingHistoryIndex =
    deletedStaff.findIndex(
      (record) =>
        record.id === staff.id
    );

  if (existingHistoryIndex === -1) {
    deletedStaff.push(deletedRecord);
  } else {
    deletedStaff[existingHistoryIndex] =
      deletedRecord;
  }

  // Save historical identity first.
  await saveDeletedStaff(deletedStaff);

  // Remove the login account.
  const updatedAccounts = accounts.filter(
    (account) =>
      account.id !== staffId
  );

  await saveAccounts(updatedAccounts);

  return {
    success: true,
    message:
      "Staff account deleted successfully.",
    staff: deletedRecord,
  };
}
