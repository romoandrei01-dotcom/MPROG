import AsyncStorage from "@react-native-async-storage/async-storage";
import { initialServices } from "../data/services";
import { getSession } from "./auth";

// STORAGE KEYS

const KEYS = {
  customers: "washtrack_customers_v1",
  services: "washtrack_services_v1",
  orders: "washtrack_orders_v1",
  priorityFees: "washtrack_priority_fees_v1",
  paymentSettings: "washtrack_payment_settings_v1",
};

const VALID_QUEUES = ["Normal", "Priority", "Express"];

const DEFAULT_PRIORITY_FEES = {
  Normal: 0,
  Priority: 0,
  Express: 0,
};

export const PAYMENT_METHODS = ["Cash", "GCash"];

export const PAYMENT_STATUSES = [
  "Unpaid",
  "Pending Verification",
  "Paid",
  "Rejected",
];

const DEFAULT_PAYMENT_SETTINGS = {
  gcashEnabled: false,
  gcashAccountName: "",
  gcashAccountNumber: "",
  gcashQrUri: "",
  updatedAt: "",
  updatedBy: "",
};

const ORDER_STATUSES = [
  "Pending",
  "Washing",
  "Drying",
  "Folding",
  "Ready for Pickup",
  "Completed",
];

// ORDER STATUS SEQUENCE

export function getOrderStatuses(order) {
  const specialCare = Array.isArray(order?.specialCare)
    ? order.specialCare
    : [];

  const requiresIroning = specialCare.some((item) =>
    String(item).toLowerCase().includes("iron")
  );

  if (!requiresIroning) {
    return [...ORDER_STATUSES];
  }

  return [
    "Pending",
    "Washing",
    "Drying",
    "Ironing",
    "Folding",
    "Ready for Pickup",
    "Completed",
  ];
}

// GENERAL HELPERS

export function normalizeQueue(value) {
  const normalized = value === "Regular" ? "Normal" : value;

  return VALID_QUEUES.includes(normalized)
    ? normalized
    : "Normal";
}

export function normalizePaymentMethod(value) {
  const method = String(value || "").trim().toLowerCase();

  return method === "gcash" ? "GCash" : "Cash";
}

export function normalizePaymentStatus(value) {
  const status = String(value || "").trim().toLowerCase();

  return (
    PAYMENT_STATUSES.find(
      (item) => item.toLowerCase() === status
    ) || "Unpaid"
  );
}

function roundMoney(value) {
  return Math.round(
    (Number(value) + Number.EPSILON) * 100
  ) / 100;
}

function cleanText(value) {
  return String(value ?? "").trim();
}

function sameId(a, b) {
  return (
    cleanText(a).toLowerCase() ===
    cleanText(b).toLowerCase()
  );
}

function isValidPhotoUri(value) {
  const uri = cleanText(value);

  return (
    uri.length > 0 &&
    /^(file|content|https?):\/\//i.test(uri)
  );
}

function isLocalPhotoUri(value) {
  return /^file:\/\//i.test(cleanText(value));
}

async function readArray(key) {
  const raw = await AsyncStorage.getItem(key);

  if (raw === null) {
    return [];
  }

  let value;

  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error(
      "Saved WashTrack data could not be read. Existing records were not overwritten."
    );
  }

  if (!Array.isArray(value)) {
    throw new Error(
      "Saved WashTrack data has an unexpected format."
    );
  }

  return value;
}

async function writeArray(key, items) {
  await AsyncStorage.setItem(
    key,
    JSON.stringify(items)
  );
}

// ORDER WRITE QUEUE

let orderWriteQueue = Promise.resolve();

function withOrderWrite(operation) {
  const result = orderWriteQueue.then(
    operation,
    operation
  );

  orderWriteQueue = result.catch(() => {});

  return result;
}

// INITIALIZE DATA

let initializationPromise = null;

async function performInitialization() {
  const entries = [
    [KEYS.customers, []],
    [KEYS.services, initialServices],
    [KEYS.orders, []],
  ];

  for (const [key, initialValue] of entries) {
    const stored = await AsyncStorage.getItem(key);

    if (stored === null) {
      await writeArray(key, initialValue);
    }
  }
}

export async function initializeData() {
  if (!initializationPromise) {
    initializationPromise =
      performInitialization().catch((error) => {
        initializationPromise = null;
        throw error;
      });
  }

  return initializationPromise;
}

// SESSION AND ACTIVITY TRACKING

async function getCurrentActor() {
  const session = await getSession();

  if (
    !session ||
    !["admin", "staff"].includes(session.role)
  ) {
    throw new Error(
      "Your session has expired. Please log in again."
    );
  }

  const id = cleanText(session.id || session.email);

  if (!id) {
    throw new Error("Invalid user session.");
  }

  return {
    id,
    name: session.name || session.email || id,
    role: session.role,
  };
}

async function getAdminActor() {
  const actor = await getCurrentActor();

  if (actor.role !== "admin") {
    throw new Error(
      "Only administrators can perform this action."
    );
  }

  return actor;
}

function createActivity(actor, action, details = "") {
  return {
    action,
    details,
    performedBy: actor.id,
    performedByName: actor.name,
    performedByRole: actor.role,
    performedAt: new Date().toISOString(),
  };
}

function appendActivity(order, activity) {
  const existing = Array.isArray(order.activityLog)
    ? order.activityLog
    : Array.isArray(order.activities)
    ? order.activities
    : [];

  return [...existing, activity];
}

function applyActivity(order, activity, changes = {}) {
  const activityLog = appendActivity(order, activity);

  return {
    ...order,
    ...changes,
    activityLog,
    activities: activityLog,
  };
}

// PRIORITY FEES

export async function getPriorityFees() {
  const raw = await AsyncStorage.getItem(
    KEYS.priorityFees
  );

  if (raw === null) {
    return { ...DEFAULT_PRIORITY_FEES };
  }

  let parsed;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(
      "Saved priority fees are unreadable."
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "Saved priority fees have an invalid format."
    );
  }

  const fees = { ...DEFAULT_PRIORITY_FEES };

  for (const level of ["Priority", "Express"]) {
    if (parsed[level] === undefined) {
      continue;
    }

    const value = parsed[level];

    if (
      value === "" ||
      value === null ||
      !Number.isFinite(Number(value)) ||
      Number(value) < 0
    ) {
      throw new Error(
        `Saved ${level} fee is invalid.`
      );
    }

    fees[level] = roundMoney(value);
  }

  return fees;
}

export async function updatePriorityFees(changes) {
  await getAdminActor();

  const current = await getPriorityFees();

  const next = {
    ...current,
    Normal: 0,
  };

  for (const level of ["Priority", "Express"]) {
    if (changes?.[level] === undefined) {
      continue;
    }

    const value = changes[level];

    if (
      value === "" ||
      value === null ||
      !Number.isFinite(Number(value)) ||
      Number(value) < 0
    ) {
      throw new Error(
        `${level} surcharge must be zero or greater.`
      );
    }

    next[level] = roundMoney(value);
  }

  await AsyncStorage.setItem(
    KEYS.priorityFees,
    JSON.stringify(next)
  );

  return next;
}

// PRICING

export function getServicePrice(service) {
  const values = [
    service?.pricePerKg,
    service?.price,
    service?.rate,
  ];

  for (const value of values) {
    if (
      value === null ||
      value === undefined ||
      value === ""
    ) {
      continue;
    }

    const number = Number(value);

    if (Number.isFinite(number) && number > 0) {
      return number;
    }
  }

  return 0;
}

export function getOrderTotal(order) {
  const values = [
    order?.totalPrice,
    order?.total,
    order?.price,
    order?.amount,
  ];

  for (const value of values) {
    if (
      value === null ||
      value === undefined ||
      value === ""
    ) {
      continue;
    }

    const number = Number(value);

    if (Number.isFinite(number) && number > 0) {
      return number;
    }
  }

  return 0;
}

export function getOrderPricing(order) {
  const totalPrice = getOrderTotal(order);

  const hasSnapshot =
    order?.unitPrice !== undefined &&
    order?.subtotal !== undefined &&
    order?.surchargeAmount !== undefined;

  if (!hasSnapshot) {
    return {
      hasBreakdown: false,
      totalPrice,
    };
  }

  const unitPrice = Number(order.unitPrice);
  const subtotal = Number(order.subtotal);

  const surchargeAmount = Number(
    order.surchargeAmount
  );

  const surchargePerKg = Number(
    order.surchargePerKg ?? 0
  );

  if (
    ![
      unitPrice,
      subtotal,
      surchargeAmount,
      surchargePerKg,
    ].every(Number.isFinite) ||
    unitPrice < 0 ||
    subtotal < 0 ||
    surchargeAmount < 0 ||
    surchargePerKg < 0 ||
    Math.abs(
      roundMoney(subtotal + surchargeAmount) -
        totalPrice
    ) > 0.01
  ) {
    return {
      hasBreakdown: false,
      totalPrice,
    };
  }

  return {
    hasBreakdown: true,
    unitPrice,
    subtotal,
    surchargeAmount,
    surchargePerKg,
    priority: normalizeQueue(
      order.priority ?? order.queue
    ),
    totalPrice,
  };
}

// PICKUP DATE HELPERS

export function parsePickupDate(value) {
  if (typeof value !== "string") {
    return null;
  }

  const match = value.trim().match(
    /^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/
  );

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  if (hour > 23 || minute > 59) {
    return null;
  }

  const date = new Date(
    year,
    month - 1,
    day,
    hour,
    minute
  );

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) {
    return null;
  }

  return date;
}

export function isValidPickupDate(value) {
  return parsePickupDate(value) !== null;
}

export function getEffectivePickup(order) {
  return (
    order?.updatedPickup ||
    order?.revisedPickup ||
    order?.expectedPickup ||
    ""
  );
}

export function isOrderOverdue(order) {
  if (!order) {
    return false;
  }

  const finishedStatuses = [
    "Completed",
    "Ready",
    "Ready for Pickup",
  ];

  if (finishedStatuses.includes(order.status)) {
    return false;
  }

  const pickupDate = parsePickupDate(
    getEffectivePickup(order)
  );

  if (!pickupDate) {
    return false;
  }

  return pickupDate.getTime() < Date.now();
}

export function getOrderDelayInfo(order) {
  if (!order) {
    return {
      isDelayed: false,
      isOverdue: false,
      delayReason: "",
      expectedPickup: "",
      updatedPickup: "",
      effectivePickup: "",
    };
  }

  const overdue = isOrderOverdue(order);

  return {
    isDelayed:
      order.isDelayed === true ||
      Boolean(order.delayReason?.trim()) ||
      overdue,

    isOverdue: overdue,

    delayReason: order.delayReason || "",

    expectedPickup: order.expectedPickup || "",

    updatedPickup:
      order.updatedPickup ||
      order.revisedPickup ||
      "",

    effectivePickup: getEffectivePickup(order),
  };
}

// CUSTOMER MANAGEMENT

export async function getCustomers() {
  await initializeData();

  return readArray(KEYS.customers);
}

export async function getCustomerById(id) {
  const customers = await getCustomers();

  return (
    customers.find((item) => sameId(item.id, id)) ||
    null
  );
}

export async function addCustomer(customer) {
  const customers = await getCustomers();

  if (
    !customer.name?.trim() ||
    !customer.phone?.trim()
  ) {
    throw new Error(
      "Customer name and phone are required."
    );
  }

  if (!cleanText(customer.id)) {
    throw new Error("Customer ID is required.");
  }

  if (
    customers.some((item) =>
      sameId(item.id, customer.id)
    )
  ) {
    throw new Error(
      "Customer ID already exists."
    );
  }

  customers.push(customer);

  await writeArray(KEYS.customers, customers);

  return customer;
}

export async function updateCustomer(id, changes) {
  const customers = await getCustomers();

  const index = customers.findIndex(
    (item) => String(item.id) === String(id)
  );

  if (index === -1) {
    throw new Error("Customer not found.");
  }

  customers[index] = {
    ...customers[index],
    ...changes,
    id: customers[index].id,
  };

  await writeArray(KEYS.customers, customers);

  return customers[index];
}

// SERVICE MANAGEMENT

export async function getServices() {
  await initializeData();

  return readArray(KEYS.services);
}

export async function addService(service) {
  const services = await getServices();

  const price = getServicePrice(service);

  if (!service.name?.trim() || price <= 0) {
    throw new Error(
      "Enter a service name and valid price."
    );
  }

  if (!cleanText(service.id)) {
    throw new Error("Service ID is required.");
  }

  if (
    services.some((item) =>
      sameId(item.id, service.id)
    )
  ) {
    throw new Error(
      "Service ID already exists."
    );
  }

  const newService = {
    ...service,
    price,
    pricePerKg: price,
  };

  services.push(newService);

  await writeArray(KEYS.services, services);

  return newService;
}

export async function updateService(id, changes) {
  const services = await getServices();

  const index = services.findIndex(
    (item) => String(item.id) === String(id)
  );

  if (index === -1) {
    throw new Error("Service not found.");
  }

  const existing = services[index];

  const updated = {
    ...existing,
    ...changes,
  };

  const newPriceProvided =
    changes.pricePerKg !== undefined ||
    changes.price !== undefined ||
    changes.rate !== undefined;

  const price = newPriceProvided
    ? getServicePrice({
        pricePerKg:
          changes.pricePerKg ??
          changes.price ??
          changes.rate,
      })
    : getServicePrice(existing);

  if (!updated.name?.trim() || price <= 0) {
    throw new Error(
      "Enter a service name and valid price."
    );
  }

  services[index] = {
    ...updated,
    id: existing.id,
    price,
    pricePerKg: price,
  };

  await writeArray(KEYS.services, services);

  return services[index];
}

export async function deleteService(id) {
  const services = await getServices();
  const orders = await getOrders();

  const usedByOrder = orders.some(
    (order) =>
      String(order.serviceId) === String(id)
  );

  if (usedByOrder) {
    throw new Error(
      "This service is used by existing orders."
    );
  }

  const filtered = services.filter(
    (item) => String(item.id) !== String(id)
  );

  if (filtered.length === services.length) {
    throw new Error("Service not found.");
  }

  await writeArray(KEYS.services, filtered);

  return true;
}

// PAYMENT SETTINGS

export async function getPaymentSettings() {
  const raw = await AsyncStorage.getItem(
    KEYS.paymentSettings
  );

  if (raw === null) {
    return { ...DEFAULT_PAYMENT_SETTINGS };
  }

  let parsed;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(
      "Saved payment settings are unreadable."
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "Saved payment settings have an invalid format."
    );
  }

  return {
    ...DEFAULT_PAYMENT_SETTINGS,

    gcashEnabled: parsed.gcashEnabled === true,

    gcashAccountName: cleanText(
      parsed.gcashAccountName
    ),

    gcashAccountNumber: cleanText(
      parsed.gcashAccountNumber
    ),

    gcashQrUri: cleanText(parsed.gcashQrUri),

    updatedAt: parsed.updatedAt || "",

    updatedBy: parsed.updatedBy || "",
  };
}

export async function updatePaymentSettings(settings) {
  const actor = await getAdminActor();

  const current = await getPaymentSettings();

  const next = {
    ...current,
    ...settings,
  };

  next.gcashEnabled = next.gcashEnabled === true;

  next.gcashAccountName = cleanText(
    next.gcashAccountName
  );

  next.gcashAccountNumber = cleanText(
    next.gcashAccountNumber
  ).replace(/[\s-]/g, "");

  next.gcashQrUri = cleanText(next.gcashQrUri);

  if (
    next.gcashAccountNumber.startsWith("+63")
  ) {
    next.gcashAccountNumber =
      "0" + next.gcashAccountNumber.slice(3);
  }

  if (
    next.gcashAccountNumber.startsWith("63") &&
    next.gcashAccountNumber.length === 12
  ) {
    next.gcashAccountNumber =
      "0" + next.gcashAccountNumber.slice(2);
  }

  if (
    next.gcashAccountNumber &&
    !/^09\d{9}$/.test(next.gcashAccountNumber)
  ) {
    throw new Error(
      "Enter a valid 11-digit GCash mobile number."
    );
  }

  if (
    next.gcashQrUri &&
    !isLocalPhotoUri(next.gcashQrUri)
  ) {
    throw new Error(
      "Save the GCash QR image to local file storage first."
    );
  }

  if (next.gcashEnabled) {
    if (!next.gcashAccountName) {
      throw new Error(
        "Enter the GCash account name."
      );
    }

    if (!next.gcashAccountNumber) {
      throw new Error(
        "Enter the GCash account number."
      );
    }

    if (!next.gcashQrUri) {
      throw new Error(
        "Upload the GCash QR code before enabling GCash."
      );
    }
  }

  const savedSettings = {
    gcashEnabled: next.gcashEnabled,
    gcashAccountName: next.gcashAccountName,
    gcashAccountNumber: next.gcashAccountNumber,
    gcashQrUri: next.gcashQrUri,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.id,
  };

  await AsyncStorage.setItem(
    KEYS.paymentSettings,
    JSON.stringify(savedSettings)
  );

  return savedSettings;
}

