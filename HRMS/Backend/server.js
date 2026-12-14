import "dotenv/config";
import express from "express";
import session from "express-session";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { requireAuth, allowRoles } from "./middleware/auth.js";
import { hashPassword, verifyPassword } from "./utils/password.js";
import { isEmail, isDate, today, monthNow, validObjectId } from "./utils/validation.js";

import User from "./models/User.js";
import Employee from "./models/Employee.js";
import Department from "./models/Department.js";
import Attendance from "./models/Attendance.js";
import Leave from "./models/Leave.js";
import Payroll from "./models/Payroll.js";
import Notification from "./models/Notification.js";

const app = express();
const PORT = Number(process.env.PORT || 5000);
const leaveAllowances = { Casual: 12, Sick: 10, Earned: 15 };

app.use(express.json({ limit: "1mb" }));
app.use(session({
  name: "hrms.sid",
  secret: process.env.SESSION_SECRET || "development-only-change-this-secret",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: false, maxAge: 8 * 60 * 60 * 1000 }
}));

app.get("/api/health", (req, res) => res.json({ status: "ok", database: mongoose.connection.readyState === 1 ? "connected" : "disconnected" }));

async function attachUser(req, res, next) {
  try {
    if (!req.session.userId) return res.status(401).json({ message: "Please sign in" });
    const user = await User.findById(req.session.userId).populate("employee");
    if (!user || !user.active) {
      req.session.destroy(() => {});
      return res.status(401).json({ message: "Account unavailable. Sign in again." });
    }
    req.user = user;
    req.employee = user.employee;
    next();
  } catch (error) { next(error); }
}
const auth = [requireAuth, attachUser];
const admin = [...auth, allowRoles("Admin")];
const managerOrAdmin = [...auth, allowRoles("Manager", "Admin")];

function asyncRoute(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
function fail(res, status, message) { return res.status(status).json({ message }); }
function teamFilter(user) {
  if (user.role === "Admin") return {};
  if (user.role === "Employee") return { _id: user.employee?._id };
  return { department: { $in: [] } };
}
async function managerDepartmentIds(employeeId) {
  const departments = await Department.find({ manager: employeeId }).select("_id");
  return departments.map(d => d._id);
}
async function allowedEmployeeIds(user) {
  if (user.role === "Admin") return null;
  if (!user.employee) return [];
  if (user.role === "Employee") return [user.employee._id];
  const ids = await managerDepartmentIds(user.employee._id);
  const team = await Employee.find({ department: { $in: ids }, status: "Active" }).distinct("_id");
  return [...new Map([user.employee._id, ...team].map(id => [String(id), id])).values()];
}
async function canAccessEmployee(user, employeeId) {
  if (user.role === "Admin") return true;
  const ids = await allowedEmployeeIds(user);
  return ids.some(id => String(id) === String(employeeId));
}
function dateDays(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
}
async function leaveBalance(employeeId, year) {
  const balance = { ...leaveAllowances };
  const rows = await Leave.find({ employee: employeeId, from: { $regex: `^${year}` }, status: { $ne: "Rejected" } });
  for (const row of rows) balance[row.type] -= row.days;
  return balance;
}
async function notify(employeeId, message) {
  if (employeeId) await Notification.create({ recipient: employeeId, message });
}

// Auth: session-based by request; no JWT or bcrypt dependency.
app.post("/api/auth/login", asyncRoute(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!isEmail(email) || !password) return fail(res, 400, "Enter a valid email and password");
  const user = await User.findOne({ email }).select("+passwordHash").populate("employee");
  if (!user || !user.active || !(await verifyPassword(password, user.passwordHash))) {
    return fail(res, 401, "Incorrect email or password");
  }
  if (user.role !== "Admin" && (!user.employee || user.employee.status !== "Active")) {
    return fail(res, 403, "Employee account is inactive");
  }
  req.session.userId = user._id.toString();
  res.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role, employee: user.employee } });
}));
app.post("/api/auth/logout", ...auth, (req, res) => req.session.destroy(() => res.json({ message: "Signed out" })));
app.get("/api/auth/me", ...auth, (req, res) => res.json({
  id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role, employee: req.employee
}));
app.post("/api/auth/register", ...admin, asyncRoute(async (req, res) => {
  const { employeeId, password, role = "Employee" } = req.body;
  if (!validObjectId(employeeId) || typeof password !== "string" || password.length < 8 || !["Employee", "Manager"].includes(role)) {
    return fail(res, 400, "Choose an employee, valid role and password of at least 8 characters");
  }
  const employee = await Employee.findById(employeeId);
  if (!employee || employee.status !== "Active") return fail(res, 404, "Active employee not found");
  if (await User.exists({ $or: [{ email: employee.email }, { employee: employee._id }] })) return fail(res, 409, "An account already exists for this employee");
  const user = await User.create({
    name: employee.name, email: employee.email, passwordHash: await hashPassword(password), role, employee: employee._id
  });
  res.status(201).json({ message: "Login account created", id: user._id });
}));

