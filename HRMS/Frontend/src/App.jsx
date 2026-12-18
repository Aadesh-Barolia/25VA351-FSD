
import { useEffect, useState } from "react";
import { NavLink, Route, Routes, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, Building2, CalendarCheck, CalendarDays, Wallet,
  Bell, LogOut, Search, Plus, RefreshCw, Menu, X, Check, Ban, Eye,
  ChevronRight, Clock3, BriefcaseBusiness, CircleDollarSign
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid
} from "recharts";
import api, { money, today } from "./api";

const navItems = [
  { to: "/", label: "Overview", icon: LayoutDashboard, roles: ["Admin", "Manager", "Employee"] },
  { to: "/employees", label: "Employees", icon: Users, roles: ["Admin", "Manager", "Employee"] },
  { to: "/departments", label: "Departments", icon: Building2, roles: ["Admin", "Manager", "Employee"] },
  { to: "/attendance", label: "Attendance", icon: CalendarCheck, roles: ["Admin", "Manager", "Employee"] },
  { to: "/leaves", label: "Leave management", icon: CalendarDays, roles: ["Admin", "Manager", "Employee"] },
  { to: "/payroll", label: "Payroll", icon: Wallet, roles: ["Admin", "Employee", "Manager"] }
];

// Normalize employee fields to support both frontend and legacy backend naming.
function normalizeEmployee(employee = {}) {
  const department = employee.department ?? employee.Department ?? null;

  return {
    ...employee,
    employeeCode: employee.employeeCode ?? employee.Empid ?? "",
    name: String(employee.name ?? employee.Name ?? ""),
    email: String(employee.email ?? employee.Email ?? ""),
    designation: String(employee.designation ?? employee.Designation ?? ""),
    phone: String(employee.phone ?? employee.MOB ?? ""),
    department:
      department && typeof department === "object"
        ? {
            ...department,
            name: department.name ?? department.Name ?? ""
          }
        : department,
    joiningDate: employee.joiningDate ?? employee.DOJ ?? "",
    salary: employee.salary ?? employee.Salary ?? "",
    status: employee.status ?? employee.Status ?? "Active"
  };
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [noticeCount, setNoticeCount] = useState(0);
  const navigate = useNavigate();

  async function loadUser() {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
      const notices = await api.get("/notifications");
      setNoticeCount(notices.data.length);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUser();
  }, []);

  async function logout() {
    try {
      await api.post("/auth/logout");
    } catch {}
    setUser(null);
    navigate("/login");
  }

  if (loading) {
    return (
      <div className="boot-screen">
        <div className="boot-mark">P</div>
        <span>Preparing your workspace…</span>
      </div>
    );
  }

  if (!user) return <Login onLogin={loadUser} />;

  const visibleNav = navItems.filter(item => item.roles.includes(user.role));

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          className="mobile-scrim"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">P</div>
          <div>
            <strong>people<span>OS</span></strong>
            <small>HUMAN RESOURCES</small>
          </div>
          <button
            className="icon-button mobile-close"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="side-nav">
          {visibleNav.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `nav-item ${isActive ? "active" : ""}`
              }
            >
              <item.icon size={18} />
              <span>{item.label}</span>
              {item.to === "/leaves" && noticeCount > 0 && <i className="nav-dot" />}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><BriefcaseBusiness size={17} /></div>
            <strong>People operations</strong>
            <p>Your team's workspace for everyday HR.</p>
          </div>

          <div className="profile-mini">
            <div className="avatar">
              {(user.name || "U").slice(0, 1).toUpperCase()}
            </div>
            <div className="profile-copy">
              <strong>{user.name}</strong>
              <span>{user.role}</span>
            </div>
            <button className="icon-button" onClick={logout} title="Sign out">
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button menu-trigger" onClick={() => setSidebarOpen(true)}>
            <Menu size={20} />
          </button>

          <div className="breadcrumb">
            Workspace <ChevronRight size={14} />
            <span>
              {visibleNav.find(n => n.to === window.location.pathname)?.label || "People operations"}
            </span>
          </div>

          <div className="topbar-right">
            <span className="date-chip">
              <span className="live-dot" />{today()} · IST
            </span>
            <div className="top-avatar">
              {(user.name || "U").slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="page-wrap">
          <Routes>
            <Route path="/" element={<Dashboard user={user} />} />
            <Route path="/employees" element={<Employees user={user} />} />
            <Route path="/departments" element={<Departments user={user} />} />
            <Route path="/attendance" element={<Attendance user={user} />} />
            <Route path="/leaves" element={<Leaves user={user} />} />
            <Route path="/payroll" element={<Payroll user={user} />} />
            <Route path="*" element={<Dashboard user={user} />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

function Login({ onLogin }) {
  const [email, setEmail] = useState("admin@hrms.local");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      await api.post("/auth/login", { email, password });
      await onLogin();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to sign in. Check your details.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-art">
        <div className="art-orbit orbit-one" />
        <div className="art-orbit orbit-two" />
        <div className="art-copy">
          <div className="brand-mark large">P</div>
          <p className="eyebrow light-eyebrow">PEOPLE, IN SYNC</p>
          <h1>Good work<br />starts with<br /><em>good people.</em></h1>
          <p className="art-sub">A calmer way to manage the work behind your workforce.</p>
          <div className="art-foot">PEOPLE OPERATIONS PLATFORM <span>·</span> 2026</div>
        </div>
      </div>

      <div className="login-panel">
        <div className="login-form-wrap">
          <div className="mobile-brand">
            <div className="brand-mark">P</div>
            <strong>people<span>OS</span></strong>
          </div>
          <p className="eyebrow">WELCOME BACK</p>
          <h2>Sign in to your workspace</h2>
          <p className="muted">Use the account provided by your HR administrator.</p>

          {error && <div className="alert">{error}</div>}

          <form onSubmit={submit}>
            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
            />
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
            <button className="primary-button full-button" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"} <ChevronRight size={17} />
            </button>
          </form>

          <div className="login-note">
            <span className="secure-dot" />
            Your session is protected with a server-side sign-in.
          </div>
        </div>
        <div className="login-copyright">© 2026 PeopleOS · HRMS WORKSPACE</div>
      </div>
    </div>
  );
}

function PageHeading({ eyebrow, title, subtitle, action }) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {subtitle && <p className="muted heading-sub">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function StatCard({ label, value, hint, icon: Icon, tone = "mint" }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}><Icon size={19} /></div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-hint">{hint}</div>
    </div>
  );
}