// PAYMENT DEFAULT VALUES

function createPaymentDefaults(method = "Cash") {
  return {
    paymentMethod: normalizePaymentMethod(method),

    paymentStatus: "Unpaid",

    paymentAmount: 0,

    paymentReference: "",

    paymentProofUri: "",

    paymentSubmittedAt: "",

    paymentSubmittedBy: "",

    paymentSubmittedByName: "",

    paymentSubmittedByRole: "",

    paymentVerifiedAt: "",

    paymentVerifiedBy: "",

    paymentVerifiedByName: "",

    paymentVerifiedByRole: "",

    paymentRejectedAt: "",

    paymentRejectedBy: "",

    paymentRejectedByName: "",

    paymentRejectionReason: "",

    paidAt: "",

    cashReceived: 0,

    cashChange: 0,

    paymentHistory: [],
  };
}

function normalizePaymentFields(order) {
  const defaults = createPaymentDefaults(
    order?.paymentMethod
  );

  const amount = Number(order?.paymentAmount);
  const cashReceived = Number(order?.cashReceived);
  const cashChange = Number(order?.cashChange);

  return {
    ...defaults,

    paymentMethod: normalizePaymentMethod(
      order?.paymentMethod
    ),

    paymentStatus: normalizePaymentStatus(
      order?.paymentStatus
    ),

    paymentAmount:
      Number.isFinite(amount) && amount >= 0
        ? roundMoney(amount)
        : 0,

    paymentReference: cleanText(
      order?.paymentReference
    ),

    paymentProofUri: cleanText(
      order?.paymentProofUri
    ),

    paymentSubmittedAt:
      order?.paymentSubmittedAt || "",

    paymentSubmittedBy:
      order?.paymentSubmittedBy || "",

    paymentSubmittedByName:
      order?.paymentSubmittedByName || "",

    paymentSubmittedByRole:
      order?.paymentSubmittedByRole || "",

    paymentVerifiedAt:
      order?.paymentVerifiedAt || "",

    paymentVerifiedBy:
      order?.paymentVerifiedBy || "",

    paymentVerifiedByName:
      order?.paymentVerifiedByName || "",

    paymentVerifiedByRole:
      order?.paymentVerifiedByRole || "",

    paymentRejectedAt:
      order?.paymentRejectedAt || "",

    paymentRejectedBy:
      order?.paymentRejectedBy || "",

    paymentRejectedByName:
      order?.paymentRejectedByName || "",

    paymentRejectionReason:
      order?.paymentRejectionReason || "",

    paidAt: order?.paidAt || "",

    cashReceived:
      Number.isFinite(cashReceived) &&
      cashReceived >= 0
        ? roundMoney(cashReceived)
        : 0,

    cashChange:
      Number.isFinite(cashChange) &&
      cashChange >= 0
        ? roundMoney(cashChange)
        : 0,

    paymentHistory: Array.isArray(
      order?.paymentHistory
    )
      ? order.paymentHistory
      : [],
  };
}

// ORDER PAYMENT INFORMATION

export function getOrderPayment(order) {
  const totalAmount = roundMoney(
    getOrderTotal(order)
  );

  const payment = normalizePaymentFields(order);

  const isPaid =
    payment.paymentStatus === "Paid";

  const isPending =
    payment.paymentStatus ===
    "Pending Verification";

  const isRejected =
    payment.paymentStatus === "Rejected";

  const collectedAmount = isPaid
    ? payment.paymentAmount
    : 0;

  const balance = Math.max(
    0,
    roundMoney(totalAmount - collectedAmount)
  );

  return {
    ...payment,

    totalAmount,

    amountDue: balance,

    balance,

    collectedAmount,

    isPaid,

    isPending,

    isRejected,

    isUnpaid:
      payment.paymentStatus === "Unpaid",

    canSubmitPayment:
      !isPaid && !isPending,

    canVerifyPayment:
      payment.paymentMethod === "GCash" &&
      isPending,
  };
}

// ========================================
// PART 2: ORDER AND PAYMENT MANAGEMENT
// ========================================

// ORDER MANAGEMENT

export async function getOrders() {
  await initializeData();

  const orders = await readArray(KEYS.orders);

  return orders.map((order) => {
    const amount = getOrderTotal(order);

    const activityLog = Array.isArray(order.activityLog)
      ? order.activityLog
      : Array.isArray(order.activities)
      ? order.activities
      : [];

    return {
      ...order,

      totalPrice: amount,
      total: amount,
      price: amount,

      queue: normalizeQueue(order.queue),

      priority: normalizeQueue(
        order.priority ?? order.queue
      ),

      expectedPickup: order.expectedPickup || "",

      updatedPickup:
        order.updatedPickup ||
        order.revisedPickup ||
        "",

      delayReason: order.delayReason || "",

      isDelayed: order.isDelayed === true,

      specialCare: Array.isArray(order.specialCare)
        ? order.specialCare
        : [],

      inspection: Array.isArray(order.inspection)
        ? order.inspection
        : [],

      notes: order.notes || "",

      // Intake inspection and photo

      inspectionRemarks:
        order.inspectionRemarks || "",

      intakePhotoUri:
        order.intakePhotoUri || "",

      intakePhotoUploadedAt:
        order.intakePhotoUploadedAt || "",

      intakePhotoUploadedBy:
        order.intakePhotoUploadedBy || "",

      intakePhotoUploadedByName:
        order.intakePhotoUploadedByName || "",

      intakePhotoUploadedByRole:
        order.intakePhotoUploadedByRole || "",

      // Staff accountability

      createdBy: order.createdBy || "",

      createdByName: order.createdByName || "",

      createdByRole: order.createdByRole || "",

      createdAt: order.createdAt || "",

      updatedBy: order.updatedBy || "",

      updatedByName: order.updatedByName || "",

      updatedAt: order.updatedAt || "",

      // Completion photo

      completionPhotoUri:
        order.completionPhotoUri || "",

      completionPhotoUploadedAt:
        order.completionPhotoUploadedAt || "",

      completionPhotoUploadedBy:
        order.completionPhotoUploadedBy || "",

      completionPhotoUploadedByName:
        order.completionPhotoUploadedByName || "",

      completionPhotoUploadedByRole:
        order.completionPhotoUploadedByRole || "",

      // Payment information

      ...normalizePaymentFields(order),

      // Phase 5: Order release information

      release: normalizeReleaseFields(order),

      completedAt: order.completedAt || "",

      completedBy: order.completedBy || "",

      completedByName: order.completedByName || "",

      completedByRole: order.completedByRole || "",

      // Activity history

      activityLog,

      activities: activityLog,
    };
  });
}

export async function getOrderById(id) {
  const orders = await getOrders();

  return (
    orders.find(
      (order) => String(order.id) === String(id)
    ) || null
  );
}

export async function getOrdersByCustomer(customerId) {
  const orders = await getOrders();

  return orders.filter((order) =>
    sameId(order.customerId, customerId)
  );
}

// ========================================
// INTERNAL ORDER MUTATION HELPER
// ========================================

function mutateOrder(id, operation) {
  return withOrderWrite(async () => {
    const orders = await getOrders();

    const index = orders.findIndex(
      (order) => String(order.id) === String(id)
    );

    if (index === -1) {
      throw new Error("Order not found.");
    }

    const updatedOrder = await operation(
      orders[index],
      orders
    );

    orders[index] = updatedOrder;

    await writeArray(KEYS.orders, orders);

    return updatedOrder;
  });
}

// ========================================
// CREATE ORDER
// ========================================

export async function addOrder(order) {
  return withOrderWrite(async () => {
    const orders = await getOrders();

    const customers = await getCustomers();

    const services = await getServices();

    const customer = customers.find(
      (item) =>
        String(item.id) === String(order.customerId)
    );

    const service = services.find(
      (item) =>
        String(item.id) === String(order.serviceId)
    );

    if (!customer) {
      throw new Error("Customer not found.");
    }

    if (!service) {
      throw new Error("Laundry service not found.");
    }

    // Validate weight

    const weight = Number(order.weight);

    if (!Number.isFinite(weight) || weight <= 0) {
      throw new Error(
        "Weight must be greater than zero."
      );
    }

    // Calculate pricing

    const unitPrice = getServicePrice(service);

    if (unitPrice <= 0) {
      throw new Error(
        "Service price must be greater than zero."
      );
    }

    const priority = normalizeQueue(
      order.priority ?? order.queue
    );

    const fees = await getPriorityFees();

    const surchargePerKg = fees[priority];

    const subtotal = roundMoney(
      weight * unitPrice
    );

    const surchargeAmount = roundMoney(
      weight * surchargePerKg
    );

    const totalPrice = roundMoney(
      subtotal + surchargeAmount
    );

    if (
      !Number.isFinite(totalPrice) ||
      totalPrice <= 0
    ) {
      throw new Error(
        "Order price must be greater than zero."
      );
    }

    // Validate pickup schedule

    const pickup = cleanText(
      order.expectedPickup
    );

    if (!isValidPickupDate(pickup)) {
      throw new Error(
        "Enter a valid pickup date and time using YYYY-MM-DD HH:MM."
      );
    }

    // Intake inspection and photo

    const inspectionRemarks = cleanText(
      order.inspectionRemarks
    );

    const intakePhotoUri = cleanText(
      order.intakePhotoUri
    );

    if (
      intakePhotoUri &&
      !isValidPhotoUri(intakePhotoUri)
    ) {
      throw new Error(
        "Please select a valid intake photo."
      );
    }

    // Payment method

    const paymentMethod = normalizePaymentMethod(
      order.paymentMethod
    );

    if (paymentMethod === "GCash") {
      const settings = await getPaymentSettings();

      if (
        !settings.gcashEnabled ||
        !settings.gcashQrUri
      ) {
        throw new Error(
          "GCash payment is not currently enabled."
        );
      }
    }

    // Generate order ID

    const numericIds = orders
      .map((item) => Number(item.id))
      .filter(
        (value) =>
          Number.isSafeInteger(value) &&
          value >= 0
      );

    let nextId = Math.max(0, ...numericIds) + 1;

    while (
      orders.some(
        (item) =>
          String(item.id) === String(nextId)
      )
    ) {
      nextId += 1;
    }

    // Staff accountability

    const actor = await getCurrentActor();

    const createdAt = new Date().toISOString();

    // Order creation activity

    const creationActivity = {
      action: "ORDER_CREATED",
      details: "Created a new laundry order",
      performedBy: actor.id,
      performedByName: actor.name,
      performedByRole: actor.role,
      performedAt: createdAt,
    };

    const activityLog = [creationActivity];

    if (inspectionRemarks) {
      activityLog.push(
        createActivity(
          actor,
          "INTAKE_INSPECTION_RECORDED",
          "Recorded laundry intake inspection remarks"
        )
      );
    }

    if (intakePhotoUri) {
      activityLog.push(
        createActivity(
          actor,
          "INTAKE_PHOTO_ADDED",
          "Documented laundry condition before processing"
        )
      );
    }

    activityLog.push(
      createActivity(
        actor,
        "PAYMENT_METHOD_SELECTED",
        `Selected ${paymentMethod} payment`
      )
    );

    // Create new order

    const newOrder = {
      ...order,

      id: String(nextId),

      customerId: customer.id,

      serviceId: service.id,

      // Pricing snapshot

      weight,

      unitPrice,

      subtotal,

      surchargePerKg,

      surchargeAmount,

      priority,

      price: totalPrice,

      total: totalPrice,

      totalPrice,

      queue: priority,

      // Pickup and delay

      expectedPickup: pickup,

      updatedPickup: "",

      revisedPickup: "",

      delayReason: "",

      isDelayed: false,

      // Special care and inspection

      specialCare: Array.isArray(order.specialCare)
        ? order.specialCare
        : [],

      inspection: Array.isArray(order.inspection)
        ? order.inspection
        : [],

      notes: order.notes || "",

      // Intake photo

      inspectionRemarks,

      intakePhotoUri,

      intakePhotoUploadedAt:
        intakePhotoUri ? createdAt : "",

      intakePhotoUploadedBy:
        intakePhotoUri ? actor.id : "",

      intakePhotoUploadedByName:
        intakePhotoUri ? actor.name : "",

      intakePhotoUploadedByRole:
        intakePhotoUri ? actor.role : "",

      // Initial laundry status

      status: "Pending",

      // Staff accountability

      createdBy: actor.id,

      createdByName: actor.name,

      createdByRole: actor.role,

      createdAt,

      updatedBy: "",

      updatedByName: "",

      updatedAt: "",

      // Completion photo defaults

      completionPhotoUri: "",

      completionPhotoUploadedAt: "",

      completionPhotoUploadedBy: "",

      completionPhotoUploadedByName: "",

      completionPhotoUploadedByRole: "",

      // Payment defaults

      ...createPaymentDefaults(paymentMethod),

      // Phase 5: Release defaults

      release: createReleaseDefaults(),

      completedAt: "",

      completedBy: "",

      completedByName: "",

      completedByRole: "",

      // Activity history

      activityLog,

      activities: activityLog,
    };

    orders.push(newOrder);

    await writeArray(KEYS.orders, orders);

    return newOrder;
  });
}

// ========================================
// UPDATE ORDER STATUS
// ========================================

export async function updateOrderStatus(id, status) {
  return mutateOrder(id, async (order) => {
    const actor = await getCurrentActor();

    const currentStatus = order.status;

    const release = getOrderReleaseInfo(order);

    if (
      currentStatus === "Completed" ||
      release.isReleased
    ) {
      throw new Error(
        "This laundry order has already been completed and cannot be updated."
      );
    }

    const normalizedStatus =
      status === "Ready"
        ? "Ready for Pickup"
        : status;

    // Phase 5:
    // Completed status must go through
    // the release verification process.

    if (normalizedStatus === "Completed") {
      const eligibility = canReleaseOrder(order);

      if (!eligibility.canRelease) {
        throw new Error(eligibility.reason);
      }

      throw new Error(
        "Use the Order Release Verification process to complete this order."
      );
    }

    let allowedNextStatus;

    // Support older order status values

    if (currentStatus === "Ongoing") {
      allowedNextStatus = "Ready for Pickup";
    } else if (currentStatus === "Ready") {
      allowedNextStatus = "Completed";
    } else {
      const statuses = getOrderStatuses(order);

      const currentIndex =
        statuses.indexOf(currentStatus);

      if (currentIndex === -1) {
        throw new Error("Unknown order status.");
      }

      allowedNextStatus =
        statuses[currentIndex + 1];
    }

    if (
      !allowedNextStatus ||
      normalizedStatus !== allowedNextStatus
    ) {
      throw new Error(
        "Orders must follow the correct status sequence."
      );
    }

    const activity = createActivity(
      actor,
      "STATUS_UPDATED",
      `Changed status from ${currentStatus} to ${normalizedStatus}`
    );

    return applyActivity(order, activity, {
      status: normalizedStatus,

      updatedBy: actor.id,

      updatedByName: actor.name,

      updatedAt: activity.performedAt,
    });
  });
}

// ========================================
// UPDATE PICKUP SCHEDULE
// ========================================