// Dashboard summary and chart data.
app.get("/api/dashboard", ...auth, asyncRoute(async (req, res) => {
  const ids = await allowedEmployeeIds(req.user);
  const employeeFilter = ids ? { _id: { $in: ids } } : {};
  const attendanceFilter = ids ? { employee: { $in: ids } } : {};
  const leaveFilter = ids ? { employee: { $in: ids } } : {};
  const payrollFilter = req.user.role === "Admin" ? {} : { employee: req.employee?._id };
  const [employees, departments, todayRows, pendingLeaves, monthPayroll, attendanceMonth] = await Promise.all([
    Employee.find(employeeFilter).populate("department", "name"),
    Department.find(req.user.role === "Admin" ? {} : { _id: { $in: await managerDepartmentIds(req.employee?._id) } }),
    Attendance.find({ ...attendanceFilter, date: today() }),
    Leave.countDocuments({ ...leaveFilter, status: "Pending" }),
    Payroll.find({ ...payrollFilter, month: monthNow() }),
    Attendance.find({ ...attendanceFilter, date: { $regex: `^${monthNow().slice(0, 7)}` } })
  ]);
  const active = employees.filter(e => e.status === "Active" && e.joiningDate.toISOString().slice(0, 10) <= today());
  const presentIds = new Set(todayRows.map(r => String(r.employee)));
  const departmentCounts = departments.map(d => ({
    name: d.name, count: employees.filter(e => String(e.department?._id) === String(d._id)).length
  }));
  const days = {};
  attendanceMonth.forEach(row => { days[row.date] = (days[row.date] || 0) + 1; });
  res.json({
    employeeCount: employees.length,
    activeCount: active.length,
    presentToday: todayRows.length,
    absentToday: active.filter(e => !presentIds.has(String(e._id))).length,
    pendingLeaves,
    monthlyPayroll: monthPayroll.reduce((sum, p) => sum + p.netPay, 0),
    departmentCounts,
    attendanceByDate: Object.entries(days).sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count })),
    recentEmployees: employees.slice(-5).reverse()
  });
}));