function Empty({ title = "Nothing here yet", text = "Records will appear here when they are available." }) {
  return (
    <div className="empty-state">
      <div className="empty-symbol"><Search size={21} /></div>
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

function useLoad(path, fallback = []) {
  const [data, setData] = useState(fallback);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function reload() {
    setLoading(true);
    setError("");

    try {
      const response = await api.get(path);
      setData(response.data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
  }, [path]);

  return { data, loading, error, reload, setData };
}

function Dashboard({ user }) {
  const { data: stats, loading, reload } = useLoad("/dashboard", {});
  const { data: notices, reload: reloadNotices } = useLoad("/notifications", []);

  async function markRead(id) {
    await api.put(`/notifications/${id}/read`);
    reloadNotices();
  }

  if (loading) return <Loading />;

  const cards = [
    { label: "Total employees", value: stats.employeeCount ?? 0, hint: `${stats.activeCount ?? 0} active team members`, icon: Users, tone: "mint" },
    { label: "Present today", value: stats.presentToday ?? 0, hint: "Attendance recorded today", icon: CalendarCheck, tone: "blue" },
    { label: "Pending leave", value: stats.pendingLeaves ?? 0, hint: "Requests awaiting review", icon: CalendarDays, tone: "amber" },
    { label: "Monthly payroll", value: money(stats.monthlyPayroll), hint: "Net pay generated this month", icon: CircleDollarSign, tone: "violet" }
  ];

  return (
    <>
      <PageHeading
        eyebrow="OVERVIEW / TODAY"
        title={`Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}, ${(user.name || "there").split(" ")[0]}.`}
        subtitle="Here's what's happening across your people operations."
        action={<button className="secondary-button" onClick={reload}><RefreshCw size={15} /> Refresh</button>}
      />

      <div className="stats-grid">
        {cards.map(c => <StatCard key={c.label} {...c} />)}
      </div>

      <div className="dashboard-grid">
        <section className="surface chart-panel">
          <div className="section-head">
            <div>
              <p className="eyebrow">WORKFORCE DISTRIBUTION</p>
              <h3>People by department</h3>
            </div>
            <span className="subtle-tag">CURRENT</span>
          </div>

          {stats.departmentCounts?.length ? (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.departmentCounts} margin={{ top: 10, right: 12, left: -20, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0ec" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#7b8981" }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#7b8981" }} />
                  <Tooltip cursor={{ fill: "#f5f8f5" }} />
                  <Bar dataKey="count" fill="#3d8068" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty title="No departments yet" text="Create departments to see workforce distribution." />
          )}
        </section>

        <section className="surface insight-panel">
          <div className="section-head">
            <div>
              <p className="eyebrow">ATTENDANCE SNAPSHOT</p>
              <h3>Today's presence</h3>
            </div>
            <CalendarCheck size={18} className="muted-icon" />
          </div>

          <div className="presence-number">{stats.presentToday ?? 0}<span> present</span></div>
          <div className="presence-track">
            <span style={{ width: `${stats.activeCount ? Math.min(100, (stats.presentToday / stats.activeCount) * 100) : 0}%` }} />
          </div>
          <div className="presence-legend">
            <span><i className="legend-green" />Present</span>
            <span><i className="legend-gray" />Not checked in</span>
          </div>
          <div className="insight-foot"><span>Active employees</span><strong>{stats.activeCount ?? 0}</strong></div>
          <div className="insight-foot"><span>Not checked in</span><strong>{stats.absentToday ?? 0}</strong></div>
        </section>
      </div>

      <section className="surface chart-panel attendance-chart-panel">
        <div className="section-head">
          <div>
            <p className="eyebrow">MONTHLY ACTIVITY</p>
            <h3>Attendance by day</h3>
          </div>
          <span className="subtle-tag">THIS MONTH</span>
        </div>

        {stats.attendanceByDate?.length ? (
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.attendanceByDate} margin={{ top: 10, right: 12, left: -20, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0ec" />
                <XAxis dataKey="date" tickFormatter={v => String(v).slice(-2)} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#7b8981" }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#7b8981" }} />
                <Tooltip />
                <Bar dataKey="count" name="Check-ins" fill="#83a98a" radius={[5, 5, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <Empty title="No attendance activity yet" text="Daily check-ins will appear here." />
        )}
      </section>

      <section className="surface notifications-panel">
        <div className="section-head">
          <div>
            <p className="eyebrow">YOUR INBOX</p>
            <h3>Recent notifications</h3>
          </div>
          <span className="subtle-tag">{notices.length} UNREAD</span>
        </div>

        {notices.length ? notices.map(n => (
          <div className="notice-row" key={n._id}>
            <div className="notice-icon"><Bell size={16} /></div>
            <div className="notice-text">
              <strong>{n.message}</strong>
              <span>{new Date(n.createdAt).toLocaleString()}</span>
            </div>
            <button className="text-button" onClick={() => markRead(n._id)}>Mark read</button>
          </div>
        )) : (
          <Empty title="You're all caught up" text="New HR updates will show up here." />
        )}
      </section>
    </>
  );
}

function Loading() {
  return <div className="loading-line"><span /> Loading workspace…</div>;
}

function Modal({ title, onClose, children }) {
  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <section className="modal-card">
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-button" onClick={onClose}><X size={18} /></button>
        </div>
        {children}
      </section>
    </div>
  );
}

function Field({ label, children }) {
  return <label className="form-field"><span>{label}</span>{children}</label>;
}

function Employees({ user }) {
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);

  const { data: rawEmployees, loading, reload } = useLoad("/employees", []);
  const { data: rawDepartments } = useLoad("/departments", []);

  // Ensure API data is always an array and normalize employee properties.
  const employees = Array.isArray(rawEmployees)
    ? rawEmployees.map(normalizeEmployee)
    : [];

  const departments = Array.isArray(rawDepartments)
    ? rawDepartments
    : [];

  const isAdmin = user.role === "Admin";

  const filtered = employees.filter(e =>
    `${e.employeeCode} ${e.name} ${e.email} ${e.designation}`
      .toLowerCase()
      .includes(search.toLowerCase()) &&
    (!departmentFilter || String(e.department?._id || e.department) === departmentFilter) &&
    (!statusFilter || e.status === statusFilter)
  );

  const blank = {
    employeeCode: "",
    name: "",
    email: "",
    phone: "",
    designation: "",
    department: "",
    joiningDate: today(),
    salary: "",
    status: "Active"
  };

  async function save(e) {
    e.preventDefault();
    setBusy(true);

    try {
      if (modal?._id) {
        await api.put(`/employees/${modal._id}`, modal);
      } else {
        await api.post("/employees", modal);
      }

      setModal(null);
      reload();
    } catch (err) {
      alert(err.response?.data?.message || "Could not save employee");
    } finally {
      setBusy(false);
    }
  }

  async function remove(employee) {
    if (!confirm(`Delete ${employee.name || "this employee"}? Historical records will be retained.`)) return;

    try {
      await api.delete(`/employees/${employee._id}`);
      reload();
    } catch (err) {
      alert(err.response?.data?.message || "Could not delete employee");
    }
  }

  async function createLogin(employee) {
    const role = prompt("Account role: enter Employee or Manager", "Employee");

    if (!role) return;

    if (!["Employee", "Manager"].includes(role)) {
      alert("Role must be Employee or Manager");
      return;
    }

    const password = prompt("Set an initial password (at least 8 characters)");

    if (!password) return;

    try {
      await api.post("/auth/register", {
        employeeId: employee._id,
        password,
        role
      });
      alert("Login account created");
    } catch (err) {
      alert(err.response?.data?.message || "Could not create login");
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="PEOPLE / DIRECTORY"
        title={isAdmin ? "Employee directory" : "My people"}
        subtitle="Employee profiles, roles and department assignments."
        action={isAdmin && (
          <button className="primary-button" onClick={() => setModal(blank)}>
            <Plus size={16} /> Add employee
          </button>
        )}
      />

      <div className="toolbar surface">
        <div className="search-box">
          <Search size={17} />
          <input
            placeholder="Search name, ID, email or designation…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <select
          className="filter-select"
          value={departmentFilter}
          onChange={e => setDepartmentFilter(e.target.value)}
        >
          <option value="">All departments</option>
          {departments.map(d => (
            <option value={d._id} key={d._id}>{d.name}</option>
          ))}
        </select>

        <select
          className="filter-select"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option>Active</option>
          <option>Inactive</option>
        </select>

        <span className="result-count">{filtered.length} people</span>
      </div>

      {loading ? (
        <Loading />
      ) : filtered.length ? (
        <div className="employee-grid">
          {filtered.map(e => (
            <article className="employee-card surface" key={e._id}>
              <div className="employee-card-top">
                <div className="employee-avatar">
                  {(e.name || "U").slice(0, 1).toUpperCase()}
                </div>
                <span className={`status-pill ${e.status === "Active" ? "success" : "neutral"}`}>
                  {e.status}
                </span>
              </div>

              <h3>{e.name || "Unnamed employee"}</h3>
              <p className="employee-role">{e.designation || "Not specified"}</p>

              <div className="employee-meta">
                <span>
                  <Building2 size={14} />
                  {e.department?.name || "No department"}
                </span>
                <span>
                  <BriefcaseBusiness size={14} />
                  {e.employeeCode || "No ID"}
                </span>
                <span>{e.email || "No email"}</span>
              </div>

              {isAdmin && (
                <div className="card-actions">
                  <div className="inline-actions">
                    <button
                      className="secondary-button small"
                      onClick={() => setModal({
                        ...e,
                        department: e.department?._id || e.department || "",
                        joiningDate: e.joiningDate
                          ? String(e.joiningDate).slice(0, 10)
                          : "",
                        employeeCode: e.employeeCode || "",
                        name: e.name || "",
                        email: e.email || "",
                        phone: e.phone || "",
                        designation: e.designation || "",
                        salary: e.salary ?? "",
                        status: e.status || "Active"
                      })}
                    >
                      Edit profile
                    </button>

                    <button
                      className="secondary-button small"
                      onClick={() => createLogin(e)}
                    >
                      Create login
                    </button>
                  </div>

                  <button
                    className="icon-button danger-icon"
                    onClick={() => remove(e)}
                    title="Delete employee"
                  >
                    <Ban size={16} />
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <Empty
          title="No employees found"
          text="Try another search or add your first employee."
        />
      )}

      {modal && (
        <Modal
          title={modal._id ? "Edit employee" : "Add employee"}
          onClose={() => setModal(null)}
        >
          <form onSubmit={save}>
            <div className="form-grid">
              <Field label="Employee ID">
                <input
                  required
                  value={modal.employeeCode || ""}
                  onChange={e => setModal({ ...modal, employeeCode: e.target.value })}
                  disabled={!!modal._id}
                />
              </Field>

              <Field label="Full name">
                <input
                  required
                  value={modal.name || ""}
                  onChange={e => setModal({ ...modal, name: e.target.value })}
                />
              </Field>

              <Field label="Email">
                <input
                  type="email"
                  required
                  value={modal.email || ""}
                  onChange={e => setModal({ ...modal, email: e.target.value })}
                />
              </Field>

              <Field label="Phone">
                <input
                  required
                  value={modal.phone || ""}
                  onChange={e => setModal({ ...modal, phone: e.target.value })}
                />
              </Field>

              <Field label="Designation">
                <input
                  required
                  value={modal.designation || ""}
                  onChange={e => setModal({ ...modal, designation: e.target.value })}
                />
              </Field>

              <Field label="Department">
                <select
                  required
                  value={modal.department || ""}
                  onChange={e => setModal({ ...modal, department: e.target.value })}
                >
                  <option value="">Select department</option>
                  {departments.map(d => (
                    <option value={d._id} key={d._id}>{d.name}</option>
                  ))}
                </select>
              </Field>

              <Field label="Joining date">
                <input
                  type="date"
                  required
                  value={modal.joiningDate || ""}
                  onChange={e => setModal({ ...modal, joiningDate: e.target.value })}
                />
              </Field>

              <Field label="Monthly salary (₹)">
                <input
                  type="number"
                  min="0"
                  required
                  value={modal.salary ?? ""}
                  onChange={e => setModal({ ...modal, salary: e.target.value })}
                />
              </Field>

              <Field label="Status">
                <select
                  value={modal.status || "Active"}
                  onChange={e => setModal({ ...modal, status: e.target.value })}
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </Field>
            </div>

            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={() => setModal(null)}>
                Cancel
              </button>
              <button className="primary-button" disabled={busy}>
                {busy ? "Saving…" : "Save employee"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function Departments({ user }) {
  const { data: departments, loading, reload } = useLoad("/departments", []);
  const { data: employees } = useLoad("/employees", []);
  const [modal, setModal] = useState(null);
  const [managers, setManagers] = useState([]);

  const isAdmin = user.role === "Admin";
  const departmentList = Array.isArray(departments) ? departments : [];
  const employeeList = Array.isArray(employees) ? employees : [];

  async function openNew() {
    try {
      const r = await api.get("/departments/managers/list");
      setManagers(r.data);
      setModal({ name: "", description: "", manager: "" });
    } catch {
      setModal({ name: "", description: "", manager: "" });
    }
  }

  async function save(e) {
    e.preventDefault();

    try {
      if (modal._id) {
        await api.put(`/departments/${modal._id}`, modal);
      } else {
        await api.post("/departments", modal);
      }
      setModal(null);
      reload();
    } catch (err) {
      alert(err.response?.data?.message || "Could not save department");
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="ORGANIZATION / STRUCTURE"
        title="Departments"
        subtitle="Explore teams and the people who lead them."
        action={isAdmin && (
          <button className="primary-button" onClick={openNew}>
            <Plus size={16} /> New department
          </button>
        )}
      />

      {loading ? (
        <Loading />
      ) : (
        <div className="department-grid">
          {departmentList.map(d => (
            <article className="department-card surface" key={d._id}>
              <div className="dept-card-head">
                <div className="dept-icon"><Building2 size={19} /></div>
                <span className="subtle-tag">
                  {employeeList.filter(e => String(e.department?._id || e.department) === d._id).length} PEOPLE
                </span>
              </div>

              <h3>{d.name}</h3>
              <p>{d.description || "Department workspace"}</p>

              <div className="manager-line">
                <div className="mini-avatar">{d.manager?.name?.slice(0, 1) || "—"}</div>
                <div>
                  <span>Department lead</span>
                  <strong>{d.manager?.name || "Not assigned"}</strong>
                </div>
              </div>

              {isAdmin && (
                <button
                  className="secondary-button small full-button"
                  onClick={async () => {
                    await openNew();
                    setModal({ ...d, manager: d.manager?._id || "" });
                  }}
                >
                  Edit department
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      {!loading && !departmentList.length && (
        <Empty title="No departments yet" text="Create your first department to organize the workforce." />
      )}

      {modal && (
        <Modal title={modal._id ? "Edit department" : "Create department"} onClose={() => setModal(null)}>
          <form onSubmit={save}>
            <Field label="Department name">
              <input
                required
                value={modal.name || ""}
                onChange={e => setModal({ ...modal, name: e.target.value })}
              />
            </Field>

            <Field label="Description">
              <textarea
                rows="3"
                value={modal.description || ""}
                onChange={e => setModal({ ...modal, description: e.target.value })}
              />
            </Field>

            <Field label="Department manager">
              <select
                value={modal.manager || ""}
                onChange={e => setModal({ ...modal, manager: e.target.value })}
              >
                <option value="">Unassigned</option>
                {managers.map(m => (
                  <option key={m._id} value={m._id}>
                    {m.employeeCode} · {m.name}
                  </option>
                ))}
              </select>
            </Field>

            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={() => setModal(null)}>
                Cancel
              </button>
              <button className="primary-button">Save department</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function Attendance({ user }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const { data: rows, loading, reload } = useLoad(`/attendance?month=${month}`, []);
  const own = rows.find(r =>
    String(r.employee?._id) === String(user.employee?._id) &&
    r.date === today()
  );

  async function action(type) {
    try {
      await api.post(`/attendance/${type}`);
      reload();
    } catch (err) {
      alert(err.response?.data?.message || `Could not ${type}`);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="TIME / ATTENDANCE"
        title="Attendance"
        subtitle="Daily check-ins, working hours and monthly attendance history."
        action={
          <div className="inline-actions">
            <input className="month-input" type="month" value={month} onChange={e => setMonth(e.target.value)} />
            {user.role !== "Admin" && (
              <button className="primary-button" onClick={() => action(own && !own.checkOut ? "checkout" : "checkin")}>
                {own && !own.checkOut ? "Check out" : "Check in"}
              </button>
            )}
          </div>
        }
      />

      {user.role !== "Admin" && (
        <div className="attendance-callout surface">
          <div className="callout-icon"><Clock3 size={20} /></div>
          <div>
            <strong>
              {own?.checkOut ? "Your attendance is complete" : own ? "You're currently checked in" : "You haven't checked in today"}
            </strong>
            <span>{own ? `Checked in at ${new Date(own.checkIn).toLocaleTimeString()}` : "Your workday starts when you check in."}</span>
          </div>
          <span className={`status-pill ${own ? "success" : "neutral"}`}>
            {own?.checkOut ? "Completed" : own ? "In progress" : "Not started"}
          </span>
        </div>
      )}

      <section className="surface table-surface">
        <Table headers={["Employee", "Date", "Check in", "Check out", "Hours", "Status"]} empty={!rows.length && !loading}>
          <tbody>
            {rows.map(r => (
              <tr key={r._id}>
                <td>
                  <strong>{r.employee?.name}</strong>
                  <small className="cell-sub">{r.employee?.employeeCode}</small>
                </td>
                <td>{r.date}</td>
                <td>{new Date(r.checkIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</td>
                <td>{r.checkOut ? new Date(r.checkOut).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</td>
                <td>{Number(r.hours || 0).toFixed(2)} h</td>
                <td><span className="status-pill success">{r.status}</span></td>
              </tr>
            ))}
          </tbody>
        </Table>
        {loading && <Loading />}
      </section>
    </>
  );
}

function Leaves({ user }) {
  const { data: result, loading, reload } = useLoad("/leaves", { records: [], balance: null });
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ type: "Casual", from: today(), to: today(), reason: "" });

  const records = Array.isArray(result.records) ? result.records : [];

  async function apply(e) {
    e.preventDefault();
    try {
      await api.post("/leaves", form);
      setModal(false);
      reload();
    } catch (err) {
      alert(err.response?.data?.message || "Could not apply for leave");
    }
  }

  async function decide(id, status) {
    try {
      await api.put(`/leaves/${id}/status`, { status });
      reload();
    } catch (err) {
      alert(err.response?.data?.message || "Could not update request");
    }
  }

  const canReview = user.role === "Admin" || user.role === "Manager";

  return (
    <>
      <PageHeading
        eyebrow="TIME OFF / REQUESTS"
        title="Leave management"
        subtitle="Submit time off and keep track of approvals."
        action={user.role !== "Admin" && (
          <button className="primary-button" onClick={() => setModal(true)}>
            <Plus size={16} /> Apply for leave
          </button>
        )}
      />

      {result.balance && (
        <div className="leave-balance-grid">
          {Object.entries(result.balance).map(([k, v]) => (
            <div className="balance-card surface" key={k}>
              <span>{k} leave</span>
              <strong>{Math.max(0, v)}</strong>
              <small>days available</small>
            </div>
          ))}
        </div>
      )}

      <section className="surface table-surface">
        <div className="section-head table-title">
          <div>
            <p className="eyebrow">REQUEST REGISTER</p>
            <h3>Leave requests</h3>
          </div>
          <span className="subtle-tag">{records.length} RECORDS</span>
        </div>

        <Table headers={["Employee", "Type", "Dates", "Days", "Reason", "Status", "Action"]} empty={!records.length && !loading}>
          <tbody>
            {records.map(r => (
              <tr key={r._id}>
                <td>
                  <strong>{r.employee?.name}</strong>
                  <small className="cell-sub">{r.employee?.employeeCode}</small>
                </td>
                <td>{r.type}</td>
                <td>{r.from}<small className="cell-sub">to {r.to}</small></td>
                <td>{r.days}</td>
                <td className="reason-cell">{r.reason}</td>
                <td>
                  <span className={`status-pill ${r.status === "Approved" ? "success" : r.status === "Rejected" ? "danger" : "warning"}`}>
                    {r.status}
                  </span>
                </td>
                <td>
                  {canReview && r.status === "Pending" && (
                    <div className="row-actions">
                      <button className="approve-button" onClick={() => decide(r._id, "Approved")} title="Approve"><Check size={15} /></button>
                      <button className="reject-button" onClick={() => decide(r._id, "Rejected")} title="Reject"><X size={15} /></button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
        {loading && <Loading />}
      </section>

      {modal && (
        <Modal title="New leave request" onClose={() => setModal(false)}>
          <form onSubmit={apply}>
            <div className="form-grid">
              <Field label="Leave type">
                <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                  <option>Casual</option><option>Sick</option><option>Earned</option>
                </select>
              </Field>
              <Field label="From">
                <input type="date" min={today()} required value={form.from} onChange={e => setForm({ ...form, from: e.target.value, to: form.to < e.target.value ? e.target.value : form.to })} />
              </Field>
              <Field label="To">
                <input type="date" min={form.from} required value={form.to} onChange={e => setForm({ ...form, to: e.target.value })} />
              </Field>
            </div>
            <Field label="Reason">
              <textarea rows="3" maxLength="500" required value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} />
            </Field>
            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={() => setModal(false)}>Cancel</button>
              <button className="primary-button">Submit request</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function Payroll({ user }) {
  const { data: rows, loading, reload } = useLoad("/payroll", []);
  const { data: employees } = useLoad("/employees", []);
  const [month, setMonth] = useState(today().slice(0, 7));
  const [employee, setEmployee] = useState("");
  const [slip, setSlip] = useState(null);

  const payrollRows = Array.isArray(rows) ? rows : [];
  const employeeRows = Array.isArray(employees) ? employees.map(normalizeEmployee) : [];

  async function generate(e) {
    e.preventDefault();
    try {
      await api.post("/payroll", { employee, month });
      reload();
      alert("Salary slip generated");
    } catch (err) {
      alert(err.response?.data?.message || "Could not generate payroll");
    }
  }

  const admin = user.role === "Admin";
  const monthRows = payrollRows.filter(r => r.month === month);

  return (
    <>
      <PageHeading
        eyebrow="COMPENSATION / PAY CYCLE"
        title="Payroll"
        subtitle="Monthly salary statements and payment history."
      />

      <div className="payroll-controls surface">
        <div>
          <p className="eyebrow">PAYROLL PERIOD</p>
          <h3>{month}</h3>
        </div>
        <div className="inline-actions">
          <input className="month-input" type="month" value={month} onChange={e => setMonth(e.target.value)} />
          {admin && (
            <form className="inline-actions" onSubmit={generate}>
              <select required value={employee} onChange={e => setEmployee(e.target.value)}>
                <option value="">Select employee</option>
                {employeeRows.filter(x => x.status === "Active").map(x => (
                  <option key={x._id} value={x._id}>{x.employeeCode} · {x.name}</option>
                ))}
              </select>
              <button className="primary-button"><Plus size={15} /> Generate slip</button>
            </form>
          )}
        </div>
      </div>

      <section className="surface table-surface">
        <div className="section-head table-title">
          <div>
            <p className="eyebrow">SALARY HISTORY</p>
            <h3>{monthRows.length} salary slips</h3>
          </div>
          <strong className="table-total">
            {money(monthRows.reduce((s, r) => s + (r.netPay || 0), 0))}
          </strong>
        </div>

        <Table headers={["Period", "Employee", "Designation", "Gross pay", "Deductions", "Net pay", ""]} empty={!monthRows.length && !loading}>
          <tbody>
            {monthRows.map(r => (
              <tr key={r._id}>
                <td>{r.month}</td>
                <td>
                  <strong>{r.employeeName}</strong>
                  <small className="cell-sub">{r.employeeCode}</small>
                </td>
                <td>{r.designation}</td>
                <td>{money(r.gross)}</td>
                <td>{money(r.deductions)}</td>
                <td><strong>{money(r.netPay)}</strong></td>
                <td>
                  <button className="text-button" onClick={() => setSlip(r)}>
                    <Eye size={15} /> View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
        {loading && <Loading />}
      </section>

      {slip && (
        <Modal title={`Salary slip · ${slip.month}`} onClose={() => setSlip(null)}>
          <div className="salary-slip">
            <div className="slip-brand">peopleOS <span>PAY STATEMENT</span></div>
            <h2>{slip.employeeName}</h2>
            <p>{slip.employeeCode} · {slip.designation}</p>
            <div className="slip-line"><span>Basic salary</span><strong>{money(slip.basic)}</strong></div>
            <div className="slip-line"><span>Allowances</span><strong>{money(slip.allowances)}</strong></div>
            <div className="slip-line"><span>Gross earnings</span><strong>{money(slip.gross)}</strong></div>
            <div className="slip-line"><span>Deductions</span><strong>− {money(slip.deductions)}</strong></div>
            <div className="slip-total"><span>Net pay</span><strong>{money(slip.netPay)}</strong></div>
            <button className="primary-button full-button print-hide" onClick={() => window.print()}>
              Print / Save as PDF
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

function Table({ headers, children, empty }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>{headers.map(h => <th key={h}>{h}</th>)}</tr>
        </thead>
        {children}
      </table>
      {empty && <Empty />}
    </div>
  );
}

export default App;