export async function updateOrderPickup(
  id,
  updatedPickup
) {
  return mutateOrder(id, async (order) => {
    if (order.status === "Completed") {
      throw new Error(
        "Cannot change the pickup schedule of a completed order."
      );
    }

    const pickup = cleanText(updatedPickup);

    if (!isValidPickupDate(pickup)) {
      throw new Error(
        "Enter a valid pickup date and time using YYYY-MM-DD HH:MM."
      );
    }

    const actor = await getCurrentActor();

    const activity = createActivity(
      actor,
      "PICKUP_UPDATED",
      `Updated pickup schedule to ${pickup}`
    );

    return applyActivity(order, activity, {
      updatedPickup: pickup,

      pickupUpdatedAt: activity.performedAt,

      updatedBy: actor.id,

      updatedByName: actor.name,

      updatedAt: activity.performedAt,
    });
  });
}

// ========================================
// RECORD ORDER DELAY
// ========================================

export async function recordOrderDelay(
  id,
  reason,
  updatedPickup = ""
) {
  return mutateOrder(id, async (order) => {
    if (order.status === "Completed") {
      throw new Error(
        "Cannot record a delay for a completed order."
      );
    }

    const delayReason = cleanText(reason);

    if (!delayReason) {
      throw new Error(
        "Please enter a reason for the delay."
      );
    }

    const pickup = cleanText(updatedPickup);

    if (pickup && !isValidPickupDate(pickup)) {
      throw new Error(
        "Enter a valid revised pickup date and time."
      );
    }

    const actor = await getCurrentActor();

    const activity = createActivity(
      actor,
      "DELAY_RECORDED",
      `Recorded delay: ${delayReason}`
    );

    return applyActivity(order, activity, {
      isDelayed: true,

      delayReason,

      updatedPickup:
        pickup || order.updatedPickup || "",

      delayRecordedAt: activity.performedAt,

      updatedBy: actor.id,

      updatedByName: actor.name,

      updatedAt: activity.performedAt,
    });
  });
}

// ========================================
// CLEAR ORDER DELAY
// ========================================

export async function clearOrderDelay(id) {
  return mutateOrder(id, async (order) => {
    const actor = await getCurrentActor();

    const activity = createActivity(
      actor,
      "DELAY_CLEARED",
      "Cleared the recorded order delay"
    );

    return applyActivity(order, activity, {
      isDelayed: false,

      delayReason: "",

      delayClearedAt: activity.performedAt,

      updatedBy: actor.id,

      updatedByName: actor.name,

      updatedAt: activity.performedAt,
    });
  });
}

// ========================================
// PHOTO PROOF OF COMPLETION
// ========================================

export async function saveOrderCompletionPhoto(
  id,
  photoUri
) {
  return mutateOrder(id, async (order) => {
    const actor = await getCurrentActor();

    const uri = cleanText(photoUri);

    if (!isValidPhotoUri(uri)) {
      throw new Error(
        "Please select a valid completion photo."
      );
    }

    if (order.status !== "Completed") {
      throw new Error(
        "Photo proof can only be added to completed orders."
      );
    }

    const isReplacement = Boolean(
      order.completionPhotoUri
    );

    const activity = createActivity(
      actor,

      isReplacement
        ? "COMPLETION_PHOTO_REPLACED"
        : "COMPLETION_PHOTO_ADDED",

      isReplacement
        ? "Replaced completion photo"
        : "Uploaded completion photo"
    );

    return applyActivity(order, activity, {
      completionPhotoUri: uri,

      completionPhotoUploadedAt:
        activity.performedAt,

      completionPhotoUploadedBy: actor.id,

      completionPhotoUploadedByName:
        actor.name,

      completionPhotoUploadedByRole:
        actor.role,
    });
  });
}

// ========================================
// PAYMENT HISTORY HELPERS
// ========================================

function appendPaymentHistory(order, entry) {
  const history = Array.isArray(
    order.paymentHistory
  )
    ? order.paymentHistory
    : [];

  return [...history, entry];
}

function createPaymentHistoryEntry(
  actor,
  action,
  details = {}
) {
  return {
    action,

    ...details,

    performedBy: actor.id,

    performedByName: actor.name,

    performedByRole: actor.role,

    performedAt: new Date().toISOString(),
  };
}

function assertPaymentNotPaid(order) {
  if (
    normalizePaymentStatus(order.paymentStatus) ===
    "Paid"
  ) {
    throw new Error(
      "This order has already been paid."
    );
  }
}

function assertNoPendingPayment(order) {
  if (
    normalizePaymentStatus(order.paymentStatus) ===
    "Pending Verification"
  ) {
    throw new Error(
      "Resolve the pending GCash payment before recording another payment."
    );
  }
}

function validatePaymentAmount(order, amount) {
  const total = roundMoney(
    getOrderTotal(order)
  );

  if (
    amount === null ||
    amount === undefined ||
    cleanText(amount) === ""
  ) {
    throw new Error(
      "Enter the payment amount."
    );
  }

  const value = Number(amount);

  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(
      "Enter a valid payment amount."
    );
  }

  if (total <= 0) {
    throw new Error(
      "This order does not have a valid total amount."
    );
  }

  if (roundMoney(value) !== total) {
    throw new Error(
      `Full payment of ₱${total.toFixed(2)} is required.`
    );
  }

  return total;
}

function normalizeReference(value) {
  return cleanText(value).replace(/[\s-]/g, "");
}

function validateGCashReference(value) {
  const reference = normalizeReference(value);

  if (!/^\d{8,20}$/.test(reference)) {
    throw new Error(
      "Enter a valid numeric GCash transaction reference."
    );
  }

  return reference;
}

function referenceAlreadyUsed(
  orders,
  currentOrderId,
  reference
) {
  return orders.some((order) => {
    if (
      String(order.id) === String(currentOrderId)
    ) {
      return false;
    }

    const currentReference = normalizeReference(
      order.paymentReference
    );

    if (
      currentReference &&
      currentReference === reference
    ) {
      return true;
    }

    const history = Array.isArray(
      order.paymentHistory
    )
      ? order.paymentHistory
      : [];

    return history.some(
      (entry) =>
        normalizeReference(
          entry.paymentReference
        ) === reference
    );
  });
}

// ========================================
// CHANGE PAYMENT METHOD
// ========================================

export async function setOrderPaymentMethod(
  id,
  method
) {
  return mutateOrder(id, async (order) => {
    const actor = await getCurrentActor();

    assertPaymentNotPaid(order);

    assertNoPendingPayment(order);

    if (!PAYMENT_METHODS.includes(method)) {
      throw new Error(
        "Select Cash or GCash."
      );
    }

    const paymentMethod =
      normalizePaymentMethod(method);

    if (paymentMethod === "GCash") {
      const settings = await getPaymentSettings();

      if (
        !settings.gcashEnabled ||
        !settings.gcashQrUri
      ) {
        throw new Error(
          "GCash payment is not currently enabled."
        );
      }
    }

    if (order.paymentMethod === paymentMethod) {
      return order;
    }

    const activity = createActivity(
      actor,
      "PAYMENT_METHOD_UPDATED",
      `Changed payment method from ${order.paymentMethod} to ${paymentMethod}`
    );

    const history = appendPaymentHistory(
      order,

      createPaymentHistoryEntry(
        actor,
        "PAYMENT_METHOD_UPDATED",
        {
          previousMethod:
            order.paymentMethod,

          paymentMethod,

          previousStatus:
            order.paymentStatus,
        }
      )
    );

    return applyActivity(order, activity, {
      ...createPaymentDefaults(paymentMethod),

      paymentHistory: history,
    });
  });
}

// ========================================
// RECORD CASH PAYMENT
// ========================================

export async function recordCashPayment(
  id,
  amount
) {
  return mutateOrder(id, async (order) => {
    const actor = await getCurrentActor();

    assertPaymentNotPaid(order);

    assertNoPendingPayment(order);

    const total = roundMoney(
      getOrderTotal(order)
    );

    const received = Number(amount);

    if (
      amount === null ||
      amount === undefined ||
      cleanText(amount) === "" ||
      !Number.isFinite(received) ||
      received <= 0
    ) {
      throw new Error(
        "Enter a valid cash amount."
      );
    }

    if (total <= 0) {
      throw new Error(
        "This order does not have a valid total amount."
      );
    }

    const cashReceived = roundMoney(received);

    if (cashReceived < total) {
      throw new Error(
        `Cash received must be at least ₱${total.toFixed(2)}.`
      );
    }

    const cashChange = roundMoney(
      cashReceived - total
    );

    const activity = createActivity(
      actor,
      "CASH_PAYMENT_RECORDED",
      `Confirmed cash payment of ₱${total.toFixed(2)}`
    );

    const history = appendPaymentHistory(
      order,

      createPaymentHistoryEntry(
        actor,
        "CASH_PAYMENT_RECORDED",
        {
          paymentMethod: "Cash",

          paymentStatus: "Paid",

          paymentAmount: total,

          cashReceived,

          cashChange,
        }
      )
    );

    return applyActivity(order, activity, {
      ...createPaymentDefaults("Cash"),

      paymentStatus: "Paid",

      paymentAmount: total,

      cashReceived,

      cashChange,

      paymentSubmittedAt:
        activity.performedAt,

      paymentSubmittedBy: actor.id,

      paymentSubmittedByName: actor.name,

      paymentSubmittedByRole: actor.role,

      paymentVerifiedAt:
        activity.performedAt,

      paymentVerifiedBy: actor.id,

      paymentVerifiedByName: actor.name,

      paymentVerifiedByRole: actor.role,

      paidAt: activity.performedAt,

      paymentHistory: history,
    });
  });
}

// ========================================
// RESOLVE PAYMENT SUBMISSION ACTOR
// ========================================

async function getPaymentSubmissionActor(
  order,
  paymentDetails
) {
  const session = await getSession();

  if (
    session &&
    ["admin", "staff"].includes(session.role)
  ) {
    return getCurrentActor();
  }

  const customerId = cleanText(
    paymentDetails?.customerId
  );

  if (
    !customerId ||
    !sameId(customerId, order.customerId)
  ) {
    throw new Error(
      "The Customer ID does not match this order."
    );
  }

  const customer = await getCustomerById(
    customerId
  );

  if (!customer) {
    throw new Error(
      "Customer record not found."
    );
  }

  return {
    id: String(customer.id),

    name: customer.name || "Customer",

    role: "customer",
  };
}

// ========================================
// SUBMIT GCASH PAYMENT
// ========================================

export async function submitGCashPayment(
  id,
  paymentDetails
) {
  return mutateOrder(
    id,
    async (order, orders) => {
      const actor =
        await getPaymentSubmissionActor(
          order,
          paymentDetails
        );

      assertPaymentNotPaid(order);

      assertNoPendingPayment(order);

      const settings = await getPaymentSettings();

      if (
        !settings.gcashEnabled ||
        !settings.gcashQrUri
      ) {
        throw new Error(
          "GCash payment is not currently enabled."
        );
      }

      const paymentAmount =
        validatePaymentAmount(
          order,

          paymentDetails?.paymentAmount ??
            paymentDetails?.amount
        );

      const paymentReference =
        validateGCashReference(
          paymentDetails?.paymentReference ??
            paymentDetails?.reference
        );

      const paymentProofUri = cleanText(
        paymentDetails?.paymentProofUri ??
          paymentDetails?.proofUri
      );

      if (!paymentProofUri) {
        throw new Error(
          "Please attach your GCash payment screenshot."
        );
      }

      if (!isLocalPhotoUri(paymentProofUri)) {
        throw new Error(
          "Save the payment screenshot to local file storage first."
        );
      }

      if (
        referenceAlreadyUsed(
          orders,
          order.id,
          paymentReference
        )
      ) {
        throw new Error(
          "This GCash reference number is already associated with another order."
        );
      }

      const activity = createActivity(
        actor,
        "GCASH_PAYMENT_SUBMITTED",
        `Submitted GCash payment of ₱${paymentAmount.toFixed(2)} for verification`
      );

      const history = appendPaymentHistory(
        order,

        createPaymentHistoryEntry(
          actor,
          "GCASH_PAYMENT_SUBMITTED",
          {
            paymentMethod: "GCash",

            paymentStatus:
              "Pending Verification",

            paymentAmount,

            paymentReference,

            paymentProofUri,

            gcashAccountName:
              settings.gcashAccountName,

            gcashAccountNumber:
              settings.gcashAccountNumber,
          }
        )
      );

      return applyActivity(order, activity, {
        ...createPaymentDefaults("GCash"),

        paymentStatus:
          "Pending Verification",

        paymentAmount,

        paymentReference,

        paymentProofUri,

        paymentSubmittedAt:
          activity.performedAt,

        paymentSubmittedBy: actor.id,

        paymentSubmittedByName: actor.name,

        paymentSubmittedByRole: actor.role,

        paymentHistory: history,
      });
    }
  );
}

// ========================================
// VERIFY GCASH PAYMENT
// ========================================

export async function verifyGCashPayment(id) {
  return mutateOrder(
    id,
    async (order, orders) => {
      const actor = await getCurrentActor();

      assertPaymentNotPaid(order);

      if (
        order.paymentMethod !== "GCash" ||
        order.paymentStatus !==
          "Pending Verification"
      ) {
        throw new Error(
          "There is no pending GCash payment to verify."
        );
      }

      const paymentAmount =
        validatePaymentAmount(
          order,
          order.paymentAmount
        );

      const paymentReference =
        validateGCashReference(
          order.paymentReference
        );

      if (!order.paymentProofUri) {
        throw new Error(
          "The payment screenshot is missing."
        );
      }

      if (
        referenceAlreadyUsed(
          orders,
          order.id,
          paymentReference
        )
      ) {
        throw new Error(
          "The GCash reference is associated with another order."
        );
      }

      const activity = createActivity(
        actor,
        "GCASH_PAYMENT_VERIFIED",
        `Verified GCash payment of ₱${paymentAmount.toFixed(2)}`
      );

      const history = appendPaymentHistory(
        order,

        createPaymentHistoryEntry(
          actor,
          "GCASH_PAYMENT_VERIFIED",
          {
            paymentMethod: "GCash",

            paymentStatus: "Paid",

            paymentAmount,

            paymentReference,

            paymentProofUri:
              order.paymentProofUri,
          }
        )
      );

      return applyActivity(order, activity, {
        paymentStatus: "Paid",

        paymentAmount,

        paymentVerifiedAt:
          activity.performedAt,

        paymentVerifiedBy: actor.id,

        paymentVerifiedByName: actor.name,

        paymentVerifiedByRole: actor.role,

        paymentRejectedAt: "",

        paymentRejectedBy: "",

        paymentRejectedByName: "",

        paymentRejectionReason: "",

        paidAt: activity.performedAt,

        paymentHistory: history,
      });
    }
  );
}

// ========================================
// REJECT GCASH PAYMENT
// ========================================

export async function rejectGCashPayment(
  id,
  reason
) {
  return mutateOrder(id, async (order) => {
    const actor = await getCurrentActor();

    assertPaymentNotPaid(order);

    if (
      order.paymentMethod !== "GCash" ||
      order.paymentStatus !==
        "Pending Verification"
    ) {
      throw new Error(
        "There is no pending GCash payment to reject."
      );
    }

    const rejectionReason = cleanText(reason);

    if (!rejectionReason) {
      throw new Error(
        "Please provide a reason for rejecting the payment."
      );
    }

    const activity = createActivity(
      actor,
      "GCASH_PAYMENT_REJECTED",
      `Rejected GCash payment: ${rejectionReason}`
    );

    const history = appendPaymentHistory(
      order,

      createPaymentHistoryEntry(
        actor,
        "GCASH_PAYMENT_REJECTED",
        {
          paymentMethod: "GCash",

          paymentStatus: "Rejected",

          paymentAmount:
            order.paymentAmount,

          paymentReference:
            order.paymentReference,

          paymentProofUri:
            order.paymentProofUri,

          rejectionReason,
        }
      )
    );

    return applyActivity(order, activity, {
      paymentStatus: "Rejected",

      paymentRejectedAt:
        activity.performedAt,

      paymentRejectedBy: actor.id,

      paymentRejectedByName: actor.name,

      paymentRejectionReason:
        rejectionReason,

      paymentVerifiedAt: "",

      paymentVerifiedBy: "",

      paymentVerifiedByName: "",

      paymentVerifiedByRole: "",

      paidAt: "",

      paymentHistory: history,
    });
  });
}

// ========================================
// PAYMENT HISTORY
// ========================================

export async function getOrderPaymentHistory(id) {
  await getCurrentActor();

  const order = await getOrderById(id);

  if (!order) {
    throw new Error("Order not found.");
  }

  const history = Array.isArray(
    order.paymentHistory
  )
    ? order.paymentHistory
    : [];

  return [...history].reverse();
}