// Employees.
app.get("/api/employees", ...auth, asyncRoute(async (req, res) => {
  const ids = await allowedEmployeeIds(req.user);
  const filter = ids ? { _id: { $in: ids } } : {};
  if (req.query.department && validObjectId(req.query.department)) filter.department = req.query.department;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    const q = String(req.query.search).trim();
    filter.$or = ["name", "email", "employeeCode", "designation"].map(key => ({ [key]: { $regex: q, $options: "i" } }));
  }
  const rows = await Employee.find(filter).populate("department", "name").sort({ employeeCode: 1 });
  const safe = rows.map(e => {
    const obj = e.toObject();
    if (req.user.role === "Manager" || (req.user.role === "Employee" && String(e._id) !== String(req.employee?._id))) delete obj.salary;
    return obj;
  });
  res.json(safe);
}));
app.get("/api/employees/:id", ...auth, asyncRoute(async (req, res) => {
  if (!validObjectId(req.params.id)) return fail(res, 400, "Invalid employee ID");
  if (!(await canAccessEmployee(req.user, req.params.id))) return fail(res, 403, "Not authorized");
  const employee = await Employee.findById(req.params.id).populate("department", "name");
  if (!employee) return fail(res, 404, "Employee not found");
  const result = employee.toObject();
  if (req.user.role !== "Admin") delete result.salary;
  res.json(result);
}));
app.post("/api/employees", ...admin, asyncRoute(async (req, res) => {
  const b = req.body;
  if (!b.employeeCode || !b.name || !isEmail(b.email) || !b.phone || !b.designation || !validObjectId(b.department) || !isDate(b.joiningDate) || !Number.isFinite(Number(b.salary)) || Number(b.salary) < 0) {
    return fail(res, 400, "Complete all employee fields with valid values");
  }
  const department = await Department.findById(b.department);
  if (!department) return fail(res, 400, "Select a valid department");
  const employee = await Employee.create({
    employeeCode: b.employeeCode, name: b.name, email: b.email, phone: b.phone,
    designation: b.designation, department: b.department, joiningDate: b.joiningDate,
    salary: Number(b.salary), status: b.status || "Active"
  });
  res.status(201).json(await employee.populate("department", "name"));
}));
app.put("/api/employees/:id", ...admin, asyncRoute(async (req, res) => {
  if (!validObjectId(req.params.id)) return fail(res, 400, "Invalid employee ID");
  const b = req.body;
  const employee = await Employee.findById(req.params.id);
  if (!employee) return fail(res, 404, "Employee not found");
  const fields = ["name", "email", "phone", "designation", "department", "joiningDate", "salary", "status"];
  for (const key of fields) if (b[key] !== undefined) employee[key] = b[key];
  if (employee.email && !isEmail(employee.email)) return fail(res, 400, "Invalid email");
  if (employee.department && !(await Department.exists({ _id: employee.department }))) return fail(res, 400, "Invalid department");
  await employee.save();
  await User.updateOne({ employee: employee._id }, { $set: { email: employee.email, name: employee.name } });
  res.json(await employee.populate("department", "name"));
}));
app.delete("/api/employees/:id", ...admin, asyncRoute(async (req, res) => {
  if (!validObjectId(req.params.id)) return fail(res, 400, "Invalid employee ID");
  const employee = await Employee.findById(req.params.id);
  if (!employee) return fail(res, 404, "Employee not found");
  const linked = await Promise.all([
    Attendance.exists({ employee: employee._id }), Leave.exists({ employee: employee._id }),
    Payroll.exists({ employee: employee._id }), Department.exists({ manager: employee._id })
  ]);
  if (linked.some(Boolean)) {
    employee.status = "Inactive";
    await employee.save();
    await User.updateOne({ employee: employee._id }, { $set: { active: false } });
    return res.json({ message: "Employee has historical records; account marked inactive instead of deleting history" });
  }
  await User.deleteOne({ employee: employee._id });
  await Notification.deleteMany({ recipient: employee._id });
  await employee.deleteOne();
  res.json({ message: "Employee deleted" });
}));

// Departments.
app.get("/api/departments", ...auth, asyncRoute(async (req, res) => {
  let filter = {};
  if (req.user.role === "Manager") {
    const ids = await managerDepartmentIds(req.employee?._id);
    filter = { _id: { $in: ids } };
  } else if (req.user.role === "Employee") {
    filter = { _id: req.employee?.department };
  }
  const departments = await Department.find(filter).populate("manager", "name employeeCode email").sort({ name: 1 });
  res.json(departments);
}));
app.post("/api/departments", ...admin, asyncRoute(async (req, res) => {
  const { name, description = "", manager = null } = req.body;
  if (!name?.trim()) return fail(res, 400, "Department name is required");
  if (manager && !(await Employee.exists({ _id: manager, status: "Active" }))) return fail(res, 400, "Select an active manager");
  const department = await Department.create({ name: name.trim(), description, manager: manager || null });
  res.status(201).json(await department.populate("manager", "name employeeCode"));
}));
app.put("/api/departments/:id", ...admin, asyncRoute(async (req, res) => {
  if (!validObjectId(req.params.id)) return fail(res, 400, "Invalid department ID");
  const department = await Department.findById(req.params.id);
  if (!department) return fail(res, 404, "Department not found");
  if (req.body.name !== undefined) department.name = String(req.body.name).trim();
  if (req.body.description !== undefined) department.description = req.body.description;
  if (req.body.manager !== undefined) {
    if (req.body.manager && !(await User.exists({ employee: req.body.manager, role: "Manager" }))) return fail(res, 400, "Selected employee does not have a Manager account");
    department.manager = req.body.manager || null;
  }
  await department.save();
  res.json(await department.populate("manager", "name employeeCode"));
}));
app.get("/api/departments/managers/list", ...admin, asyncRoute(async (req, res) => {
  const users = await User.find({ role: "Manager", active: true }).select("employee");
  const ids = users.map(u => u.employee).filter(Boolean);
  res.json(await Employee.find({ _id: { $in: ids }, status: "Active" }).select("name employeeCode"));
}));

// Attendance.
app.get("/api/attendance", ...auth, asyncRoute(async (req, res) => {
  const ids = await allowedEmployeeIds(req.user);
  const filter = {};
  if (ids) filter.employee = { $in: ids };
  if (req.query.month) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month)) return fail(res, 400, "Month must be YYYY-MM");
    filter.date = { $regex: `^${req.query.month}` };
  }
  res.json(await Attendance.find(filter).populate("employee", "name employeeCode").sort({ date: -1, checkIn: -1 }));
}));
app.post("/api/attendance/checkin", ...auth, asyncRoute(async (req, res) => {
  const target = req.user.role === "Admin" && req.body.employee ? req.body.employee : req.employee?._id;
  if (!target) return fail(res, 400, "Employee account required");
  if (!(await canAccessEmployee(req.user, target))) return fail(res, 403, "Not authorized for this employee");
  const employee = await Employee.findById(target);
  if (!employee || employee.status !== "Active") return fail(res, 400, "Employee is inactive");
  if (employee.joiningDate > new Date()) return fail(res, 400, "Joining date is in the future");
  try {
    const row = await Attendance.create({ employee: target, date: today(), checkIn: new Date() });
    res.status(201).json(row);
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, "Already checked in today");
    throw error;
  }
}));
app.post("/api/attendance/checkout", ...auth, asyncRoute(async (req, res) => {
  const target = req.user.role === "Admin" && req.body.employee ? req.body.employee : req.employee?._id;
  if (!target) return fail(res, 400, "Employee account required");
  if (!(await canAccessEmployee(req.user, target))) return fail(res, 403, "Not authorized for this employee");
  const row = await Attendance.findOne({ employee: target, date: today(), checkOut: null });
  if (!row) return fail(res, 400, "No open check-in found for today");
  const checkOut = new Date();
  const hours = Number(((checkOut - row.checkIn) / 3600000).toFixed(2));
  const updated = await Attendance.findOneAndUpdate({ _id: row._id, checkOut: null }, { $set: { checkOut, hours } }, { new: true });
  if (!updated) return fail(res, 409, "Attendance has already been checked out");
  res.json(updated);
}));