// ========================================
// PAYMENT SUMMARY
// ========================================

export async function getPaymentSummary() {
  await getCurrentActor();

  const orders = await getOrders();

  const summary = {
    totalOrders: orders.length,

    paidOrders: 0,

    unpaidOrders: 0,

    pendingOrders: 0,

    rejectedOrders: 0,

    cashOrders: 0,

    gcashOrders: 0,

    totalOrderValue: 0,

    totalCollected: 0,

    totalRevenue: 0,

    cashRevenue: 0,

    gcashRevenue: 0,

    totalOutstanding: 0,

    unpaidAmount: 0,

    pendingAmount: 0,

    rejectedAmount: 0,

    todayRevenue: 0,

    monthlyRevenue: 0,
  };

  const now = new Date();

  for (const order of orders) {
    const payment = getOrderPayment(order);

    summary.totalOrderValue +=
      payment.totalAmount;

    summary.totalOutstanding +=
      payment.balance;

    if (payment.paymentMethod === "Cash") {
      summary.cashOrders += 1;
    }

    if (payment.paymentMethod === "GCash") {
      summary.gcashOrders += 1;
    }

    if (payment.isPaid) {
      summary.paidOrders += 1;

      summary.totalCollected +=
        payment.collectedAmount;

      if (payment.paymentMethod === "Cash") {
        summary.cashRevenue +=
          payment.collectedAmount;
      }

      if (payment.paymentMethod === "GCash") {
        summary.gcashRevenue +=
          payment.collectedAmount;
      }

      if (payment.paidAt) {
        const paidDate = new Date(
          payment.paidAt
        );

        if (
          !Number.isNaN(paidDate.getTime())
        ) {
          const sameYear =
            paidDate.getFullYear() ===
            now.getFullYear();

          const sameMonth =
            paidDate.getMonth() ===
            now.getMonth();

          const sameDay =
            paidDate.getDate() ===
            now.getDate();

          if (sameYear && sameMonth) {
            summary.monthlyRevenue +=
              payment.collectedAmount;
          }

          if (
            sameYear &&
            sameMonth &&
            sameDay
          ) {
            summary.todayRevenue +=
              payment.collectedAmount;
          }
        }
      }
    } else if (payment.isPending) {
      summary.pendingOrders += 1;

      summary.pendingAmount +=
        payment.balance;
    } else if (payment.isRejected) {
      summary.rejectedOrders += 1;

      summary.rejectedAmount +=
        payment.balance;
    } else {
      summary.unpaidOrders += 1;

      summary.unpaidAmount +=
        payment.balance;
    }
  }

  summary.totalRevenue =
    summary.totalCollected;

  const monetaryFields = [
    "totalOrderValue",
    "totalCollected",
    "totalRevenue",
    "cashRevenue",
    "gcashRevenue",
    "totalOutstanding",
    "unpaidAmount",
    "pendingAmount",
    "rejectedAmount",
    "todayRevenue",
    "monthlyRevenue",
  ];

  for (const field of monetaryFields) {
    summary[field] = roundMoney(
      summary[field]
    );
  }

  return summary;
}

// ========================================
// FILTER ORDERS BY PAYMENT STATUS
// ========================================

export async function getOrdersByPaymentStatus(
  status
) {
  await getCurrentActor();

  if (!PAYMENT_STATUSES.includes(status)) {
    throw new Error(
      "Invalid payment status."
    );
  }

  const orders = await getOrders();

  return orders.filter(
    (order) =>
      order.paymentStatus === status
  );
}

// ========================================
// FILTER ORDERS BY PAYMENT METHOD
// ========================================

export async function getOrdersByPaymentMethod(
  method
) {
  await getCurrentActor();

  if (!PAYMENT_METHODS.includes(method)) {
    throw new Error(
      "Invalid payment method."
    );
  }

  const orders = await getOrders();

  return orders.filter(
    (order) =>
      order.paymentMethod === method
  );
}

// ========================================
// MANUAL CUSTOMER AND ORDER RESET
// ========================================

export async function resetCustomerAndOrderData() {
  return withOrderWrite(async () => {
    await initializeData();

    await AsyncStorage.multiSet([
      [KEYS.customers, JSON.stringify([])],

      [KEYS.orders, JSON.stringify([])],
    ]);

    return true;
  });
}

// ========================================
// PART 3: QR AND ORDER RELEASE VERIFICATION
// ========================================

export const ORDER_QR_PREFIX =
  "WASHTRACK:ORDER:V1:";

// ========================================
// GENERATE ORDER QR PAYLOAD
// ========================================

export function getOrderQRPayload(order) {
  if (!order || !cleanText(order.id)) {
    throw new Error(
      "A valid laundry order is required."
    );
  }

  const payload = {
    id: cleanText(order.id),

    createdAt: cleanText(order.createdAt),
  };

  return (
    ORDER_QR_PREFIX +
    encodeURIComponent(JSON.stringify(payload))
  );
}

// ========================================
// VALIDATE AND PARSE ORDER QR PAYLOAD
// ========================================

export function parseOrderQRPayload(value) {
  const raw = cleanText(value);

  if (!raw || raw.length > 2048) {
    throw new Error("Invalid QR code.");
  }

  if (!raw.startsWith(ORDER_QR_PREFIX)) {
    throw new Error(
      "This is not a valid WashTrack order QR code."
    );
  }

  let payload;

  try {
    payload = JSON.parse(
      decodeURIComponent(
        raw.slice(ORDER_QR_PREFIX.length)
      )
    );
  } catch {
    throw new Error(
      "The WashTrack QR code could not be read."
    );
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    typeof payload.id !== "string" ||
    !payload.id.trim() ||
    typeof payload.createdAt !== "string"
  ) {
    throw new Error(
      "The QR code contains invalid order information."
    );
  }

  return {
    id: payload.id.trim(),

    createdAt: payload.createdAt.trim(),
  };
}

// ========================================
// RETRIEVE ORDER THROUGH QR SCANNING
// ========================================

export async function getOrderByQRCode(value) {
  await getCurrentActor();

  const payload = parseOrderQRPayload(value);

  const order = await getOrderById(payload.id);

  if (!order) {
    throw new Error(
      "Laundry order not found on this device."
    );
  }

  if (
    cleanText(order.createdAt) !==
    payload.createdAt
  ) {
    throw new Error(
      "This QR code no longer matches the saved order."
    );
  }

  return order;
}

// ========================================
// PHASE 5: ORDER RELEASE VERIFICATION
// ========================================

export const COLLECTOR_TYPES = [
  "Customer",
  "Authorized Representative",
];

export const RELEASE_VERIFICATION_METHODS = [
  "QR Code",
  "Manual",
];

// ========================================
// RELEASE DEFAULT VALUES
// ========================================

function createReleaseDefaults() {
  return {
    releasedAt: "",

    releasedBy: "",

    releasedByName: "",

    releasedByRole: "",

    collectorType: "",

    collectorName: "",

    remarks: "",

    verificationMethod: "",

    paymentStatusAtRelease: "",

    paymentMethodAtRelease: "",

    paymentAmountAtRelease: 0,

    customerConfirmed: false,
  };
}

// ========================================
// NORMALIZE RELEASE INFORMATION
// ========================================

function normalizeReleaseFields(order) {
  const defaults = createReleaseDefaults();

  const release =
    order?.release &&
    typeof order.release === "object" &&
    !Array.isArray(order.release)
      ? order.release
      : {};

  const result = {
    ...defaults,
  };

  for (const key of Object.keys(defaults)) {
    if (typeof defaults[key] === "string") {
      result[key] = cleanText(release[key]);
    }
  }

  const amount = Number(
    release.paymentAmountAtRelease
  );

  result.paymentAmountAtRelease =
    Number.isFinite(amount) && amount >= 0
      ? roundMoney(amount)
      : 0;

  result.customerConfirmed =
    release.customerConfirmed === true;

  return result;
}

// ========================================
// GET ORDER RELEASE INFORMATION
// ========================================

export function getOrderReleaseInfo(order) {
  const release = normalizeReleaseFields(order);

  const isReleased = Boolean(
    release.releasedAt
  );

  const isCompleted =
    order?.status === "Completed";

  const isLegacyCompleted =
    isCompleted && !isReleased;

  return {
    ...release,

    isReleased,

    isCompleted,

    isLegacyCompleted,

    hasReleaseRecord: isReleased,

    releaseStatus: isReleased
      ? "Released"
      : isLegacyCompleted
      ? "Completed (Legacy)"
      : "Not Released",
  };
}

// ========================================
// CHECK ORDER RELEASE ELIGIBILITY
// ========================================

export function canReleaseOrder(order) {
  if (!order) {
    return {
      canRelease: false,

      reason: "Laundry order not found.",

      isReady: false,

      isPaid: false,

      isReleased: false,
    };
  }

  const release = getOrderReleaseInfo(order);

  const payment = getOrderPayment(order);

  // Support current and legacy ready statuses.

  const isReady =
    order.status === "Ready for Pickup" ||
    order.status === "Ready";

  // Require full and confirmed payment.

  const isPaid =
    payment.isPaid &&
    payment.totalAmount > 0 &&
    roundMoney(payment.collectedAmount) ===
      roundMoney(payment.totalAmount) &&
    payment.balance === 0;

  const result = {
    canRelease: false,

    reason: "",

    isReady,

    isPaid,

    isReleased: release.isReleased,

    paymentStatus: payment.paymentStatus,

    paymentMethod: payment.paymentMethod,

    totalAmount: payment.totalAmount,

    collectedAmount: payment.collectedAmount,

    balance: payment.balance,
  };

  // Prevent duplicate release.

  if (
    release.isReleased ||
    release.isCompleted
  ) {
    return {
      ...result,

      reason:
        "This laundry order has already been completed or released.",
    };
  }

  // Laundry must be ready for pickup.

  if (!isReady) {
    return {
      ...result,

      reason:
        "The laundry order must be ready for pickup before release.",
    };
  }

  // Pending GCash payments cannot be released.

  if (payment.isPending) {
    return {
      ...result,

      reason:
        "The GCash payment is still pending verification.",
    };
  }

  // Rejected payments must be resolved first.

  if (payment.isRejected) {
    return {
      ...result,

      reason:
        "The payment was rejected. Please resolve the payment before release.",
    };
  }

  // Require full payment.

  if (!isPaid) {
    return {
      ...result,

      reason:
        "Full payment must be confirmed before releasing this order.",
    };
  }

  return {
    ...result,

    canRelease: true,
  };
}

// ========================================
// RELEASE LAUNDRY ORDER
// ========================================

export async function releaseOrder(
  id,
  releaseDetails = {}
) {
  return mutateOrder(id, async (order) => {
    // Only staff and administrators can release orders.

    const actor = await getCurrentActor();

    // Recheck eligibility before saving.

    const eligibility = canReleaseOrder(order);

    if (!eligibility.canRelease) {
      throw new Error(eligibility.reason);
    }

    // Validate the order creation timestamp.

    const expectedCreatedAt = cleanText(
      releaseDetails.orderCreatedAt
    );

    if (
      expectedCreatedAt &&
      expectedCreatedAt !==
        cleanText(order.createdAt)
    ) {
      throw new Error(
        "The order record has changed. Please reopen the order."
      );
    }

    // Retrieve the registered customer.

    const customer = await getCustomerById(
      order.customerId
    );

    if (!customer) {
      throw new Error(
        "The registered customer could not be found."
      );
    }

    // Validate collector type.

    const collectorType = cleanText(
      releaseDetails.collectorType
    );

    if (!COLLECTOR_TYPES.includes(collectorType)) {
      throw new Error(
        "Select who collected the laundry."
      );
    }

    // Use the registered customer name when
    // the customer collects their own laundry.

    const collectorName =
      collectorType === "Customer"
        ? cleanText(customer.name)
        : cleanText(
            releaseDetails.collectorName
          );

    if (
      !collectorName ||
      collectorName.length > 150
    ) {
      throw new Error(
        "Enter a valid collector name (maximum 150 characters)."
      );
    }

    // Staff must confirm the correct laundry
    // has been handed over.

    if (
      releaseDetails.customerConfirmed !== true
    ) {
      throw new Error(
        "Confirm that the correct laundry has been handed over."
      );
    }

    // Validate verification method.

    const verificationMethod = cleanText(
      releaseDetails.verificationMethod ||
        "Manual"
    );

    if (
      !RELEASE_VERIFICATION_METHODS.includes(
        verificationMethod
      )
    ) {
      throw new Error(
        "Invalid order verification method."
      );
    }

    // Verify the actual QR payload when
    // QR Code verification is selected.

    if (verificationMethod === "QR Code") {
      const qrPayload = cleanText(
        releaseDetails.qrPayload
      );

      if (!qrPayload) {
        throw new Error(
          "Scan the order QR code before confirming QR verification."
        );
      }

      const parsed = parseOrderQRPayload(
        qrPayload
      );

      if (
        String(parsed.id) !==
          String(order.id) ||
        parsed.createdAt !==
          cleanText(order.createdAt)
      ) {
        throw new Error(
          "The scanned QR code does not match this laundry order."
        );
      }
    }

    // Validate optional release remarks.

    const remarks = cleanText(
      releaseDetails.remarks
    );

    if (remarks.length > 500) {
      throw new Error(
        "Release remarks must not exceed 500 characters."
      );
    }

    // Capture payment information at release.

    const payment = getOrderPayment(order);

    const releasedAt =
      new Date().toISOString();

    // Create permanent release record.

    const release = {
      releasedAt,

      releasedBy: actor.id,

      releasedByName: actor.name,

      releasedByRole: actor.role,

      collectorType,

      collectorName,

      remarks,

      verificationMethod,

      paymentStatusAtRelease:
        payment.paymentStatus,

      paymentMethodAtRelease:
        payment.paymentMethod,

      paymentAmountAtRelease:
        payment.collectedAmount,

      customerConfirmed: true,
    };

    // Record release activity.

    const releaseActivity = {
      ...createActivity(
        actor,

        "ORDER_RELEASED",

        `Released laundry to ${collectorName} (${collectorType}) using ${verificationMethod} verification`
      ),

      performedAt: releasedAt,
    };

    // Record completion activity for the
    // existing notification system.

    const completionActivity = {
      ...createActivity(
        actor,

        "STATUS_UPDATED",

        `Changed status from ${order.status} to Completed`
      ),

      performedAt: releasedAt,
    };

    // Complete the order after verification.

    const releasedOrder = applyActivity(
      order,

      releaseActivity,

      {
        release,

        status: "Completed",

        completedAt: releasedAt,

        completedBy: actor.id,

        completedByName: actor.name,

        completedByRole: actor.role,

        isDelayed: false,

        delayReason: "",

        updatedBy: actor.id,

        updatedByName: actor.name,

        updatedAt: releasedAt,
      }
    );

    return applyActivity(
      releasedOrder,

      completionActivity
    );
  });
}

// ========================================
// RELEASE ORDER THROUGH QR CODE
// ========================================

export async function releaseOrderByQRCode(
  qrValue,
  releaseDetails = {}
) {
  const order = await getOrderByQRCode(
    qrValue
  );

  return releaseOrder(order.id, {
    ...releaseDetails,

    orderCreatedAt: order.createdAt,

    verificationMethod: "QR Code",

    qrPayload: qrValue,
  });
}

// ========================================
// GET RELEASED ORDERS
// ========================================

export async function getReleasedOrders() {
  await getCurrentActor();

  const orders = await getOrders();

  return orders
    .filter(
      (order) =>
        getOrderReleaseInfo(order).isReleased
    )
    .sort(
      (a, b) =>
        new Date(
          b.release.releasedAt
        ).getTime() -
        new Date(
          a.release.releasedAt
        ).getTime()
    );
}

// ========================================
// GET ORDERS ELIGIBLE FOR RELEASE
// ========================================

export async function getReleasableOrders() {
  await getCurrentActor();

  const orders = await getOrders();

  return orders.filter(
    (order) =>
      canReleaseOrder(order).canRelease
  );
}

// ========================================
// ORDER RELEASE SUMMARY
// ========================================

export async function getReleaseSummary() {
  await getCurrentActor();

  const orders = await getOrders();

  const now = new Date();

  const summary = {
    totalOrders: orders.length,

    totalReleased: 0,

    releasedToday: 0,

    releasedThisMonth: 0,

    readyForPickup: 0,

    eligibleForRelease: 0,

    awaitingPayment: 0,

    collectedByCustomer: 0,

    collectedByRepresentative: 0,

    qrVerified: 0,

    manuallyVerified: 0,

    legacyCompleted: 0,
  };

  for (const order of orders) {
    const release = getOrderReleaseInfo(order);

    const eligibility = canReleaseOrder(order);

    // Count orders completed before
    // release verification was introduced.

    if (release.isLegacyCompleted) {
      summary.legacyCompleted += 1;
    }

    // Count ready-for-pickup orders.

    if (eligibility.isReady) {
      summary.readyForPickup += 1;

      if (!eligibility.isPaid) {
        summary.awaitingPayment += 1;
      }
    }

    // Count orders that may be released.

    if (eligibility.canRelease) {
      summary.eligibleForRelease += 1;
    }

    // Skip orders without release records.

    if (!release.isReleased) {
      continue;
    }

    summary.totalReleased += 1;

    // Collector statistics.

    if (release.collectorType === "Customer") {
      summary.collectedByCustomer += 1;
    }

    if (
      release.collectorType ===
      "Authorized Representative"
    ) {
      summary.collectedByRepresentative += 1;
    }

    // Verification method statistics.

    if (
      release.verificationMethod === "QR Code"
    ) {
      summary.qrVerified += 1;
    }

    if (
      release.verificationMethod === "Manual"
    ) {
      summary.manuallyVerified += 1;
    }

    // Release date statistics.

    const date = new Date(
      release.releasedAt
    );

    const sameYear =
      date.getFullYear() ===
      now.getFullYear();

    const sameMonth =
      date.getMonth() === now.getMonth();

    const sameDay =
      date.getDate() === now.getDate();

    if (sameYear && sameMonth) {
      summary.releasedThisMonth += 1;

      if (sameDay) {
        summary.releasedToday += 1;
      }
    }
  }

  return summary;
}

 
// ========================================
// PHASE 6: BUSINESS SETTINGS
// ========================================

const BUSINESS_SETTINGS_KEY =
  "washtrack_business_settings_v1";

// ========================================
// BUSINESS OPERATING DAYS
// ========================================

export const BUSINESS_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

// ========================================
// DEFAULT BUSINESS SETTINGS
// ========================================

const DEFAULT_BUSINESS_SETTINGS = {
  shopName: "WashTrack Laundry",

  logoUri: "",

  tagline: "Fresh clothes, hassle-free service.",

  address: "",

  contactNumber: "",

  email: "",

  operatingDays: [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ],

  openingTime: "08:00",

  closingTime: "18:00",

  receiptFooter:
    "Thank you for choosing our laundry services!",

  updatedAt: "",

  updatedBy: "",

  updatedByName: "",
};

// ========================================
// BUSINESS SETTINGS WRITE QUEUE
// ========================================

let businessSettingsWriteQueue = Promise.resolve();

function withBusinessSettingsWrite(operation) {
  const result = businessSettingsWriteQueue.then(
    operation,
    operation
  );

  businessSettingsWriteQueue = result.catch(
    () => {}
  );

  return result;
}

// ========================================
// CREATE DEFAULT BUSINESS SETTINGS
// ========================================

function createBusinessSettingsDefaults() {
  return {
    ...DEFAULT_BUSINESS_SETTINGS,

    operatingDays: [
      ...DEFAULT_BUSINESS_SETTINGS.operatingDays,
    ],
  };
}

// ========================================
// VALIDATE BUSINESS TIME
// ========================================

export function isValidBusinessTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(
    cleanText(value)
  );
}

// ========================================
// CONVERT TIME TO MINUTES
// ========================================

function businessTimeToMinutes(value) {
  if (!isValidBusinessTime(value)) {
    return null;
  }

  const [hours, minutes] = value
    .split(":")
    .map(Number);

  return hours * 60 + minutes;
}

// ========================================
// FORMAT BUSINESS TIME
// ========================================

export function formatBusinessTime(value) {
  if (!isValidBusinessTime(value)) {
    return "Not specified";
  }

  const [hours, minutes] = value
    .split(":")
    .map(Number);

  const period = hours >= 12 ? "PM" : "AM";

  const displayHour = hours % 12 || 12;

  return `${displayHour}:${String(minutes).padStart(
    2,
    "0"
  )} ${period}`;
}

// ========================================
// NORMALIZE BUSINESS OPERATING DAYS
// ========================================

function normalizeBusinessDays(value) {
  if (!Array.isArray(value)) {
    return [
      ...DEFAULT_BUSINESS_SETTINGS.operatingDays,
    ];
  }

  return BUSINESS_DAYS.filter((day) =>
    value.includes(day)
  );
}

// ========================================
// NORMALIZE BUSINESS SETTINGS
// ========================================

function normalizeBusinessSettings(settings = {}) {
  const defaults =
    createBusinessSettingsDefaults();

  return {
    shopName:
      cleanText(settings.shopName) ||
      defaults.shopName,

    logoUri: cleanText(settings.logoUri),

    tagline:
      settings.tagline === undefined
        ? defaults.tagline
        : cleanText(settings.tagline),

    address: cleanText(settings.address),

    contactNumber: cleanText(
      settings.contactNumber
    ),

    email: cleanText(settings.email),

    operatingDays: normalizeBusinessDays(
      settings.operatingDays
    ),

    openingTime: isValidBusinessTime(
      settings.openingTime
    )
      ? cleanText(settings.openingTime)
      : defaults.openingTime,

    closingTime: isValidBusinessTime(
      settings.closingTime
    )
      ? cleanText(settings.closingTime)
      : defaults.closingTime,

    receiptFooter:
      settings.receiptFooter === undefined
        ? defaults.receiptFooter
        : cleanText(settings.receiptFooter),

    updatedAt: cleanText(settings.updatedAt),

    updatedBy: cleanText(settings.updatedBy),

    updatedByName: cleanText(
      settings.updatedByName
    ),
  };
}

// ========================================
// GET BUSINESS SETTINGS
// ========================================

export async function getBusinessSettings() {
  const raw = await AsyncStorage.getItem(
    BUSINESS_SETTINGS_KEY
  );

  if (raw === null) {
    return createBusinessSettingsDefaults();
  }

  let parsed;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(
      "Saved business settings are unreadable."
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "Saved business settings have an invalid format."
    );
  }

  return normalizeBusinessSettings(parsed);
}

// ========================================
// VALIDATE BUSINESS SETTINGS
// ========================================

function validateBusinessSettings(settings) {
  const shopName = cleanText(
    settings.shopName
  );

  if (!shopName) {
    throw new Error(
      "Please enter your laundry shop name."
    );
  }

  if (shopName.length > 100) {
    throw new Error(
      "Shop name must not exceed 100 characters."
    );
  }

  const tagline = cleanText(
    settings.tagline
  );

  if (tagline.length > 150) {
    throw new Error(
      "Tagline must not exceed 150 characters."
    );
  }

  const address = cleanText(
    settings.address
  );

  if (address.length > 300) {
    throw new Error(
      "Business address must not exceed 300 characters."
    );
  }

  const contactNumber = cleanText(
    settings.contactNumber
  );

  if (contactNumber) {
    const digits = contactNumber.replace(
      /\D/g,
      ""
    );

    if (
      !/^\+?[\d\s()-]+$/.test(
        contactNumber
      ) ||
      digits.length < 7 ||
      digits.length > 15
    ) {
      throw new Error(
        "Please enter a valid business contact number."
      );
    }
  }

  const email = cleanText(
    settings.email
  );

  if (
    email &&
    (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        email
      )
    )
  ) {
    throw new Error(
      "Please enter a valid email address."
    );
  }

  const logoUri = cleanText(
    settings.logoUri
  );

  if (
    logoUri &&
    !isLocalPhotoUri(logoUri)
  ) {
    throw new Error(
      "Save the business logo to local file storage first."
    );
  }

  if (
    !Array.isArray(settings.operatingDays) ||
    settings.operatingDays.length === 0
  ) {
    throw new Error(
      "Select at least one operating day."
    );
  }

  if (
    settings.operatingDays.some(
      (day) => !BUSINESS_DAYS.includes(day)
    )
  ) {
    throw new Error(
      "One or more operating days are invalid."
    );
  }

  if (
    !isValidBusinessTime(
      settings.openingTime
    )
  ) {
    throw new Error(
      "Please select a valid opening time."
    );
  }

  if (
    !isValidBusinessTime(
      settings.closingTime
    )
  ) {
    throw new Error(
      "Please select a valid closing time."
    );
  }

  const openingMinutes =
    businessTimeToMinutes(
      cleanText(settings.openingTime)
    );

  const closingMinutes =
    businessTimeToMinutes(
      cleanText(settings.closingTime)
    );

  if (closingMinutes <= openingMinutes) {
    throw new Error(
      "Closing time must be later than opening time."
    );
  }

  const receiptFooter = cleanText(
    settings.receiptFooter
  );

  if (receiptFooter.length > 300) {
    throw new Error(
      "Receipt footer must not exceed 300 characters."
    );
  }

  return true;
}

// ========================================
// UPDATE BUSINESS SETTINGS
// ========================================

export async function updateBusinessSettings(
  settings
) {
  return withBusinessSettingsWrite(
    async () => {
      // Only administrators can edit
      // business information.

      const actor = await getAdminActor();

      if (
        !settings ||
        typeof settings !== "object" ||
        Array.isArray(settings)
      ) {
        throw new Error(
          "Invalid business settings."
        );
      }

      const current =
        await getBusinessSettings();

      const next = {
        ...current,
        ...settings,
      };

      // Validate before normalizing so
      // invalid inputs are not silently replaced.

      validateBusinessSettings(next);

      const savedSettings =
        normalizeBusinessSettings({
          ...next,

          updatedAt:
            new Date().toISOString(),

          updatedBy: actor.id,

          updatedByName: actor.name,
        });

      await AsyncStorage.setItem(
        BUSINESS_SETTINGS_KEY,

        JSON.stringify(savedSettings)
      );

      return savedSettings;
    }
  );
}

// ========================================
// RESET BUSINESS SETTINGS
// ========================================

export async function resetBusinessSettings() {
  return withBusinessSettingsWrite(
    async () => {
      const actor = await getAdminActor();

      const defaults = {
        ...createBusinessSettingsDefaults(),

        updatedAt:
          new Date().toISOString(),

        updatedBy: actor.id,

        updatedByName: actor.name,
      };

      await AsyncStorage.setItem(
        BUSINESS_SETTINGS_KEY,

        JSON.stringify(defaults)
      );

      return defaults;
    }
  );
}

// ========================================
// FORMAT BUSINESS OPERATING HOURS
// ========================================

export function formatBusinessHours(settings) {
  const business =
    normalizeBusinessSettings(settings);

  return `${formatBusinessTime(
    business.openingTime
  )} - ${formatBusinessTime(
    business.closingTime
  )}`;
}

// ========================================
// FORMAT BUSINESS OPERATING DAYS
// ========================================

export function formatBusinessDays(settings) {
  const business =
    normalizeBusinessSettings(settings);

  const days = business.operatingDays;

  if (days.length === 7) {
    return "Open Daily";
  }

  if (days.length === 0) {
    return "No operating days specified";
  }

  const indexes = days.map((day) =>
    BUSINESS_DAYS.indexOf(day)
  );

  const consecutive = indexes.every(
    (index, position) =>
      position === 0 ||
      index === indexes[position - 1] + 1
  );

  if (
    consecutive &&
    days.length > 1
  ) {
    return `${days[0]} - ${
      days[days.length - 1]
    }`;
  }

  return days.join(", ");
}

// ========================================
// CHECK CURRENT BUSINESS OPERATING STATUS
// ========================================

export function getBusinessOperatingStatus(
  settings,
  date = new Date()
) {
  const business =
    normalizeBusinessSettings(settings);

  const now = new Date(date);

  const hours = formatBusinessHours(
    business
  );

  if (Number.isNaN(now.getTime())) {
    return {
      isOpen: false,

      status: "Unavailable",

      message: "Invalid date or time.",

      hours,

      day: "",
    };
  }

  const dayNames = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];

  const currentDay =
    dayNames[now.getDay()];

  const currentMinutes =
    now.getHours() * 60 +
    now.getMinutes();

  const openingMinutes =
    businessTimeToMinutes(
      business.openingTime
    );

  const closingMinutes =
    businessTimeToMinutes(
      business.closingTime
    );

  const isOperatingDay =
    business.operatingDays.includes(
      currentDay
    );

  const validHours =
    openingMinutes !== null &&
    closingMinutes !== null &&
    closingMinutes > openingMinutes;

  const isOpen =
    isOperatingDay &&
    validHours &&
    currentMinutes >= openingMinutes &&
    currentMinutes < closingMinutes;

  let message;

  if (!validHours) {
    message =
      "Business operating hours are invalid.";
  } else if (!isOperatingDay) {
    message = `Closed on ${currentDay}`;
  } else if (
    currentMinutes < openingMinutes
  ) {
    message = `Opens at ${formatBusinessTime(
      business.openingTime
    )}`;
  } else if (
    currentMinutes >= closingMinutes
  ) {
    message = "Closed for today";
  } else {
    message = `Open until ${formatBusinessTime(
      business.closingTime
    )}`;
  }

  return {
    isOpen,

    status: isOpen
      ? "Open Now"
      : "Closed",

    message,

    hours,

    day: currentDay,

    isOperatingDay,
  };
}

// ========================================
// GET BUSINESS PROFILE
// ========================================

export async function getBusinessProfile() {
  const settings =
    await getBusinessSettings();

  const operatingStatus =
    getBusinessOperatingStatus(settings);

  return {
    ...settings,

    formattedHours:
      formatBusinessHours(settings),

    formattedDays:
      formatBusinessDays(settings),

    operatingStatus,

    isOpen: operatingStatus.isOpen,

    hasLogo: Boolean(settings.logoUri),

    hasAddress: Boolean(settings.address),

    hasContact: Boolean(
      settings.contactNumber
    ),

    hasEmail: Boolean(settings.email),

    poweredBy: "WashTrack",
  };
}

// ========================================
// END OF PHASE 6 BUSINESS SETTINGS
// ========================================


// ========================================
// PHASE 7: REPORTING AND ANALYTICS
// ========================================

export const REPORT_PERIODS = [
  "Today",
  "This Week",
  "This Month",
  "This Year",
  "All Time",
  "Custom",
];

// ========================================
// REPORT DATE HELPERS
// ========================================

function reportParseDate(value) {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : new Date(value.getTime());
  }

  const text = String(value).trim();

  const match = text.match(
    /^(\d{4})-(\d{2})-(\d{2})$/
  );

  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const date = new Date(
      year,
      month - 1,
      day
    );

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date;
  }

  const date = new Date(text);

  return Number.isNaN(date.getTime())
    ? null
    : date;
}

function reportStartOfDay(value) {
  const date = reportParseDate(value);

  if (!date) {
    return null;
  }

  date.setHours(0, 0, 0, 0);

  return date;
}

function reportEndOfDay(value) {
  const date = reportParseDate(value);

  if (!date) {
    return null;
  }

  date.setHours(23, 59, 59, 999);

  return date;
}