// Leaves.
app.get("/api/leaves", ...auth, asyncRoute(async (req, res) => {
  const ids = await allowedEmployeeIds(req.user);
  const filter = ids ? { employee: { $in: ids } } : {};
  const records = await Leave.find(filter).populate("employee", "name employeeCode").sort({ createdAt: -1 });
  const balance = req.employee ? await leaveBalance(req.employee._id, today().slice(0, 4)) : null;
  res.json({ records, balance });
}));
app.post("/api/leaves", ...auth, asyncRoute(async (req, res) => {
  if (!req.employee) return fail(res, 403, "Only employee accounts can apply for leave");
  const { type, from, to, reason } = req.body;
  if (!Object.hasOwn(leaveAllowances, type) || !isDate(from) || !isDate(to) || from > to || from.slice(0, 4) !== to.slice(0, 4)) return fail(res, 400, "Enter a valid leave type and date range within one calendar year");
  if (from < today()) return fail(res, 400, "Past leave dates are not allowed");
  if (from < req.employee.joiningDate.toISOString().slice(0, 10)) return fail(res, 400, "Leave cannot be before joining date");
  if (typeof reason !== "string" || !reason.trim() || reason.length > 500) return fail(res, 400, "Enter a reason (maximum 500 characters)");
  const days = dateDays(from, to);
  const balance = await leaveBalance(req.employee._id, from.slice(0, 4));
  if (days > balance[type]) return fail(res, 400, `Insufficient ${type} leave balance`);
  const overlap = await Leave.exists({ employee: req.employee._id, status: { $ne: "Rejected" }, from: { $lte: to }, to: { $gte: from } });
  if (overlap) return fail(res, 409, "These dates overlap an existing request");
  const leave = await Leave.create({ employee: req.employee._id, type, from, to, days, reason: reason.trim() });
  res.status(201).json(leave);
}));
app.put("/api/leaves/:id/status", ...managerOrAdmin, asyncRoute(async (req, res) => {
  if (!validObjectId(req.params.id)) return fail(res, 400, "Invalid leave request ID");
  if (!["Approved", "Rejected"].includes(req.body.status)) return fail(res, 400, "Status must be Approved or Rejected");
  const leave = await Leave.findOne({ _id: req.params.id, status: "Pending" });
  if (!leave) return fail(res, 404, "Pending leave request not found");
  if (req.user.role === "Manager") {
    if (String(leave.employee) === String(req.employee?._id)) return fail(res, 403, "Managers cannot approve their own leave");
    if (!(await canAccessEmployee(req.user, leave.employee))) return fail(res, 403, "Leave request is outside your team");
  }
  leave.status = req.body.status;
  leave.reviewedBy = req.user._id;
  leave.reviewedAt = new Date();
  await leave.save();
  await notify(leave.employee, `${leave.type} leave ${leave.status.toLowerCase()} (${leave.from} to ${leave.to})`);
  res.json(leave);
}));

// Payroll.
app.get("/api/payroll", ...auth, asyncRoute(async (req, res) => {
  const filter = req.user.role === "Admin" ? {} : { employee: req.employee?._id };
  res.json(await Payroll.find(filter).populate("employee", "employeeCode name").sort({ month: -1 }));
}));
app.post("/api/payroll", ...admin, asyncRoute(async (req, res) => {
  const { employee: employeeId, month } = req.body;
  if (!validObjectId(employeeId) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month || "")) return fail(res, 400, "Select an employee and valid payroll month");
  const employee = await Employee.findById(employeeId);
  if (!employee || employee.status !== "Active") return fail(res, 400, "Active employee not found");
  if (month < employee.joiningDate.toISOString().slice(0, 7)) return fail(res, 400, "Payroll month is before joining date");
  const basic = Math.round(employee.salary * 0.8);
  const allowances = employee.salary - basic;
  const deductions = Math.round(basic * 0.1);
  const gross = basic + allowances;
  const netPay = gross - deductions;
  try {
    const slip = await Payroll.create({
      employee: employee._id, month, employeeCode: employee.employeeCode,
      employeeName: employee.name, designation: employee.designation,
      basic, allowances, deductions, gross, netPay
    });
    await notify(employee._id, `Your salary slip for ${month} is ready`);
    res.status(201).json(slip);
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, "Payroll already exists for this employee and month");
    throw error;
  }
}));

// Notifications.
app.get("/api/notifications", ...auth, asyncRoute(async (req, res) => {
  if (!req.employee) return res.json([]);
  res.json(await Notification.find({ recipient: req.employee._id, read: false }).sort({ createdAt: -1 }));
}));
app.put("/api/notifications/:id/read", ...auth, asyncRoute(async (req, res) => {
  if (!req.employee) return fail(res, 403, "Employee account required");
  if (!validObjectId(req.params.id)) return fail(res, 400, "Invalid notification ID");
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.employee._id }, { $set: { read: true } }, { new: true }
  );
  if (!notification) return fail(res, 404, "Notification not found");
  res.json({ message: "Notification marked as read" });
}));

app.use("/api", (req, res) => res.status(404).json({ message: "API endpoint not found" }));
app.use((error, req, res, next) => {
  console.error(error);
  if (error.code === 11000) return res.status(409).json({ message: "A record with these unique details already exists" });
  if (error.name === "ValidationError" || error.name === "CastError") return res.status(400).json({ message: error.message });
  res.status(500).json({ message: "Internal server error" });
});

await connectDB();
app.listen(PORT, () => console.log(`HRMS API running at http://localhost:${PORT}`));