function reportDateKey(value) {
  const date = reportParseDate(value);

  if (!date) {
    return "";
  }

  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function reportMonthKey(value) {
  return reportDateKey(value).slice(0, 7);
}

function reportDateLabel(value) {
  const date = reportParseDate(value);

  if (!date) {
    return "Not available";
  }

  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function reportIsWithinRange(value, range) {
  const date = reportParseDate(value);

  if (!date) {
    return false;
  }

  const timestamp = date.getTime();

  if (
    range.start &&
    timestamp < range.start.getTime()
  ) {
    return false;
  }

  if (
    range.end &&
    timestamp > range.end.getTime()
  ) {
    return false;
  }

  return true;
}

// ========================================
// RESOLVE REPORT DATE RANGE
// ========================================

export function getReportDateRange(
  period = "This Month",
  customStart = "",
  customEnd = ""
) {
  if (!REPORT_PERIODS.includes(period)) {
    throw new Error("Invalid report period.");
  }

  const now = new Date();

  let start = null;

  let end = reportEndOfDay(now);

  switch (period) {
    case "Today":
      start = reportStartOfDay(now);
      break;

    case "This Week": {
      start = reportStartOfDay(now);

      const day = start.getDay();

      const offset = day === 0 ? 6 : day - 1;

      start.setDate(
        start.getDate() - offset
      );

      break;
    }

    case "This Month":
      start = new Date(
        now.getFullYear(),
        now.getMonth(),
        1
      );

      break;

    case "This Year":
      start = new Date(
        now.getFullYear(),
        0,
        1
      );

      break;

    case "All Time":
      start = null;
      end = null;
      break;

    case "Custom":
      start = reportStartOfDay(customStart);

      end = reportEndOfDay(customEnd);

      if (!start || !end) {
        throw new Error(
          "Select a valid start and end date."
        );
      }

      if (start.getTime() > end.getTime()) {
        throw new Error(
          "Start date must not be later than end date."
        );
      }

      break;
  }

  return {
    period,

    start,

    end,

    startDate: start
      ? reportDateKey(start)
      : "",

    endDate: end
      ? reportDateKey(end)
      : "",

    label:
      period === "All Time"
        ? "All Time"
        : `${reportDateLabel(
            start
          )} - ${reportDateLabel(end)}`,
  };
}

// ========================================
// GENERAL REPORT HELPERS
// ========================================

function reportNumber(value) {
  const number = Number(value);

  return Number.isFinite(number) &&
    number >= 0
    ? number
    : 0;
}

function reportPercentage(value, total) {
  if (!total || total <= 0) {
    return 0;
  }

  return roundMoney(
    (value / total) * 100
  );
}

function reportSum(items, selector) {
  return roundMoney(
    items.reduce(
      (total, item) =>
        total + reportNumber(selector(item)),
      0
    )
  );
}

function reportOrderStatus(order) {
  const status = cleanText(order?.status);

  if (status === "Completed") {
    return "Completed";
  }

  if (
    status === "Ready" ||
    status === "Ready for Pickup"
  ) {
    return "Ready for Pickup";
  }

  if (status === "Pending") {
    return "Pending";
  }

  if (
    [
      "Ongoing",
      "Washing",
      "Drying",
      "Ironing",
      "Folding",
      "Finishing",
    ].includes(status)
  ) {
    return "Processing";
  }

  return "Other";
}

function reportActivities(order) {
  return Array.isArray(order?.activityLog)
    ? order.activityLog
    : Array.isArray(order?.activities)
    ? order.activities
    : [];
}

function reportFirstDate(...values) {
  for (const value of values) {
    const date = reportParseDate(value);

    if (date) {
      return date;
    }
  }

  return null;
}

function reportPaidDate(order) {
  const payment = getOrderPayment(order);

  if (!payment.isPaid) {
    return null;
  }

  return reportFirstDate(
    payment.paidAt,
    payment.paymentVerifiedAt
  );
}

function reportCompletedDate(order) {
  if (order?.status !== "Completed") {
    return null;
  }

  const release = getOrderReleaseInfo(order);

  const completionActivity =
    reportActivities(order)
      .filter(
        (activity) =>
          activity.action === "STATUS_UPDATED" &&
          / to Completed$/i.test(
            cleanText(activity.details)
          )
      )
      .sort(
        (a, b) =>
          (reportParseDate(a.performedAt)
            ?.getTime() || 0) -
          (reportParseDate(b.performedAt)
            ?.getTime() || 0)
      )[0];

  return reportFirstDate(
    release.releasedAt,
    order.completedAt,
    completionActivity?.performedAt
  );
}

function reportReadyDate(order) {
  const activities = reportActivities(order);

  const dates = activities
    .filter(
      (activity) =>
        activity.action === "STATUS_UPDATED" &&
        / to (Ready for Pickup|Ready)$/i.test(
          cleanText(activity.details)
        )
    )
    .map((activity) =>
      reportParseDate(activity.performedAt)
    )
    .filter(Boolean)
    .sort(
      (a, b) => a.getTime() - b.getTime()
    );

  return dates[0] || null;
}

function reportHasRecordedDelay(order) {
  return (
    order?.isDelayed === true ||
    Boolean(cleanText(order?.delayReason)) ||
    reportActivities(order).some(
      (activity) =>
        activity.action === "DELAY_RECORDED"
    )
  );
}

function reportOrderInRange(order, range) {
  if (range.period === "All Time") {
    return true;
  }

  return reportIsWithinRange(
    order.createdAt,
    range
  );
}

function reportPaymentInRange(order, range) {
  const payment = getOrderPayment(order);

  if (!payment.isPaid) {
    return false;
  }

  if (range.period === "All Time") {
    return true;
  }

  return reportIsWithinRange(
    reportPaidDate(order),
    range
  );
}

// ========================================
// ORDER ANALYTICS
// ========================================

function buildReportOrderAnalytics(orders) {
  const result = {
    totalOrders: orders.length,

    pendingOrders: 0,

    processingOrders: 0,

    readyOrders: 0,

    completedOrders: 0,

    otherOrders: 0,

    totalWeight: 0,

    totalOrderValue: 0,

    averageOrderValue: 0,

    averageWeight: 0,

    completionRate: 0,
  };

  for (const order of orders) {
    const status = reportOrderStatus(order);

    if (status === "Pending") {
      result.pendingOrders += 1;
    } else if (status === "Processing") {
      result.processingOrders += 1;
    } else if (status === "Ready for Pickup") {
      result.readyOrders += 1;
    } else if (status === "Completed") {
      result.completedOrders += 1;
    } else {
      result.otherOrders += 1;
    }

    result.totalWeight += reportNumber(
      order.weight
    );

    result.totalOrderValue += getOrderTotal(
      order
    );
  }

  result.totalWeight = roundMoney(
    result.totalWeight
  );

  result.totalOrderValue = roundMoney(
    result.totalOrderValue
  );

  result.averageOrderValue =
    result.totalOrders > 0
      ? roundMoney(
          result.totalOrderValue /
            result.totalOrders
        )
      : 0;

  result.averageWeight =
    result.totalOrders > 0
      ? roundMoney(
          result.totalWeight /
            result.totalOrders
        )
      : 0;

  result.completionRate = reportPercentage(
    result.completedOrders,
    result.totalOrders
  );

  result.statusBreakdown = [
    {
      label: "Pending",
      count: result.pendingOrders,
      color: "#F59E0B",
    },
    {
      label: "Processing",
      count: result.processingOrders,
      color: "#2563EB",
    },
    {
      label: "Ready for Pickup",
      count: result.readyOrders,
      color: "#8B5CF6",
    },
    {
      label: "Completed",
      count: result.completedOrders,
      color: "#16A34A",
    },
    {
      label: "Other",
      count: result.otherOrders,
      color: "#64748B",
    },
  ].map((item) => ({
    ...item,

    percentage: reportPercentage(
      item.count,
      result.totalOrders
    ),
  }));

  return result;
}

// ========================================
// REVENUE AND PAYMENT ANALYTICS
// ========================================

function buildReportPaymentAnalytics(
  selectedOrders,
  paidOrders
) {
  const result = {
    totalOrderValue: 0,

    totalRevenue: 0,

    totalCollected: 0,

    cashRevenue: 0,

    gcashRevenue: 0,

    paidTransactions: paidOrders.length,

    cashTransactions: 0,

    gcashTransactions: 0,

    paidOrders: 0,

    unpaidOrders: 0,

    pendingOrders: 0,

    rejectedOrders: 0,

    totalOutstanding: 0,

    unpaidAmount: 0,

    pendingAmount: 0,

    rejectedAmount: 0,

    paidOrderBalance: 0,

    averagePayment: 0,

    paymentCompletionRate: 0,
  };

  // Current payment status of orders
  // created within the selected period.

  for (const order of selectedOrders) {
    const payment = getOrderPayment(order);

    result.totalOrderValue +=
      payment.totalAmount;

    result.totalOutstanding +=
      payment.balance;

    if (payment.isPaid) {
      result.paidOrders += 1;

      result.paidOrderBalance +=
        payment.balance;
    } else if (payment.isPending) {
      result.pendingOrders += 1;

      result.pendingAmount +=
        payment.balance;
    } else if (payment.isRejected) {
      result.rejectedOrders += 1;

      result.rejectedAmount +=
        payment.balance;
    } else {
      result.unpaidOrders += 1;

      result.unpaidAmount +=
        payment.balance;
    }
  }

  // Revenue is based on the actual
  // payment confirmation date.

  for (const order of paidOrders) {
    const payment = getOrderPayment(order);

    const amount = payment.collectedAmount;

    result.totalCollected += amount;

    if (payment.paymentMethod === "Cash") {
      result.cashRevenue += amount;

      result.cashTransactions += 1;
    }

    if (payment.paymentMethod === "GCash") {
      result.gcashRevenue += amount;

      result.gcashTransactions += 1;
    }
  }

  result.totalRevenue = result.totalCollected;

  const moneyFields = [
    "totalOrderValue",
    "totalRevenue",
    "totalCollected",
    "cashRevenue",
    "gcashRevenue",
    "totalOutstanding",
    "unpaidAmount",
    "pendingAmount",
    "rejectedAmount",
    "paidOrderBalance",
  ];

  for (const field of moneyFields) {
    result[field] = roundMoney(
      result[field]
    );
  }

  result.averagePayment =
    result.paidTransactions > 0
      ? roundMoney(
          result.totalRevenue /
            result.paidTransactions
        )
      : 0;

  result.paymentCompletionRate =
    reportPercentage(
      result.paidOrders,
      selectedOrders.length
    );

  result.methodBreakdown = [
    {
      label: "Cash",

      count: result.cashTransactions,

      amount: result.cashRevenue,

      color: "#16A34A",

      percentage: reportPercentage(
        result.cashRevenue,
        result.totalRevenue
      ),
    },
    {
      label: "GCash",

      count: result.gcashTransactions,

      amount: result.gcashRevenue,

      color: "#2563EB",

      percentage: reportPercentage(
        result.gcashRevenue,
        result.totalRevenue
      ),
    },
  ];

  result.statusBreakdown = [
    {
      label: "Paid",
      count: result.paidOrders,
      color: "#16A34A",
    },
    {
      label: "Unpaid",
      count: result.unpaidOrders,
      color: "#DC2626",
    },
    {
      label: "Pending Verification",
      count: result.pendingOrders,
      color: "#F59E0B",
    },
    {
      label: "Rejected",
      count: result.rejectedOrders,
      color: "#64748B",
    },
  ];

  return result;
}

// ========================================
// SERVICE PERFORMANCE ANALYTICS
// ========================================

function buildReportServiceAnalytics(
  orders,
  paidOrders,
  services
) {
  const records = new Map();

  function getRecord(order) {
    const serviceId = cleanText(
      order.serviceId
    );

    const key = serviceId || "unknown";

    if (!records.has(key)) {
      const service = services.find(
        (item) =>
          sameId(item.id, serviceId)
      );

      records.set(key, {
        serviceId,

        name:
          service?.name ||
          order.serviceName ||
          "Unknown Service",

        orders: 0,

        completedOrders: 0,

        weight: 0,

        orderValue: 0,

        revenue: 0,

        paidTransactions: 0,

        outstanding: 0,
      });
    }

    return records.get(key);
  }

  for (const order of orders) {
    const record = getRecord(order);

    const payment = getOrderPayment(order);

    record.orders += 1;

    record.weight += reportNumber(
      order.weight
    );

    record.orderValue += payment.totalAmount;

    record.outstanding += payment.balance;

    if (order.status === "Completed") {
      record.completedOrders += 1;
    }
  }

  for (const order of paidOrders) {
    const record = getRecord(order);

    const payment = getOrderPayment(order);

    record.revenue += payment.collectedAmount;

    record.paidTransactions += 1;
  }

  const result = Array.from(
    records.values()
  ).map((record) => ({
    ...record,

    weight: roundMoney(record.weight),

    orderValue: roundMoney(
      record.orderValue
    ),

    revenue: roundMoney(record.revenue),

    outstanding: roundMoney(
      record.outstanding
    ),

    percentage: reportPercentage(
      record.orders,
      orders.length
    ),

    averageOrderValue:
      record.orders > 0
        ? roundMoney(
            record.orderValue /
              record.orders
          )
        : 0,
  }));

  return result.sort(
    (a, b) =>
      b.orders - a.orders ||
      b.revenue - a.revenue
  );
}

// ========================================
// QUEUE PERFORMANCE ANALYTICS
// ========================================

function buildReportQueueAnalytics(
  orders,
  paidOrders
) {
  const records = [
    {
      label: "Normal",
      color: "#2563EB",
      orders: 0,
      completedOrders: 0,
      weight: 0,
      orderValue: 0,
      revenue: 0,
      surcharge: 0,
      delayedOrders: 0,
    },
    {
      label: "Priority",
      color: "#F59E0B",
      orders: 0,
      completedOrders: 0,
      weight: 0,
      orderValue: 0,
      revenue: 0,
      surcharge: 0,
      delayedOrders: 0,
    },
    {
      label: "Express",
      color: "#DC2626",
      orders: 0,
      completedOrders: 0,
      weight: 0,
      orderValue: 0,
      revenue: 0,
      surcharge: 0,
      delayedOrders: 0,
    },
  ];

  for (const order of orders) {
    const queue = normalizeQueue(
      order.priority ?? order.queue
    );

    const record = records.find(
      (item) => item.label === queue
    );

    const pricing = getOrderPricing(order);

    record.orders += 1;

    record.weight += reportNumber(
      order.weight
    );

    record.orderValue += getOrderTotal(
      order
    );

    record.surcharge += reportNumber(
      pricing.surchargeAmount
    );

    if (order.status === "Completed") {
      record.completedOrders += 1;
    }

    if (
      reportHasRecordedDelay(order) ||
      isOrderOverdue(order)
    ) {
      record.delayedOrders += 1;
    }
  }

  for (const order of paidOrders) {
    const queue = normalizeQueue(
      order.priority ?? order.queue
    );

    const record = records.find(
      (item) => item.label === queue
    );

    record.revenue +=
      getOrderPayment(order).collectedAmount;
  }

  return records.map((record) => ({
    ...record,

    weight: roundMoney(record.weight),

    orderValue: roundMoney(
      record.orderValue
    ),

    revenue: roundMoney(record.revenue),

    surcharge: roundMoney(
      record.surcharge
    ),

    percentage: reportPercentage(
      record.orders,
      orders.length
    ),

    completionRate: reportPercentage(
      record.completedOrders,
      record.orders
    ),
  }));
}

// ========================================
// CUSTOMER ANALYTICS
// ========================================

function buildReportCustomerAnalytics(
  allOrders,
  selectedOrders,
  paidOrders,
  customers,
  range
) {
  const firstOrderDates = new Map();

  for (const order of allOrders) {
    const customerId = cleanText(
      order.customerId
    ).toLowerCase();

    const date = reportParseDate(
      order.createdAt
    );

    if (!customerId || !date) {
      continue;
    }

    const existing = firstOrderDates.get(
      customerId
    );

    if (
      !existing ||
      date.getTime() < existing.getTime()
    ) {
      firstOrderDates.set(
        customerId,
        date
      );
    }
  }

  const records = new Map();

  function getRecord(order) {
    const customerId = cleanText(
      order.customerId
    );

    if (!customerId) {
      return null;
    }

    const key = customerId.toLowerCase();

    if (!records.has(key)) {
      const customer = customers.find(
        (item) =>
          sameId(item.id, customerId)
      );

      records.set(key, {
        customerId,

        name:
          customer?.name ||
          "Unknown Customer",

        orders: 0,

        completedOrders: 0,

        weight: 0,

        orderValue: 0,

        revenue: 0,

        outstanding: 0,

        firstOrderAt:
          firstOrderDates
            .get(key)
            ?.toISOString() || "",
      });
    }

    return records.get(key);
  }

  for (const order of selectedOrders) {
    const record = getRecord(order);

    if (!record) {
      continue;
    }

    const payment = getOrderPayment(order);

    record.orders += 1;

    record.weight += reportNumber(
      order.weight
    );

    record.orderValue += payment.totalAmount;

    record.outstanding += payment.balance;

    if (order.status === "Completed") {
      record.completedOrders += 1;
    }
  }

  for (const order of paidOrders) {
    const record = getRecord(order);

    if (record) {
      record.revenue +=
        getOrderPayment(order).collectedAmount;
    }
  }

  const activeRecords = Array.from(
    records.values()
  ).filter((record) => record.orders > 0);

  let newCustomers = 0;

  let returningCustomers = 0;

  let repeatCustomers = 0;

  let unknownCustomerHistory = 0;

  for (const record of activeRecords) {
    const firstDate = reportParseDate(
      record.firstOrderAt
    );

    if (record.orders > 1) {
      repeatCustomers += 1;
    }

    if (!firstDate) {
      unknownCustomerHistory += 1;
    } else if (
      range.period === "All Time" ||
      reportIsWithinRange(firstDate, range)
    ) {
      newCustomers += 1;
    } else if (
      range.start &&
      firstDate.getTime() <
        range.start.getTime()
    ) {
      returningCustomers += 1;
    } else {
      unknownCustomerHistory += 1;
    }
  }

  const customerRecords = Array.from(
    records.values()
  )
    .map((record) => ({
      ...record,

      weight: roundMoney(record.weight),

      orderValue: roundMoney(
        record.orderValue
      ),

      revenue: roundMoney(record.revenue),

      outstanding: roundMoney(
        record.outstanding
      ),
    }))
    .sort(
      (a, b) =>
        b.revenue - a.revenue ||
        b.orders - a.orders
    );

  return {
    registeredCustomers: customers.length,

    activeCustomers: activeRecords.length,

    newCustomers,

    returningCustomers,

    repeatCustomers,

    unknownCustomerHistory,

    repeatCustomerRate: reportPercentage(
      repeatCustomers,
      activeRecords.length
    ),

    returningCustomerRate:
      reportPercentage(
        returningCustomers,
        activeRecords.length
      ),

    averageOrdersPerCustomer:
      activeRecords.length > 0
        ? roundMoney(
            activeRecords.reduce(
              (total, record) =>
                total + record.orders,
              0
            ) / activeRecords.length
          )
        : 0,

    topCustomers: customerRecords.slice(
      0,
      10
    ),

    customers: customerRecords,
  };
}

// ========================================
// STAFF PERFORMANCE ANALYTICS
// ========================================

function buildReportStaffAnalytics(
  allOrders,
  range
) {
  const records = new Map();

  function getRecord(id, name, role) {
    const actorId = cleanText(id);

    const actorRole = cleanText(role);

    if (
      !actorId ||
      !["admin", "staff"].includes(
        actorRole
      )
    ) {
      return null;
    }

    const key = actorId.toLowerCase();

    if (!records.has(key)) {
      records.set(key, {
        id: actorId,

        name:
          cleanText(name) ||
          actorId,

        role: actorRole,

        ordersCreated: 0,

        ordersProcessed: 0,

        statusUpdates: 0,

        ordersReleased: 0,

        cashPayments: 0,

        gcashVerified: 0,

        totalPayments: 0,

        revenueHandled: 0,

        delaysRecorded: 0,

        processedOrderIds: new Set(),
      });
    }

    return records.get(key);
  }

  function inRange(value) {
    return (
      range.period === "All Time" ||
      reportIsWithinRange(value, range)
    );
  }

  for (const order of allOrders) {
    const orderKey = JSON.stringify([
      order.id,
      order.createdAt,
    ]);

    if (inRange(order.createdAt)) {
      const creator = getRecord(
        order.createdBy,
        order.createdByName,
        order.createdByRole
      );

      if (creator) {
        creator.ordersCreated += 1;
      }
    }

    for (const activity of reportActivities(
      order
    )) {
      if (!inRange(activity.performedAt)) {
        continue;
      }

      if (
        ![
          "STATUS_UPDATED",
          "DELAY_RECORDED",
        ].includes(activity.action)
      ) {
        continue;
      }

      const actor = getRecord(
        activity.performedBy,
        activity.performedByName,
        activity.performedByRole
      );

      if (!actor) {
        continue;
      }

      if (
        activity.action === "STATUS_UPDATED"
      ) {
        actor.statusUpdates += 1;

        if (
          / to (Washing|Drying|Ironing|Folding|Finishing|Ready for Pickup|Ready|Ongoing)$/i.test(
            cleanText(activity.details)
          )
        ) {
          actor.processedOrderIds.add(
            orderKey
          );
        }
      }

      if (
        activity.action === "DELAY_RECORDED"
      ) {
        actor.delaysRecorded += 1;
      }
    }

    const release = getOrderReleaseInfo(
      order
    );

    if (
      release.isReleased &&
      inRange(release.releasedAt)
    ) {
      const actor = getRecord(
        release.releasedBy,
        release.releasedByName,
        release.releasedByRole
      );

      if (actor) {
        actor.ordersReleased += 1;
      }
    }

    const payment = getOrderPayment(order);

    if (
      payment.isPaid &&
      inRange(reportPaidDate(order))
    ) {
      const actor = getRecord(
        payment.paymentVerifiedBy,
        payment.paymentVerifiedByName,
        payment.paymentVerifiedByRole
      );

      if (actor) {
        if (payment.paymentMethod === "Cash") {
          actor.cashPayments += 1;
        } else if (
          payment.paymentMethod === "GCash"
        ) {
          actor.gcashVerified += 1;
        }

        actor.totalPayments += 1;

        actor.revenueHandled +=
          payment.collectedAmount;
      }
    }
  }

  return Array.from(records.values())
    .map((record) => {
      const {
        processedOrderIds,
        ...result
      } = record;

      return {
        ...result,

        ordersProcessed:
          processedOrderIds.size,

        revenueHandled: roundMoney(
          result.revenueHandled
        ),
      };
    })
    .sort(
      (a, b) =>
        b.ordersProcessed -
          a.ordersProcessed ||
        b.ordersCreated -
          a.ordersCreated
    );
}

// ========================================
// OPERATIONAL PERFORMANCE
// ========================================

function buildReportOperationalAnalytics(
  orders
) {
  const result = {
    totalOrders: orders.length,

    completedOrders: 0,

    releasedOrders: 0,

    legacyCompleted: 0,

    readyForPickup: 0,

    eligibleForRelease: 0,

    awaitingPayment: 0,

    currentlyDelayed: 0,

    historicallyDelayed: 0,

    overdueOrders: 0,

    onTimeReadyOrders: 0,

    lateReadyOrders: 0,

    readyTimeUnavailable: 0,

    onTimePickups: 0,

    latePickups: 0,

    pickupTimeUnavailable: 0,

    qrVerified: 0,

    manuallyVerified: 0,

    collectedByCustomer: 0,

    collectedByRepresentative: 0,

    averageProcessingHours: 0,

    averageCompletionHours: 0,

    processingTimeSamples: 0,

    completionTimeSamples: 0,

    onTimeReadinessRate: 0,

    onTimePickupRate: 0,

    delayRate: 0,
  };

  let totalProcessingHours = 0;

  let totalCompletionHours = 0;

  for (const order of orders) {
    const release = getOrderReleaseInfo(
      order
    );

    const eligibility = canReleaseOrder(
      order
    );

    const delay = getOrderDelayInfo(order);

    const createdAt = reportParseDate(
      order.createdAt
    );

    const readyAt = reportReadyDate(order);

    const completedAt =
      reportCompletedDate(order);

    // Compare performance against the
    // original promised pickup schedule.

    const promisedPickup = parsePickupDate(
      order.expectedPickup
    );

    if (order.status === "Completed") {
      result.completedOrders += 1;
    }

    if (release.isLegacyCompleted) {
      result.legacyCompleted += 1;
    }

    if (eligibility.isReady) {
      result.readyForPickup += 1;

      if (!eligibility.isPaid) {
        result.awaitingPayment += 1;
      }
    }

    if (eligibility.canRelease) {
      result.eligibleForRelease += 1;
    }

    if (
      order.status !== "Completed" &&
      delay.isDelayed
    ) {
      result.currentlyDelayed += 1;
    }

    if (reportHasRecordedDelay(order)) {
      result.historicallyDelayed += 1;
    }

    if (delay.isOverdue) {
      result.overdueOrders += 1;
    }

    if (createdAt && readyAt) {
      const hours =
        (readyAt.getTime() -
          createdAt.getTime()) /
        3600000;

      if (hours >= 0) {
        totalProcessingHours += hours;

        result.processingTimeSamples += 1;
      }
    }

    if (createdAt && completedAt) {
      const hours =
        (completedAt.getTime() -
          createdAt.getTime()) /
        3600000;

      if (hours >= 0) {
        totalCompletionHours += hours;

        result.completionTimeSamples += 1;
      }
    }

    if (
      eligibility.isReady ||
      release.isCompleted ||
      release.isReleased
    ) {
      if (!readyAt || !promisedPickup) {
        result.readyTimeUnavailable += 1;
      } else if (
        readyAt.getTime() <=
        promisedPickup.getTime()
      ) {
        result.onTimeReadyOrders += 1;
      } else {
        result.lateReadyOrders += 1;
      }
    }

    if (!release.isReleased) {
      if (release.isCompleted) {
        result.pickupTimeUnavailable += 1;
      }

      continue;
    }

    result.releasedOrders += 1;

    if (
      release.verificationMethod === "QR Code"
    ) {
      result.qrVerified += 1;
    }

    if (
      release.verificationMethod === "Manual"
    ) {
      result.manuallyVerified += 1;
    }

    if (release.collectorType === "Customer") {
      result.collectedByCustomer += 1;
    }

    if (
      release.collectorType ===
      "Authorized Representative"
    ) {
      result.collectedByRepresentative += 1;
    }

    const releasedAt = reportParseDate(
      release.releasedAt
    );

    if (!releasedAt || !promisedPickup) {
      result.pickupTimeUnavailable += 1;
    } else if (
      releasedAt.getTime() <=
      promisedPickup.getTime()
    ) {
      result.onTimePickups += 1;
    } else {
      result.latePickups += 1;
    }
  }

  result.averageProcessingHours =
    result.processingTimeSamples > 0
      ? roundMoney(
          totalProcessingHours /
            result.processingTimeSamples
        )
      : 0;

  result.averageCompletionHours =
    result.completionTimeSamples > 0
      ? roundMoney(
          totalCompletionHours /
            result.completionTimeSamples
        )
      : 0;

  result.onTimeReadinessRate =
    reportPercentage(
      result.onTimeReadyOrders,
      result.onTimeReadyOrders +
        result.lateReadyOrders
    );

  result.onTimePickupRate =
    reportPercentage(
      result.onTimePickups,
      result.onTimePickups +
        result.latePickups
    );

  result.delayRate = reportPercentage(
    result.historicallyDelayed,
    result.totalOrders
  );

  return result;
}

// ========================================
// RELEASE TRANSACTION ANALYTICS
// ========================================

function buildReportReleaseAnalytics(
  orders,
  range
) {
  const result = {
    totalReleased: 0,

    qrVerified: 0,

    manuallyVerified: 0,

    collectedByCustomer: 0,

    collectedByRepresentative: 0,
  };

  for (const order of orders) {
    const release = getOrderReleaseInfo(
      order
    );

    if (!release.isReleased) {
      continue;
    }

    if (
      range.period !== "All Time" &&
      !reportIsWithinRange(
        release.releasedAt,
        range
      )
    ) {
      continue;
    }

    result.totalReleased += 1;

    if (
      release.verificationMethod === "QR Code"
    ) {
      result.qrVerified += 1;
    }

    if (
      release.verificationMethod === "Manual"
    ) {
      result.manuallyVerified += 1;
    }

    if (release.collectorType === "Customer") {
      result.collectedByCustomer += 1;
    }

    if (
      release.collectorType ===
      "Authorized Representative"
    ) {
      result.collectedByRepresentative += 1;
    }
  }

  return result;
}

// ========================================
// REVENUE TREND BUCKET HELPERS
// ========================================

function reportTrendKey(value, groupBy) {
  const date = reportParseDate(value);

  if (!date) {
    return "";
  }

  if (groupBy === "year") {
    return String(date.getFullYear());
  }

  if (groupBy === "month") {
    return reportMonthKey(date);
  }

  if (groupBy === "week") {
    const start = reportStartOfDay(date);

    const day = start.getDay();

    start.setDate(
      start.getDate() -
        (day === 0 ? 6 : day - 1)
    );

    return reportDateKey(start);
  }

  return reportDateKey(date);
}

function reportTrendLabel(key, groupBy) {
  if (groupBy === "year") {
    return key;
  }

  const date = reportParseDate(
    groupBy === "month"
      ? `${key}-01`
      : key
  );

  if (!date) {
    return key;
  }

  if (groupBy === "month") {
    return date.toLocaleDateString(
      "en-PH",
      {
        month: "short",
        year: "numeric",
      }
    );
  }

  const label = date.toLocaleDateString(
    "en-PH",
    {
      month: "short",
      day: "numeric",
    }
  );

  return groupBy === "week"
    ? `Week of ${label}`
    : label;
}

// ========================================
// BUILD REVENUE AND ORDER TRENDS
// ========================================

function buildReportTrends(
  allOrders,
  range,
  requestedGroupBy = "auto"
) {
  let groupBy = requestedGroupBy;

  if (groupBy === "auto") {
    if (
      range.period === "This Year" ||
      range.period === "All Time"
    ) {
      groupBy = "month";
    } else if (range.period === "Custom") {
      const days =
        (range.end.getTime() -
          range.start.getTime()) /
        86400000;

      groupBy =
        days > 730
          ? "year"
          : days > 90
          ? "month"
          : days > 31
          ? "week"
          : "day";
    } else {
      groupBy = "day";
    }
  }

  if (
    !["day", "week", "month", "year"].includes(
      groupBy
    )
  ) {
    throw new Error(
      "Invalid report trend grouping."
    );
  }

  const buckets = new Map();

  function getBucket(value) {
    const key = reportTrendKey(
      value,
      groupBy
    );

    if (!key) {
      return null;
    }

    if (!buckets.has(key)) {
      buckets.set(key, {
        key,

        label: reportTrendLabel(
          key,
          groupBy
        ),

        orders: 0,

        completedOrders: 0,

        releasedOrders: 0,

        paidTransactions: 0,

        revenue: 0,

        cashRevenue: 0,

        gcashRevenue: 0,

        weight: 0,

        orderValue: 0,
      });
    }

    return buckets.get(key);
  }

  // Include zero-activity periods for
  // continuous chart presentation.

  if (range.start && range.end) {
    const cursor = reportStartOfDay(
      range.start
    );

    if (groupBy === "month") {
      cursor.setDate(1);
    }

    if (groupBy === "year") {
      cursor.setMonth(0, 1);
    }

    if (groupBy === "week") {
      const day = cursor.getDay();

      cursor.setDate(
        cursor.getDate() -
          (day === 0 ? 6 : day - 1)
      );
    }

    let iterations = 0;

    while (
      cursor.getTime() <=
      range.end.getTime()
    ) {
      if (iterations >= 2000) {
        throw new Error(
          "Select a shorter date range or a larger chart grouping."
        );
      }

      getBucket(cursor);

      if (groupBy === "year") {
        cursor.setFullYear(
          cursor.getFullYear() + 1
        );
      } else if (groupBy === "month") {
        cursor.setMonth(
          cursor.getMonth() + 1
        );
      } else if (groupBy === "week") {
        cursor.setDate(
          cursor.getDate() + 7
        );
      } else {
        cursor.setDate(
          cursor.getDate() + 1
        );
      }

      iterations += 1;
    }
  }

  for (const order of allOrders) {
    // Orders are counted by creation date.

    if (
      reportIsWithinRange(
        order.createdAt,
        range
      )
    ) {
      const bucket = getBucket(
        order.createdAt
      );

      if (bucket) {
        bucket.orders += 1;

        bucket.weight += reportNumber(
          order.weight
        );

        bucket.orderValue += getOrderTotal(
          order
        );
      }
    }

    // Revenue is counted by payment date.

    const payment = getOrderPayment(order);

    const paidAt = reportPaidDate(order);

    if (
      payment.isPaid &&
      reportIsWithinRange(paidAt, range)
    ) {
      const bucket = getBucket(paidAt);

      if (bucket) {
        bucket.paidTransactions += 1;

        bucket.revenue +=
          payment.collectedAmount;

        if (
          payment.paymentMethod === "Cash"
        ) {
          bucket.cashRevenue +=
            payment.collectedAmount;
        }

        if (
          payment.paymentMethod === "GCash"
        ) {
          bucket.gcashRevenue +=
            payment.collectedAmount;
        }
      }
    }

    // Completed orders use completion date.

    const completedAt =
      reportCompletedDate(order);

    if (
      reportIsWithinRange(
        completedAt,
        range
      )
    ) {
      const bucket = getBucket(
        completedAt
      );

      if (bucket) {
        bucket.completedOrders += 1;
      }
    }

    // Released orders use actual handover date.

    const release = getOrderReleaseInfo(
      order
    );

    if (
      release.isReleased &&
      reportIsWithinRange(
        release.releasedAt,
        range
      )
    ) {
      const bucket = getBucket(
        release.releasedAt
      );

      if (bucket) {
        bucket.releasedOrders += 1;
      }
    }
  }

  const data = Array.from(
    buckets.values()
  )
    .sort((a, b) =>
      a.key.localeCompare(b.key)
    )
    .map((bucket) => ({
      ...bucket,

      revenue: roundMoney(bucket.revenue),

      cashRevenue: roundMoney(
        bucket.cashRevenue
      ),

      gcashRevenue: roundMoney(
        bucket.gcashRevenue
      ),

      weight: roundMoney(bucket.weight),

      orderValue: roundMoney(
        bucket.orderValue
      ),
    }));

  return {
    groupBy,

    data,

    totalRevenue: reportSum(
      data,
      (item) => item.revenue
    ),

    totalOrders: reportSum(
      data,
      (item) => item.orders
    ),

    highestRevenuePeriod:
      data.length > 0
        ? [...data].sort(
            (a, b) =>
              b.revenue - a.revenue
          )[0]
        : null,
  };
}

// ========================================
// REVENUE OVERVIEW
// ========================================

function buildReportRevenueOverview(
  orders
) {
  const todayRange = getReportDateRange(
    "Today"
  );

  const weekRange = getReportDateRange(
    "This Week"
  );

  const monthRange = getReportDateRange(
    "This Month"
  );

  const yearRange = getReportDateRange(
    "This Year"
  );

  const result = {
    todayRevenue: 0,

    weeklyRevenue: 0,

    monthlyRevenue: 0,

    yearlyRevenue: 0,

    allTimeRevenue: 0,

    undatedRevenue: 0,

    undatedPaidOrders: 0,
  };

  for (const order of orders) {
    const payment = getOrderPayment(order);

    if (!payment.isPaid) {
      continue;
    }

    const amount = payment.collectedAmount;

    result.allTimeRevenue += amount;

    const date = reportPaidDate(order);

    if (!date) {
      result.undatedRevenue += amount;

      result.undatedPaidOrders += 1;

      continue;
    }

    if (
      reportIsWithinRange(date, todayRange)
    ) {
      result.todayRevenue += amount;
    }

    if (
      reportIsWithinRange(date, weekRange)
    ) {
      result.weeklyRevenue += amount;
    }

    if (
      reportIsWithinRange(date, monthRange)
    ) {
      result.monthlyRevenue += amount;
    }

    if (
      reportIsWithinRange(date, yearRange)
    ) {
      result.yearlyRevenue += amount;
    }
  }

  const fields = [
    "todayRevenue",
    "weeklyRevenue",
    "monthlyRevenue",
    "yearlyRevenue",
    "allTimeRevenue",
    "undatedRevenue",
  ];

  for (const field of fields) {
    result[field] = roundMoney(
      result[field]
    );
  }

  return result;
}

// ========================================
// OUTSTANDING PAYMENT RECORDS
// ========================================

function buildReportOutstandingRecords(
  orders,
  customers,
  services
) {
  return orders
    .map((order) => {
      const payment = getOrderPayment(order);

      const customer = customers.find(
        (item) =>
          sameId(item.id, order.customerId)
      );

      const service = services.find(
        (item) =>
          sameId(item.id, order.serviceId)
      );

      return {
        orderId: String(order.id),

        customerId: order.customerId,

        customerName:
          customer?.name ||
          "Unknown Customer",

        serviceName:
          service?.name ||
          order.serviceName ||
          "Unknown Service",

        createdAt: order.createdAt || "",

        expectedPickup:
          getEffectivePickup(order),

        status: order.status,

        paymentMethod:
          payment.paymentMethod,

        paymentStatus:
          payment.paymentStatus,

        totalAmount:
          payment.totalAmount,

        collectedAmount:
          payment.collectedAmount,

        balance: payment.balance,

        isOverdue: isOrderOverdue(order),
      };
    })
    .filter((record) => record.balance > 0)
    .sort(
      (a, b) =>
        b.balance - a.balance
    );
}

// ========================================
// PAYMENT TRANSACTION RECORDS
// ========================================

function buildReportPaymentRecords(
  orders,
  customers,
  services
) {
  return orders
    .map((order) => {
      const payment = getOrderPayment(order);

      const customer = customers.find(
        (item) =>
          sameId(item.id, order.customerId)
      );

      const service = services.find(
        (item) =>
          sameId(item.id, order.serviceId)
      );

      return {
        orderId: String(order.id),

        customerId: order.customerId,

        customerName:
          customer?.name ||
          "Unknown Customer",

        serviceName:
          service?.name ||
          order.serviceName ||
          "Unknown Service",

        paymentMethod:
          payment.paymentMethod,

        paymentStatus:
          payment.paymentStatus,

        paymentAmount:
          payment.collectedAmount,

        paymentReference:
          payment.paymentReference,

        cashReceived:
          payment.cashReceived,

        cashChange:
          payment.cashChange,

        paidAt:
          reportPaidDate(order)
            ?.toISOString() || "",

        verifiedBy:
          payment.paymentVerifiedBy,

        verifiedByName:
          payment.paymentVerifiedByName ||
          "Not recorded",
      };
    })
    .sort(
      (a, b) =>
        (reportParseDate(b.paidAt)
          ?.getTime() || 0) -
        (reportParseDate(a.paidAt)
          ?.getTime() || 0)
    );
}

// ========================================
// REPORT DATA QUALITY
// ========================================

function buildReportDataQuality(orders) {
  const result = {
    ordersWithoutCreationDate: 0,

    paidOrdersWithoutPaymentDate: 0,

    completedOrdersWithoutCompletionDate: 0,

    releasedOrdersWithoutValidDate: 0,

    ordersWithoutPickupSchedule: 0,

    ordersWithoutCustomerId: 0,

    ordersWithoutServiceId: 0,
  };

  for (const order of orders) {
    if (!reportParseDate(order.createdAt)) {
      result.ordersWithoutCreationDate += 1;
    }

    const payment = getOrderPayment(order);

    const release = getOrderReleaseInfo(
      order
    );

    if (
      payment.isPaid &&
      !reportPaidDate(order)
    ) {
      result.paidOrdersWithoutPaymentDate += 1;
    }

    if (
      order.status === "Completed" &&
      !reportCompletedDate(order)
    ) {
      result.completedOrdersWithoutCompletionDate += 1;
    }

    if (
      release.isReleased &&
      !reportParseDate(release.releasedAt)
    ) {
      result.releasedOrdersWithoutValidDate += 1;
    }

    if (
      !parsePickupDate(order.expectedPickup)
    ) {
      result.ordersWithoutPickupSchedule += 1;
    }

    if (!cleanText(order.customerId)) {
      result.ordersWithoutCustomerId += 1;
    }

    if (!cleanText(order.serviceId)) {
      result.ordersWithoutServiceId += 1;
    }
  }

  result.hasIncompleteRecords =
    Object.values(result).some(
      (value) => value > 0
    );

  return result;
}

// ========================================
// MAIN ADMINISTRATOR REPORT FUNCTION
// ========================================

export async function getBusinessAnalytics(
  options = {}
) {
  // Reports are restricted to administrators.

  await getAdminActor();

  const {
    period = "This Month",

    startDate = "",

    endDate = "",

    groupBy = "auto",
  } = options;

  const range = getReportDateRange(
    period,
    startDate,
    endDate
  );

  const [
    allOrders,
    customers,
    services,
    business,
  ] = await Promise.all([
    getOrders(),
    getCustomers(),
    getServices(),
    getBusinessSettings(),
  ]);

  // Orders created during selected period.

  const selectedOrders = allOrders.filter(
    (order) =>
      reportOrderInRange(order, range)
  );

  // Payments confirmed during selected period.

  const paidOrders = allOrders.filter(
    (order) =>
      reportPaymentInRange(order, range)
  );

  const orderAnalytics =
    buildReportOrderAnalytics(
      selectedOrders
    );

  const paymentAnalytics =
    buildReportPaymentAnalytics(
      selectedOrders,
      paidOrders
    );

  const serviceAnalytics =
    buildReportServiceAnalytics(
      selectedOrders,
      paidOrders,
      services
    );

  const queueAnalytics =
    buildReportQueueAnalytics(
      selectedOrders,
      paidOrders
    );

  const customerAnalytics =
    buildReportCustomerAnalytics(
      allOrders,
      selectedOrders,
      paidOrders,
      customers,
      range
    );

  const staffAnalytics =
    buildReportStaffAnalytics(
      allOrders,
      range
    );

  const operationalAnalytics =
    buildReportOperationalAnalytics(
      selectedOrders
    );

  const releaseAnalytics =
    buildReportReleaseAnalytics(
      allOrders,
      range
    );

  const trends = buildReportTrends(
    allOrders,
    range,
    groupBy
  );

  const revenueOverview =
    buildReportRevenueOverview(
      allOrders
    );

  const outstandingRecords =
    buildReportOutstandingRecords(
      selectedOrders,
      customers,
      services
    );

  const paymentRecords =
    buildReportPaymentRecords(
      paidOrders,
      customers,
      services
    );

  const dataQuality =
    buildReportDataQuality(allOrders);

  const allTimeOutstanding =
    reportSum(
      allOrders,
      (order) =>
        getOrderPayment(order).balance
    );

  return {
    generatedAt: new Date().toISOString(),

    business: {
      shopName: business.shopName,

      logoUri: business.logoUri,

      address: business.address,

      contactNumber:
        business.contactNumber,

      email: business.email,

      poweredBy: "WashTrack",
    },

    period: range.period,

    dateRange: {
      startDate: range.startDate,

      endDate: range.endDate,

      label: range.label,
    },

    summary: {
      totalOrders:
        orderAnalytics.totalOrders,

      totalRevenue:
        paymentAnalytics.totalRevenue,

      totalCollected:
        paymentAnalytics.totalCollected,

      totalOutstanding:
        paymentAnalytics.totalOutstanding,

      allTimeOutstanding,

      totalWeight:
        orderAnalytics.totalWeight,

      completedOrders:
        orderAnalytics.completedOrders,

      releasedOrders:
        releaseAnalytics.totalReleased,

      activeCustomers:
        customerAnalytics.activeCustomers,

      averageOrderValue:
        orderAnalytics.averageOrderValue,

      completionRate:
        orderAnalytics.completionRate,

      onTimeReadinessRate:
        operationalAnalytics.onTimeReadinessRate,

      onTimePickupRate:
        operationalAnalytics.onTimePickupRate,
    },

    revenueOverview,

    orders: orderAnalytics,

    payments: paymentAnalytics,

    services: serviceAnalytics,

    queues: queueAnalytics,

    customers: customerAnalytics,

    staff: staffAnalytics,

    operations: operationalAnalytics,

    releases: releaseAnalytics,

    trends,

    outstandingRecords,

    paymentRecords,

    dataQuality,

    mostPopularService:
      serviceAnalytics.find(
        (service) => service.orders > 0
      ) || null,

    highestRevenueService:
      [...serviceAnalytics]
        .filter(
          (service) => service.revenue > 0
        )
        .sort(
          (a, b) =>
            b.revenue - a.revenue
        )[0] || null,

    totalRegisteredServices:
      services.length,

    totalRegisteredCustomers:
      customers.length,
  };
}

// ========================================
// GET REPORT SUMMARY
// ========================================

export async function getReportSummary(
  options = {}
) {
  const report = await getBusinessAnalytics(
    options
  );

  return {
    generatedAt: report.generatedAt,

    business: report.business,

    period: report.period,

    dateRange: report.dateRange,

    ...report.summary,

    revenueOverview:
      report.revenueOverview,
  };
}

// ========================================
// GET REVENUE REPORT
// ========================================

export async function getRevenueReport(
  options = {}
) {
  const report = await getBusinessAnalytics(
    options
  );

  return {
    period: report.period,

    dateRange: report.dateRange,

    revenueOverview:
      report.revenueOverview,

    payments: report.payments,

    trends: report.trends,

    paymentRecords:
      report.paymentRecords,
  };
}

// ========================================
// GET ORDER ANALYTICS REPORT
// ========================================

export async function getOrderAnalyticsReport(
  options = {}
) {
  const report = await getBusinessAnalytics(
    options
  );

  return {
    period: report.period,

    dateRange: report.dateRange,

    orders: report.orders,

    queues: report.queues,

    trends: report.trends,
  };
}

// ========================================
// GET SERVICE PERFORMANCE REPORT
// ========================================

export async function getServicePerformanceReport(
  options = {}
) {
  const report = await getBusinessAnalytics(
    options
  );

  return {
    period: report.period,

    dateRange: report.dateRange,

    services: report.services,

    mostPopularService:
      report.mostPopularService,

    highestRevenueService:
      report.highestRevenueService,
  };
}

// ========================================
// GET CUSTOMER ANALYTICS REPORT
// ========================================

export async function getCustomerAnalyticsReport(
  options = {}
) {
  const report = await getBusinessAnalytics(
    options
  );

  return {
    period: report.period,

    dateRange: report.dateRange,

    ...report.customers,
  };
}

// ========================================
// GET STAFF PERFORMANCE REPORT
// ========================================

export async function getStaffPerformanceReport(
  options = {}
) {
  const report = await getBusinessAnalytics(
    options
  );

  return {
    period: report.period,

    dateRange: report.dateRange,

    staff: report.staff,
  };
}

// ========================================
// GET OPERATIONAL PERFORMANCE REPORT
// ========================================

export async function getOperationalPerformanceReport(
  options = {}
) {
  const report = await getBusinessAnalytics(
    options
  );

  return {
    period: report.period,

    dateRange: report.dateRange,

    operations: report.operations,

    releases: report.releases,
  };
}

// ========================================
// GET OUTSTANDING PAYMENTS REPORT
// ========================================

export async function getOutstandingPaymentsReport(
  options = {}
) {
  const report = await getBusinessAnalytics(
    options
  );

  return {
    period: report.period,

    dateRange: report.dateRange,

    totalOutstanding:
      report.payments.totalOutstanding,

    allTimeOutstanding:
      report.summary.allTimeOutstanding,

    unpaidAmount:
      report.payments.unpaidAmount,

    pendingAmount:
      report.payments.pendingAmount,

    rejectedAmount:
      report.payments.rejectedAmount,

    paidOrderBalance:
      report.payments.paidOrderBalance,

    records:
      report.outstandingRecords,
  };
}

// ========================================
// GET REPORT CHART DATA
// ========================================

export async function getReportChartData(
  options = {}
) {
  const report = await getBusinessAnalytics(
    options
  );

  return {
    period: report.period,

    dateRange: report.dateRange,

    revenueTrend: report.trends.data.map(
      (item) => ({
        label: item.label,

        value: item.revenue,

        cash: item.cashRevenue,

        gcash: item.gcashRevenue,
      })
    ),

    orderTrend: report.trends.data.map(
      (item) => ({
        label: item.label,

        value: item.orders,

        completed: item.completedOrders,

        released: item.releasedOrders,
      })
    ),

    paymentMethods:
      report.payments.methodBreakdown,

    paymentStatuses:
      report.payments.statusBreakdown,

    orderStatuses:
      report.orders.statusBreakdown,

    services: report.services.map(
      (item) => ({
        label: item.name,

        value: item.orders,

        revenue: item.revenue,
      })
    ),

    queues: report.queues.map(
      (item) => ({
        label: item.label,

        value: item.orders,

        color: item.color,
      })
    ),
  };
}

// ========================================
// END OF PHASE 7 REPORTING AND ANALYTICS
// ========================================
